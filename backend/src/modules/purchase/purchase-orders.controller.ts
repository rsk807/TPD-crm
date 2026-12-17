import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { BaseController } from '../../controllers/base.controller.js';
import type { AuthRequest } from '../../middleware/auth.middleware.js';
import prisma from '../../prisma/index.js';
import { auditLog } from '../../utils/audit.js';
import { getAndIncrementNextNumber } from '../../utils/number-series.js';
import { calculateTotals, calculateLineTotal, toDecimal, assertPositiveDecimal, assertNonNegativeDecimal, LineItem } from '../../utils/calculations.js';

interface PoItemInput {
  productId?: string | null;
  productName?: string | null;
  description?: string | null;
  quantity?: number | string | Prisma.Decimal;
  unitPrice?: number | string | Prisma.Decimal;
  taxPercent?: number | string | Prisma.Decimal;
  discountType?: string;
  discountValue?: number | string | Prisma.Decimal;
}

function toPoCalculationItems(items: PoItemInput[]): LineItem[] {
  return items.map((item) => ({
    quantity: item.quantity ?? 1,
    unitPrice: item.unitPrice ?? 0,
    taxPercent: item.taxPercent ?? 0,
    discountType: item.discountType === 'Percentage' ? 'Percentage' : 'Fixed',
    discountValue: item.discountValue ?? 0,
  }));
}

function mapNormalizedPoItems(items: PoItemInput[]) {
  return items.map((item) => {
    const line = calculateLineTotal({
      quantity: item.quantity ?? 1,
      unitPrice: item.unitPrice ?? 0,
      taxPercent: item.taxPercent ?? 0,
      discountType: item.discountType === 'Percentage' ? 'Percentage' : 'Fixed',
      discountValue: item.discountValue ?? 0,
    });
    const qty = assertPositiveDecimal(item.quantity, 'Item quantity');
    const unitPrice = assertNonNegativeDecimal(item.unitPrice, 'Item unit price');
    return {
      productId: item.productId || null,
      productName: item.productName || item.description || 'Product',
      description: item.description || null,
      quantity: qty,
      unitPrice,
      taxPercent: assertNonNegativeDecimal(item.taxPercent ?? 0, 'Tax percent'),
      taxAmount: line.taxAmount,
      discountType: item.discountType === 'Percentage' ? 'Percentage' : 'Fixed',
      discountValue: assertNonNegativeDecimal(item.discountValue ?? 0, 'Item discount'),
      discountAmount: line.discountAmount,
      totalAmount: line.lineTotal,
    };
  });
}

export class PurchaseOrderController extends BaseController {
  getAllPOs = this.handleRequest(async (req: Request) => {
    const { status, search, vendorId } = req.query;

    const where: Prisma.PurchaseOrderWhereInput = {};
    if (status && status !== 'All') {
      const statusStr = String(status);
      if (statusStr.includes(',')) {
        const statuses = statusStr.split(',').map(s => s.trim());
        where.status = { in: statuses, mode: 'insensitive' };
      } else {
        where.status = { equals: statusStr, mode: 'insensitive' };
      }
    }
    if (vendorId) {
      where.vendorId = String(vendorId);
    }
    if (search) {
      where.OR = [
        { number: { contains: String(search), mode: 'insensitive' } },
        { vendorName: { contains: String(search), mode: 'insensitive' } }
      ];
    }

    return await prisma.purchaseOrder.findMany({
      where,
      include: {
        vendor: true,
        items: true,
        receipts: true,
        bills: true
      },
      orderBy: { createdAt: 'desc' }
    });
  });

  getPOById = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const po = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        vendor: true,
        items: true,
        receipts: {
          include: {
            items: true
          }
        },
        bills: true
      }
    });

    if (!po) {
      throw { status: 404, message: 'Purchase Order not found' };
    }

    return po;
  });

  createPO = this.handleRequest(async (req: Request) => {
    const body = req.body || {};
    const userId = (req as AuthRequest).user?.id || null;
    const { items, vendorId, vendorName, number, issueDate, expectedDelivery, deliveryDate, currency, discountType, discountValue, status, notes, terms } = body;

    if (!vendorId || typeof vendorId !== 'string') {
      throw { status: 400, message: 'Vendor ID is required' };
    }
    if (!Array.isArray(items) || items.length === 0) {
      throw { status: 400, message: 'Purchase Order must include at least one line item' };
    }

    const parsedDiscountType = discountType === 'Percentage' ? 'Percentage' : 'Fixed';
    const computed = calculateTotals(toPoCalculationItems(items as PoItemInput[]), parsedDiscountType, discountValue ?? 0);

    const parseOptionalDate = (val: unknown) => {
      if (!val) return null;
      const d = new Date(String(val));
      if (Number.isNaN(d.getTime())) throw { status: 400, message: 'Invalid date format' };
      return d;
    };

    const po = await prisma.$transaction(async (tx) => {
      const poNumber = (number && String(number).trim()) ? String(number).trim() : await getAndIncrementNextNumber('purchase_order', tx);

      return await tx.purchaseOrder.create({
        data: {
          number: poNumber,
          vendorId,
          vendorName: typeof vendorName === 'string' ? vendorName.trim() : undefined,
          currency: typeof currency === 'string' && currency.trim() ? currency.trim() : 'USD',
          issueDate: parseOptionalDate(issueDate) || new Date(),
          expectedDelivery: parseOptionalDate(expectedDelivery),
          deliveryDate: parseOptionalDate(deliveryDate),
          discountType: parsedDiscountType,
          discountValue: assertNonNegativeDecimal(discountValue ?? 0, 'Discount value'),
          subtotal: computed.subtotal,
          taxAmount: computed.taxAmount,
          discountAmount: computed.discountAmount,
          totalAmount: computed.totalAmount,
          status: typeof status === 'string' && status.trim() ? status.trim() : 'Draft',
          notes: typeof notes === 'string' ? notes : null,
          terms: typeof terms === 'string' ? terms : null,
          items: {
            create: mapNormalizedPoItems(items as PoItemInput[])
          }
        },
        include: { items: true }
      });
    });

    await auditLog(userId, 'CREATE_PO', 'PURCHASE', `Created PO ${po.number}`);
    return po;
  });

  updatePO = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const body = req.body || {};
    const userId = (req as AuthRequest).user?.id || null;
    const { items, vendorId, vendorName, number, issueDate, expectedDelivery, deliveryDate, currency, discountType, discountValue, status, notes, terms } = body;

    const existing = await prisma.purchaseOrder.findUnique({ where: { id }, include: { items: true } });
    if (!existing) throw { status: 404, message: 'Purchase Order not found' };
    if (existing.status === 'Received' || existing.status === 'Cancelled') {
      throw { status: 400, message: `${existing.status} Purchase Orders cannot be edited` };
    }

    const parseOptionalDate = (val: unknown) => {
      if (val === undefined) return undefined;
      if (!val) return null;
      const d = new Date(String(val));
      if (Number.isNaN(d.getTime())) throw { status: 400, message: 'Invalid date format' };
      return d;
    };

    const parsedDiscountType = discountType !== undefined
      ? (discountType === 'Percentage' ? 'Percentage' : 'Fixed')
      : (existing.discountType === 'Percentage' ? 'Percentage' : 'Fixed');

    const updateData: Prisma.PurchaseOrderUncheckedUpdateInput = {};
    if (vendorId !== undefined) updateData.vendorId = vendorId;
    if (vendorName !== undefined) updateData.vendorName = vendorName;
    if (number !== undefined && String(number).trim()) updateData.number = String(number).trim();
    if (currency !== undefined) updateData.currency = currency;
    if (status !== undefined) updateData.status = status;
    if (notes !== undefined) updateData.notes = notes;
    if (terms !== undefined) updateData.terms = terms;
    const parsedIssueDate = parseOptionalDate(issueDate);
    if (parsedIssueDate !== undefined) updateData.issueDate = parsedIssueDate || existing.issueDate;
    const parsedExpected = parseOptionalDate(expectedDelivery);
    if (parsedExpected !== undefined) updateData.expectedDelivery = parsedExpected;
    const parsedDelivery = parseOptionalDate(deliveryDate);
    if (parsedDelivery !== undefined) updateData.deliveryDate = parsedDelivery;

    if (items !== undefined) {
      if (!Array.isArray(items) || items.length === 0) {
        throw { status: 400, message: 'Purchase Order must include at least one line item' };
      }
      if (existing.status === 'Partially Received' || existing.items.some((i) => toDecimal(i.receivedQuantity, 0).gt(0))) {
        throw { status: 400, message: 'Cannot replace line items on a Purchase Order that already has recorded receipts' };
      }
      const dVal = discountValue !== undefined ? discountValue : existing.discountValue;
      const computed = calculateTotals(toPoCalculationItems(items as PoItemInput[]), parsedDiscountType, dVal);
      updateData.discountType = parsedDiscountType;
      updateData.discountValue = assertNonNegativeDecimal(dVal, 'Discount value');
      updateData.subtotal = computed.subtotal;
      updateData.taxAmount = computed.taxAmount;
      updateData.discountAmount = computed.discountAmount;
      updateData.totalAmount = computed.totalAmount;
      updateData.items = {
        deleteMany: {},
        create: mapNormalizedPoItems(items as PoItemInput[])
      };
    } else if (discountType !== undefined || discountValue !== undefined) {
      const dVal = discountValue !== undefined ? discountValue : existing.discountValue;
      const existingCalcItems: PoItemInput[] = existing.items.map((item) => ({
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        taxPercent: item.taxPercent,
        discountType: item.discountType,
        discountValue: item.discountValue,
      }));
      const computed = calculateTotals(toPoCalculationItems(existingCalcItems), parsedDiscountType, dVal);
      updateData.discountType = parsedDiscountType;
      updateData.discountValue = assertNonNegativeDecimal(dVal, 'Discount value');
      updateData.subtotal = computed.subtotal;
      updateData.taxAmount = computed.taxAmount;
      updateData.discountAmount = computed.discountAmount;
      updateData.totalAmount = computed.totalAmount;
    }

    const po = await prisma.purchaseOrder.update({
      where: { id },
      data: updateData,
      include: { items: true }
    });

    await auditLog(userId, 'UPDATE_PO', 'PURCHASE', `Updated PO ${po.number}`);
    return po;
  });

  deletePO = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const userId = (req as AuthRequest).user?.id || null;

    const existing = await prisma.purchaseOrder.findUnique({ where: { id }, include: { receipts: true, bills: true } });
    if (!existing) throw { status: 404, message: 'Purchase Order not found' };
    if (existing.receipts.length > 0 || existing.bills.length > 0) {
      throw { status: 400, message: 'Cannot delete Purchase Order that has goods receipts or vendor bills' };
    }

    const po = await prisma.purchaseOrder.delete({ where: { id } });
    await auditLog(userId, 'DELETE_PO', 'PURCHASE', `Deleted PO ${po.number}`);
    return { message: 'Purchase Order deleted' };
  });

  receivePO = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const { items, receivedBy, notes, date } = req.body || {};
    const userId = (req as AuthRequest).user?.id || null;

    if (!Array.isArray(items) || items.length === 0) {
      throw { status: 400, message: 'Receipt must include at least one received item' };
    }

    const receiptDate = (date && date !== '') ? new Date(date) : new Date();
    if (Number.isNaN(receiptDate.getTime())) {
      throw { status: 400, message: 'Invalid receipt date' };
    }

    const receipt = await prisma.$transaction(async (tx) => {
      const po = await tx.purchaseOrder.findUnique({
        where: { id },
        include: { items: true }
      });

      if (!po) throw { status: 404, message: 'PO not found' };
      if (po.status === 'Cancelled') throw { status: 400, message: 'Cannot receive stock for a cancelled Purchase Order' };
      if (po.status === 'Received') throw { status: 409, message: 'Purchase Order has already been fully received' };

      const poItemMap = new Map(po.items.map(i => [i.id, i]));
      const requestedQtyByPoItem = new Map<string, Prisma.Decimal>();
      const validatedItems: Array<{ purchaseOrderItemId: string; productId: string | null; productName: string; quantity: Prisma.Decimal }> = [];

      for (const item of items) {
        const poItem = poItemMap.get(item.purchaseOrderItemId);
        if (!poItem) {
          throw { status: 400, message: `Purchase order item ${item.purchaseOrderItemId} does not belong to this PO` };
        }
        const receiveQty = assertPositiveDecimal(item.quantity, `Received quantity for ${poItem.productName}`);
        const alreadyReceived = toDecimal(poItem.receivedQuantity, 0);
        const previouslyRequestedInBatch = requestedQtyByPoItem.get(poItem.id) ?? new Prisma.Decimal(0);
        const nextCumulative = alreadyReceived.plus(previouslyRequestedInBatch).plus(receiveQty);
        const orderedQty = toDecimal(poItem.quantity, 0);
        if (nextCumulative.gt(orderedQty)) {
          const remaining = orderedQty.minus(alreadyReceived).minus(previouslyRequestedInBatch);
          throw {
            status: 400,
            message: `Cannot receive ${receiveQty.toString()} of "${poItem.productName}"; remaining open quantity is ${Prisma.Decimal.max(new Prisma.Decimal(0), remaining).toString()}`
          };
        }
        requestedQtyByPoItem.set(poItem.id, previouslyRequestedInBatch.plus(receiveQty));

        const resolvedProductId = poItem.productId || item.productId || null;
        if (resolvedProductId && !receiveQty.mod(1).isZero()) {
          throw {
            status: 400,
            message: `Received quantity for inventory item "${poItem.productName}" must be a whole number`
          };
        }

        validatedItems.push({
          purchaseOrderItemId: poItem.id,
          productId: resolvedProductId,
          productName: item.productName || poItem.productName,
          quantity: receiveQty,
        });
      }

      const receiptNumber = await getAndIncrementNextNumber('goods_receipt', tx);

      const createdReceipt = await tx.goodsReceipt.create({
        data: {
          number: receiptNumber,
          purchaseOrderId: id,
          vendorId: po.vendorId,
          date: receiptDate,
          receivedBy: typeof receivedBy === 'string' ? receivedBy.trim() : null,
          notes: typeof notes === 'string' ? notes : null,
          items: {
            create: validatedItems.map(item => ({
              purchaseOrderItemId: item.purchaseOrderItemId,
              productId: item.productId,
              productName: item.productName,
              quantity: item.quantity,
            }))
          }
        },
        include: { items: true }
      });

      let fallbackWarehouseId: string | undefined;

      for (const item of validatedItems) {
        await tx.purchaseOrderItem.update({
          where: { id: item.purchaseOrderItemId },
          data: { receivedQuantity: { increment: item.quantity } }
        });

        if (item.productId) {
          const product = await tx.inventory.findUnique({ where: { id: item.productId } });
          if (product) {
            let warehouseId = product.warehouseId || fallbackWarehouseId;
            if (!warehouseId) {
              const existingWh = await tx.warehouse.findFirst({ select: { id: true } });
              if (existingWh) {
                warehouseId = existingWh.id;
              } else {
                const defaultWh = await tx.warehouse.create({
                  data: { name: 'Main Warehouse', location: 'Headquarters' }
                });
                warehouseId = defaultWh.id;
              }
              fallbackWarehouseId = warehouseId;
            }

            const wholeUnits = Math.round(Number(item.quantity.toString()));
            if (wholeUnits > 0) {
              const beforeStock = product.currentStock;
              const afterStock = beforeStock + wholeUnits;

              await tx.inventory.update({
                where: { id: item.productId },
                data: {
                  currentStock: afterStock,
                  status: afterStock > product.minimumStock ? 'In Stock' : 'Low Stock'
                }
              });

              await tx.stockMovement.create({
                data: {
                  productId: item.productId,
                  type: 'IN',
                  quantity: wholeUnits,
                  beforeStock,
                  afterStock,
                  warehouseId,
                  referenceType: 'PURCHASE_ORDER',
                  referenceId: po.number,
                  cost: product.costPrice,
                  createdBy: userId,
                  date: receiptDate
                }
              });
            }
          }
        }
      }

      const refreshedItems = await tx.purchaseOrderItem.findMany({
        where: { purchaseOrderId: id }
      });

      const allReceived = refreshedItems.every(i => toDecimal(i.receivedQuantity).gte(toDecimal(i.quantity)));
      const someReceived = refreshedItems.some(i => toDecimal(i.receivedQuantity).gt(0));

      const newStatus = allReceived ? 'Received' : someReceived ? 'Partially Received' : po.status;
      await tx.purchaseOrder.update({
        where: { id },
        data: { status: newStatus }
      });

      return { createdReceipt, poNumber: po.number };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    await auditLog(userId, 'CREATE_RECEIPT', 'PURCHASE', `Created Receipt ${receipt.createdReceipt.number} for PO ${receipt.poNumber}`);
    return receipt.createdReceipt;
  });

  createBillFromPO = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const userId = (req as AuthRequest).user?.id || null;

    const result = await prisma.$transaction(async (tx) => {
      const po = await tx.purchaseOrder.findUnique({
        where: { id },
        include: { items: true }
      });

      if (!po) throw { status: 404, message: 'PO not found' };
      if (po.status === 'Cancelled') throw { status: 400, message: 'Cannot create a bill from a cancelled Purchase Order' };
      const billNumber = await getAndIncrementNextNumber('bill', tx);

      const bill = await tx.vendorBill.create({
        data: {
          number: billNumber,
          vendorId: po.vendorId,
          vendorName: po.vendorName,
          purchaseOrderId: po.id,
          issueDate: new Date(),
          dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          currency: po.currency || 'USD',
          subtotal: po.subtotal,
          taxAmount: po.taxAmount,
          discountAmount: po.discountAmount,
          totalAmount: po.totalAmount,
          paidAmount: new Prisma.Decimal(0),
          balance: po.totalAmount,
          status: 'unpaid',
          notes: `Billed from PO ${po.number}`,
          createdBy: userId,
          items: {
            create: po.items.map((item) => ({
              productId: item.productId,
              productName: item.productName,
              description: item.description,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              taxPercent: item.taxPercent,
              taxAmount: item.taxAmount,
              discountPercent: new Prisma.Decimal(0),
              discountAmount: item.discountAmount,
              lineTotal: item.totalAmount
            }))
          }
        },
        include: { items: true }
      });

      return { bill, poNumber: po.number };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    await auditLog(userId, 'CREATE_BILL', 'PURCHASE', `Created Bill ${result.bill.number} from PO ${result.poNumber}`);
    return result.bill;
  });
}
