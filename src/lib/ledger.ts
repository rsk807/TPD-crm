
import { getStorageData } from "./safe-storage";

export type LedgerEntry = {
  id: string;
  date: string;
  type: "Bill Payment" | "Customer Payment" | "Expense" | "Manual Entry";
  description: string;
  party: string;
  reference: string;
  amount: number;
  source: string;
};

export function generateLedgerEntries(): LedgerEntry[] {
  const ledger: LedgerEntry[] = [];

  const getPartyString = (party: any): string => {
    if (!party) return "-";
    if (typeof party === "string") return party;
    if (typeof party === "object") {
      return party.name || party.vendorName || party.customerName || "-";
    }
    return String(party);
  };

  // ============================================
  // PURCHASE BILL PAYMENTS
  // ============================================
  const bills = getStorageData<any>("purchase_bills");
  (bills || []).forEach((bill: any) => {
    // Logic: Only paid bills contribute to the ledger
    if (bill.status === "paid" || bill.paymentStatus === "paid" || bill.status === "PAID") {
      ledger.push({
        id: `bill-${bill.id}`,
        date: bill.paymentDate || bill.date || new Date().toISOString(),
        type: "Bill Payment",
        description: `Vendor payment for Bill #${bill.billNumber || bill.reference || bill.id}`,
        party: getPartyString(bill.vendorName || bill.vendor),
        reference: bill.reference || bill.billNumber || "-",
        amount: -Math.abs(Number(bill.amount || bill.total || 0)),
        source: "purchase_bill",
      });
    }
  });

  // ============================================
  // SALES CUSTOMER PAYMENTS
  // ============================================
  const payments = getStorageData<any>("sales_payments");
  (payments || []).forEach((payment: any) => {
    ledger.push({
      id: `payment-${payment.id}`,
      date: payment.date || payment.paymentDate || new Date().toISOString(),
      type: "Customer Payment",
      description: `Customer payment for Invoice #${payment.invoiceNumber || payment.invoiceId || "-"}`,
      party: getPartyString(payment.customerName || payment.customer),
      reference: payment.reference || payment.transactionId || "-",
      amount: Math.abs(Number(payment.amount || 0)),
      source: "sales_payment",
    });
  });

  // ============================================
  // FINANCE EXPENSES
  // ============================================
  const expenses = getStorageData<any>("finance_expenses");
  (expenses || []).forEach((expense: any) => {
    if (expense.status === "Approved") {
      ledger.push({
        id: `expense-${expense.id}`,
        date: expense.expenseDate || expense.date || new Date().toISOString(),
        type: "Expense",
        description: expense.description || "Expense",
        party: getPartyString(expense.vendor),
        reference: expense.reference || "-",
        amount: -Math.abs(Number(expense.amount || 0)),
        source: "finance_expense",
      });
    }
  });

  // ============================================
  // SORT BY DATE DESC
  // ============================================
  return ledger.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}
