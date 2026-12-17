import { describe, expect, test } from 'bun:test';
import { Prisma } from '@prisma/client';
import {
  assertNonNegativeDecimal,
  assertPositiveDecimal,
  calculateLineTotal,
  calculateTotals,
  decimalToNumber,
  roundMoney,
  toDecimal,
} from '../../backend/src/utils/calculations.js';
import {
  calculateLineTotal as calculateClientLineTotal,
  calculateProcurementTotals,
  formatCurrency,
} from '../../src/lib/procurement-calculations.js';

describe('Decimal financial calculations & rounding precision', () => {
  test('eliminates binary float drift across arithmetic and line items', () => {
    const d1 = toDecimal('0.1');
    const d2 = toDecimal('0.2');
    expect(d1.plus(d2).toFixed(2)).toBe('0.30');

    // Repeating decimal percentage: 19.99 * 15% = 2.9985 -> rounds HALF_UP to 3.00
    const line = calculateLineTotal({
      quantity: 1,
      unitPrice: '19.99',
      taxPercent: 15,
      discountType: 'Fixed',
      discountValue: 0,
    });
    expect(line.lineSubtotal.toFixed(2)).toBe('19.99');
    expect(line.taxAmount.toFixed(2)).toBe('3.00');
    expect(line.lineTotal.toFixed(2)).toBe('22.99');
  });

  test('clamps excessive fixed and percentage discounts so lines cannot go negative', () => {
    const overFixed = calculateLineTotal({
      quantity: 2,
      unitPrice: '25.00',
      discountType: 'Fixed',
      discountValue: 500,
    });
    expect(overFixed.discountAmount.toFixed(2)).toBe('50.00');
    expect(overFixed.lineTotal.toFixed(2)).toBe('0.00');

    const overPct = calculateLineTotal({
      quantity: 1,
      unitPrice: '100.00',
      discountType: 'Percentage',
      discountValue: 150,
    });
    expect(overPct.discountAmount.toFixed(2)).toBe('100.00');
    expect(overPct.lineTotal.toFixed(2)).toBe('0.00');
  });

  test('aggregates totals accurately with global percentage discount', () => {
    const result = calculateTotals(
      [
        { quantity: '3', unitPrice: '33.33', taxPercent: '18', discountType: 'Fixed', discountValue: '0' },
        { quantity: '2', unitPrice: '14.50', taxPercent: '10', discountType: 'Percentage', discountValue: '10' },
      ],
      'Percentage',
      '5'
    );

    expect(result.subtotal instanceof Prisma.Decimal).toBe(true);
    expect(result.totalAmount instanceof Prisma.Decimal).toBe(true);
    // Line1: subtotal 99.99, tax 18% of 99.99 = 17.9982 -> 18.00
    // Line2: subtotal 29.00, tax 10% of 29.00 = 2.90, disc 10% of 29.00 = 2.90
    // Combined subtotal = 128.99, totalTax = 20.90, lineDisc = 2.90
    // Global discount 5% of 128.99 = 6.4495 -> 6.45, totalDisc = 9.35, grandTotal = 140.54
    expect(result.subtotal.toFixed(2)).toBe('128.99');
    expect(result.taxAmount.toFixed(2)).toBe('20.90');
    expect(result.discountAmount.toFixed(2)).toBe('9.35');
    expect(result.totalAmount.toFixed(2)).toBe('140.54');
    expect(decimalToNumber(result.totalAmount)).toBe(140.54);
  });

  test('roundMoney rounds half-up consistently', () => {
    expect(roundMoney('10.005').toFixed(2)).toBe('10.01');
    expect(roundMoney('10.004').toFixed(2)).toBe('10.00');
  });

  test('assertPositiveDecimal and assertNonNegativeDecimal enforce strict bounds', () => {
    expect(assertPositiveDecimal('42.50', 'Payment').toFixed(2)).toBe('42.50');
    expect(() => assertPositiveDecimal(0, 'Payment')).toThrow();
    expect(() => assertPositiveDecimal(-5, 'Payment')).toThrow();
    expect(() => assertPositiveDecimal('not-a-number', 'Payment')).toThrow();
    expect(() => assertPositiveDecimal(Infinity, 'Payment')).toThrow();

    expect(assertNonNegativeDecimal(0, 'Balance').toFixed(2)).toBe('0.00');
    expect(() => assertNonNegativeDecimal('-0.01', 'Balance')).toThrow();
  });

  test('frontend procurement-calculations match backend Decimal HALF_UP rounding and string formatting', () => {
    const clientLine = calculateClientLineTotal({
      quantity: 1,
      unitPrice: 19.99,
      taxPercent: 15,
      discountType: 'Fixed',
      discountValue: 0,
    });
    expect(clientLine.lineSubtotal).toBe(19.99);
    expect(clientLine.taxAmount).toBe(3);
    expect(clientLine.lineTotal).toBe(22.99);

    const clientTotals = calculateProcurementTotals(
      [
        { quantity: 3, unitPrice: 33.33, taxPercent: 18, discountType: 'Fixed', discountValue: 0 },
        { quantity: 2, unitPrice: 14.5, taxPercent: 10, discountType: 'Percentage', discountValue: 10 },
      ],
      'Percentage',
      5
    );
    expect(clientTotals.subtotal).toBe(128.99);
    expect(clientTotals.taxAmount).toBe(20.9);
    expect(clientTotals.discountAmount).toBe(9.35);
    expect(clientTotals.totalAmount).toBe(140.54);

    expect(formatCurrency('1234.50')).toBe('$1,234.50');
    expect(formatCurrency(null)).toBe('$0.00');
  });
});
