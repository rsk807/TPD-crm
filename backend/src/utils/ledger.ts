import { Prisma } from '@prisma/client';
import { roundMoney, toDecimal } from './calculations.js';

export interface LedgerCapableTx {
  ledgerEntry: {
    findFirst: (args?: any) => Promise<{ balance: Prisma.Decimal } | null>;
    create: (args: any) => Promise<any>;
  };
}

export interface RecordLedgerInput {
  date?: Date;
  description: string;
  type: 'income' | 'expense';
  amount: Prisma.Decimal | number | string;
  reference?: string | null;
}

/**
 * Records a general ledger entry atomically inside an existing Serializable transaction.
 * Computes the running balance using exact Decimal arithmetic ordered by posting sequence.
 */
export async function recordLedgerEntryTx(tx: LedgerCapableTx, input: RecordLedgerInput) {
  const amount = roundMoney(toDecimal(input.amount, 0));
  if (amount.lte(0)) {
    throw { status: 400, message: 'Ledger entry amount must be greater than zero' };
  }

  const lastEntry = await tx.ledgerEntry.findFirst({
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { balance: true },
  });

  const currentBalance = toDecimal(lastEntry?.balance ?? 0, 0);
  const zero = new Prisma.Decimal(0);

  const credit = input.type === 'income' ? amount : zero;
  const debit = input.type === 'expense' ? amount : zero;
  const newBalance = roundMoney(
    input.type === 'income' ? currentBalance.plus(credit) : currentBalance.minus(debit)
  );

  return await tx.ledgerEntry.create({
    data: {
      date: input.date || new Date(),
      description: input.description,
      type: input.type,
      debit,
      credit,
      balance: newBalance,
      reference: input.reference || null,
    },
  });
}
