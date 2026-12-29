import { Landmark } from 'lucide-react';
import { money, formatPercent } from '../../lib/finance';
import type { NetWorthSummary } from '../../types/smartLedger';
import { MoneyMetrics, moneyCardStyle } from '../common/MoneyMetrics';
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
    <div className="net-worth-headline" style={moneyCardStyle('assets')}>
      <div className="net-worth-heading"><span className="money-metric-icon"><Landmark size={20} aria-hidden="true" /></span><span>Tài sản ròng</span><InfoButton title="Tài sản ròng" content="Giá trị tài sản được tính vào tổng sau khi trừ nợ phải trả. Chế độ thận trọng loại trừ tài sản rủi ro cao và khoản bị ẩn." color="inherit" /></div>
      <div className="net-worth-amount" style={{ color: props.netWorthSummary.headlineNetWorth > 0 ? 'var(--status-success-text)' : props.netWorthSummary.headlineNetWorth < 0 ? 'var(--status-error-text)' : undefined }}>{props.showBalance ? <AmountText text={money(props.netWorthSummary.headlineNetWorth)} /> : '••••••'}</div>
      <div className="net-worth-meta"><span>{props.accountCount} tài khoản</span><span>{props.hideRiskyAssets ? 'Chế độ thận trọng' : 'Toàn bộ tài sản'}</span></div>
      <dl className="net-worth-breakdown">
        <div><dt>Số dư tiền</dt><dd>{mask(money(props.netWorthSummary.cashBalance))}</dd></div>
        <div><dt>Giá trị đầu tư</dt><dd>{mask(money(props.netWorthSummary.totalInvestmentValue))}</dd></div>
        <div><dt>Nợ phải trả</dt><dd>{mask(money(props.netWorthSummary.totalLiabilities))}</dd></div>
      </dl>
    </div>
    <MoneyMetrics className="overview-cash-metrics" items={[
      { label: 'Thu nhập', value: props.income, tone: 'income', change: props.incomeChange, detail: 'so với tháng trước' },
      { label: 'Chi tiêu', value: props.expense, tone: 'expense', change: props.expenseChange, detail: <><span className="metric-note">TB/ngày {mask(money(props.avgDailyExpense))}</span>{props.topExpenseCategoryName && <span className="metric-note">{props.topExpenseCategoryName}</span>}</> },
      { label: 'Dòng tiền ròng', value: props.netCashflow, tone: props.netCashflow >= 0 ? 'cashflow' : 'expense', detail: props.netCashflow >= 0 ? 'Thu nhập còn lại sau chi tiêu' : 'Chi tiêu vượt thu nhập' }
    ]} />
    <MoneyMetrics className="overview-support-metrics" compact items={[
      { label: 'Tiền tiết kiệm trong kỳ', value: props.totalSavings, tone: props.totalSavings >= 0 ? 'savings' : 'expense', progress: props.income > 0 ? props.savingsRate : undefined, progressLabel: 'Tỷ lệ tiết kiệm', detail: props.income > 0 ? 'Phần thu nhập còn lại trong kỳ' : 'Chưa có thu nhập trong kỳ' },
      { label: 'Ngân sách đã dùng', value: props.budgetSpent, tone: props.budgetUsagePct >= 100 ? 'expense' : 'budget', progress: props.budgetTotal > 0 ? props.budgetUsagePct : undefined, progressLabel: 'Mức sử dụng', detail: props.budgetTotal > 0 ? `Hạn mức ${mask(money(props.budgetTotal))} · Còn ${mask(money(props.budgetRemaining))}${props.overBudgetCount ? ' · ' + props.overBudgetCount + ' mục vượt mức' : ''}` : 'Chưa đặt ngân sách cho tháng này' },
      { label: 'Nợ còn phải trả', value: props.totalDebtOwed, tone: 'debt', detail: props.totalDebtOwed ? `Sắp đến hạn ${mask(money(props.upcomingDebtPayment))}${props.nextDueDebtDate ? ' · ' + new Intl.DateTimeFormat('vi-VN').format(new Date(props.nextDueDebtDate)) : ''}` : 'Không có khoản nợ đang mở' }
    ]} />
    <span className="sr-only">Tỷ lệ tiết kiệm {formatPercent(props.savingsRate)}</span>
  </section>;
}
