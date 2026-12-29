import { Link } from 'react-router-dom';
import { Landmark } from 'lucide-react';
import { money, formatPercent } from '../../lib/finance';
import type { NetWorthSummary } from '../../types/smartLedger';
import { MoneyMetrics, moneyCardStyle } from '../common/MoneyMetrics';
import { InfoButton } from '../common/InfoButton';
import { AmountText } from '../common/AmountText';

interface FinancialOverviewCardsProps {
  netWorthSummary: NetWorthSummary;
  accountCount: number;
  receivablesBalance: number;
  income: number;
  incomeChange: number;
  previousIncome: number;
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
      <div className="net-worth-heading"><span className="money-metric-icon"><Landmark size={20} aria-hidden="true" /></span><span>Tài sản ròng</span><InfoButton title="Tài sản ròng" content="Số dư tiền + giá trị đầu tư + khoản cho vay cần thu − nợ phải trả. Chế độ thận trọng loại trừ tài sản rủi ro cao và khoản bị ẩn." color="inherit" /></div>
      <div className="net-worth-amount">{props.showBalance ? <AmountText text={money(props.netWorthSummary.headlineNetWorth)} /> : '••••••'}</div>
      <div className="net-worth-meta"><span>{props.accountCount} tài khoản</span><span>{props.hideRiskyAssets ? 'Chế độ thận trọng' : 'Toàn bộ tài sản'}</span></div>
      <dl className="net-worth-breakdown">
        <div><dt>Số dư tiền</dt><dd>{mask(money(props.netWorthSummary.cashBalance))}</dd></div>
        <div><dt>Giá trị đầu tư</dt><dd>{mask(money(props.netWorthSummary.totalInvestmentValue))}</dd></div>
        <div><dt>Cho vay cần thu</dt><dd>{mask(money(props.receivablesBalance))}</dd></div>
        <div><dt>Nợ phải trả</dt><dd>{mask(money(props.netWorthSummary.totalLiabilities))}</dd></div>
      </dl>
      <Link className="money-summary-link" to="/assets">Chi tiết tài sản <span aria-hidden="true">↗</span></Link>
    </div>
    <MoneyMetrics collapseDetailsOnMobile className="overview-cash-metrics" items={[
      { label: 'Thu nhập', value: props.income, tone: 'income', change: props.incomeChange, detail: 'so với tháng trước', rows: [{ label: 'Tháng trước', value: mask(money(props.previousIncome)) }], action: { label: 'Xem thu nhập', to: '/income' } },
      { label: 'Chi tiêu', value: props.expense, tone: 'expense', change: props.expenseChange, detail: 'so với tháng trước', rows: [{ label: 'Trung bình / ngày', value: mask(money(props.avgDailyExpense)) }, { label: 'Chi nhiều nhất', value: props.topExpenseCategoryName || 'Chưa có chi tiêu' }], action: { label: 'Xem giao dịch', to: '/transactions' } },
      { label: 'Dòng tiền ròng', value: props.netCashflow, tone: 'cashflow', valueDirection: props.netCashflow < 0 ? 'negative' : undefined, rows: [{ label: 'Thu trong kỳ', value: mask(money(props.income)) }, { label: 'Chi trong kỳ', value: mask(money(props.expense)) }], detail: props.netCashflow >= 0 ? 'Thu nhập còn lại sau chi tiêu' : 'Chi tiêu vượt thu nhập', action: { label: 'Xem báo cáo', to: '/reports' } }
    ]} />
    <MoneyMetrics collapseDetailsOnMobile className="overview-support-metrics" compact items={[
      { label: 'Tiền tiết kiệm trong kỳ', value: props.totalSavings, tone: 'savings', valueDirection: props.totalSavings < 0 ? 'negative' : undefined, progress: props.income > 0 ? props.savingsRate : undefined, progressLabel: 'Tỷ lệ tiết kiệm', detail: props.income > 0 ? 'Phần thu nhập còn lại trong kỳ' : 'Chưa có thu nhập để tính tỷ lệ', action: { label: 'Xem mục tiêu', to: '/savings' } },
      { label: 'Ngân sách đã dùng', value: props.budgetSpent, tone: props.budgetUsagePct >= 100 ? 'expense' : 'budget', progress: props.budgetTotal > 0 ? props.budgetUsagePct : undefined, progressLabel: 'Mức sử dụng', rows: props.budgetTotal > 0 ? [{ label: 'Hạn mức', value: mask(money(props.budgetTotal)) }, { label: props.budgetRemaining < 0 ? 'Vượt ngân sách' : 'Còn có thể chi', value: mask(money(Math.abs(props.budgetRemaining))) }] : undefined, detail: props.budgetTotal > 0 ? (props.overBudgetCount ? `${props.overBudgetCount} danh mục vượt ngân sách` : 'Các danh mục trong hạn mức') : 'Chưa đặt ngân sách cho tháng này', action: { label: 'Xem ngân sách', to: '/budgets' } },
      { label: 'Nợ còn phải trả', value: props.totalDebtOwed, tone: 'debt', rows: props.totalDebtOwed > 0 ? (props.nextDueDebtDate ? [{ label: 'Khoản có hạn gần nhất', value: mask(money(props.upcomingDebtPayment)) }, { label: 'Ngày đến hạn', value: new Intl.DateTimeFormat('vi-VN').format(new Date(props.nextDueDebtDate)) }] : [{ label: 'Lịch thanh toán', value: 'Chưa đặt ngày đến hạn' }]) : undefined, detail: props.totalDebtOwed ? 'Dư nợ của các khoản bạn đi vay' : 'Không có khoản nợ đang mở', action: { label: 'Xem sổ nợ', to: '/debts' } }
    ]} />
    <span className="sr-only">Tỷ lệ tiết kiệm {formatPercent(props.savingsRate)}</span>
  </section>;
}
