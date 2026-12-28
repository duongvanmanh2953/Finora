import { Landmark } from 'lucide-react';
import { money, shortMoney, formatPercent } from '../../lib/finance';
import type { NetWorthSummary } from '../../types/smartLedger';
import { MoneyMetrics } from '../common/MoneyMetrics';
import { InfoButton } from '../common/InfoButton';
import { AmountText } from '../common/AmountText';

interface FinancialOverviewCardsProps {
  netWorthSummary: NetWorthSummary;
  accountCount: number;
  income: number;
  incomeChange: number;
  expense: number;
  expenseChange: number;
  avgDailyExpense: number;
  topExpenseCategoryName?: string;
  netCashflow: number;
  savingsRate: number;
  totalSavings: number;
  budgetTotal: number;
  budgetSpent: number;
  budgetRemaining: number;
  budgetUsagePct: number;
  overBudgetCount: number;
  totalDebtOwed: number;
  upcomingDebtPayment: number;
  nextDueDebtDate?: string;
  showBalance: boolean;
  hideRiskyAssets: boolean;
}


export function FinancialOverviewCards(props: FinancialOverviewCardsProps) {
  const mask = (value: string) => props.showBalance ? value : '••••••';
  return <section className="financial-overview" aria-label="Tổng hợp tài chính">
    <div className="net-worth-headline">
      <div className="net-worth-heading"><Landmark size={20} aria-hidden="true" /><span>Tổng tài sản & số dư</span><InfoButton title="Tổng tài sản và số dư" content="Giá trị tài sản ròng đang theo dõi, gồm số dư tài khoản và tài sản được tính vào tổng." color="inherit" /></div>
      <div className="net-worth-amount">{props.showBalance ? <AmountText text={money(props.netWorthSummary.headlineNetWorth)} /> : '••••••'}</div>
      <div className="net-worth-meta"><span>{props.accountCount} tài khoản</span><span>Tiền mặt {mask(shortMoney(props.netWorthSummary.cashBalance))}</span>{props.hideRiskyAssets && <span>Chế độ thận trọng</span>}</div>
    </div>
    <MoneyMetrics className="overview-cash-metrics" items={[
      { label: 'Thu nhập', value: props.income, tone: 'income', change: props.incomeChange, detail: 'so với tháng trước' },
      { label: 'Chi tiêu', value: props.expense, tone: 'expense', change: props.expenseChange, detail: `TB ${mask(shortMoney(props.avgDailyExpense))}/ngày${props.topExpenseCategoryName ? ' · ' + props.topExpenseCategoryName : ''}` },
      { label: 'Dòng tiền ròng', value: props.netCashflow, tone: props.netCashflow >= 0 ? 'cashflow' : 'expense', detail: props.netCashflow >= 0 ? 'Thu nhập còn lại sau chi tiêu' : 'Chi tiêu vượt thu nhập' }
    ]} />
    <MoneyMetrics className="overview-support-metrics" compact items={[
      { label: 'Tỷ lệ tiết kiệm', value: props.savingsRate, format: 'percent', tone: 'savings', detail: `Đã dành ${mask(shortMoney(props.totalSavings))}` },
      { label: 'Ngân sách đã dùng', value: props.budgetUsagePct, format: 'percent', tone: props.budgetUsagePct >= 100 ? 'expense' : 'budget', detail: `${mask(shortMoney(props.budgetSpent))} / ${mask(shortMoney(props.budgetTotal))} · Còn ${mask(shortMoney(props.budgetRemaining))}${props.overBudgetCount ? ' · ' + props.overBudgetCount + ' mục vượt mức' : ''}` },
      { label: 'Nợ còn phải trả', value: props.totalDebtOwed, tone: 'debt', detail: props.totalDebtOwed ? `Sắp đến hạn ${mask(shortMoney(props.upcomingDebtPayment))}${props.nextDueDebtDate ? ' · ' + new Intl.DateTimeFormat('vi-VN').format(new Date(props.nextDueDebtDate)) : ''}` : 'Không có khoản nợ đang mở' }
    ]} />
    <span className="sr-only">Tỷ lệ tiết kiệm {formatPercent(props.savingsRate)}</span>
  </section>;
}
