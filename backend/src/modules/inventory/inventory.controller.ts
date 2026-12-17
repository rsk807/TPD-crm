import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import prisma from '../../prisma/index.js';
import { decimalToNumber, toDecimal } from '../../utils/calculations.js';

export class InventoryController extends BaseController {
  dashboard = this.handleRequest(async (req: Request) => {
    const { warehouseId, categoryId, vendorId, status, dateRange } = req.query;
    
    const where: any = {};
    if (warehouseId && warehouseId !== 'all') where.warehouseId = String(warehouseId);
    if (categoryId && categoryId !== 'all') where.categoryId = String(categoryId);
    if (vendorId && vendorId !== 'all') where.vendorId = String(vendorId);
    if (status && status !== 'all') where.status = String(status);

    // Date range handling for movements
    const dateQuery: any = {};
    if (dateRange && dateRange !== 'all') {
      const now = new Date();
      if (dateRange === 'today') {
        dateQuery.gte = new Date(now.setHours(0, 0, 0, 0));
      } else if (dateRange === 'week') {
        const lastWeek = new Date(now.setDate(now.getDate() - 7));
        dateQuery.gte = lastWeek;
      } else if (dateRange === 'month') {
        const lastMonth = new Date(now.setMonth(now.getMonth() - 1));
        dateQuery.gte = lastMonth;
      } else if (dateRange === 'quarter') {
        const lastQuarter = new Date(now.setMonth(now.getMonth() - 3));
        dateQuery.gte = lastQuarter;
      }
    }

    const [
      totalProducts,
      lowStockCount,
      outOfStockCount,
      _sumStock, // Placeholder for sum
      _topValueProducts, // Not used directly, calculated later
      _categoryValueDistribution, // Not used directly, calculated later
      recentMovementsRaw,
      pendingFulfillments,
      pendingPurchaseOrders
    ] = await Promise.all([
      // Total Products
      prisma.inventory.count({ where }),
      
      // Low Stock Items
      prisma.inventory.count({ 
        where: { 
          ...where,
          status: 'Low Stock'
        } 
      }),
      
      // Out of Stock Items
      prisma.inventory.count({ 
        where: { 
          ...where,
          status: 'Out of Stock' 
        } 
      }),
      
      // Aggregate sum
      prisma.inventory.aggregate({ 
        where, 
        _sum: { currentStock: true } 
      }),

      // Top Products by Value (Placeholder)
      prisma.inventory.findMany({ where, take: 1, select: { id: true } }),

      // Category Distribution (Placeholder)
      prisma.inventoryCategory.findMany({ take: 1 }),

      // Recent Movements
      prisma.stockMovement.findMany({
        where: {
            ...(warehouseId && warehouseId !== 'all' ? { warehouseId: String(warehouseId) } : {}),
            ...(dateQuery.gte ? { date: dateQuery } : {})
        },
        orderBy: { date: 'desc' },
        take: 10,
        include: {
          product: { select: { name: true, sku: true } },
          warehouse: { select: { name: true } }
        }
      }),
      // Pending Sales Orders (Fulfillment check)
      prisma.order.count({
        where: {
          status: { in: ['Draft', 'Confirmed', 'Processing'] }
        }
      }),
      // Pending Purchase Orders (Incoming stock check)
      prisma.purchaseOrder.count({
        where: {
          status: { in: ['Draft', 'Sent', 'Confirmed', 'Partially Received'] }
        }
      })
    ]);

    // Calculate real metrics from all items for accuracy (if DB is small enough)
    const allItems = await prisma.inventory.findMany({
      where,
      include: { category: { select: { name: true } } }
    });

    const totalStockValue = decimalToNumber(
      allItems.reduce((sum, item) => sum.plus(toDecimal(item.costPrice, 0).mul(item.currentStock)), toDecimal(0))
    );

    const topProducts = allItems
      .map(p => ({
        id: p.id,
        name: p.name,
        sku: p.sku,
        stock: p.currentStock,
        value: decimalToNumber(toDecimal(p.costPrice, 0).mul(p.currentStock)),
        category: p.category?.name
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);

    const categories = await prisma.inventoryCategory.findMany();
    const categoryDistribution = categories.map(cat => ({
      name: cat.name,
      value: decimalToNumber(
        allItems
          .filter(p => p.categoryId === cat.id)
          .reduce((sum, p) => sum.plus(toDecimal(p.costPrice, 0).mul(p.currentStock)), toDecimal(0))
      )
    })).filter(c => c.value > 0);

    const recentMovements = recentMovementsRaw.map(m => ({
        id: m.id,
        productName: m.product.name,
        sku: m.product.sku,
        type: m.type,
        quantity: m.quantity,
        warehouse: m.warehouse?.name,
        date: m.date,
        reference: m.referenceId
    }));

    return {
      totalProducts,
      lowStockCount: lowStockCount,
      outOfStockCount: outOfStockCount,
      totalStockValue,
      pendingFulfillments,
      pendingPurchaseOrders,
      topProducts,
      categoryDistribution,
      recentMovements
    };
  });

  list = this.handleRequest(async (req: Request) => {
    const { search, categoryId, warehouseId, status } = req.query;
    
    const where: any = {};
    if (warehouseId) where.warehouseId = String(warehouseId);
    if (categoryId) where.categoryId = String(categoryId);
    if (status) where.status = String(status);
    
    if (search) {
      const searchStr = String(search);
      where.OR = [
        { name: { contains: searchStr, mode: 'insensitive' } },
        { sku: { contains: searchStr, mode: 'insensitive' } },
        { description: { contains: searchStr, mode: 'insensitive' } },
      ];
    }

    const products = await prisma.inventory.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        warehouse: true,
        category: true,
        _count: {
          select: { movements: true }
        }
      }
    });
    return products;
  });

  get = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const item = await prisma.inventory.findUnique({
      where: { id },
      include: {
        warehouse: true,
        category: true,
        vendor: true,
        movements: {
          orderBy: { date: 'desc' },
          take: 50,
          include: {
            warehouse: true,
            creator: {
              select: { id: true, email: true, firstName: true, lastName: true }
            }
          }
        }
      }
    });
    return item;
  });

  create = this.handleRequest(async (req: Request) => {
    const body = req.body || {};
    const userId = (req as any).user?.id || null;

    if (!body.sku || typeof body.sku !== 'string' || !body.name || typeof body.name !== 'string') {
      throw { status: 400, message: 'Product SKU and name are required' };
    }
    const costPrice = body.costPrice !== undefined ? Number(body.costPrice) : 0;
    const sellingPrice = body.sellingPrice !== undefined ? Number(body.sellingPrice) : 0;
    const currentStock = body.currentStock !== undefined ? Math.floor(Number(body.currentStock)) : 0;
    const minimumStock = body.minimumStock !== undefined ? Math.floor(Number(body.minimumStock)) : 10;
    const reorderLevel = body.reorderLevel !== undefined ? Math.floor(Number(body.reorderLevel)) : 15;

    if (!Number.isFinite(costPrice) || costPrice < 0 || !Number.isFinite(sellingPrice) || sellingPrice < 0 || !Number.isFinite(currentStock) || currentStock < 0) {
      throw { status: 400, message: 'Prices and stock quantities must be non-negative' };
    }

    const cleanId = (val: unknown) => (!val || val === 'none' ? null : String(val));
    const status = body.status || (currentStock === 0 ? 'Out of Stock' : currentStock <= minimumStock ? 'Low Stock' : 'In Stock');

    return await prisma.$transaction(async (tx) => {
      const item = await tx.inventory.create({
        data: {
          sku: body.sku.trim(),
          name: body.name.trim(),
          description: body.description || null,
          categoryId: cleanId(body.categoryId),
          vendorId: cleanId(body.vendorId),
          warehouseId: cleanId(body.warehouseId),
          costPrice: costPrice.toFixed(2),
          sellingPrice: sellingPrice.toFixed(2),
          currentStock,
          minimumStock,
          reorderLevel,
          unit: body.unit || 'pc',
          status,
          type: body.type || 'Product',
          isTracked: body.isTracked !== undefined ? Boolean(body.isTracked) : true,
          isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
        },
        include: { warehouse: true, category: true }
      });

      if (item.currentStock > 0) {
        await tx.stockMovement.create({
          data: {
            productId: item.id,
            type: 'IN',
            quantity: item.currentStock,
            beforeStock: 0,
            afterStock: item.currentStock,
            warehouseId: item.warehouseId,
            referenceType: 'MANUAL',
            notes: 'Initial Stock Entry',
            cost: item.costPrice,
            createdBy: userId
          }
        });
      }

      return item;
    });
  });

  update = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const body = req.body || {};
    const cleanId = (val: unknown) => (!val || val === 'none' ? null : String(val));

    const existing = await prisma.inventory.findUnique({ where: { id } });
    if (!existing) throw { status: 404, message: 'Product not found' };

    const data: Record<string, any> = {};
    if (typeof body.sku === 'string') data.sku = body.sku.trim();
    if (typeof body.name === 'string') data.name = body.name.trim();
    if (body.description !== undefined) data.description = body.description;
    if (body.categoryId !== undefined) data.categoryId = cleanId(body.categoryId);
    if (body.warehouseId !== undefined) data.warehouseId = cleanId(body.warehouseId);
    if (body.vendorId !== undefined) data.vendorId = cleanId(body.vendorId);
    if (body.unit !== undefined) data.unit = body.unit;
    if (body.type !== undefined) data.type = body.type;
    if (body.isTracked !== undefined) data.isTracked = Boolean(body.isTracked);
    if (body.isActive !== undefined) data.isActive = Boolean(body.isActive);
    if (body.costPrice !== undefined) {
      const n = Number(body.costPrice);
      if (!Number.isFinite(n) || n < 0) throw { status: 400, message: 'costPrice must be non-negative' };
      data.costPrice = n.toFixed(2);
    }
    if (body.sellingPrice !== undefined) {
      const n = Number(body.sellingPrice);
      if (!Number.isFinite(n) || n < 0) throw { status: 400, message: 'sellingPrice must be non-negative' };
      data.sellingPrice = n.toFixed(2);
    }
    if (body.minimumStock !== undefined) data.minimumStock = Math.max(0, Math.floor(Number(body.minimumStock)));
    if (body.reorderLevel !== undefined) data.reorderLevel = Math.max(0, Math.floor(Number(body.reorderLevel)));
    if (body.currentStock !== undefined) {
      const stock = Math.floor(Number(body.currentStock));
      if (!Number.isFinite(stock) || stock < 0) throw { status: 400, message: 'Stock cannot be negative' };
      data.currentStock = stock;
      const minStock = data.minimumStock ?? existing.minimumStock;
      data.status = stock === 0 ? 'Out of Stock' : stock <= minStock ? 'Low Stock' : 'In Stock';
    } else if (body.status !== undefined) {
      data.status = body.status;
    }

    return await prisma.inventory.update({
      where: { id },
      data,
      include: { warehouse: true, category: true }
    });
  });

  delete = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    return await prisma.inventory.delete({
      where: { id }
    });
  });

  adjustStock = this.handleRequest(async (req: Request) => {
    const productId = this.getParam(req, 'id') || req.body.productId;
    const { warehouseId, type, quantity, reason, notes, referenceType, referenceId, date } = req.body;
    const userId = (req as any).user?.id || null;
    
    if (!productId) throw new Error('Product ID is required');

    return await prisma.$transaction(async (tx) => {
      const item = await tx.inventory.findUnique({ where: { id: productId } });
      if (!item) throw new Error('Product not found');

      const oldQty = item.currentStock;
      let newQty = oldQty;
      const numQty = Number(quantity) || 0;
      
      // IN, OUT, ADJUSTMENT, DAMAGED, RETURNED
      if (type === 'IN' || type === 'RETURNED') {
        newQty += Math.abs(numQty);
      } else if (type === 'OUT' || type === 'DAMAGED') {
        newQty -= Math.abs(numQty);
      } else if (type === 'ADJUSTMENT') {
        newQty = numQty;
      }

      if (newQty < 0) throw new Error('Stock cannot be negative');

      let status = 'In Stock';
      if (newQty === 0) status = 'Out of Stock';
      else if (newQty <= item.minimumStock) status = 'Low Stock';

      const updatedItem = await tx.inventory.update({
        where: { id: productId },
        data: { 
          currentStock: newQty,
          status
        }
      });

      if (type === 'ADJUSTMENT') {
        await tx.inventoryAdjustment.create({
          data: {
            productId,
            oldQty,
            newQty,
            difference: newQty - oldQty,
            reason: reason || notes || 'Manual Adjustment',
            notes,
            approvedBy: userId
          }
        });
      }

      await tx.stockMovement.create({
        data: {
          productId,
          type,
          quantity: Math.floor(type === 'ADJUSTMENT' ? (newQty - oldQty) : numQty),
          beforeStock: oldQty,
          afterStock: newQty,
          warehouseId: warehouseId || item.warehouseId,
          referenceType: referenceType || 'MANUAL',
          referenceId: referenceId,
          notes: notes || reason,
          cost: item.costPrice,
          createdBy: userId,
          date: (date && date !== "") ? new Date(date) : new Date()
        }
      });

      return updatedItem;
    });
  });

  movementHistory = this.handleRequest(async (req: Request) => {
    const { productId, type, warehouseId, startDate, endDate, limit } = req.query;
    
    const where: any = {};
    if (productId) where.productId = String(productId);
    if (type && type !== 'all') where.type = String(type);
    if (warehouseId && warehouseId !== 'all') where.warehouseId = String(warehouseId);
    
    if (startDate || endDate) {
        where.date = {};
        if (startDate) where.date.gte = new Date(String(startDate));
        if (endDate) where.date.lte = new Date(String(endDate));
    }

    return await prisma.stockMovement.findMany({
        where,
        orderBy: { date: 'desc' },
        take: limit ? parseInt(String(limit)) : 50,
        include: {
            product: { select: { name: true, sku: true, unit: true } },
            warehouse: { select: { name: true } },
            creator: { select: { firstName: true, lastName: true } }
        }
    });
  });

  warehouses = this.handleRequest(async () => {
    return await prisma.warehouse.findMany({
        include: { _count: { select: { products: true } } }
    });
  });

  categories = this.handleRequest(async (req: Request) => {
    const { search } = req.query;
    const where: any = {};
    if (search) {
      const searchStr = String(search);
      where.OR = [
        { name: { contains: searchStr, mode: 'insensitive' } },
        { slug: { contains: searchStr, mode: 'insensitive' } },
        { description: { contains: searchStr, mode: 'insensitive' } },
      ];
    }
    return await prisma.inventoryCategory.findMany({
        where,
        include: { _count: { select: { products: true } } },
        orderBy: { name: 'asc' }
    });
  });

  createCategory = this.handleRequest(async (req: Request) => {
    const { name, slug, description, status } = req.body || {};
    if (typeof name !== 'string' || !name.trim()) {
      throw { status: 400, message: 'Category name is required' };
    }
    const cleanName = name.trim();
    const cleanSlug = (typeof slug === 'string' && slug.trim())
      ? slug.trim()
      : cleanName.toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, '');
    return await prisma.inventoryCategory.create({
      data: {
        name: cleanName,
        slug: cleanSlug,
        description: typeof description === 'string' ? description.trim() : null,
        status: typeof status === 'string' && status.trim() ? status.trim() : 'Active',
      },
    });
  });

  updateCategory = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    const { name, slug, description, status } = req.body || {};
    const data: { name?: string; slug?: string; description?: string | null; status?: string } = {};
    if (typeof name === 'string' && name.trim()) data.name = name.trim();
    if (typeof slug === 'string' && slug.trim()) data.slug = slug.trim();
    if (description !== undefined) data.description = typeof description === 'string' ? description.trim() : null;
    if (typeof status === 'string' && status.trim()) data.status = status.trim();
    return await prisma.inventoryCategory.update({
      where: { id },
      data,
    });
  });

  deleteCategory = this.handleRequest(async (req: Request) => {
    const id = this.getParam(req, 'id');
    // Check if category has products
    const productsCount = await prisma.inventory.count({
        where: { categoryId: id }
    });
    if (productsCount > 0) {
        throw new Error('Cannot delete category with linked products');
    }
    return await prisma.inventoryCategory.delete({ where: { id } });
  });
}
