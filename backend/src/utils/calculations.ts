import { Prisma } from '@prisma/client';

/**
 * Centralized decimal-safe calculation logic for procurement, invoicing, and finance.
 * All money values use arbitrary-precision base-10 Prisma.Decimal arithmetic rounded HALF_UP to 2 decimals.
 */

export interface LineItem {
  quantity: number | string | Prisma.Decimal;
  unitPrice: number | string | Prisma.Decimal;
  taxPercent?: number | string | Prisma.Decimal;
  discountType?: 'Fixed' | 'Percentage';
  discountValue?: number | string | Prisma.Decimal;
}

export function toDecimal(value: unknown, fallback: number | string = 0): Prisma.Decimal {
  if (value === null || value === undefined || value === '') {
    return new Prisma.Decimal(fallback);
  }
  if (Prisma.Decimal.isDecimal(value)) {
    return value;
  }
  const str = String(value).trim();
  if (!str) return new Prisma.Decimal(fallback);
  try {
    const dec = new Prisma.Decimal(str);
    if (!dec.isFinite()) return new Prisma.Decimal(fallback);
    return dec;
  } catch {
    return new Prisma.Decimal(fallback);
  }
}

export function roundMoney(value: Prisma.Decimal | number | string): Prisma.Decimal {
  return toDecimal(value).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export function decimalToNumber(value: Prisma.Decimal | number | string | null | undefined): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (Prisma.Decimal.isDecimal(value)) return Number(value.toString());
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function assertPositiveDecimal(value: unknown, fieldName = 'Amount'): Prisma.Decimal {
  if (value === null || value === undefined || value === '') {
    throw { status: 400, message: `${fieldName} must be a positive number` };
  }
  const dec = toDecimal(value, -1);
  if (!dec.isFinite() || dec.lte(0)) {
    throw { status: 400, message: `${fieldName} must be a positive number` };
  }
  return roundMoney(dec);
}

export function assertNonNegativeDecimal(value: unknown, fieldName = 'Amount'): Prisma.Decimal {
  const dec = toDecimal(value, 0);
  if (dec.isNaN() || !dec.isFinite() || dec.lt(0)) {
    throw { status: 400, message: `${fieldName} must be non-negative` };
  }
  return roundMoney(dec);
}

export const calculateLineTotal = (item: LineItem) => {
  const quantity = toDecimal(item.quantity, 0);
  const unitPrice = toDecimal(item.unitPrice, 0);
  const taxPercent = toDecimal(item.taxPercent ?? 0, 0);
  const discountType = item.discountType || 'Fixed';
  const discountValue = toDecimal(item.discountValue ?? 0, 0);

  if (quantity.lt(0) || unitPrice.lt(0) || taxPercent.lt(0) || discountValue.lt(0)) {
    throw { status: 400, message: 'Line item quantities, prices, taxes, and discounts cannot be negative' };
  }

  const hundred = new Prisma.Decimal(100);
  const lineSubtotal = roundMoney(quantity.mul(unitPrice));

  const rawDiscount = discountType === 'Percentage'
    ? lineSubtotal.mul(discountValue).div(hundred)
    : discountValue;
  const discountAmount = roundMoney(Prisma.Decimal.min(rawDiscount, lineSubtotal));

  const taxAmount = roundMoney(lineSubtotal.mul(taxPercent).div(hundred));
  const rawTotal = lineSubtotal.plus(taxAmount).minus(discountAmount);
  const lineTotal = Prisma.Decimal.max(new Prisma.Decimal(0), roundMoney(rawTotal));

  return {
    lineSubtotal,
    taxAmount,
    discountAmount,
    lineTotal,
  };
};

export const calculateTotals = (
  items: LineItem[],
  globalDiscountType: 'Fixed' | 'Percentage' = 'Fixed',
  globalDiscountValue: number | string | Prisma.Decimal = 0
) => {
  let subtotal = new Prisma.Decimal(0);
  let totalTax = new Prisma.Decimal(0);
  let totalDiscount = new Prisma.Decimal(0);

  for (const item of items) {
    const result = calculateLineTotal(item);
    subtotal = subtotal.plus(result.lineSubtotal);
    totalTax = totalTax.plus(result.taxAmount);
    totalDiscount = totalDiscount.plus(result.discountAmount);
  }

  subtotal = roundMoney(subtotal);
  totalTax = roundMoney(totalTax);

  const gVal = toDecimal(globalDiscountValue, 0);
  if (gVal.lt(0)) {
    throw { status: 400, message: 'Discount value cannot be negative' };
  }
  const globalDiscountAmount = roundMoney(
    globalDiscountType === 'Percentage'
      ? subtotal.mul(gVal).div(new Prisma.Decimal(100))
      : gVal
  );

  const finalDiscount = roundMoney(totalDiscount.plus(globalDiscountAmount));
  const rawGrandTotal = subtotal.plus(totalTax).minus(finalDiscount);
  const grandTotal = Prisma.Decimal.max(new Prisma.Decimal(0), roundMoney(rawGrandTotal));

  return {
    subtotal,
    taxAmount: totalTax,
    discountAmount: finalDiscount,
    totalAmount: grandTotal,
  };
};
