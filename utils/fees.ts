import type { FeeInstallment, FeeSummary } from '../services/portal/types';

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** The first unpaid installment, when the bill is split. */
export function nextInstallment(fees: FeeSummary | null): FeeInstallment | undefined {
  return fees?.installments?.find((i) => i.status === 'unpaid');
}

/** Past its due date (the late amount now applies). */
export function isOverdue(item: FeeInstallment): boolean {
  return item.status === 'unpaid' && !!item.dueDate && item.dueDate < todayIso();
}

export type FeeStatus =
  | { kind: 'unknown' }
  | { kind: 'pending' }
  | { kind: 'clear' }
  | { kind: 'due'; amount: number; currency: string; dueDate?: string; installment?: FeeInstallment; overdue: boolean };

/** What the student owes right now; Home, Profile and Fees all read it the same way. */
export function feeStatus(fees: FeeSummary | null): FeeStatus {
  if (!fees) return { kind: 'unknown' };
  if (fees.billStatus === 'pending') return { kind: 'pending' };
  const next = nextInstallment(fees);
  const amount = next ? next.amount : fees.outstanding;
  if (amount <= 0 || (fees.installments && !next) || fees.billStatus === 'paid') return { kind: 'clear' };
  const dueDate = next?.dueDate ?? fees.dueDate;
  // Past due, whether it's the next installment or a single full bill.
  return { kind: 'due', amount, currency: fees.currency, dueDate, installment: next, overdue: !!dueDate && dueDate < todayIso() };
}
