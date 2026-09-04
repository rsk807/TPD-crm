import { getStorageData } from "./safe-storage";

export function getStockReportData(warehouseId?: string) {
  const productsInput = getStorageData<any>("inventory_products") || [];
  const warehouses = getStorageData<any>("inventory_warehouses") || [];
  const categories = getStorageData<any>("inventory_categories") || [];

  // Normalize Products
  const normalizedProducts = productsInput.map((p: any) => ({
    id: p.id,
    name: p.name,
    sku: p.sku || "-",
    warehouse: p.warehouse || { id: p.warehouseId, name: "Main Warehouse" },
    warehouseId: p.warehouseId || (p.warehouse?.id),
    category: p.category || { id: p.categoryId, name: "Uncategorized" },
    stock: Number(p.currentStock ?? p.stock ?? p.quantity ?? 0),
    price: Number(p.costPrice ?? p.price ?? 0),
    minStock: Number(p.minimumStock ?? p.minStock ?? 5),
  }));

  // Filtering by warehouse
  const filteredProducts = warehouseId 
    ? normalizedProducts.filter(p => p.warehouseId === warehouseId)
    : normalizedProducts;

  // KPIs
  const totalValuation = filteredProducts.reduce((sum, p) => sum + (p.stock * p.price), 0);
  const totalSkuCount = filteredProducts.length;
  const lowStockCount = filteredProducts.filter(p => p.stock > 0 && p.stock <= p.minStock).length;
  const outOfStockCount = filteredProducts.filter(p => p.stock <= 0).length;

  // Warehouse Distribution
  const warehouseDistribution: Record<string, number> = {};
  normalizedProducts.forEach(p => {
    const wName = p.warehouse?.name || "Unknown Warehouse";
    warehouseDistribution[wName] = (warehouseDistribution[wName] || 0) + p.stock;
  });

  // Inventory Table Data
  const inventory = filteredProducts.map(p => ({
    ...p,
    valuation: p.stock * p.price,
    status: p.stock <= 0 ? "out_of_stock" : p.stock <= p.minStock ? "low_stock" : "in_stock"
  }));

  return {
    raw: {
      products: normalizedProducts,
      warehouses,
      categories
    },
    inventory,
    totalValuation,
    totalSkuCount,
    lowStockCount,
    outOfStockCount,
    warehouseDistribution
  };
}
