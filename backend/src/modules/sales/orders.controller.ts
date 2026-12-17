import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { getAndIncrementNextNumber } from '../../utils/number-series.js';
import { getOwnershipFilter, findScopedOrThrow } from '../../utils/auth-helper.js';
import { assertNonNegativeDecimal, calculateTotals, toDecimal } from '../../utils/calculations.js';

export class OrdersController extends BaseController {
  getAll = this.handleRequest(async (req: Request) => {
    const { status, search, page = 1, limit = 10, customerId } = req.query;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 10));
    const skip = (pageNum - 1) * limitNum;

    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    const andClauses: any[] = [];
    if (ownershipFilter && Object.keys(ownershipFilter).length > 0) {
      andClauses.push(ownershipFilter);
    }
    if (status && status !== 'all') andClauses.push({ status });
    if (customerId) andClauses.push({ customerId: String(customerId) });
    if (search) {
      andClauses.push({
        OR: [
          { number: { contains: search as string, mode: 'insensitive' } },
          { customerName: { contains: search as string, mode: 'insensitive' } },
          { title: { contains: search as string, mode: 'insensitive' } }
        ]
      });
    }
    const where = andClauses.length > 0 ? { AND: andClauses } : {};

    const [items, total] = await Promise.all([
      prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum
      }),
      prisma.order.count({ where })
    ]);

    return {
      items,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum)
      }
    };
  });

  getById = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    return await findScopedOrThrow(prisma.order, id, ownershipFilter, 'Order');
  });

  create = this.handleRequest(async (req: Request) => {
    const {
      number, customerId, customerName, title, issueDate, deliveryDate,
      subtotal, discount, discountType, discountValue, taxAmount, totalAmount, status, items, notes, terms, quotationId
    } = req.body || {};

    if (!customerId || typeof customerId !== 'string') {
      throw { status: 400, message: 'Customer ID is required' };
    }
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    if (ownershipFilter.customerId?.in && !ownershipFilter.customerId.in.includes(customerId)) {
      throw { status: 403, message: 'You do not have access to create orders for this customer' };
    }

    const parsedDiscountType = discountType === 'Percentage' ? 'Percentage' : 'Fixed';
    let finalSubtotal = assertNonNegativeDecimal(subtotal ?? 0, 'Subtotal');
    let finalDiscount = assertNonNegativeDecimal(discount ?? 0, 'Discount');
    let finalTax = assertNonNegativeDecimal(taxAmount ?? 0, 'Tax amount');
    let finalTotal = assertNonNegativeDecimal(totalAmount ?? 0, 'Total amount');
    const finalDiscountValue = assertNonNegativeDecimal(discountValue ?? 0, 'Discount value');

    if (Array.isArray(items) && items.length > 0 && items.every((i: any) => i && i.unitPrice !== undefined)) {
      const calc = calculateTotals(items, parsedDiscountType, finalDiscountValue);
      finalSubtotal = calc.subtotal;
      finalDiscount = calc.discountAmount;
      finalTax = calc.taxAmount;
      finalTotal = calc.totalAmount;
    }

    return await prisma.$transaction(async (tx) => {
      const docNumber = (number && String(number).trim() !== '')
        ? String(number).trim()
        : await getAndIncrementNextNumber('order', tx);

      return await tx.order.create({
        data: {
          number: docNumber,
          customerId,
          customerName,
          title,
          issueDate: (issueDate && issueDate !== '') ? new Date(issueDate) : new Date(),
          deliveryDate: (deliveryDate && deliveryDate !== '') ? new Date(deliveryDate) : null,
          subtotal: finalSubtotal,
          discount: finalDiscount,
          discountType: parsedDiscountType,
          discountValue: finalDiscountValue,
          taxAmount: finalTax,
          totalAmount: finalTotal,
          status: status || 'Draft',
          items: items || [],
          notes,
          terms,
          quotationId: quotationId || null
        }
      });
    });
  });

  update = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    const existing = await findScopedOrThrow<any>(prisma.order, id, ownershipFilter, 'Order');
    if (existing.status === 'Shipped' || existing.status === 'Delivered') {
      throw { status: 400, message: 'Fulfilled orders cannot be edited' };
    }

    const {
      number, customerId, customerName, title, issueDate, deliveryDate,
      subtotal, discount, discountType, discountValue, taxAmount, totalAmount, status, items, notes, terms
    } = req.body || {};

    return await prisma.order.update({
      where: { id },
      data: {
        number,
        customerId,
        customerName,
        title,
        issueDate: (issueDate && issueDate !== '') ? new Date(issueDate) : undefined,
        deliveryDate: (deliveryDate && deliveryDate !== '') ? new Date(deliveryDate) : undefined,
        subtotal: subtotal !== undefined ? assertNonNegativeDecimal(subtotal, 'Subtotal') : undefined,
        discount: discount !== undefined ? assertNonNegativeDecimal(discount, 'Discount') : undefined,
        discountType,
        discountValue: discountValue !== undefined ? assertNonNegativeDecimal(discountValue, 'Discount value') : undefined,
        taxAmount: taxAmount !== undefined ? assertNonNegativeDecimal(taxAmount, 'Tax amount') : undefined,
        totalAmount: totalAmount !== undefined ? assertNonNegativeDecimal(totalAmount, 'Total amount') : undefined,
        status,
        items,
        notes,
        terms
      }
    });
  });

  delete = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    await findScopedOrThrow(prisma.order, id, ownershipFilter, 'Order');
    return await prisma.order.delete({
      where: { id }
    });
  });

  duplicate = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    const order = await findScopedOrThrow<any>(prisma.order, id, ownershipFilter, 'Order');

    return await prisma.$transaction(async (tx) => {
      const newNumber = await getAndIncrementNextNumber('order', tx);
      const { id: _id, createdAt: _c, updatedAt: _u, quotationId: _q, ...data } = order;

      return await tx.order.create({
        data: {
          ...data,
          number: newNumber,
          quotationId: null,
          status: 'Draft',
          issueDate: new Date(),
          deliveryDate: (data.deliveryDate && data.deliveryDate !== '') ? new Date(data.deliveryDate) : null
        }
      });
    });
  });

  fulfill = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const userId = (req as any).user?.id || null;
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    await findScopedOrThrow(prisma.order, id, ownershipFilter, 'Order');

    await prisma.$transaction(async (tx) => {
      // Atomic conditional transition guarantees a concurrent fulfill call cannot deduct stock twice
      const transitioned = await tx.order.updateMany({
        where: { id, status: { notIn: ['Shipped', 'Delivered', 'Cancelled'] } },
        data: { status: 'Shipped' }
      });

      if (transitioned.count === 0) {
        throw { status: 409, message: 'Order has already been fulfilled or cancelled' };
      }

      const order = await tx.order.findUnique({ where: { id } });
      if (!order) throw { status: 404, message: 'Order not found' };

      const items = (Array.isArray(order.items) ? order.items : []) as any[];
      let fallbackWarehouseId: string | undefined;

      for (const item of items) {
        if (!item?.productId) continue;
        const qty = Math.round(Number(toDecimal(item.quantity, 0).toString()));
        if (qty <= 0) {
          throw { status: 400, message: `Invalid fulfillment quantity for ${item.productName || item.productId}` };
        }

        const product = await tx.inventory.findUnique({ where: { id: item.productId } });
        if (!product) {
          throw { status: 404, message: `Inventory product not found for order item (${item.productId})` };
        }
        if (product.isTracked && product.currentStock < qty) {
          throw {
            status: 400,
            message: `Insufficient stock for "${product.name}" (available: ${product.currentStock}, requested: ${qty})`
          };
        }

        let warehouseId = product.warehouseId || fallbackWarehouseId;
        if (!warehouseId) {
          const existingWh = await tx.warehouse.findFirst({ select: { id: true } });
          if (existingWh) {
            warehouseId = existingWh.id;
          } else {
            const wh = await tx.warehouse.create({ data: { name: 'Main Warehouse', location: 'Headquarters' } });
            warehouseId = wh.id;
          }
          fallbackWarehouseId = warehouseId;
        }

        const beforeStock = product.currentStock;
        const afterStock = beforeStock - qty;

        await tx.inventory.update({
          where: { id: item.productId },
          data: {
            currentStock: afterStock,
            status: afterStock <= 0 ? 'Out of Stock' : afterStock <= product.minimumStock ? 'Low Stock' : 'In Stock'
          }
        });

        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            type: 'OUT',
            quantity: qty,
            beforeStock,
            afterStock,
            warehouseId,
            referenceType: 'SALES_ORDER',
            referenceId: order.number,
            cost: product.costPrice,
            createdBy: userId,
            date: new Date()
          }
        });
      }
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    return { message: 'Order fulfilled and stock updated' };
  });
}
