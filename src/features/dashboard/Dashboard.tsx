import { useMemo, useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  format,
  parseISO,
  subMonths,
  addMonths,
  startOfMonth,
  endOfMonth,
  subDays,
  differenceInCalendarDays
} from 'date-fns';
import {
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Calendar,
  Sparkles,
  Plus,
  Pin,
  Target,
  HandCoins,
  Briefcase,
  ChartPie,
  CalendarClock,
  TrendingUp,
  X
} from 'lucide-react';
import {
  Box,
  Card,
  Paper,
  Chip,
  Button,
  Typography,
  IconButton,
  Tooltip,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  FormControl,
  Select,
  MenuItem
} from '@mui/material';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  CartesianGrid,
  ReferenceLine,
  PieChart as RechartsPieChart,
  Pie,
  Cell
} from 'recharts';

import { useFinance } from '../../store';
import { formatVnDate } from '../../lib/dateUtils';
import {
  balance,
  budgetSpent,
  dateLabel,
  debtRemaining,
  formatPercent,
  goalSaved,
  inRange,
  money,
  monthKey,
  shortMoney,
  totals
} from '../../lib/finance';
import { calculateComprehensiveNetWorth } from '../../lib/investmentProjectionEngine';
import { getHiddenAssetIds } from '../../components/smartLedger/UnrecoveredAssetsTable';
import { Empty } from '../../components/ui';
import { MagicQuickBar } from '../../components/MagicQuickBar';
import { BankLogoBadge, CategoryAvatarBadge, FundLogoBadge } from '../../lib/brandBadges';
import { FinancialHealthGaugeCluster } from '../../components/gauges/FinancialHealthGaugeCluster';
import { FinancialOverviewCards } from '../../components/dashboard/FinancialOverviewCards';
import { FeatureDiscoveryCarousel } from '../../components/dashboard/FeatureDiscoveryCarousel';
import { OnboardingSetup } from '../../components/OnboardingSetup';
import { SmartCalendarView } from '../calendar/SmartCalendarView';
import { HelpButton } from '../../components/HelpButton';
import { FullscreenModal, FullscreenButton, FullscreenChartContent } from '../../components/ui/FullscreenModal';
import { HorizontalScrollBox } from '../../components/common/HorizontalScrollBox';
import { ChartPeriodFilter, type ChartPeriod } from '../../components/charts/ChartPeriodFilter';
import { readPinnedOverviewModules, togglePinModuleToOverview } from '../../lib/overviewWidgets';
import { AndroidPermissionsNotice } from '../../components/dashboard/AndroidPermissionsNotice';

type CashflowPeriod = ChartPeriod;
const EXPENSE_CHART_SHADES = ['#E34B43', '#3282D2', '#7554CF', '#08A0A4', '#20A35A', '#C56B16'];

export default function Dashboard() {
  const data = useFinance(s => s.data)!;
  const openPricing = useFinance(s => s.openPricing);
  const navigate = useNavigate();

  // Pinned Overview Modules state
  const [pinnedModules, setPinnedModules] = useState<string[]>(readPinnedOverviewModules);

  useEffect(() => {
    const handleSync = () => setPinnedModules(readPinnedOverviewModules());
    window.addEventListener('finora-overview-pinned-updated', handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener('finora-overview-pinned-updated', handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);


  // Month navigation state
  const [selectedMonthDate, setSelectedMonthDate] = useState<Date>(new Date());
  const currentMonthKey = monthKey(selectedMonthDate);

  // Overview Calendar widget state
  const [showOverviewCalendar, setShowOverviewCalendar] = useState<boolean>(true);

  // Privacy: Show or hide financial balances
  const [showMoreDashboard, setShowMoreDashboard] = useState(false);
  const showBalance = useFinance(s => s.balanceVisible);
  const setShowBalance = useFinance(s => s.setBalanceVisible);
  const mask = (val: string) => (showBalance ? val : '••••••••');

  // Cashflow chart period filter
  const [cashflowPeriod, setCashflowPeriod] = useState<CashflowPeriod>('30days');

  const [fullscreenCashflowOpen, setFullscreenCashflowOpen] = useState(false);
  const [fullscreenExpenseOpen, setFullscreenExpenseOpen] = useState(false);
  const [fullscreenTxOpen, setFullscreenTxOpen] = useState(false);

  // Month Navigation Handlers
  const handlePrevMonth = () => setSelectedMonthDate(prev => subMonths(prev, 1));
  const handleNextMonth = () => setSelectedMonthDate(prev => addMonths(prev, 1));
  const handleCurrentMonth = () => setSelectedMonthDate(new Date());

  const monthOptions = useMemo(() => {
    const list = [];
    const base = new Date();
    for (let i = -18; i <= 6; i++) {
      const d = addMonths(base, i);
      const val = format(d, 'yyyy-MM');
      const isCurrent = val === format(base, 'yyyy-MM');
      list.push({
        value: val,
        label: `Tháng ${format(d, 'MM/yyyy')}${isCurrent ? ' (Hiện tại)' : ''}`,
        date: d
      });
    }
    return list;
  }, []);

  const handleMonthSelect = (val: string) => {
    const [y, m] = val.split('-').map(Number);
    setSelectedMonthDate(new Date(y, m - 1, 1));
  };

  // Greeting based on time of day
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Chào buổi sáng!';
    if (hour < 18) return 'Chào buổi chiều!';
    return 'Chào buổi tối!';
  }, []);

  // Selected Month Range Bounds
  const monthBounds = useMemo(() => {
    const start = format(startOfMonth(selectedMonthDate), 'yyyy-MM-dd');
    const end = format(endOfMonth(selectedMonthDate), 'yyyy-MM-dd');
    return { from: start, to: end };
  }, [selectedMonthDate]);

  // Transactions in Selected Month
  const monthTransactions = useMemo(() => {
    return data.transactions.filter(t => inRange(t, monthBounds.from, monthBounds.to));
  }, [data.transactions, monthBounds]);

  const { income, expense } = totals(monthTransactions);
  const netSavings = income - expense;
  const savingsRate = income > 0 ? Math.round((netSavings / income) * 100) : 0;

  // Comparison with Previous Month
  const prevMonthDate = subMonths(selectedMonthDate, 1);
  const prevMonthBounds = {
    from: format(startOfMonth(prevMonthDate), 'yyyy-MM-dd'),
    to: format(endOfMonth(prevMonthDate), 'yyyy-MM-dd')
  };
  const prevMonthTransactions = data.transactions.filter(t =>
    inRange(t, prevMonthBounds.from, prevMonthBounds.to)
  );
  const prevTotals = totals(prevMonthTransactions);

  const incomeChange = prevTotals.income
    ? Math.round(((income - prevTotals.income) / prevTotals.income) * 100)
    : 0;
  const expenseChange = prevTotals.expense
    ? Math.round(((expense - prevTotals.expense) / prevTotals.expense) * 100)
    : 0;

  // Total Cash Assets across all active liquid accounts
  const liquidCashBalance = useMemo(() => {
    return data.accounts
      .filter(a => a.active && a.type !== 'credit_card')
      .reduce((sum, a) => sum + balance(a, data.transactions), 0);
  }, [data.accounts, data.transactions]);

  // Total Liabilities
  const totalLiabilities = useMemo(() => {
    const debtOwed = (data.debts || [])
      .filter(d => d.kind === 'owed')
      .reduce((sum, d) => sum + debtRemaining(d), 0);
    const ccDebt = (data.accounts || [])
      .filter(a => a.active && a.type === 'credit_card')
      .reduce((sum, a) => sum + Math.max(0, -balance(a, data.transactions)), 0);
    return debtOwed + ccDebt;
  }, [data.debts, data.accounts, data.transactions]);

  const nextOwedDebt = useMemo(() => (data.debts || [])
    .filter(debt => debt.kind === 'owed' && debtRemaining(debt) > 0 && Boolean(debt.dueDate))
    .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''))[0], [data.debts]);
  const receivablesBalance = useMemo(() => (data.debts || [])
    .filter(debt => debt.kind === 'lent')
    .reduce((sum, debt) => sum + debtRemaining(debt), 0), [data.debts]);

  // Comprehensive Net Worth (incorporating investment notes & safe mode & hidden assets sync)
  const netWorthSummary = useMemo(() => {
    const rawNotes = data.smartInvestmentNotes || [];
    const hiddenSet = new Set(getHiddenAssetIds());
    const notes = rawNotes.map(n => ({
      ...n,
      include_in_net_worth: hiddenSet.has(n.id) ? false : (n.include_in_net_worth !== false)
    }));
    return calculateComprehensiveNetWorth(
      liquidCashBalance,
      notes,
      totalLiabilities,
      Boolean(data.hideRiskyAssetsGlobal),
      data.investments || [],
      receivablesBalance
    );
  }, [liquidCashBalance, data.smartInvestmentNotes, totalLiabilities, data.hideRiskyAssetsGlobal, data.investments, receivablesBalance]);

  // Overall Monthly Budget Calculation
  const activeBudgets = useMemo(() => {
    return data.budgets.filter(b => b.month === currentMonthKey);
  }, [data.budgets, currentMonthKey]);

  const totalBudgetLimit = useMemo(() => {
    return activeBudgets.reduce((sum, b) => sum + b.limit, 0);
  }, [activeBudgets]);

  const totalBudgetSpent = useMemo(() => {
    return activeBudgets.reduce((sum, b) => sum + budgetSpent(b, data.transactions), 0);
  }, [activeBudgets, data.transactions]);

  const remainingBudget = Math.max(0, totalBudgetLimit - totalBudgetSpent);
  const budgetUsagePct = totalBudgetLimit > 0 ? Math.round((totalBudgetSpent / totalBudgetLimit) * 100) : 0;

  // Cashflow Trend Series based on selected cashflowPeriod
  const cashflowBounds = useMemo(() => {
    const now = new Date();
    const to = format(now, 'yyyy-MM-dd');
    let from: string;
    if (cashflowPeriod === '7days') from = format(subDays(now, 6), 'yyyy-MM-dd');
    else if (cashflowPeriod === '30days') from = format(subDays(now, 29), 'yyyy-MM-dd');
    else if (cashflowPeriod === '3months') from = format(startOfMonth(subMonths(now, 2)), 'yyyy-MM-dd');
    else if (cashflowPeriod === '6months') from = format(startOfMonth(subMonths(now, 5)), 'yyyy-MM-dd');
    else if (cashflowPeriod === '12months') from = format(startOfMonth(subMonths(now, 11)), 'yyyy-MM-dd');
    else if (cashflowPeriod === '3years') from = format(startOfMonth(subMonths(now, 35)), 'yyyy-MM-dd');
    else if (cashflowPeriod === '10years') from = format(new Date(now.getFullYear() - 9, 0, 1), 'yyyy-MM-dd');
    else from = format(subMonths(now, 12), 'yyyy-MM-dd');
    return { from, to };
  }, [cashflowPeriod, data.transactions]);

  const cashflowDataset = useMemo(() => {
    const days = differenceInCalendarDays(parseISO(cashflowBounds.to), parseISO(cashflowBounds.from)) + 1;
    const isDayAggregate = days <= 35;
    const isYearAggregate = days > 3650;

    const map = new Map<
      string,
      {
        key: string;
        date: string;
        displayDate: string;
        fullDate: string;
        income: number;
        expense: number;
        net: number;
      }
    >();
    const filteredTx = data.transactions.filter(t => inRange(t, cashflowBounds.from, cashflowBounds.to));

    for (const t of filteredTx) {
      if (t.type === 'transfer' || t.status !== 'completed') continue;
      const groupKey = isDayAggregate ? t.date : isYearAggregate ? t.date.slice(0, 4) : t.date.slice(0, 7);
      const display = isDayAggregate
        ? format(parseISO(t.date), 'dd/MM')
        : isYearAggregate ? t.date.slice(0, 4) : format(parseISO(t.date.slice(0, 7) + '-01'), 'MM/yyyy');
      const full = isDayAggregate
        ? formatVnDate(t.date)
        : isYearAggregate ? `Năm ${t.date.slice(0, 4)}` : `Tháng ${format(parseISO(t.date.slice(0, 7) + '-01'), 'MM/yyyy')}`;

      const row = map.get(groupKey) || {
        key: groupKey,
        date: groupKey,
        displayDate: display,
        fullDate: full,
        income: 0,
        expense: 0,
        net: 0
      };
      row[t.type] += t.amount;
      row.net = row.income - row.expense;
      map.set(groupKey, row);
    }
    const cursor = parseISO(isDayAggregate ? cashflowBounds.from : isYearAggregate ? `${cashflowBounds.from.slice(0, 4)}-01-01` : `${cashflowBounds.from.slice(0, 7)}-01`);
    const end = parseISO(isDayAggregate ? cashflowBounds.to : isYearAggregate ? `${cashflowBounds.to.slice(0, 4)}-01-01` : `${cashflowBounds.to.slice(0, 7)}-01`);
    const complete = [];
    while (cursor <= end) {
      const key = isDayAggregate ? format(cursor, 'yyyy-MM-dd') : isYearAggregate ? format(cursor, 'yyyy') : format(cursor, 'yyyy-MM');
      const row = map.get(key) || {
        key,
        date: key,
        displayDate: isDayAggregate ? format(cursor, 'dd/MM') : isYearAggregate ? format(cursor, 'yyyy') : format(cursor, 'MM/yyyy'),
        fullDate: isDayAggregate ? formatVnDate(cursor) : isYearAggregate ? `Năm ${format(cursor, 'yyyy')}` : `Tháng ${format(cursor, 'MM/yyyy')}`,
        income: 0,
        expense: 0,
        net: 0
      };
      complete.push(row);
      if (isDayAggregate) cursor.setDate(cursor.getDate() + 1);
      else if (isYearAggregate) cursor.setFullYear(cursor.getFullYear() + 1);
      else cursor.setMonth(cursor.getMonth() + 1);
    }
    return complete;
  }, [data.transactions, cashflowBounds]);

  // Deterministic Cashflow Insight
  const cashflowInsight = useMemo(() => {
    if (income > expense) {
      return `Tháng này bạn đang thặng dư ${mask(money(income - expense))} với tỷ lệ tiết kiệm đạt ${savingsRate}%.`;
    }
    if (expense > income) {
      return `Chi tiêu tháng này đang vượt thu nhập ${mask(money(expense - income))}. Hãy cân nhắc cắt giảm các nhóm không thiết yếu.`;
    }
    return `Thu nhập và chi tiêu của bạn đang cân bằng ở mức ${mask(money(income))}.`;
  }, [income, expense, savingsRate, showBalance]);

  // Expense Categories Distribution
  const expenseCategories = useMemo(() => {
    const list = data.categories
      .filter(c => c.type === 'expense')
      .map(c => {
        const spent = monthTransactions
          .filter(t => t.type === 'expense' && t.status === 'completed' && t.categoryId === c.id)
          .reduce((sum, t) => sum + t.amount, 0);
        return {
          id: c.id,
          name: c.name,
          value: spent,
          color: c.color,
          pct: expense > 0 ? Math.round((spent / expense) * 100) : 0
        };
      })
      .filter(c => c.value > 0)
      .sort((a, b) => b.value - a.value);

    return list;
  }, [data.categories, monthTransactions, expense]);

  const recentTransactions = useMemo(
    () => [...data.transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6),
    [data.transactions]
  );

  return (
    <Box sx={{ pb: 6, width: '100%', maxWidth: '100%', minWidth: 0, boxSizing: 'border-box' }}>
      <OnboardingSetup />
      <AndroidPermissionsNotice />
      {/* Phone home: one clear decision area, then only the most useful context. */}
      <Box sx={{ display: 'none', px: { xs: 0, sm: 1 }, pb: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2.25 }}>
          <Box>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>{greeting}</Typography>
            <Typography component="h1" sx={{ fontWeight: 600, fontSize: 23, letterSpacing: '-0.01em', lineHeight: 1.2 }}>Tổng quan</Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <IconButton aria-label="Tháng trước" onClick={handlePrevMonth} sx={{ width: 40, height: 40, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}><ChevronLeft size={18} /></IconButton>
            <Typography sx={{ minWidth: 76, textAlign: 'center', fontSize: 13, fontWeight: 600 }}>{format(selectedMonthDate, 'MM/yyyy')}</Typography>
            <IconButton aria-label="Tháng tiếp theo" onClick={handleNextMonth} sx={{ width: 40, height: 40, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}><ChevronRight size={18} /></IconButton>
            <IconButton aria-label={showBalance ? 'Ẩn số dư' : 'Hiện số dư'} onClick={() => setShowBalance(!showBalance)} sx={{ width: 40, height: 40, ml: 0.25, color: 'primary.main' }}>{showBalance ? <Eye size={18} /> : <EyeOff size={18} />}</IconButton>
          </Box>
        </Box>

        <Paper elevation={0} sx={{ p: 2.25, mb: 1.5, borderRadius: '8px', color: 'var(--text-primary)', background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
            <Box>
              <Typography sx={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>{totalBudgetLimit > 0 ? 'Ngân sách còn lại' : 'Ngân sách tháng này'}</Typography>
              <Typography sx={{ mt: 0.6, fontSize: { xs: 28, sm: 32 }, lineHeight: 1.15, fontWeight: 600, letterSpacing: '-0.045em', fontVariantNumeric: 'tabular-nums' }}>
                {mask(money(totalBudgetLimit > 0 ? remainingBudget : totalBudgetSpent))}
              </Typography>
            </Box>
            <Box sx={{ width: 38, height: 38, borderRadius: '8px', bgcolor: '#FFFFFFB8', display: 'grid', placeItems: 'center', color: 'var(--brand-primary)' }}><ChartPie size={19} /></Box>
          </Box>
          {totalBudgetLimit > 0 ? <>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 2.25, mb: 0.75 }}>
              <Typography sx={{ fontSize: 12, color: 'var(--text-secondary)' }}>Đã dùng {mask(money(totalBudgetSpent))}</Typography>
              <Typography sx={{ fontSize: 12, fontWeight: 600 }}>{budgetUsagePct}%</Typography>
            </Box>
            <LinearProgress variant="determinate" value={Math.min(100, budgetUsagePct)} sx={{ height: 7, borderRadius: 8, bgcolor: 'var(--brand-primary-soft)', '& .MuiLinearProgress-bar': { borderRadius: 8, bgcolor: budgetUsagePct >= 80 ? '#B54758' : 'var(--brand-primary)' } }} />
            <Typography sx={{ mt: 0.8, fontSize: 11, color: 'var(--text-secondary)' }}>Hạn mức {mask(money(totalBudgetLimit))}</Typography>
          </> : <Typography sx={{ mt: 1, fontSize: 12, color: 'var(--text-secondary)' }}>Tạo ngân sách để theo dõi giới hạn chi tiêu.</Typography>}
          <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
            <Button fullWidth variant="contained" onClick={() => navigate('/transactions?add=1')} startIcon={<Plus size={17} />} sx={{ minHeight: 46, borderRadius: '8px', textTransform: 'none', fontWeight: 600, boxShadow: 'none' }}>Ghi khoản chi</Button>
            {totalBudgetLimit === 0 && <Button onClick={() => navigate('/budgets')} sx={{ minHeight: 46, px: 2, borderRadius: '8px', textTransform: 'none', fontWeight: 600, bgcolor: '#FFFFFFB8' }}>Tạo ngân sách</Button>}
          </Box>
        </Paper>

        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25, mb: 2.5 }}>
          {[{ label: 'Thu nhập', value: income, color: 'var(--accent-income)', sign: '+' }, { label: 'Chi tiêu', value: expense, color: 'var(--accent-expense)', sign: '−' }].map(item => (
            <Paper key={item.label} variant="outlined" sx={{ p: 1.75, borderRadius: '8px', borderColor: 'divider', boxShadow: 'none' }}>
              <Typography sx={{ color: 'text.secondary', fontSize: 12, fontWeight: 600 }}>{item.label}</Typography>
              <Typography sx={{ mt: 0.55, fontSize: 17, fontWeight: 600, letterSpacing: '-0.025em', color: item.color, fontVariantNumeric: 'tabular-nums' }}>{item.sign}{mask(money(item.value))}</Typography>
            </Paper>
          ))}
        </Box>

        {expenseCategories.length > 0 && <Box sx={{ mb: 2.5 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
            <Typography sx={{ fontWeight: 600, fontSize: 16 }}>Chi nhiều nhất</Typography>
            <Button size="small" onClick={() => navigate('/transactions')} endIcon={<ArrowRight size={14} />} sx={{ textTransform: 'none', fontWeight: 600 }}>Phân tích</Button>
          </Box>
          <Paper variant="outlined" sx={{ px: 1.75, borderRadius: '8px', borderColor: 'divider', boxShadow: 'none' }}>
            {expenseCategories.slice(0, 3).map((cat, index) => <Box key={cat.id} sx={{ py: 1.35, borderBottom: index < Math.min(3, expenseCategories.length) - 1 ? '1px solid' : 'none', borderColor: 'divider' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, mb: 0.75 }}>
                <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{cat.name}</Typography>
                <Typography sx={{ fontSize: 12, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{mask(money(cat.value))}</Typography>
              </Box>
              <LinearProgress variant="determinate" value={Math.min(100, cat.pct)} sx={{ height: 5, borderRadius: 6, bgcolor: 'var(--brand-primary-soft)', '& .MuiLinearProgress-bar': { bgcolor: index === 0 ? 'var(--brand-primary)' : '#2466A5', borderRadius: 6 } }} />
            </Box>)}
          </Paper>
        </Box>}

        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
            <Typography sx={{ fontWeight: 600, fontSize: 16 }}>Giao dịch gần đây</Typography>
            <Button size="small" onClick={() => navigate('/transactions')} endIcon={<ArrowRight size={14} />} sx={{ textTransform: 'none', fontWeight: 600 }}>Tất cả</Button>
          </Box>
          <Paper variant="outlined" sx={{ px: 1.5, borderRadius: '8px', borderColor: 'divider', boxShadow: 'none' }}>
            {recentTransactions.length === 0 ? <Box sx={{ py: 2.5, textAlign: 'center' }}><Typography sx={{ color: 'text.secondary', fontSize: 13 }}>Chưa có giao dịch nào.</Typography><Button size="small" onClick={() => navigate('/transactions?add=1')} sx={{ mt: 0.5, textTransform: 'none' }}>Ghi giao dịch đầu tiên</Button></Box> : recentTransactions.slice(0, 4).map((t, index) => {
              const cat = data.categories.find(c => c.id === t.categoryId);
              return <Box key={t.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, py: 1.3, borderBottom: index < Math.min(4, recentTransactions.length) - 1 ? '1px solid' : 'none', borderColor: 'divider' }}>
                <CategoryAvatarBadge categoryId={t.categoryId} categoryName={cat?.name} txType={t.type} />
                <Box sx={{ flex: 1, minWidth: 0 }}><Typography noWrap sx={{ fontSize: 13, fontWeight: 600 }}>{t.name}</Typography><Typography sx={{ fontSize: 11, color: 'text.secondary' }}>{cat?.name || 'Khác'} · {dateLabel(t.date)}</Typography></Box>
                <Typography sx={{ whiteSpace: 'nowrap', fontSize: 13, fontWeight: 600, color: t.type === 'income' ? 'var(--accent-income)' : t.type === 'transfer' ? 'text.secondary' : 'text.primary', fontVariantNumeric: 'tabular-nums' }}>{t.type === 'income' ? '+' : t.type === 'transfer' ? '↔ ' : '−'}{mask(money(t.amount))}</Typography>
              </Box>;
            })}
          </Paper>
        </Box>
      </Box>

      <Box sx={{ display: 'none', pb: 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, gap: 3 }}>
          <Box>
            <Typography variant="caption" sx={{ color: 'primary.main', fontWeight: 600, letterSpacing: '0.04em' }}>{greeting}</Typography>
            <Typography component="h1" sx={{ mt: 0.25, fontWeight: 600, fontSize: 28, letterSpacing: '-0.01em', lineHeight: 1.2 }}>Tổng quan tài chính</Typography>
            <Typography sx={{ mt: 0.5, color: 'text.secondary', fontSize: 14 }}>Thu, chi và ngân sách trong một màn hình dễ theo dõi.</Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <IconButton aria-label="Tháng trước" onClick={handlePrevMonth} sx={{ width: 40, height: 40, border: '1px solid', borderColor: 'divider', borderRadius: '8px', bgcolor: 'background.paper' }}><ChevronLeft size={17} /></IconButton>
            <FormControl size="small" sx={{ minWidth: 150 }}>
              <Select value={monthKey(selectedMonthDate)} onChange={e => handleMonthSelect(e.target.value)} sx={{ height: 40, borderRadius: '8px', fontWeight: 600, fontSize: 13 }}>
                {monthOptions.map(opt => <MenuItem key={opt.value} value={opt.value} sx={{ fontSize: 13 }}>{opt.label}</MenuItem>)}
              </Select>
            </FormControl>
            <IconButton aria-label="Tháng tiếp theo" onClick={handleNextMonth} sx={{ width: 40, height: 40, border: '1px solid', borderColor: 'divider', borderRadius: '8px', bgcolor: 'background.paper' }}><ChevronRight size={17} /></IconButton>
            <Tooltip title={showBalance ? 'Ẩn số dư' : 'Hiện số dư'}><IconButton aria-label={showBalance ? 'Ẩn số dư' : 'Hiện số dư'} onClick={() => setShowBalance(!showBalance)} sx={{ width: 40, height: 40, border: '1px solid', borderColor: 'divider', borderRadius: '8px', color: 'primary.main', bgcolor: 'background.paper' }}>{showBalance ? <Eye size={17} /> : <EyeOff size={17} />}</IconButton></Tooltip>
          </Box>
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: '1.35fr 0.85fr', gap: 2, mb: 2 }}>
          <Paper elevation={0} sx={{ p: 2.5, borderRadius: '8px', bgcolor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2 }}>
              <Box>
                <Typography sx={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>{totalBudgetLimit ? 'Ngân sách còn lại' : 'Ngân sách tháng này'}</Typography>
                <Typography sx={{ mt: 0.5, fontSize: 34, lineHeight: 1.2, fontWeight: 600, letterSpacing: '-0.045em', color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>{mask(money(totalBudgetLimit ? remainingBudget : totalBudgetSpent))}</Typography>
              </Box>
              <Button variant="contained" onClick={() => navigate('/transactions?add=1')} startIcon={<Plus size={16} />} sx={{ minHeight: 42, borderRadius: '8px', textTransform: 'none', fontWeight: 600, boxShadow: 'none' }}>Ghi khoản chi</Button>
            </Box>
            {totalBudgetLimit ? <>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 2.25, mb: 0.75 }}>
                <Typography sx={{ fontSize: 12, color: 'var(--text-secondary)' }}>Đã dùng {mask(money(totalBudgetSpent))} / {mask(money(totalBudgetLimit))}</Typography>
                <Typography sx={{ fontSize: 12, fontWeight: 600, color: budgetUsagePct >= 100 ? 'var(--accent-expense)' : 'var(--brand-primary)' }}>{budgetUsagePct}%</Typography>
              </Box>
              <LinearProgress variant="determinate" value={Math.min(100, budgetUsagePct)} sx={{ height: 7, borderRadius: 8, bgcolor: '#DCE8EC', '& .MuiLinearProgress-bar': { bgcolor: budgetUsagePct >= 100 ? 'var(--accent-expense)' : 'var(--brand-primary)', borderRadius: 8 } }} />
            </> : <Box sx={{ mt: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography sx={{ color: 'var(--text-secondary)', fontSize: 13 }}>Tạo ngân sách để theo dõi giới hạn chi hàng tháng.</Typography>
              <Button onClick={() => navigate('/budgets')} sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 600 }}>Tạo ngân sách</Button>
            </Box>}
          </Paper>

          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: '8px', borderColor: 'divider', boxShadow: 'none', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <Typography sx={{ fontSize: 13, fontWeight: 600, color: 'text.secondary' }}>Tổng tài sản ròng</Typography>
            <Typography sx={{ mt: 1, fontWeight: 600, fontSize: 27, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums' }}>{mask(money(netWorthSummary.headlineNetWorth))}</Typography>
            <Box sx={{ mt: 1.75, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
              <Typography sx={{ color: 'text.secondary', fontSize: 12 }}>{data.accounts.filter(a => a.active).length} tài khoản đang hoạt động</Typography>
              <Button size="small" onClick={() => navigate('/accounts')} endIcon={<ArrowRight size={14} />} sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 600 }}>Tài khoản</Button>
            </Box>
          </Paper>
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2, mb: 2.5 }}>
          {[
            { label: 'Thu nhập', value: income, hint: incomeChange ? `${incomeChange > 0 ? '+' : ''}${incomeChange}% so với tháng trước` : 'Tổng khoản thu đã ghi nhận', color: 'var(--accent-income)' },
            { label: 'Chi tiêu', value: expense, hint: expenseChange ? `${expenseChange > 0 ? '+' : ''}${expenseChange}% so với tháng trước` : 'Tổng khoản chi đã ghi nhận', color: 'var(--accent-expense)' },
            { label: 'Chênh lệch thu – chi', value: netSavings, hint: savingsRate ? `Tỷ lệ tiết kiệm ${savingsRate}%` : 'Thu nhập trừ chi tiêu', color: netSavings >= 0 ? 'var(--accent-income)' : 'var(--accent-expense)' }
          ].map(item => <Paper key={item.label} variant="outlined" sx={{ p: 2, borderRadius: '8px', borderColor: 'divider', boxShadow: 'none' }}>
            <Typography sx={{ color: 'text.secondary', fontSize: 12, fontWeight: 600 }}>{item.label}</Typography>
            <Typography sx={{ mt: 0.5, color: item.color, fontSize: 22, fontWeight: 600, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums' }}>{mask(money(item.value))}</Typography>
            <Typography sx={{ mt: 0.5, color: 'text.secondary', fontSize: 11.5 }}>{item.hint}</Typography>
          </Paper>)}
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: '0.9fr 1.1fr', gap: 2 }}>
          <Paper variant="outlined" sx={{ p: 2.25, borderRadius: '8px', borderColor: 'divider', boxShadow: 'none' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.25 }}>
              <Typography sx={{ fontSize: 16, fontWeight: 600 }}>Nhóm chi tiêu</Typography>
              <Button size="small" onClick={() => navigate('/reports')} endIcon={<ArrowRight size={14} />} sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 600 }}>Báo cáo</Button>
            </Box>
            {expenseCategories.length ? expenseCategories.slice(0, 4).map((cat, index) => <Box key={cat.id} sx={{ py: 1.05, borderBottom: index < Math.min(4, expenseCategories.length) - 1 ? '1px solid' : 'none', borderColor: 'divider' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, mb: 0.65 }}>
                <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{cat.name}</Typography>
                <Typography sx={{ fontSize: 12, fontWeight: 600 }}>{mask(money(cat.value))}</Typography>
              </Box>
              <LinearProgress variant="determinate" value={Math.min(100, cat.pct)} sx={{ height: 5, borderRadius: 8, bgcolor: 'var(--brand-primary-soft)', '& .MuiLinearProgress-bar': { bgcolor: index === 0 ? 'var(--brand-primary)' : '#2466A5', borderRadius: 8 } }} />
            </Box>) : <Typography sx={{ py: 2.5, color: 'text.secondary', fontSize: 13 }}>Chưa có khoản chi trong tháng này.</Typography>}
          </Paper>

          <Paper variant="outlined" sx={{ p: 2.25, borderRadius: '8px', borderColor: 'divider', boxShadow: 'none' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.25 }}>
              <Typography sx={{ fontSize: 16, fontWeight: 600 }}>Giao dịch gần đây</Typography>
              <Button size="small" onClick={() => navigate('/transactions')} endIcon={<ArrowRight size={14} />} sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 600 }}>Tất cả</Button>
            </Box>
            {recentTransactions.slice(0, 5).length ? recentTransactions.slice(0, 5).map((t, index) => {
              const cat = data.categories.find(c => c.id === t.categoryId);
              return <Box key={t.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, py: 1.05, borderBottom: index < Math.min(5, recentTransactions.length) - 1 ? '1px solid' : 'none', borderColor: 'divider' }}>
                <CategoryAvatarBadge categoryId={t.categoryId} categoryName={cat?.name} txType={t.type} />
                <Box sx={{ flex: 1, minWidth: 0 }}><Typography noWrap sx={{ fontSize: 13, fontWeight: 600 }}>{t.name}</Typography><Typography sx={{ fontSize: 11, color: 'text.secondary' }}>{cat?.name || 'Khác'} · {dateLabel(t.date)}</Typography></Box>
                <Typography sx={{ whiteSpace: 'nowrap', fontSize: 13, fontWeight: 600, color: t.type === 'income' ? 'var(--accent-income)' : t.type === 'transfer' ? 'text.secondary' : 'text.primary', fontVariantNumeric: 'tabular-nums' }}>{t.type === 'income' ? '+' : t.type === 'transfer' ? '↔ ' : '−'}{mask(money(t.amount))}</Typography>
              </Box>;
            }) : <Typography sx={{ py: 2.5, color: 'text.secondary', fontSize: 13 }}>Chưa có giao dịch nào.</Typography>}
          </Paper>
        </Box>
      </Box>

      <Box sx={{ display: 'block' }}>
      {/* 5.1. PAGE HEADER (Compact, Executive Fintech Header) */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', md: 'center' },
          gap: { xs: 1.25, md: 2 },
          mb: 3
        }}
      >
        <Box>
          <Typography
            variant="caption"
            sx={{
              fontWeight: 600,
              fontSize: 11.5,
              letterSpacing: '0.04em',
              color: 'var(--brand-primary)',
              textTransform: 'none'
            }}
          >
            {greeting}
          </Typography>
          <Typography
            variant="h4"
            component="h1"
            sx={{
              fontWeight: 600,
              fontSize: { xs: 18, sm: 24, md: 28 },
              letterSpacing: '-0.03em',
              color: 'text.primary',
              mt: 0.25,
              lineHeight: 1.2
            }}
          >
            Tổng quan tài chính
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: { xs: 12, sm: 13 }, mt: 0.25 }}>
            Theo dõi và kiểm soát dòng tiền của bạn.
          </Typography>
        </Box>

        {/* Right Controls: Month Selector, Visibility, Thêm giao dịch */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: { xs: 0.5, sm: 1.25 },
            flexWrap: 'nowrap',
            width: { xs: '100%', md: 'auto' },
            minWidth: 0,
            justifyContent: { xs: 'space-between', sm: 'flex-end' }
          }}
        >
          {/* Month Selector Pill with MUI Select */}
          <Paper
            variant="outlined"
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              borderRadius: '12px',
              p: 0.25,
              bgcolor: 'background.paper',
              gap: 0.25,
              flex: { xs: '1 1 auto', md: '0 0 auto' },
              minWidth: 0
            }}
          >
            <Tooltip title="Về tháng hiện tại">
              <IconButton size="small" onClick={handleCurrentMonth} sx={{ p: 0.5, color: 'var(--brand-primary)' }}>
                <Calendar size={15} />
              </IconButton>
            </Tooltip>

            <Tooltip title="Tháng trước">
              <IconButton size="small" onClick={handlePrevMonth} sx={{ p: 0.5 }}>
                <ChevronLeft size={16} />
              </IconButton>
            </Tooltip>

            <FormControl size="small" variant="standard" sx={{ minWidth: { xs: 125, sm: 155 }, mx: 0.5 }}>
              <Select
                value={monthKey(selectedMonthDate)}
                onChange={e => handleMonthSelect(e.target.value)}
                disableUnderline
                sx={{
                  fontSize: { xs: 12, sm: 12.5 },
                  fontWeight: 600,
                  color: 'text.primary',
                  '& .MuiSelect-select': {
                    py: 0.25,
                    px: 0.5,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 0.5
                  }
                }}
              >
                {monthOptions.map(opt => (
                  <MenuItem key={opt.value} value={opt.value} sx={{ fontSize: 12.5, fontWeight: opt.value === monthKey(new Date()) ? 600 : 500 }}>
                    {opt.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <Tooltip title="Tháng tiếp theo">
              <IconButton size="small" onClick={handleNextMonth} sx={{ p: 0.5 }}>
                <ChevronRight size={16} />
              </IconButton>
            </Tooltip>
          </Paper>

          {/* Visibility Eye Button */}
          <Tooltip title={showBalance ? 'Ẩn số dư tài chính' : 'Hiện số dư tài chính'}>
            <IconButton
              size="small"
              aria-label={showBalance ? 'Ẩn số tiền' : 'Hiện số tiền'}
              aria-pressed={showBalance}
              onClick={() => setShowBalance(!showBalance)}
              sx={{
                width: 38,
                height: 38,
                borderRadius: '8px',
                border: '1px solid var(--border-subtle)',
                bgcolor: 'background.paper'
              }}
            >
              {showBalance ? <Eye size={17} /> : <EyeOff size={17} />}
            </IconButton>
          </Tooltip>

          {/* Guided Tour Help Button */}
          <HelpButton pageKey="dashboard" />
        </Box>
      </Box>

      {/* 5.1. HABIT LOOP - MAGIC QUICK-BAR (NHẬP NHANH CHI TIÊU ĐƯỢC ĐƯA LÊN ĐẦU TRANG CHO USER TIẾP CẬN) */}
      <Box id="tour-quick-bar" sx={{ width: '100%', maxWidth: '100%', minWidth: 0, mb: 3 }}>
        <MagicQuickBar onOpenPricing={openPricing} />
      </Box>

      {/* 5.2. MAIN FINANCIAL SUMMARY (7 Key Financial Overview Cards) */}
      <Box id="tour-net-worth-card">
        <FinancialOverviewCards
          netWorthSummary={netWorthSummary}
          accountCount={data.accounts.length}
          income={income}
          incomeChange={incomeChange}
          expense={expense}
          expenseChange={expenseChange}
          avgDailyExpense={Math.round(expense / Math.max(1, new Date().getDate()))}
          topExpenseCategoryName={expenseCategories[0]?.name}
          netCashflow={income - expense}
          savingsRate={savingsRate}
          totalSavings={netSavings}
          budgetTotal={totalBudgetLimit}
          budgetSpent={totalBudgetSpent}
          budgetRemaining={remainingBudget}
          budgetUsagePct={budgetUsagePct}
          overBudgetCount={activeBudgets.filter(b => budgetSpent(b, data.transactions) > b.limit).length}
          totalDebtOwed={(data.debts || []).filter(d => d.kind === 'owed').reduce((s, d) => s + debtRemaining(d), 0)}
          upcomingDebtPayment={nextOwedDebt ? debtRemaining(nextOwedDebt) : 0}
          nextDueDebtDate={nextOwedDebt?.dueDate}
          showBalance={showBalance}
          hideRiskyAssets={Boolean(data.hideRiskyAssetsGlobal)}
        />
      </Box>

      <FeatureDiscoveryCarousel />

      <Box sx={{ display: { xs: 'flex', md: 'none' }, justifyContent: 'center', mb: 2 }}>
        <Button
          variant="outlined"
          aria-label={showMoreDashboard ? 'Thu gọn phân tích, lịch và giao dịch' : 'Mở phân tích, lịch và giao dịch'}
          aria-expanded={showMoreDashboard}
          onClick={() => setShowMoreDashboard(value => !value)}
          sx={{ minHeight: 44, borderRadius: '12px', px: 2, fontWeight: 600 }}
        >
          {showMoreDashboard ? 'Thu gọn phân tích' : 'Mở phân tích, lịch và giao dịch'}
        </Button>
      </Box>
      <Box sx={{ display: { xs: showMoreDashboard ? 'block' : 'none', md: 'block' } }}>
      {/* 5.3. FINANCIAL HEALTH SPEEDOMETER GAUGES CLUSTER */}
      <Box id="tour-gauges-cluster" sx={{ mb: 3 }}>
        <FinancialHealthGaugeCluster showBalance={showBalance} />
      </Box>

      {/* 5.4. PINNED OVERVIEW MODULES (TRUY CẬP & THÊM NHANH) */}
      {pinnedModules.length > 0 && (
        <Paper
          variant="outlined"
          sx={{
            p: 2.5,
            mb: 3,
            borderRadius: '8px',
            bgcolor: 'background.paper',
            borderColor: 'primary.main',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2, flexWrap: 'wrap', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
              <Pin size={18} color="var(--brand-primary, #355E52)" />
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: 15 }}>
                  Mục Đã Thêm Vào Tổng Quan (Truy cập & Thêm nhanh)
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12 }}>
                  Các phần bạn đã ghim từ trang chức năng khác để theo dõi tiến độ và thêm nhanh tại trang chủ
                </Typography>
              </Box>
            </Box>
            <Chip
              label={`${pinnedModules.length} mục đã ghim`}
              size="small"
              color="primary"
              variant="outlined"
              sx={{ fontWeight: 600, fontSize: '0.72rem' }}
            />
          </Box>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' },
              gap: 2
            }}
          >
            {pinnedModules.includes('assets') && (
              <Card variant="outlined" sx={{ p: 2, borderRadius: '8px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <TrendingUp size={16} color="var(--brand-primary)" />
                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Tài sản & Đầu tư</Typography>
                  </Box>
                  <IconButton size="small" onClick={() => togglePinModuleToOverview('assets')} title="Bỏ khỏi tổng quan">
                    <X size={14} />
                  </IconButton>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>Tổng vốn đầu tư:</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 600, color: 'text.primary' }}>
                    {mask(money((data.investments || []).reduce((s, a) => s + (a.totalCostBasis || 0), 0)))}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.25 }}>
                    {(data.investments || []).length} tài sản · {(data.smartInvestmentNotes || []).length} ghi chú vốn
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 1, borderTop: '1px solid var(--border-subtle)' }}>
                  <Button size="small" variant="contained" startIcon={<Plus size={14} />} onClick={() => navigate('/assets')} sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.75rem', borderRadius: '6px' }}>
                    Thêm đầu tư
                  </Button>
                  <Button size="small" onClick={() => navigate('/assets')} sx={{ textTransform: 'none', fontSize: '0.75rem' }}>
                    Chi tiết →
                  </Button>
                </Box>
              </Card>
            )}

            {pinnedModules.includes('savings') && (
              <Card variant="outlined" sx={{ p: 2, borderRadius: '8px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Target size={16} color="var(--brand-primary)" />
                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Mục tiêu tiết kiệm</Typography>
                  </Box>
                  <IconButton size="small" onClick={() => togglePinModuleToOverview('savings')} title="Bỏ khỏi tổng quan">
                    <X size={14} />
                  </IconButton>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>Đã tích lũy mục tiêu:</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 600, color: 'text.primary' }}>
                    {mask(money((data.goals || []).reduce((s, g) => s + goalSaved(g), 0)))}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.25 }}>
                    {(data.goals || []).length} mục tiêu đang theo dõi
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 1, borderTop: '1px solid var(--border-subtle)' }}>
                  <Button size="small" variant="contained" startIcon={<Plus size={14} />} onClick={() => navigate('/savings')} sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.75rem', borderRadius: '6px' }}>
                    Thêm mục tiêu
                  </Button>
                  <Button size="small" onClick={() => navigate('/savings')} sx={{ textTransform: 'none', fontSize: '0.75rem' }}>
                    Chi tiết →
                  </Button>
                </Box>
              </Card>
            )}

            {pinnedModules.includes('debts') && (
              <Card variant="outlined" sx={{ p: 2, borderRadius: '8px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <HandCoins size={16} color="var(--brand-primary)" />
                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Quản lý nợ & Cho vay</Typography>
                  </Box>
                  <IconButton size="small" onClick={() => togglePinModuleToOverview('debts')} title="Bỏ khỏi tổng quan">
                    <X size={14} />
                  </IconButton>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>Tổng nợ cần thanh toán:</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 600, color: 'text.primary' }}>
                    {mask(money((data.debts || []).filter(d => d.kind === 'owed').reduce((s, d) => s + debtRemaining(d), 0)))}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.25 }}>
                    Cho vay: {mask(money((data.debts || []).filter(d => d.kind === 'lent').reduce((s, d) => s + debtRemaining(d), 0)))}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 1, borderTop: '1px solid var(--border-subtle)' }}>
                  <Button size="small" variant="contained" startIcon={<Plus size={14} />} onClick={() => navigate('/debts')} sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.75rem', borderRadius: '6px' }}>
                    Thêm khoản nợ
                  </Button>
                  <Button size="small" onClick={() => navigate('/debts')} sx={{ textTransform: 'none', fontSize: '0.75rem' }}>
                    Chi tiết →
                  </Button>
                </Box>
              </Card>
            )}

            {pinnedModules.includes('income') && (
              <Card variant="outlined" sx={{ p: 2, borderRadius: '8px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Briefcase size={16} color="var(--brand-primary)" />
                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Thu nhập & Hợp đồng</Typography>
                  </Box>
                  <IconButton size="small" onClick={() => togglePinModuleToOverview('income')} title="Bỏ khỏi tổng quan">
                    <X size={14} />
                  </IconButton>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>Hợp đồng dự kiến:</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 600, color: '#18744A' }}>
                    {mask(money((data.incomeContracts || []).reduce((s, c) => s + (c.totalContractValue || 0), 0)))}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.25 }}>
                    {(data.incomeContracts || []).length} hợp đồng / dự án
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 1, borderTop: '1px solid var(--border-subtle)' }}>
                  <Button size="small" variant="contained" startIcon={<Plus size={14} />} onClick={() => navigate('/income')} sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.75rem', borderRadius: '6px' }}>
                    Thêm hợp đồng
                  </Button>
                  <Button size="small" onClick={() => navigate('/income')} sx={{ textTransform: 'none', fontSize: '0.75rem' }}>
                    Chi tiết →
                  </Button>
                </Box>
              </Card>
            )}

            {pinnedModules.includes('budgets') && (
              <Card variant="outlined" sx={{ p: 2, borderRadius: '8px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <ChartPie size={16} color="var(--brand-primary)" />
                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Ngân sách chi tiêu</Typography>
                  </Box>
                  <IconButton size="small" onClick={() => togglePinModuleToOverview('budgets')} title="Bỏ khỏi tổng quan">
                    <X size={14} />
                  </IconButton>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>Tổng hạn mức chi tiêu:</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 600, color: 'var(--brand-primary)' }}>
                    {mask(money(totalBudgetLimit))}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.25 }}>
                    Đã dùng {budgetUsagePct}% · Còn lại: {mask(money(remainingBudget))}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 1, borderTop: '1px solid var(--border-subtle)' }}>
                  <Button size="small" variant="contained" startIcon={<Plus size={14} />} onClick={() => navigate('/budgets')} sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.75rem', borderRadius: '6px', bgcolor: 'var(--brand-primary)', '&:hover': { bgcolor: 'var(--brand-primary-dark)' } }}>
                    Tạo ngân sách
                  </Button>
                  <Button size="small" onClick={() => navigate('/budgets')} sx={{ textTransform: 'none', fontSize: '0.75rem' }}>
                    Chi tiết →
                  </Button>
                </Box>
              </Card>
            )}

            {pinnedModules.includes('recurring') && (
              <Card variant="outlined" sx={{ p: 2, borderRadius: '8px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <CalendarClock size={16} color="var(--brand-primary)" />
                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Giao dịch định kỳ</Typography>
                  </Box>
                  <IconButton size="small" onClick={() => togglePinModuleToOverview('recurring')} title="Bỏ khỏi tổng quan">
                    <X size={14} />
                  </IconButton>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>Lịch định kỳ hoạt động:</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 600, color: 'text.primary' }}>
                    {(data.recurring || []).filter(r => r.active).length} lịch
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.25 }}>
                    Tự động ghi nhận định kỳ hàng tuần / tháng
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 1, borderTop: '1px solid var(--border-subtle)' }}>
                  <Button size="small" variant="contained" startIcon={<Plus size={14} />} onClick={() => navigate('/recurring')} sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.75rem', borderRadius: '6px' }}>
                    Tạo định kỳ
                  </Button>
                  <Button size="small" onClick={() => navigate('/recurring')} sx={{ textTransform: 'none', fontSize: '0.75rem' }}>
                    Chi tiết →
                  </Button>
                </Box>
              </Card>
            )}

            {pinnedModules.includes('calendar') && (
              <Card variant="outlined" sx={{ p: 2, borderRadius: '8px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Calendar size={16} color="var(--brand-primary)" />
                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Lịch thu chi</Typography>
                  </Box>
                  <IconButton size="small" onClick={() => togglePinModuleToOverview('calendar')} title="Bỏ khỏi tổng quan">
                    <X size={14} />
                  </IconButton>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>Theo dõi lịch thu chi:</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 600, color: 'text.primary' }}>
                    Tháng {format(selectedMonthDate, 'MM/yyyy')}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.25 }}>
                    Xem các ngày phát sinh dòng tiền & sự kiện
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 1, borderTop: '1px solid var(--border-subtle)' }}>
                  <Button size="small" variant="contained" startIcon={<Plus size={14} />} onClick={() => navigate('/transactions?tab=calendar')} sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.75rem', borderRadius: '6px' }}>
                    Xem lịch
                  </Button>
                  <Button size="small" onClick={() => navigate('/transactions?tab=calendar')} sx={{ textTransform: 'none', fontSize: '0.75rem' }}>
                    Chi tiết →
                  </Button>
                </Box>
              </Card>
            )}
          </Box>
        </Paper>
      )}

      {/* 6 & 7. CASH FLOW ANALYTICS & EXPENSE DONUT */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.45fr) minmax(0, 1fr)' },
          gap: { xs: 1.5, sm: 2 },
          mt: { xs: 2, sm: 2.5 },
          mb: { xs: 2, sm: 2.5 },
          width: '100%',
          maxWidth: '100%',
          minWidth: 0
        }}
      >
        {/* SECTION 6: DÒNG TIỀN (INCOME VS EXPENSE) */}
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 1.1, sm: 2 },
            borderRadius: '8px',
            bgcolor: 'background.paper',
            borderColor: 'var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minWidth: 0,
            maxWidth: '100%',
            overflow: 'hidden'
          }}
        >
          <Box
            sx={{
              display: 'flex',
              flexDirection: { xs: 'column', sm: 'row' },
              justifyContent: 'space-between',
              alignItems: { xs: 'flex-start', sm: 'center' },
              gap: 1.5,
              mb: 2
            }}
          >
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: 16 }}>
                Dòng tiền Hợp nhất
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12 }}>
                Biểu đồ kết hợp: Cột Thu/Chi và Đường cong Thặng dư ròng
              </Typography>
            </Box>

            {/* Top-Right Controls: MUI Period Select + Top-Right Fullscreen Expand Button */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, alignSelf: { xs: 'flex-end', sm: 'center' } }}>
              <Box sx={{ width: 170 }}><ChartPeriodFilter value={cashflowPeriod} onChange={setCashflowPeriod} /></Box>

              <FullscreenButton
                onClick={() => setFullscreenCashflowOpen(true)}
                title="Mở rộng xem biểu đồ toàn màn hình (Góc trên bên phải)"
                size={17}
              />
            </Box>
          </Box>

          {/* Composed Chart Visualization with Horizontal Scroll & Prev/Next Support */}
          <HorizontalScrollBox buttonSize={28} scrollStep={240}>
            <Box
              sx={{
                // Give each day enough room to scan on phones; keep the chart
                // inside the horizontal scroller instead of compressing bars.
                width: { xs: Math.max(560, cashflowDataset.length * 38), sm: '100%' },
                flexShrink: 0,
                minWidth: 0,
                height: { xs: 190, sm: 240 }
              }}
            >
              {cashflowDataset.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={cashflowDataset} margin={{ top: 12, right: 8, left: 0, bottom: 22 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
                    <XAxis
                      dataKey="displayDate"
                      stroke="var(--text-secondary)"
                      fontSize={10}
                      tick={{ fill: 'var(--text-secondary)', fontWeight: 600 }}
                      minTickGap={22}
                      tickMargin={8}
                      tickLine={false}
                      axisLine={{ stroke: 'var(--border-subtle)' }}
                    />
                    <YAxis
                      stroke="var(--text-secondary)"
                      fontSize={10}
                      tick={{ fill: 'var(--text-secondary)', fontWeight: 600 }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={val => mask(shortMoney(val))}
                      tickMargin={8}
                      width={48}
                    />
                    <ReferenceLine y={0} stroke="var(--border-subtle)" strokeWidth={1} />
                    <RechartsTooltip
                      cursor={false}
                      portal={typeof document !== 'undefined' ? document.body : undefined}
                      allowEscapeViewBox={{ x: true, y: true }}
                      content={({ active, payload, label }: any) => {
                        if (!active || !payload || !payload.length) return null;
                        const d = payload[0]?.payload;
                        if (!d) return null;
                        return (
                          <Box
                            sx={{
                              bgcolor: 'background.paper',
                              border: '1px solid var(--border-subtle)',
                              borderRadius: '8px',
                              p: 1.25,
                              boxShadow: '0 8px 24px rgba(0,0,0,0.22)',
                              minWidth: 190
                            }}
                          >
                            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.primary', display: 'block', mb: 0.5, fontSize: '0.75rem' }}>
                              {d.fullDate || label}
                            </Typography>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.35 }}>
                              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.72rem' }}>Thu nhập:</Typography>
                              <Typography variant="caption" sx={{ fontWeight: 600, color: 'var(--accent-income)', fontSize: '0.72rem' }}>
                                {mask(`+${money(d.income)}`)}
                              </Typography>
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.35 }}>
                              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.72rem' }}>Chi tiêu:</Typography>
                              <Typography variant="caption" sx={{ fontWeight: 600, color: 'var(--accent-expense)', fontSize: '0.72rem' }}>
                                {mask(`-${money(d.expense)}`)}
                              </Typography>
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', pt: 0.35, borderTop: '1px dashed var(--border-subtle)' }}>
                              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.72rem' }}>Chênh lệch:</Typography>
                              <Typography variant="caption" sx={{ fontWeight: 600, color: d.net >= 0 ? 'var(--accent-income)' : 'var(--accent-expense)', fontSize: '0.72rem' }}>
                                {mask(`${d.net >= 0 ? '+' : ''}${money(d.net)}`)}
                              </Typography>
                            </Box>
                          </Box>
                        );
                      }}
                    />
                    <Bar dataKey="income" name="Thu nhập" fill="var(--chart-income)" radius={[5, 5, 1, 1]} maxBarSize={18} />
                    <Bar dataKey="expense" name="Chi tiêu" fill="var(--chart-expense)" radius={[5, 5, 1, 1]} maxBarSize={18} />
                    <Line dataKey="net" name="Thặng dư ròng" type="natural" stroke="var(--chart-net)" strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 2 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              ) : (
                <Empty text="Chưa có dữ liệu dòng tiền trong khoảng thời gian này" />
              )}
            </Box>
          </HorizontalScrollBox>

          {/* Cashflow Insight Pill */}
          <Box
            sx={{
              mt: 2,
              p: 1.25,
              borderRadius: '4px',
              bgcolor: 'action.hover',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'center',
              gap: 1
            }}
          >
            <Sparkles size={16} color="var(--brand-primary)" style={{ flexShrink: 0 }} />
            <Typography variant="caption" sx={{ color: 'text.primary', fontWeight: 600, fontSize: 12 }}>
              {cashflowInsight}
            </Typography>
          </Box>
        </Paper>

        {/* SECTION 7: CHI TIÊU THEO DANH MỤC (EXPENSE DONUT & RANKING) */}
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 1.5, sm: 2 },
            borderRadius: '8px',
            bgcolor: 'background.paper',
            borderColor: 'var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minWidth: 0,
            maxWidth: '100%',
            overflow: 'hidden'
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: 15 }}>
                Chi tiêu theo danh mục
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11.5 }}>
                Tháng {format(selectedMonthDate, 'MM/yyyy')}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Link to="/reports" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 12, fontWeight: 600, color: 'var(--brand-primary)', textDecoration: 'none' }}>
                <span>Chi tiết</span>
                <ArrowRight size={13} />
              </Link>
              <FullscreenButton onClick={() => setFullscreenExpenseOpen(true)} title="Mở rộng xem cơ cấu chi tiêu toàn màn hình" />
            </Box>
          </Box>

          {expenseCategories.length ? (
            <>
              {/* Donut Chart with Recharts */}
              <Box sx={{ width: '100%', height: 155, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsPieChart>
                    <Pie
                      data={expenseCategories}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={38}
                      outerRadius={64}
                      paddingAngle={3}
                    >
                      {expenseCategories.map((_entry, index) => (
                        <Cell key={`dash-cell-${index}`} fill={EXPENSE_CHART_SHADES[index % EXPENSE_CHART_SHADES.length]} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      cursor={false}
                      formatter={(val: any) => [mask(money(Number(val))), 'Chi tiêu']}
                      contentStyle={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        borderRadius: '8px',
                        fontSize: 12,
                        fontWeight: 600
                      }}
                    />
                  </RechartsPieChart>
                </ResponsiveContainer>
              </Box>

              {/* Top 3 Categories - Card Dòng Phân Tách Rõ Ràng */}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 1 }}>
                {expenseCategories.slice(0, 3).map((c, idx) => (
                  <Box
                    key={c.id}
                    sx={{
                      p: 1,
                      borderRadius: '8px',
                      bgcolor: 'action.hover',
                      border: '1px solid var(--border-subtle)',
                      transition: 'background-color 0.2s ease, transform 0.15s ease',
                      '&:hover': {
                        bgcolor: 'action.selected',
                        borderColor: 'var(--brand-primary)',
                        transform: 'translateX(2px)'
                      }
                    }}
                  >
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Chip
                          label={`#${idx + 1}`}
                          size="small"
                          sx={{
                            height: 18,
                            fontSize: 9.5,
                            fontWeight: 600,
                            bgcolor: idx === 0 ? 'rgba(21, 150, 107, 0.15)' : 'action.selected',
                            color: idx === 0 ? 'var(--accent-income)' : 'text.secondary'
                          }}
                        />
                        <CategoryAvatarBadge categoryId={c.id} categoryName={c.name} txType="expense" />
                        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: 13 }}>
                          {c.name}
                        </Typography>
                      </Box>
                      <Typography variant="caption" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums', fontSize: 12.5 }}>
                        {mask(money(c.value))}{' '}
                        <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>({formatPercent(c.pct)})</span>
                      </Typography>
                    </Box>
                    <LinearProgress
                      variant="determinate"
                      value={c.pct}
                      sx={{
                        height: 5,
                        borderRadius: '4px',
                        bgcolor: 'background.paper',
                        '& .MuiLinearProgress-bar': {
                          bgcolor: c.color || 'primary.main',
                          borderRadius: '4px'
                        }
                      }}
                    />
                  </Box>
                ))}
              </Box>
            </>
          ) : (
            <Empty text="Chưa phát sinh chi tiêu trong tháng này" />
          )}
        </Paper>
      </Box>

      {/* FINANCIAL CALENDAR SECTION IN OVERVIEW */}
      <Paper
        id="tour-overview-calendar"
        variant="outlined"
        sx={{
          p: { xs: 2, sm: 2.5 },
          mb: 3,
          borderRadius: '8px',
          bgcolor: 'background.paper',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2, flexWrap: 'wrap', gap: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <Box
              sx={{
                width: 36,
                height: 36,
                borderRadius: '8px',
                bgcolor: 'var(--brand-primary-tint)',
                color: 'var(--brand-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Calendar size={18} />
            </Box>
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '1.05rem' }}>
                Lịch tài chính & Thu chi hàng ngày
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                Theo dõi ngày nhận thu nhập, hạn thanh toán hóa đơn và các giao dịch phát sinh trong tháng
              </Typography>
            </Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Button
              size="small"
              variant="outlined"
              onClick={() => setShowOverviewCalendar(prev => !prev)}
              sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '6px', fontSize: '0.78rem' }}
            >
              {showOverviewCalendar ? 'Thu gọn lịch' : 'Mở rộng lịch'}
            </Button>
            <Button
              size="small"
              variant="text"
              endIcon={<ArrowRight size={14} />}
              onClick={() => navigate('/transactions?tab=calendar')}
              sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.78rem' }}
            >
              Xem trang lịch đầy đủ
            </Button>
          </Box>
        </Box>

        {showOverviewCalendar && (
          <Box sx={{ mt: 1 }}>
            <SmartCalendarView
              onAddTransaction={(defaultDate: string) => navigate(`/transactions?newDate=${defaultDate}`)}
              onViewTransaction={() => navigate('/transactions')}
            />
          </Box>
        )}
      </Paper>

      {/* 8, 9, 10, 11: RECENT TRANSACTIONS & FINANCIAL HUBS */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.45fr) minmax(0, 1fr)' },
          gap: 2.5,
          width: '100%',
          maxWidth: '100%',
          minWidth: 0
        }}
      >
        {/* SECTION 8: GIAO DỊCH GẦN ĐÂY */}
        <Paper
          variant="outlined"
          sx={{
            p: 2.5,
            borderRadius: '6px',
            background: 'var(--card-inset-bg)',
            minWidth: 0,
            maxWidth: '100%',
            overflow: 'hidden'
          }}
        >
          <Box
            sx={{
              display: 'flex',
              flexDirection: { xs: 'column', sm: 'row' },
              justifyContent: 'space-between',
              alignItems: { xs: 'flex-start', sm: 'center' },
              gap: 1.5,
              mb: 2,
              flexWrap: 'wrap'
            }}
          >
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: 16 }}>
                Giao dịch gần đây
              </Typography>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <Button
                component={Link}
                to="/transactions?view=calendar"
                color="inherit"
                startIcon={<Calendar size={15} />}
                sx={{ minHeight: 44 }}
              >
                Xem lịch
              </Button>
              {recentTransactions.length > 0 && (
                <FullscreenButton onClick={() => setFullscreenTxOpen(true)} title="Xem bảng giao dịch toàn màn hình" />
              )}

              <Link
                to="/transactions"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  fontSize: 12,
                  fontWeight: 600,
                  color: 'var(--brand-primary)',
                  textDecoration: 'none'
                }}
              >
                <span>Xem tất cả</span>
                <ArrowRight size={13} />
              </Link>
            </Box>
          </Box>

          {!recentTransactions.length && <Empty text="Chưa có giao dịch trong sổ." />}
          <TableContainer
            sx={{
              display: recentTransactions.length ? { xs: 'none', sm: 'block' } : 'none',
              overflowX: 'auto',
              WebkitOverflowScrolling: 'touch',
              width: '100%',
              maxWidth: '100%',
              minWidth: 0,
              '&::-webkit-scrollbar': { height: 6 },
              '&::-webkit-scrollbar-track': { bgcolor: 'transparent' },
              '&::-webkit-scrollbar-thumb': {
                bgcolor: 'var(--border-subtle)',
                borderRadius: 3,
                '&:hover': { bgcolor: 'var(--text-muted)' }
              }
            }}
          >
            <Table size="small" sx={{ minWidth: 540 }}>
              <TableHead sx={{ bgcolor: 'action.hover' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600, fontSize: 12, whiteSpace: 'nowrap' }}>Giao dịch</TableCell>
                  <TableCell sx={{ fontWeight: 600, fontSize: 12, whiteSpace: 'nowrap' }}>Tài khoản</TableCell>
                  <TableCell sx={{ fontWeight: 600, fontSize: 12, whiteSpace: 'nowrap' }}>Ngày</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600, fontSize: 12, whiteSpace: 'nowrap' }}>
                    Số tiền
                  </TableCell>
                  <TableCell align="center" sx={{ fontWeight: 600, fontSize: 12, whiteSpace: 'nowrap' }}>
                    Trạng thái
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {recentTransactions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                      <Typography variant="body2" sx={{ color: 'text.secondary', fontStyle: 'italic' }}>
                        Không có số liệu / dữ liệu
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  recentTransactions.map(t => {
                  const cat = data.categories.find(c => c.id === t.categoryId);
                  const acc = data.accounts.find(a => a.id === t.accountId);

                  return (
                    <TableRow key={t.id} hover>
                      <TableCell sx={{ minWidth: 160, maxWidth: 220 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                          <CategoryAvatarBadge categoryId={t.categoryId} categoryName={cat?.name} txType={t.type} />
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="body2" sx={{ fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {t.name}
                            </Typography>
                            {t.note && (
                              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {t.note}
                              </Typography>
                            )}
                          </Box>
                        </Box>
                      </TableCell>

                      <TableCell sx={{ fontSize: 12, minWidth: 120 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, whiteSpace: 'nowrap' }}>
                          <BankLogoBadge accountName={acc?.name} accountType={acc?.type} size="small" />
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{acc?.name}</span>
                        </Box>
                      </TableCell>

                      <TableCell sx={{ fontSize: 12, color: 'text.secondary', whiteSpace: 'nowrap', minWidth: 80 }}>
                        {dateLabel(t.date)}
                      </TableCell>

                      <TableCell align="right" sx={{ whiteSpace: 'nowrap', minWidth: 100 }}>
                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: 600,
                            fontFeatureSettings: '"tnum"',
                            fontVariantNumeric: 'tabular-nums',
                            fontSize: 13,
                            color:
                              t.type === 'income'
                                ? 'var(--accent-income)'
                                : t.type === 'expense'
                                ? 'var(--accent-expense)'
                                : 'var(--accent-info)'
                          }}
                        >
                          {mask(
                            `${t.type === 'income' ? '+' : t.type === 'expense' ? '-' : ''}${money(t.amount)}`
                          )}
                        </Typography>
                      </TableCell>

                      <TableCell align="center" sx={{ whiteSpace: 'nowrap', minWidth: 70 }}>
                        <Chip
                          label={t.status === 'completed' ? 'Hoàn tất' : 'Chờ'}
                          size="small"
                          color={t.status === 'completed' ? 'success' : 'warning'}
                          variant="outlined"
                          sx={{ height: 18, fontSize: 9.5, fontWeight: 600 }}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
              </TableBody>
            </Table>
          </TableContainer>

          <Box sx={{ display: { xs: 'flex', sm: 'none' }, flexDirection: 'column', gap: 1 }}>
            {recentTransactions.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 3, color: 'text.secondary', fontStyle: 'italic' }}>
                Không có số liệu / dữ liệu
              </Box>
            ) : (
              recentTransactions.map(t => {
              const cat = data.categories.find(c => c.id === t.categoryId);
              const acc = data.accounts.find(a => a.id === t.accountId);

              return (
                <Box
                  key={t.id}
                  sx={{
                    p: 1.25,
                    borderRadius: '4px',
                    bgcolor: 'action.hover',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                    <CategoryAvatarBadge categoryId={t.categoryId} categoryName={cat?.name} txType={t.type} />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {t.name}
                      </Typography>
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11 }}>
                        {acc?.name} · {dateLabel(t.date)}{t.status === 'pending' && ' · Chờ xử lý'}
                      </Typography>
                    </Box>
                  </Box>

                  <Typography
                    variant="body2"
                    sx={{
                      fontWeight: 600,
                      fontSize: 13.5,
                      fontFeatureSettings: '"tnum"',
                      fontVariantNumeric: 'tabular-nums',
                      color:
                        t.type === 'income'
                          ? 'var(--accent-income)'
                          : t.type === 'expense'
                          ? 'var(--accent-expense)'
                          : 'var(--accent-info)',
                      flexShrink: 0
                    }}
                  >
                    {mask(
                      `${t.type === 'income' ? '+' : t.type === 'expense' ? '-' : ''}${money(t.amount)}`
                    )}
                  </Typography>
                </Box>
              );
            })
            )}
          </Box>
        </Paper>

        {/* RIGHT COLUMN: BUDGETS, GOALS & ACCOUNTS */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, minWidth: 0, width: '100%', maxWidth: '100%' }}>
          {/* SECTION 9: NGÂN SÁCH THÁNG NÀY */}
          <Paper
            variant="outlined"
            data-tone="budget"
            sx={{
              p: 2.25,
              borderRadius: '6px',
              background: 'var(--card-inset-bg)',
              minWidth: 0,
              maxWidth: '100%',
              overflow: 'hidden'
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: 15 }}>
                  Ngân sách tháng này
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11.5 }}>
                  Đã chi {mask(money(totalBudgetSpent))} / {mask(money(totalBudgetLimit))}
                </Typography>
              </Box>
              <Link to="/budgets" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 12, fontWeight: 600, color: 'var(--brand-primary)', textDecoration: 'none' }}>
                <span>Quản lý</span>
                <ArrowRight size={13} />
              </Link>
            </Box>

            {/* Total Budget Progress */}
            <Box sx={{ mb: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                <Typography variant="caption" sx={{ fontWeight: 600 }}>
                  Còn lại: {mask(money(remainingBudget))}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 600,
                    color: budgetUsagePct >= 100 ? 'var(--accent-expense)' : budgetUsagePct >= 80 ? 'var(--accent-warning)' : 'var(--accent-income)'
                  }}
                >
                  {formatPercent(budgetUsagePct)}
                </Typography>
              </Box>
              <LinearProgress
                variant="determinate"
                value={Math.min(100, budgetUsagePct)}
                sx={{
                  height: 7,
                  borderRadius: '6px',
                  bgcolor: 'action.hover',
                  '& .MuiLinearProgress-bar': {
                    bgcolor: budgetUsagePct >= 100 ? 'var(--accent-expense)' : budgetUsagePct >= 80 ? 'var(--accent-warning)' : 'var(--accent-income)',
                    borderRadius: '4px'
                  }
                }}
              />
            </Box>

            {/* Category level progress */}
            {activeBudgets.length ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                {activeBudgets.slice(0, 3).map(b => {
                  const spent = budgetSpent(b, data.transactions);
                  const pct = Math.round((spent / b.limit) * 100);
                  const isExceeded = pct >= 100;
                  const isWarning = pct >= 80;

                  return (
                    <Box key={b.id}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.25 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: 12.5 }}>
                          {b.name}
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{
                            fontWeight: 600,
                            color: isExceeded ? 'var(--accent-expense)' : isWarning ? 'var(--accent-warning)' : 'text.secondary'
                          }}
                        >
                          {mask(shortMoney(spent))} / {mask(shortMoney(b.limit))} ({pct}%)
                        </Typography>
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={Math.min(100, pct)}
                        sx={{
                          height: 5,
                          borderRadius: '6px',
                          bgcolor: 'action.hover',
                          '& .MuiLinearProgress-bar': {
                            bgcolor: isExceeded ? 'var(--accent-expense)' : isWarning ? 'var(--accent-warning)' : 'var(--accent-income)',
                            borderRadius: '4px'
                          }
                        }}
                      />
                    </Box>
                  );
                })}
              </Box>
            ) : null}
          </Paper>

          {/* SECTION 10 & 11: MỤC TIÊU TIẾT KIỆM & TÀI KHOẢN CỦA TÔI */}
          <Paper
            variant="outlined"
            sx={{
              p: 2.25,
              borderRadius: '6px',
              background: 'var(--card-inset-bg)',
              minWidth: 0,
              maxWidth: '100%',
              overflow: 'hidden'
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: 15 }}>
                Tài khoản & Mục tiêu
              </Typography>
              <Link to="/accounts" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 12, fontWeight: 600, color: 'var(--brand-primary)', textDecoration: 'none' }}>
                <span>Tài khoản</span>
                <ArrowRight size={13} />
              </Link>
            </Box>

            {/* Account List */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mb: 2 }}>
              {data.accounts.slice(0, 3).map(a => {
                const bal = balance(a, data.transactions);
                return (
                  <Box
                    key={a.id}
                    sx={{
                      p: 1,
                      borderRadius: '4px',
                      bgcolor: 'action.hover',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <BankLogoBadge accountName={a.name} accountType={a.type} size="small" />
                      <Typography variant="body2" sx={{ fontWeight: 600, fontSize: 12.5 }}>
                        {a.name}
                      </Typography>
                    </Box>
                    <Typography
                      variant="body2"
                      sx={{
                        fontWeight: 600,
                        fontFeatureSettings: '"tnum"',
                        fontVariantNumeric: 'tabular-nums',
                        fontSize: 12.5
                      }}
                    >
                      {mask(money(bal))}
                    </Typography>
                  </Box>
                );
              })}
            </Box>

            {/* Savings Goals */}
            {data.goals.length ? (
              <Box sx={{ pt: 1.5, borderTop: '1px solid var(--border-subtle)' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>
                    MỤC TIÊU TÍCH LŨY
                  </Typography>
                  <Link to="/savings" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11, fontWeight: 600, color: 'var(--brand-primary)', textDecoration: 'none' }}>
                    <span>Xem {data.goals.length} mục tiêu</span>
                    <ArrowRight size={12} />
                  </Link>
                </Box>
                {data.goals.slice(0, 2).map(g => {
                  const saved = goalSaved(g);
                  const pct = Math.min(100, Math.round((saved / g.target) * 100));

                  return (
                    <Box key={g.id} sx={{ mb: 1 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.25 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                          <FundLogoBadge name={g.name} kind={g.icon} size="small" />
                          <Typography variant="body2" sx={{ fontWeight: 600, fontSize: 12 }}>
                            {g.name}
                          </Typography>
                        </Box>
                        <Typography variant="caption" sx={{ fontWeight: 600 }}>
                          {mask(money(saved))} ({formatPercent(pct)})
                        </Typography>
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={pct}
                        sx={{
                          height: 4,
                          borderRadius: '4px',
                          bgcolor: 'action.hover',
                          '& .MuiLinearProgress-bar': {
                            bgcolor: pct >= 100 ? 'var(--accent-income)' : '#5479AD',
                            borderRadius: '4px'
                          }
                        }}
                      />
                    </Box>
                  );
                })}
              </Box>
            ) : null}
          </Paper>
        </Box>
      </Box>

      </Box>

      {/* 1. Fullscreen Modal for Cashflow Chart */}
      <FullscreenModal
        open={fullscreenCashflowOpen}
        onClose={() => setFullscreenCashflowOpen(false)}
        title="Biểu đồ Dòng Tiền Hợp Nhất (Thu Nhập vs Chi Tiêu)"
        subtitle="Phân tích tổng hợp: Cột Thu/Chi và Đường cong Thặng dư ròng theo chu kỳ thời gian"
        badge="Trình chiếu"
      >
        <FullscreenChartContent>
          {({ height }) => {
            const minCashflowWidth = cashflowDataset.length > 5 ? Math.max(cashflowDataset.length * 68, 640) : '100%';
            return (
              <Box
                sx={{
                  width: '100%',
                  height: '100%',
                  minHeight: height,
                  display: 'flex',
                  flexDirection: 'column',
                  overflowX: 'auto',
                  overflowY: 'hidden',
                  WebkitOverflowScrolling: 'touch',
                  pb: 1,
                  '&::-webkit-scrollbar': { height: 6 },
                  '&::-webkit-scrollbar-track': { bgcolor: 'transparent' },
                  '&::-webkit-scrollbar-thumb': {
                    bgcolor: 'var(--border-subtle)',
                    borderRadius: 3,
                    '&:hover': { bgcolor: 'var(--text-muted)' }
                  }
                }}
              >
                <Box sx={{ width: '100%', minWidth: minCashflowWidth, height: '100%', flex: 1 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={cashflowDataset} margin={{ top: 20, right: 16, left: 0, bottom: 25 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                      <XAxis dataKey="displayDate" stroke="var(--text-secondary)" fontSize={11} tick={{ fill: 'var(--text-secondary)', fontWeight: 600 }} tickLine={false} />
                      <YAxis stroke="var(--text-secondary)" fontSize={11} tick={{ fill: 'var(--text-secondary)', fontWeight: 600 }} tickLine={false} axisLine={false} tickFormatter={val => mask(shortMoney(val))} width={62} />
                      <ReferenceLine y={0} stroke="var(--border-subtle)" strokeWidth={1} />
                      <Bar dataKey="income" name="Thu nhập" fill="var(--chart-income)" radius={[6, 6, 1, 1]} maxBarSize={28} />
                      <Bar dataKey="expense" name="Chi tiêu" fill="var(--chart-expense)" radius={[6, 6, 1, 1]} maxBarSize={28} />
                      <Line dataKey="net" name="Thặng dư ròng" type="natural" stroke="var(--chart-net)" strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 2 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </Box>
              </Box>
            );
          }}
        </FullscreenChartContent>
      </FullscreenModal>

      {/* 2. Fullscreen Modal for Expense Categories Donut */}
      <FullscreenModal
        open={fullscreenExpenseOpen}
        onClose={() => setFullscreenExpenseOpen(false)}
        title="Cơ Cấu Chi Tiêu Theo Danh Mục"
        subtitle="Phân bổ tỷ trọng và xếp hạng các khoản chi lớn nhất trong tháng"
        badge="Trình chiếu"
      >
        <FullscreenChartContent>
          {({ height }) => (
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: 'minmax(0, 0.9fr) minmax(0, 1.1fr)', md: '1.2fr 1fr' },
                gap: { xs: 1, md: 3 },
                height: '100%',
                minHeight: height,
                width: '100%',
                alignItems: 'center'
              }}
            >
              <Box sx={{ width: '100%', height: '100%', minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsPieChart>
                    <Pie data={expenseCategories} dataKey="value" nameKey="name" innerRadius="48%" outerRadius="76%" paddingAngle={3}>
                      {expenseCategories.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                  </RechartsPieChart>
                </ResponsiveContainer>
              </Box>
              <Box sx={{ display: 'grid', alignContent: 'center', gap: { xs: 0.5, sm: 0.75 }, minHeight: 0, overflow: 'hidden', p: 0.25 }}>
                {expenseCategories.map((c, i) => (
                  <Box key={c.name} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 0.5, px: { xs: 0.7, sm: 1 }, py: { xs: 0.55, sm: 0.8 }, borderRadius: '8px', bgcolor: 'action.hover', minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6, minWidth: 0 }}>
                      <Box sx={{ width: 8, height: 8, flex: '0 0 auto', borderRadius: '50%', bgcolor: c.color }} />
                      <Typography variant="body2" sx={{ fontWeight: 600, fontSize: { xs: '0.68rem', sm: '0.85rem' }, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i + 1}. {c.name}</Typography>
                    </Box>
                    <Typography variant="subtitle2" sx={{ flex: '0 0 auto', fontWeight: 600, fontSize: { xs: '0.68rem', sm: '0.88rem' }, whiteSpace: 'nowrap' }}>{mask(money(c.value))}</Typography>
                  </Box>
                ))}
              </Box>
            </Box>
          )}
        </FullscreenChartContent>
      </FullscreenModal>

      {/* 3. Fullscreen Modal for Recent Transactions */}
      <FullscreenModal
        open={fullscreenTxOpen}
        onClose={() => setFullscreenTxOpen(false)}
        title="Sổ Nhật Ký Giao Dịch Gần Đây"
        subtitle="Danh sách đối soát các khoản chi tiêu và nguồn tài khoản tương ứng"
        badge="Trình chiếu"
      >
        <FullscreenChartContent>
          {({ height }) => (
            <TableContainer sx={{ width: '100%', height: '100%', maxHeight: height, overflow: 'auto' }}>
              <Table size="small" sx={{ minWidth: 640 }}>
                <TableHead sx={{ bgcolor: 'action.hover' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Giao dịch</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Tài khoản nguồn</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Ngày</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>Số tiền</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 600 }}>Trạng thái</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {recentTransactions.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} align="center" sx={{ py: 6, color: 'text.secondary' }}>
                        <Typography variant="body2" sx={{ color: 'text.secondary', fontStyle: 'italic', py: 2 }}>
                          Không có số liệu / dữ liệu
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    recentTransactions.map(t => {
                      const cat = data.categories.find(c => c.id === t.categoryId);
                      const acc = data.accounts.find(a => a.id === t.accountId);
                      return (
                        <TableRow key={t.id} hover>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                              <CategoryAvatarBadge categoryId={t.categoryId} categoryName={cat?.name} txType={t.type} />
                              <Box>
                                <Typography variant="body2" sx={{ fontWeight: 600 }}>{t.name}</Typography>
                                {t.note && <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>{t.note}</Typography>}
                              </Box>
                            </Box>
                          </TableCell>
                          <TableCell>{acc?.name}</TableCell>
                          <TableCell sx={{ color: 'text.secondary' }}>{dateLabel(t.date)}</TableCell>
                          <TableCell align="right">
                            <Typography variant="body2" sx={{ fontWeight: 600, color: t.type === 'income' ? 'var(--accent-income)' : 'text.primary' }}>
                              {mask(`${t.type === 'income' ? '+' : '-'}${money(t.amount)}`)}
                            </Typography>
                          </TableCell>
                          <TableCell align="center">
                            <Chip label={t.status === 'completed' ? 'Hoàn tất' : 'Chờ xử lý'} size="small" color={t.status === 'completed' ? 'success' : 'warning'} />
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </FullscreenChartContent>
      </FullscreenModal>
      </Box>
    </Box>
  );
}
