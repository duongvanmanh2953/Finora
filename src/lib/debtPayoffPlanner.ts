import type { Debt } from '../types';
import { debtRemaining } from './finance';

export type PayoffMethod = 'avalanche' | 'snowball';

export interface PayoffPlan {
  months: number;
  totalInterest: number;
  totalPaid: number;
  firstPaidOff?: string;
  finalPaidOff?: string;
  minimumRequired: number;
  schedule: Array<{ month: number; totalBalance: number; payment: number; interest: number }>;
  error?: 'no_debt' | 'below_minimum' | 'not_amortizing' | 'too_long';
}

/** Deterministic monthly estimate; actual lender accrual and fees can differ. */
export function calculateDebtPayoffPlan(
  debts: Debt[],
  monthlyBudget: number,
  method: PayoffMethod
): PayoffPlan {
  const balances = debts
    .filter(debt => debt.kind === 'owed')
    .map(debt => ({
      id: debt.id,
      name: debt.name,
      balance: debtRemaining(debt),
      rate: Math.max(0, debt.interestRate || 0),
      minimum: Math.max(0, debt.minimumPayment || 0)
    }))
    .filter(debt => debt.balance > 0);
  const minimumRequired = balances.reduce((sum, debt) => sum + debt.minimum, 0);
  const base = { months: 0, totalInterest: 0, totalPaid: 0, minimumRequired, schedule: [] as PayoffPlan['schedule'] };
  if (!balances.length) return { ...base, error: 'no_debt' };
  if (!Number.isFinite(monthlyBudget) || monthlyBudget <= 0 || monthlyBudget < minimumRequired) {
    return { ...base, error: 'below_minimum' };
  }

  let totalInterest = 0;
  let totalPaid = 0;
  let firstPaidOff: string | undefined;
  const schedule: PayoffPlan['schedule'] = [];
  for (let month = 1; month <= 600; month++) {
    const active = balances.filter(debt => debt.balance > 0);
    let monthInterest = 0;
    for (const debt of active) {
      const interest = Math.round(debt.balance * debt.rate / 100 / 12);
      debt.balance += interest;
      monthInterest += interest;
    }
    totalInterest += monthInterest;

    let remainingBudget = monthlyBudget;
    for (const debt of active) {
      const payment = Math.min(debt.balance, debt.minimum, remainingBudget);
      debt.balance -= payment;
      remainingBudget -= payment;
      totalPaid += payment;
    }
    const priority = balances.filter(debt => debt.balance > 0).sort((a, b) =>
      method === 'avalanche'
        ? b.rate - a.rate || a.balance - b.balance
        : a.balance - b.balance || b.rate - a.rate
    );
    for (const debt of priority) {
      if (remainingBudget <= 0) break;
      const payment = Math.min(debt.balance, remainingBudget);
      debt.balance -= payment;
      remainingBudget -= payment;
      totalPaid += payment;
      if (debt.balance === 0 && !firstPaidOff) firstPaidOff = debt.name;
    }

    const totalBalance = balances.reduce((sum, debt) => sum + debt.balance, 0);
    schedule.push({ month, totalBalance, payment: monthlyBudget - remainingBudget, interest: monthInterest });
    if (totalBalance <= 0) {
      return {
        months: month,
        totalInterest,
        totalPaid,
        firstPaidOff,
        finalPaidOff: schedule.length ? 'Hoàn tất toàn bộ khoản nợ' : undefined,
        minimumRequired,
        schedule
      };
    }
    if (schedule[month - 1].payment <= monthInterest) {
      return { ...base, totalInterest, totalPaid, schedule, error: 'not_amortizing' };
    }
  }
  return { ...base, totalInterest, totalPaid, schedule, error: 'too_long' };
}
