
export interface ProcurementItem {
  quantity: number;
  unitPrice: number;
  taxPercent: number;
  discountType: 'Fixed' | 'Percentage';
  discountValue: number;
}

export interface ProcurementTotals {
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
}

export interface LineTotalResult {
  lineSubtotal: number;
  taxAmount: number;
  discountAmount: number;
  lineTotal: number;
}

function roundMoneyClient(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const sign = value < 0 ? -1 : 1;
  const shifted = Math.round(Math.abs(value) * 100 + 1e-10);
  return (sign * shifted) / 100;
}

/**
 * Calculates totals for a single line item using 2-decimal half-up rounding
 */
export const calculateLineTotal = (item: ProcurementItem): LineTotalResult => {
  const quantity = Number(item.quantity) || 0;
  const unitPrice = Number(item.unitPrice) || 0;
  const taxPercent = Number(item.taxPercent) || 0;
  const discountValue = Number(item.discountValue) || 0;

  const lineSubtotal = roundMoneyClient(quantity * unitPrice);

  const rawDiscount =
    item.discountType === 'Percentage'
      ? (lineSubtotal * discountValue) / 100
      : discountValue;
  const discountAmount = roundMoneyClient(Math.min(rawDiscount, lineSubtotal));

  const taxAmount = roundMoneyClient((lineSubtotal * taxPercent) / 100);
  const lineTotal = Math.max(0, roundMoneyClient(lineSubtotal + taxAmount - discountAmount));

  return {
    lineSubtotal,
    taxAmount,
    discountAmount,
    lineTotal
  };
};

/**
 * Calculates summary totals for a list of items and an optional global discount
 */
export const calculateProcurementTotals = (
  items: ProcurementItem[], 
  globalDiscountType: 'Fixed' | 'Percentage' = 'Fixed',
  globalDiscountValue: number = 0
): ProcurementTotals => {
  let subtotal = 0;
  let taxAmount = 0;
  let lineDiscountAmount = 0;

  items.forEach(item => {
    const result = calculateLineTotal(item);
    subtotal = roundMoneyClient(subtotal + result.lineSubtotal);
    taxAmount = roundMoneyClient(taxAmount + result.taxAmount);
    lineDiscountAmount = roundMoneyClient(lineDiscountAmount + result.discountAmount);
  });

  const globalDiscountAmount = roundMoneyClient(
    globalDiscountType === 'Percentage'
      ? (subtotal * (Number(globalDiscountValue) || 0)) / 100
      : (Number(globalDiscountValue) || 0)
  );

  const totalDiscount = roundMoneyClient(lineDiscountAmount + globalDiscountAmount);
  const totalAmount = Math.max(0, roundMoneyClient(subtotal + taxAmount - totalDiscount));

  return {
    subtotal,
    taxAmount,
    discountAmount: totalDiscount,
    totalAmount
  };
};

/**
 * Utility to format currency with proper ERP precision (accepts number or serialized string)
 */
export const formatCurrency = (amount: number | string | null | undefined, currency: string = 'USD') => {
  const numeric = typeof amount === 'string' ? Number(amount) : (amount ?? 0);
  const safeValue = Number.isFinite(numeric) ? numeric : 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(safeValue);
};
