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
  InputLabel,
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
import { SmartCalendarView } from '../calendar/SmartCalendarView';
import { HelpButton } from '../../components/HelpButton';
import { FullscreenModal, FullscreenButton, FullscreenChartContent } from '../../components/ui/FullscreenModal';
import { HorizontalScrollBox } from '../../components/common/HorizontalScrollBox';
import { readPinnedOverviewModules, togglePinModuleToOverview } from '../../lib/overviewWidgets';

type CashflowPeriod = '7days' | '30days' | '3months' | '6months' | 'year';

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
  const [showBalance, setShowBalance] = useState<boolean>(false);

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
      .reduce((sum, d) => sum + d.principal, 0);
    const ccDebt = (data.accounts || [])
      .filter(a => a.active && a.type === 'credit_card')
      .reduce((sum, a) => sum + Math.max(0, -balance(a, data.transactions)), 0);
    return debtOwed + ccDebt;
  }, [data.debts, data.accounts, data.transactions]);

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
      Boolean(data.hideRiskyAssetsGlobal)
    );
  }, [liquidCashBalance, data.smartInvestmentNotes, totalLiabilities, data.hideRiskyAssetsGlobal]);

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
    else if (cashflowPeriod === '3months') from = format(subMonths(now, 3), 'yyyy-MM-dd');
    else if (cashflowPeriod === '6months') from = format(subMonths(now, 6), 'yyyy-MM-dd');
    else from = format(new Date(now.getFullYear(), 0, 1), 'yyyy-MM-dd');
    return { from, to };
  }, [cashflowPeriod]);

  const cashflowDataset = useMemo(() => {
    const days = differenceInCalendarDays(parseISO(cashflowBounds.to), parseISO(cashflowBounds.from)) + 1;
    const isDayAggregate = days <= 35;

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
      const groupKey = isDayAggregate ? t.date : t.date.slice(0, 7);
      const display = isDayAggregate
        ? format(parseISO(t.date), 'dd/MM')
        : format(parseISO(t.date.slice(0, 7) + '-01'), 'MM/yyyy');
      const full = isDayAggregate
        ? format(parseISO(t.date), 'dd/MM/yyyy')
        : `Tháng ${format(parseISO(t.date.slice(0, 7) + '-01'), 'MM/yyyy')}`;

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
    return [...map.values()].sort((a, b) => a.key.localeCompare(b.key));
  }, [data.transactions, cashflowBounds]);

  // Deterministic Cashflow Insight
  const cashflowInsight = useMemo(() => {
    if (income > expense) {
      return `Tháng này bạn đang thặng dư ${money(income - expense)} với tỷ lệ tiết kiệm đạt ${savingsRate}%.`;
    }
    if (expense > income) {
      return `Chi tiêu tháng này đang vượt thu nhập ${money(expense - income)}. Hãy cân nhắc cắt giảm các nhóm không thiết yếu.`;
    }
    return `Thu nhập và chi tiêu của bạn đang cân bằng ở mức ${money(income)}.`;
  }, [income, expense, savingsRate]);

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

  const mask = (val: string) => (showBalance ? val : '••••••••');

  return (
    <Box sx={{ pb: 6, width: '100%', maxWidth: '100%', minWidth: 0, boxSizing: 'border-box' }}>
      {/* 5.1. PAGE HEADER (Compact, Executive Fintech Header) */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', md: 'center' },
          gap: 2,
          mb: 3
        }}
      >
        <Box>
          <Typography
            variant="caption"
            sx={{
              fontWeight: 800,
              fontSize: 11.5,
              letterSpacing: '0.04em',
              color: 'var(--brand-primary)',
              textTransform: 'uppercase'
            }}
          >
            {greeting}
          </Typography>
          <Typography
            variant="h4"
            sx={{
              fontWeight: 850,
              fontSize: { xs: 21, sm: 26, md: 28 },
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

        {/* Right Controls: Month Selector, Visibility, + Thêm giao dịch */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: { xs: 0.75, sm: 1.25 },
            flexWrap: 'wrap',
            width: { xs: '100%', md: 'auto' },
            justifyContent: { xs: 'flex-start', sm: 'flex-end' }
          }}
        >
          {/* Month Selector Pill with MUI Select */}
          <Paper
            variant="outlined"
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              borderRadius: '6px',
              p: 0.5,
              bgcolor: 'background.paper',
              boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
              gap: 0.25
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
                  fontWeight: 800,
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
                  <MenuItem key={opt.value} value={opt.value} sx={{ fontSize: 12.5, fontWeight: opt.value === monthKey(new Date()) ? 800 : 500 }}>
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
          totalDebtOwed={(data.debts || []).filter(d => d.kind === 'owed').reduce((s, d) => s + (d.principal || 0), 0)}
          upcomingDebtPayment={(data.debts || []).find(d => d.kind === 'owed')?.principal || 0}
          nextDueDebtDate={(data.debts || []).find(d => d.kind === 'owed')?.dueDate}
          showBalance={showBalance}
          hideRiskyAssets={Boolean(data.hideRiskyAssetsGlobal)}
        />
      </Box>

      {/* 5.3. FINANCIAL HEALTH SPEEDOMETER GAUGES CLUSTER */}
      <Box id="tour-gauges-cluster" sx={{ mb: 3 }}>
        <FinancialHealthGaugeCluster />
      </Box>

      {/* 5.4. PINNED OVERVIEW MODULES (TRUY CẬP & THÊM NHANH) */}
      {pinnedModules.length > 0 && (
        <Paper
          variant="outlined"
          sx={{
            p: 2.5,
            mb: 3,
            borderRadius: '10px',
            bgcolor: 'background.paper',
            borderColor: 'primary.main',
            boxShadow: '0 2px 8px rgba(0,0,0,0.04)'
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2, flexWrap: 'wrap', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
              <Pin size={18} color="var(--brand-primary, #355E52)" />
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 800, fontSize: 15 }}>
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
              sx={{ fontWeight: 750, fontSize: '0.72rem' }}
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
                    <TrendingUp size={16} color="#2563EB" />
                    <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>Tài sản & Đầu tư</Typography>
                  </Box>
                  <IconButton size="small" onClick={() => togglePinModuleToOverview('assets')} title="Bỏ khỏi tổng quan">
                    <X size={14} />
                  </IconButton>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>Tổng vốn đầu tư:</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 800, color: 'text.primary' }}>
                    {mask(money((data.investments || []).reduce((s, a) => s + (a.totalCostBasis || 0), 0)))}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.25 }}>
                    {(data.investments || []).length} tài sản · {(data.smartInvestmentNotes || []).length} ghi chú vốn
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 1, borderTop: '1px solid var(--border-subtle)' }}>
                  <Button size="small" variant="contained" startIcon={<Plus size={14} />} onClick={() => navigate('/assets')} sx={{ textTransform: 'none', fontWeight: 750, fontSize: '0.75rem', borderRadius: '6px' }}>
                    + Thêm đầu tư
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
                    <Target size={16} color="#059669" />
                    <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>Mục tiêu tiết kiệm</Typography>
                  </Box>
                  <IconButton size="small" onClick={() => togglePinModuleToOverview('savings')} title="Bỏ khỏi tổng quan">
                    <X size={14} />
                  </IconButton>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>Đã tích lũy mục tiêu:</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 800, color: '#059669' }}>
                    {mask(money((data.goals || []).reduce((s, g) => s + goalSaved(g), 0)))}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.25 }}>
                    {(data.goals || []).length} mục tiêu đang theo dõi
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 1, borderTop: '1px solid var(--border-subtle)' }}>
                  <Button size="small" variant="contained" color="success" startIcon={<Plus size={14} />} onClick={() => navigate('/savings')} sx={{ textTransform: 'none', fontWeight: 750, fontSize: '0.75rem', borderRadius: '6px' }}>
                    + Thêm mục tiêu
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
                    <HandCoins size={16} color="#DC2626" />
                    <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>Quản lý nợ & Cho vay</Typography>
                  </Box>
                  <IconButton size="small" onClick={() => togglePinModuleToOverview('debts')} title="Bỏ khỏi tổng quan">
                    <X size={14} />
                  </IconButton>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>Tổng nợ cần thanh toán:</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 800, color: '#DC2626' }}>
                    {mask(money((data.debts || []).filter(d => d.kind === 'owed').reduce((s, d) => s + debtRemaining(d), 0)))}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.25 }}>
                    Cho vay: {mask(money((data.debts || []).filter(d => d.kind === 'lent').reduce((s, d) => s + debtRemaining(d), 0)))}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 1, borderTop: '1px solid var(--border-subtle)' }}>
                  <Button size="small" variant="contained" color="error" startIcon={<Plus size={14} />} onClick={() => navigate('/debts')} sx={{ textTransform: 'none', fontWeight: 750, fontSize: '0.75rem', borderRadius: '6px' }}>
                    + Thêm khoản nợ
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
                    <Briefcase size={16} color="#0D9488" />
                    <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>Thu nhập & Hợp đồng</Typography>
                  </Box>
                  <IconButton size="small" onClick={() => togglePinModuleToOverview('income')} title="Bỏ khỏi tổng quan">
                    <X size={14} />
                  </IconButton>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>Hợp đồng dự kiến:</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 800, color: '#0D9488' }}>
                    {mask(money((data.incomeContracts || []).reduce((s, c) => s + (c.totalContractValue || 0), 0)))}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.25 }}>
                    {(data.incomeContracts || []).length} hợp đồng / dự án
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 1, borderTop: '1px solid var(--border-subtle)' }}>
                  <Button size="small" variant="contained" startIcon={<Plus size={14} />} onClick={() => navigate('/income')} sx={{ textTransform: 'none', fontWeight: 750, fontSize: '0.75rem', borderRadius: '6px', bgcolor: '#0D9488', '&:hover': { bgcolor: '#0f766e' } }}>
                    + Thêm hợp đồng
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
                    <ChartPie size={16} color="#7C3AED" />
                    <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>Ngân sách chi tiêu</Typography>
                  </Box>
                  <IconButton size="small" onClick={() => togglePinModuleToOverview('budgets')} title="Bỏ khỏi tổng quan">
                    <X size={14} />
                  </IconButton>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>Tổng hạn mức chi tiêu:</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 800, color: '#7C3AED' }}>
                    {mask(money(totalBudgetLimit))}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.25 }}>
                    Đã dùng {budgetUsagePct}% · Còn lại: {mask(money(remainingBudget))}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 1, borderTop: '1px solid var(--border-subtle)' }}>
                  <Button size="small" variant="contained" startIcon={<Plus size={14} />} onClick={() => navigate('/budgets')} sx={{ textTransform: 'none', fontWeight: 750, fontSize: '0.75rem', borderRadius: '6px', bgcolor: '#7C3AED', '&:hover': { bgcolor: '#6d28d9' } }}>
                    + Tạo ngân sách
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
                    <CalendarClock size={16} color="#EA580C" />
                    <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>Giao dịch định kỳ</Typography>
                  </Box>
                  <IconButton size="small" onClick={() => togglePinModuleToOverview('recurring')} title="Bỏ khỏi tổng quan">
                    <X size={14} />
                  </IconButton>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>Lịch định kỳ hoạt động:</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 800, color: '#EA580C' }}>
                    {(data.recurring || []).filter(r => r.active).length} lịch
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.25 }}>
                    Tự động ghi nhận định kỳ hàng tuần / tháng
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 1, borderTop: '1px solid var(--border-subtle)' }}>
                  <Button size="small" variant="contained" startIcon={<Plus size={14} />} onClick={() => navigate('/recurring')} sx={{ textTransform: 'none', fontWeight: 750, fontSize: '0.75rem', borderRadius: '6px', bgcolor: '#EA580C', '&:hover': { bgcolor: '#c2410c' } }}>
                    + Tạo định kỳ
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
                    <Calendar size={16} color="#2563EB" />
                    <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>Lịch thu chi</Typography>
                  </Box>
                  <IconButton size="small" onClick={() => togglePinModuleToOverview('calendar')} title="Bỏ khỏi tổng quan">
                    <X size={14} />
                  </IconButton>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>Theo dõi lịch thu chi:</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 800, color: '#2563EB' }}>
                    Tháng {format(selectedMonthDate, 'MM/yyyy')}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.25 }}>
                    Xem các ngày phát sinh dòng tiền & sự kiện
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 1, borderTop: '1px solid var(--border-subtle)' }}>
                  <Button size="small" variant="contained" startIcon={<Plus size={14} />} onClick={() => navigate('/transactions?tab=calendar')} sx={{ textTransform: 'none', fontWeight: 750, fontSize: '0.75rem', borderRadius: '6px' }}>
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
          gap: 2.5,
          mt: 3,
          mb: 3,
          width: '100%',
          maxWidth: '100%',
          minWidth: 0
        }}
      >
        {/* SECTION 6: DÒNG TIỀN (INCOME VS EXPENSE) */}
        <Paper
          variant="outlined"
          sx={{
            p: 2.5,
            borderRadius: '6px',
            bgcolor: 'background.paper',
            borderColor: 'var(--border-subtle)',
            boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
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
              <Typography variant="subtitle1" sx={{ fontWeight: 800, fontSize: 16 }}>
                Dòng tiền Hợp nhất
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12 }}>
                Biểu đồ kết hợp: Cột Thu/Chi và Đường cong Thặng dư ròng
              </Typography>
            </Box>

            {/* Top-Right Controls: MUI Period Select + Top-Right Fullscreen Expand Button */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, alignSelf: { xs: 'flex-end', sm: 'center' } }}>
              <FormControl size="small" sx={{ minWidth: 140 }}>
                <InputLabel id="cashflow-period-label" sx={{ fontSize: 12 }}>Chọn thời gian</InputLabel>
                <Select
                  labelId="cashflow-period-label"
                  label="Chọn thời gian"
                  value={cashflowPeriod}
                  onChange={e => setCashflowPeriod(e.target.value as CashflowPeriod)}
                  sx={{ height: 34, fontSize: 12, fontWeight: 700, borderRadius: '6px' }}
                >
                  <MenuItem value="7days">7 ngày qua</MenuItem>
                  <MenuItem value="30days">30 ngày qua</MenuItem>
                  <MenuItem value="3months">3 tháng gần nhất</MenuItem>
                  <MenuItem value="6months">6 tháng gần nhất</MenuItem>
                  <MenuItem value="year">12 tháng qua</MenuItem>
                </Select>
              </FormControl>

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
                width: '100%',
                minWidth: cashflowDataset.length > 10 ? Math.max(500, cashflowDataset.length * 36) : '100%',
                height: { xs: 250, sm: 280 }
              }}
            >
              {cashflowDataset.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={cashflowDataset} margin={{ top: 10, right: 10, left: -14, bottom: 12 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                    <XAxis
                      dataKey="displayDate"
                      stroke="var(--text-secondary)"
                      fontSize={10}
                      tickLine={false}
                      axisLine={{ stroke: 'var(--border-subtle)' }}
                    />
                    <YAxis
                      stroke="var(--text-secondary)"
                      fontSize={10}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={val => shortMoney(val)}
                      width={48}
                    />
                    <ReferenceLine y={0} stroke="var(--border-subtle)" strokeWidth={1} />
                    <RechartsTooltip
                      content={({ active, payload, label }: any) => {
                        if (!active || !payload || !payload.length) return null;
                        const d = payload[0]?.payload;
                        if (!d) return null;
                        return (
                          <Box
                            sx={{
                              bgcolor: 'background.paper',
                              border: '1px solid var(--border-subtle)',
                              borderRadius: '6px',
                              p: 1.5,
                              boxShadow: '0 8px 20px rgba(0,0,0,0.22)',
                              minWidth: 200
                            }}
                          >
                            <Typography variant="caption" sx={{ fontWeight: 800, color: 'text.primary', display: 'block', mb: 0.75 }}>
                              {d.fullDate || label}
                            </Typography>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                              <Typography variant="caption" sx={{ color: 'text.secondary' }}>Thu nhập:</Typography>
                              <Typography variant="caption" sx={{ fontWeight: 800, color: 'var(--accent-income)' }}>
                                +{money(d.income)}
                              </Typography>
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                              <Typography variant="caption" sx={{ color: 'text.secondary' }}>Chi tiêu:</Typography>
                              <Typography variant="caption" sx={{ fontWeight: 800, color: 'var(--accent-expense)' }}>
                                -{money(d.expense)}
                              </Typography>
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', pt: 0.5, borderTop: '1px dashed var(--border-subtle)' }}>
                              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700 }}>Chênh lệch:</Typography>
                              <Typography variant="caption" sx={{ fontWeight: 850, color: d.net >= 0 ? 'var(--accent-income)' : 'var(--accent-expense)' }}>
                                {d.net >= 0 ? '+' : ''}{money(d.net)}
                              </Typography>
                            </Box>
                          </Box>
                        );
                      }}
                    />
                    <Bar dataKey="income" name="Thu nhập" fill="#15966B" radius={[4, 4, 0, 0]} maxBarSize={28} />
                    <Bar dataKey="expense" name="Chi tiêu" fill="#D65B58" radius={[4, 4, 0, 0]} maxBarSize={28} />
                    <Line
                      type="monotone"
                      dataKey="net"
                      name="Thặng dư ròng"
                      stroke="#4E7BC5"
                      strokeWidth={2.5}
                      dot={{ r: 2.5, fill: '#4E7BC5', strokeWidth: 1.5, stroke: 'var(--bg-surface)' }}
                      activeDot={{ r: 5 }}
                    />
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
            <Typography variant="caption" sx={{ color: 'text.primary', fontWeight: 650, fontSize: 12 }}>
              {cashflowInsight}
            </Typography>
          </Box>
        </Paper>

        {/* SECTION 7: CHI TIÊU THEO DANH MỤC (EXPENSE DONUT & RANKING) */}
        <Paper
          variant="outlined"
          sx={{
            p: 2.5,
            borderRadius: '6px',
            bgcolor: 'background.paper',
            borderColor: 'var(--border-subtle)',
            boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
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
              <Typography variant="subtitle1" sx={{ fontWeight: 800, fontSize: 16 }}>
                Chi tiêu theo danh mục
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12 }}>
                Tháng {format(selectedMonthDate, 'MM/yyyy')}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Link to="/reports" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 12, fontWeight: 700, color: 'var(--brand-primary)', textDecoration: 'none' }}>
                <span>Chi tiết</span>
                <ArrowRight size={13} />
              </Link>
              <FullscreenButton onClick={() => setFullscreenExpenseOpen(true)} title="Mở rộng xem cơ cấu chi tiêu toàn màn hình" />
            </Box>
          </Box>

          {expenseCategories.length ? (
            <>
              {/* Donut Chart with Recharts */}
              <Box sx={{ width: '100%', height: 180, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsPieChart>
                    <Pie
                      data={expenseCategories}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={75}
                      paddingAngle={3}
                    >
                      {expenseCategories.map((entry, index) => (
                        <Cell key={`dash-cell-${index}`} fill={entry.color || '#27866A'} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      formatter={(val: any) => [money(Number(val)), 'Chi tiêu']}
                      contentStyle={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        borderRadius: '4px',
                        fontSize: 12,
                        fontWeight: 650
                      }}
                    />
                  </RechartsPieChart>
                </ResponsiveContainer>
              </Box>

              {/* Top 3 Categories - Card Dòng Phân Tách Rõ Ràng */}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25, mt: 1 }}>
                {expenseCategories.slice(0, 3).map((c, idx) => (
                  <Box
                    key={c.id}
                    sx={{
                      p: 1.25,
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
                            fontWeight: 800,
                            bgcolor: idx === 0 ? 'rgba(21, 150, 107, 0.15)' : 'action.selected',
                            color: idx === 0 ? 'var(--accent-income)' : 'text.secondary'
                          }}
                        />
                        <CategoryAvatarBadge categoryId={c.id} categoryName={c.name} txType="expense" />
                        <Typography variant="body2" sx={{ fontWeight: 750, fontSize: 13 }}>
                          {c.name}
                        </Typography>
                      </Box>
                      <Typography variant="caption" sx={{ fontWeight: 850, fontVariantNumeric: 'tabular-nums', fontSize: 12.5 }}>
                        {money(c.value)}{' '}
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
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2, flexWrap: 'wrap', gap: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <Box
              sx={{
                width: 36,
                height: 36,
                borderRadius: '8px',
                bgcolor: 'rgba(37, 99, 235, 0.1)',
                color: '#2563EB',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Calendar size={18} />
            </Box>
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 800, fontSize: '1.05rem' }}>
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
              sx={{ textTransform: 'none', fontWeight: 650, borderRadius: '6px', fontSize: '0.78rem' }}
            >
              {showOverviewCalendar ? 'Thu gọn lịch' : 'Mở rộng lịch'}
            </Button>
            <Button
              size="small"
              variant="text"
              endIcon={<ArrowRight size={14} />}
              onClick={() => navigate('/transactions?tab=calendar')}
              sx={{ textTransform: 'none', fontWeight: 700, fontSize: '0.78rem' }}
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
            boxShadow: 'var(--card-inset-shadow)',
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
              <Typography variant="subtitle1" sx={{ fontWeight: 800, fontSize: 16 }}>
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
                  fontWeight: 750,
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
                  <TableCell sx={{ fontWeight: 800, fontSize: 12, whiteSpace: 'nowrap' }}>Giao dịch</TableCell>
                  <TableCell sx={{ fontWeight: 800, fontSize: 12, whiteSpace: 'nowrap' }}>Tài khoản</TableCell>
                  <TableCell sx={{ fontWeight: 800, fontSize: 12, whiteSpace: 'nowrap' }}>Ngày</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 800, fontSize: 12, whiteSpace: 'nowrap' }}>
                    Số tiền
                  </TableCell>
                  <TableCell align="center" sx={{ fontWeight: 800, fontSize: 12, whiteSpace: 'nowrap' }}>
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
                            <Typography variant="body2" sx={{ fontWeight: 750, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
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
                            fontWeight: 850,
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
                          sx={{ height: 18, fontSize: 9.5, fontWeight: 700 }}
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
                      <Typography variant="body2" sx={{ fontWeight: 750, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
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
                      fontWeight: 900,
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
            sx={{
              p: 2.25,
              borderRadius: '6px',
              background: 'var(--card-inset-bg)',
              boxShadow: 'var(--card-inset-shadow)',
              minWidth: 0,
              maxWidth: '100%',
              overflow: 'hidden'
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 800, fontSize: 15 }}>
                  Ngân sách tháng này
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11.5 }}>
                  Đã chi {mask(money(totalBudgetSpent))} / {mask(money(totalBudgetLimit))}
                </Typography>
              </Box>
              <Link to="/budgets" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 12, fontWeight: 700, color: 'var(--brand-primary)', textDecoration: 'none' }}>
                <span>Quản lý</span>
                <ArrowRight size={13} />
              </Link>
            </Box>

            {/* Total Budget Progress */}
            <Box sx={{ mb: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                <Typography variant="caption" sx={{ fontWeight: 700 }}>
                  Còn lại: {mask(money(remainingBudget))}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 800,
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
                    bgcolor: budgetUsagePct >= 100 ? '#ef4444' : budgetUsagePct >= 80 ? '#f59e0b' : '#16865B',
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
                        <Typography variant="body2" sx={{ fontWeight: 650, fontSize: 12.5 }}>
                          {b.name}
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{
                            fontWeight: 800,
                            color: isExceeded ? 'var(--accent-expense)' : isWarning ? 'var(--accent-warning)' : 'text.secondary'
                          }}
                        >
                          {mask(shortMoney(spent))} / {shortMoney(b.limit)} ({pct}%)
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
                            bgcolor: isExceeded ? '#ef4444' : isWarning ? '#f59e0b' : '#16865B',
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
              boxShadow: 'var(--card-inset-shadow)',
              minWidth: 0,
              maxWidth: '100%',
              overflow: 'hidden'
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 800, fontSize: 15 }}>
                Tài khoản & Mục tiêu
              </Typography>
              <Link to="/accounts" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 12, fontWeight: 700, color: 'var(--brand-primary)', textDecoration: 'none' }}>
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
                      <Typography variant="body2" sx={{ fontWeight: 700, fontSize: 12.5 }}>
                        {a.name}
                      </Typography>
                    </Box>
                    <Typography
                      variant="body2"
                      sx={{
                        fontWeight: 800,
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
                  <Typography variant="caption" sx={{ fontWeight: 800, color: 'text.secondary' }}>
                    MỤC TIÊU TÍCH LŨY
                  </Typography>
                  <Link to="/savings" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11, fontWeight: 700, color: 'var(--brand-primary)', textDecoration: 'none' }}>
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
                          <Typography variant="body2" sx={{ fontWeight: 700, fontSize: 12 }}>
                            {g.name}
                          </Typography>
                        </Box>
                        <Typography variant="caption" sx={{ fontWeight: 800 }}>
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
                            bgcolor: pct >= 100 ? '#16865B' : '#5479AD',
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
                    <ComposedChart data={cashflowDataset} margin={{ top: 20, right: 30, left: 15, bottom: 25 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                      <XAxis dataKey="displayDate" stroke="var(--text-secondary)" fontSize={11} tickLine={false} />
                      <YAxis stroke="var(--text-secondary)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={val => shortMoney(val)} width={62} />
                      <ReferenceLine y={0} stroke="var(--border-subtle)" strokeWidth={1} />
                      <Bar dataKey="income" name="Thu nhập" fill="var(--accent-income)" radius={[4, 4, 0, 0]} maxBarSize={50} />
                      <Bar dataKey="expense" name="Chi tiêu" fill="var(--accent-expense)" radius={[4, 4, 0, 0]} maxBarSize={50} />
                      <Line type="monotone" dataKey="net" name="Thặng dư ròng" stroke="#8B5CF6" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 7 }} />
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
                gridTemplateColumns: { xs: '1fr', md: '1.2fr 1fr' },
                gap: { xs: 2, md: 3 },
                height: '100%',
                minHeight: height,
                width: '100%',
                alignItems: 'center'
              }}
            >
              <Box sx={{ width: '100%', height: '100%', minHeight: { xs: 260, sm: 360 }, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsPieChart>
                    <Pie data={expenseCategories} dataKey="value" nameKey="name" innerRadius={80} outerRadius={130} paddingAngle={3}>
                      {expenseCategories.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                  </RechartsPieChart>
                </ResponsiveContainer>
              </Box>
              <Box sx={{ display: 'grid', gap: 1.25, maxHeight: height, overflowY: 'auto', p: 0.5 }}>
                {expenseCategories.map((c, i) => (
                  <Box key={c.name} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1.25, borderRadius: '6px', bgcolor: 'action.hover' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: c.color }} />
                      <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.85rem' }}>{i + 1}. {c.name}</Typography>
                    </Box>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, fontSize: '0.88rem' }}>{money(c.value)}</Typography>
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
                    <TableCell sx={{ fontWeight: 800 }}>Giao dịch</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>Tài khoản nguồn</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>Ngày</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 800 }}>Số tiền</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 800 }}>Trạng thái</TableCell>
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
                                <Typography variant="body2" sx={{ fontWeight: 750 }}>{t.name}</Typography>
                                {t.note && <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>{t.note}</Typography>}
                              </Box>
                            </Box>
                          </TableCell>
                          <TableCell>{acc?.name}</TableCell>
                          <TableCell sx={{ color: 'text.secondary' }}>{dateLabel(t.date)}</TableCell>
                          <TableCell align="right">
                            <Typography variant="body2" sx={{ fontWeight: 800, color: t.type === 'income' ? 'var(--accent-income)' : 'text.primary' }}>
                              {t.type === 'income' ? '+' : '-'}{money(t.amount)}
                            </Typography>
                          </TableCell>
                          <TableCell align="center">
                            <Chip label={t.status === 'completed' ? 'Hoàn tất' : 'Chờ xử lý'} size="small" color={t.status === 'completed' ? 'success' : 'default'} />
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
  );
}
