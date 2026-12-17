import { Request } from 'express';
import { Order, Prisma } from '@prisma/client';
import { BaseController } from '../../controllers/base.controller.js';
import type { AuthRequest } from '../../middleware/auth.middleware.js';
import prisma from '../../prisma/index.js';
import { getAndIncrementNextNumber } from '../../utils/number-series.js';
import { getOwnershipFilter, findScopedOrThrow } from '../../utils/auth-helper.js';
import { toDecimal } from '../../utils/calculations.js';
import {
  assertScopedCustomerAccess,
  parseSalesDate,
  resolveSalesCreateTotals,
  resolveSalesUpdateTotals,
  SalesLineItemInput,
} from '../../utils/sales-helpers.js';

export class OrdersController extends BaseController {
  getAll = this.handleRequest(async (req: Request) => {
    const { status, search, page = 1, limit = 10, customerId } = req.query;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 10));
    const skip = (pageNum - 1) * limitNum;

    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    const andClauses: Prisma.OrderWhereInput[] = [];
    if (ownershipFilter && Object.keys(ownershipFilter).length > 0) {
      andClauses.push(ownershipFilter as Prisma.OrderWhereInput);
    }
    if (status && status !== 'all') andClauses.push({ status: String(status) });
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
    assertScopedCustomerAccess(
      ownershipFilter,
      customerId,
      'You do not have access to create orders for this customer'
    );

    const parsedIssueDate = parseSalesDate(issueDate, 'issue date') || new Date();
    const parsedDeliveryDate = parseSalesDate(deliveryDate, 'delivery date') || null;
    const totals = resolveSalesCreateTotals({
      items,
      discountType,
      discountValue,
      subtotal,
      discount,
      taxAmount,
      totalAmount,
    });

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
          issueDate: parsedIssueDate,
          deliveryDate: parsedDeliveryDate,
          subtotal: totals.subtotal,
          discount: totals.discount,
          discountType: totals.discountType,
          discountValue: totals.discountValue,
          taxAmount: totals.taxAmount,
          totalAmount: totals.totalAmount,
          status: status || 'Draft',
          items: (items || []) as Prisma.InputJsonValue,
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
    const existing = await findScopedOrThrow<Order>(prisma.order, id, ownershipFilter, 'Order');
    if (existing.status === 'Shipped' || existing.status === 'Delivered') {
      throw { status: 400, message: 'Fulfilled orders cannot be edited' };
    }

    const {
      number, customerId, customerName, title, issueDate, deliveryDate,
      subtotal, discount, discountType, discountValue, taxAmount, totalAmount, status, items, notes, terms
    } = req.body || {};

    if (customerId !== undefined && customerId !== existing.customerId) {
      if (typeof customerId !== 'string' || !customerId.trim()) {
        throw { status: 400, message: 'Invalid customer ID' };
      }
      assertScopedCustomerAccess(
        ownershipFilter,
        customerId,
        'You do not have access to reassign orders to this customer'
      );
    }

    const parsedIssueDate = parseSalesDate(issueDate, 'issue date');
    const parsedDeliveryDate = deliveryDate === null ? null : parseSalesDate(deliveryDate, 'delivery date');
    const resolvedTotals = resolveSalesUpdateTotals({
      body: { items, discountType, discountValue, subtotal, discount, taxAmount, totalAmount },
      existing,
    });

    return await prisma.order.update({
      where: { id },
      data: {
        number,
        customerId,
        customerName,
        title,
        issueDate: parsedIssueDate,
        deliveryDate: parsedDeliveryDate,
        subtotal: resolvedTotals.subtotal,
        discount: resolvedTotals.discount,
        discountType: resolvedTotals.discountType,
        discountValue: resolvedTotals.discountValue,
        taxAmount: resolvedTotals.taxAmount,
        totalAmount: resolvedTotals.totalAmount,
        status,
        items: items as Prisma.InputJsonValue | undefined,
        notes,
        terms
      }
    });
  });

  delete = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    await findScopedOrThrow<Order>(prisma.order, id, ownershipFilter, 'Order');
    return await prisma.order.delete({
      where: { id }
    });
  });

  duplicate = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    const order = await findScopedOrThrow<Order>(prisma.order, id, ownershipFilter, 'Order');

    return await prisma.$transaction(async (tx) => {
      const newNumber = await getAndIncrementNextNumber('order', tx);

      return await tx.order.create({
        data: {
          number: newNumber,
          customerId: order.customerId,
          customerName: order.customerName,
          title: order.title,
          subtotal: order.subtotal,
          discount: order.discount,
          discountType: order.discountType,
          discountValue: order.discountValue,
          taxAmount: order.taxAmount,
          totalAmount: order.totalAmount,
          items: (order.items as Prisma.InputJsonValue | undefined) ?? [],
          notes: order.notes,
          terms: order.terms,
          quotationId: null,
          status: 'Draft',
          issueDate: new Date(),
          deliveryDate: order.deliveryDate ? new Date(order.deliveryDate) : null
        }
      });
    });
  });

  fulfill = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const userId = (req as AuthRequest).user?.id || null;
    const ownershipFilter = await getOwnershipFilter(req, 'sales_data');
    await findScopedOrThrow<Order>(prisma.order, id, ownershipFilter, 'Order');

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

      const items = (Array.isArray(order.items) ? order.items : []) as SalesLineItemInput[];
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
