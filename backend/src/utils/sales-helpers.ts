import { Prisma } from '@prisma/client';
import { ScopedWhere } from './auth-helper.js';
import { assertNonNegativeDecimal, calculateTotals, LineItem } from './calculations.js';

export interface SalesLineItemInput {
  productId?: string | null;
  productName?: string | null;
  name?: string | null;
  description?: string | null;
  quantity?: number | string | Prisma.Decimal;
  unitPrice?: number | string | Prisma.Decimal;
  taxPercent?: number | string | Prisma.Decimal;
  discountType?: string;
  discountValue?: number | string | Prisma.Decimal;
  [key: string]: unknown;
}

export function parseSalesDate(value: unknown, fieldName: string): Date | undefined {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  const parsed = new Date(String(value));
  if (Number.isNaN(parsed.getTime())) {
    throw { status: 400, message: `Invalid ${fieldName}` };
  }
  return parsed;
}

export function assertScopedCustomerAccess(
  ownershipFilter: ScopedWhere,
  customerId: string,
  errorMessage: string
): void {
  if (ownershipFilter.customerId?.in && !ownershipFilter.customerId.in.includes(customerId)) {
    throw { status: 403, message: errorMessage };
  }
}

export function hasRecalculableLineItems(items: unknown): items is SalesLineItemInput[] {
  return (
    Array.isArray(items) &&
    items.length > 0 &&
    items.every(
      (item): item is SalesLineItemInput =>
        Boolean(item) && typeof item === 'object' && (item as SalesLineItemInput).unitPrice !== undefined
    )
  );
}

function toCalculationItems(items: SalesLineItemInput[]): LineItem[] {
  return items.map((item) => ({
    quantity: item.quantity ?? 1,
    unitPrice: item.unitPrice ?? 0,
    taxPercent: item.taxPercent ?? 0,
    discountType: item.discountType === 'Percentage' ? 'Percentage' : 'Fixed',
    discountValue: item.discountValue ?? 0,
  }));
}

export function resolveSalesCreateTotals(input: {
  items?: unknown;
  discountType?: unknown;
  discountValue?: unknown;
  subtotal?: unknown;
  discount?: unknown;
  taxAmount?: unknown;
  totalAmount?: unknown;
}) {
  const discountType: 'Fixed' | 'Percentage' =
    input.discountType === 'Percentage' ? 'Percentage' : 'Fixed';
  const discountValue = assertNonNegativeDecimal(input.discountValue ?? 0, 'Discount value');

  let subtotal = assertNonNegativeDecimal(input.subtotal ?? 0, 'Subtotal');
  let discount = assertNonNegativeDecimal(input.discount ?? 0, 'Discount');
  let taxAmount = assertNonNegativeDecimal(input.taxAmount ?? 0, 'Tax amount');
  let totalAmount = assertNonNegativeDecimal(input.totalAmount ?? 0, 'Total amount');

  if (hasRecalculableLineItems(input.items)) {
    const calc = calculateTotals(toCalculationItems(input.items), discountType, discountValue);
    subtotal = calc.subtotal;
    discount = calc.discountAmount;
    taxAmount = calc.taxAmount;
    totalAmount = calc.totalAmount;
  }

  return {
    discountType,
    discountValue,
    subtotal,
    discount,
    taxAmount,
    totalAmount,
  };
}

export function resolveSalesUpdateTotals(params: {
  body: {
    items?: unknown;
    discountType?: unknown;
    discountValue?: unknown;
    subtotal?: unknown;
    discount?: unknown;
    taxAmount?: unknown;
    totalAmount?: unknown;
  };
  existing: {
    items?: unknown;
    discountType?: string | null;
    discountValue?: unknown;
    subtotal?: unknown;
    discount?: unknown;
    taxAmount?: unknown;
    totalAmount?: unknown;
  };
}) {
  const { body, existing } = params;
  const effectiveDiscountType: 'Fixed' | 'Percentage' =
    (body.discountType !== undefined ? body.discountType : existing.discountType) === 'Percentage'
      ? 'Percentage'
      : 'Fixed';

  const effectiveDiscountValue = assertNonNegativeDecimal(
    body.discountValue !== undefined ? body.discountValue : existing.discountValue ?? 0,
    'Discount value'
  );

  const effectiveItems = body.items !== undefined ? body.items : existing.items;
  const pricingTouched =
    body.items !== undefined ||
    body.discountType !== undefined ||
    body.discountValue !== undefined;

  if (pricingTouched && hasRecalculableLineItems(effectiveItems)) {
    const calc = calculateTotals(
      toCalculationItems(effectiveItems),
      effectiveDiscountType,
      effectiveDiscountValue
    );
    return {
      discountType: effectiveDiscountType,
      discountValue: effectiveDiscountValue,
      subtotal: calc.subtotal,
      discount: calc.discountAmount,
      taxAmount: calc.taxAmount,
      totalAmount: calc.totalAmount,
      recalculated: true,
    };
  }

  return {
    discountType: body.discountType !== undefined ? effectiveDiscountType : undefined,
    discountValue: body.discountValue !== undefined ? effectiveDiscountValue : undefined,
    subtotal: body.subtotal !== undefined ? assertNonNegativeDecimal(body.subtotal, 'Subtotal') : undefined,
    discount: body.discount !== undefined ? assertNonNegativeDecimal(body.discount, 'Discount') : undefined,
    taxAmount: body.taxAmount !== undefined ? assertNonNegativeDecimal(body.taxAmount, 'Tax amount') : undefined,
    totalAmount: body.totalAmount !== undefined ? assertNonNegativeDecimal(body.totalAmount, 'Total amount') : undefined,
    recalculated: false,
  };
}
