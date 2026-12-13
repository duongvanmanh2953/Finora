import { useMemo, useState } from 'react';
import { PrivateAmount } from '../../components/common/PrivateAmount';
import {
  format,
  parseISO,
  startOfMonth,
  startOfYear,
  subDays
} from 'date-fns';
import {
  Download,
  TrendingUp,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  PieChart as PieIcon,
  Layers,
  Table as TableIcon,
  LayoutList
} from 'lucide-react';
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
import {
  Box,
  Button,
  Paper,
  Chip,
  Typography,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
  useMediaQuery,
  useTheme
} from '@mui/material';

import { useFinance } from '../../store';
import {
  downloadCsv,
  formatPercent,
  getPercentChangeColor,
  inRange,
  money,
  netWorth,
  netWorthAt,
  shortMoney,
  totals
} from '../../lib/finance';
import { Empty, PageHead } from '../../components/ui';
import { HelpButton } from '../../components/HelpButton';
import { HorizontalScrollBox } from '../../components/common/HorizontalScrollBox';
import { FullscreenModal, FullscreenButton, FullscreenChartContent } from '../../components/ui/FullscreenModal';
import { canUsePeriodInReport, isProUser } from '../../lib/subscription';
import { MuiSelect, MuiDatePicker } from '../../components/mui/MuiInputs';
import { CategoryAvatarBadge } from '../../lib/brandBadges';
import { MonthlyBalanceRolloverSection } from '../accounts/MonthlyBalanceRolloverSection';
import { FinancialAssetSavingsSection } from './FinancialAssetSavingsSection';
import { FinancialHealthFutureSection } from './FinancialHealthFutureSection';
import { FinancialPlanningSuite } from './FinancialPlanningSuite';

type Period = '7days' | '30days' | 'month' | 'year' | 'custom';

// Helpers to format Vietnamese dd/MM/yyyy standard dates
const formatVnDate = (isoStr: string) => {
  try {
    return format(parseISO(isoStr), 'dd/MM/yyyy');
  } catch {
    return isoStr;
  }
};

const formatVnMonth = (isoStr: string) => {
  try {
    const fullIso = isoStr.length === 7 ? `${isoStr}-01` : isoStr;
    return format(parseISO(fullIso), 'MM/yyyy');
  } catch {
    return isoStr;
  }
};

export default function Reports() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const isCompactViewport = useMediaQuery(theme.breakpoints.down('sm'));
  const data = useFinance(s => s.data)!;
  const balanceVisible = useFinance(s => s.balanceVisible);
  const openPricing = useFinance(s => s.openPricing);

  // Time filters
  const [period, setPeriod] = useState<Period>('month');
  const [from, setFrom] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [to, setTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [account, setAccount] = useState('all');
  const [category, setCategory] = useState('all');

  // Interactive Series Toggles for Composed Chart
  const [showIncome, setShowIncome] = useState(true);
  const [showExpense, setShowExpense] = useState(true);
  const [showNet, setShowNet] = useState(true);
  const [showNetWorth, setShowNetWorth] = useState(false);
  const [showSavingsRate, setShowSavingsRate] = useState(false);
  const [fullscreenChartOpen, setFullscreenChartOpen] = useState(false);
  const [timelineViewMode, setTimelineViewMode] = useState<'cards' | 'table'>('cards');
  const [activeReportTab, setActiveReportTab] = useState<'all' | 'overview' | 'rollover' | 'savings' | 'health' | 'planning'>('overview');

  const isPro = isProUser(data);

  const handlePeriodPreset = (newPeriod: Period) => {
    if (newPeriod !== 'month' && !canUsePeriodInReport(data, newPeriod as any)) {
      openPricing('Xem báo cáo đa kỳ (7 ngày/30 ngày/Năm/Tùy chỉnh) là đặc quyền Tích Sản VIP Gold');
      return;
    }
    setPeriod(newPeriod);
    const now = new Date();
    if (newPeriod === '7days') {
      setFrom(format(subDays(now, 6), 'yyyy-MM-dd'));
      setTo(format(now, 'yyyy-MM-dd'));
    } else if (newPeriod === '30days') {
      setFrom(format(subDays(now, 29), 'yyyy-MM-dd'));
      setTo(format(now, 'yyyy-MM-dd'));
    } else if (newPeriod === 'month') {
      const financialDay = data.user.financialMonthStart || 1;
      const fStart = new Date(
        now.getFullYear(),
        now.getMonth() - (now.getDate() < financialDay ? 1 : 0),
        financialDay
      );
      setFrom(format(fStart, 'yyyy-MM-dd'));
      setTo(format(now, 'yyyy-MM-dd'));
    } else if (newPeriod === 'year') {
      setFrom(format(startOfYear(now), 'yyyy-MM-dd'));
      setTo(format(now, 'yyyy-MM-dd'));
    }
  };

  const bounds = useMemo(() => ({ from, to }), [from, to]);

  const filtered = useMemo(() => {
    return data.transactions.filter(
      t =>
        inRange(t, bounds.from, bounds.to) &&
        (account === 'all' || t.accountId === account || t.toAccountId === account) &&
        (category === 'all' || t.categoryId === category)
    );
  }, [data.transactions, bounds.from, bounds.to, account, category]);

  const result = totals(filtered);
  const difference = result.income - result.expense;
  const savingsRate = result.income > 0 ? Math.round((difference / result.income) * 100) : 0;

  const duration = Math.max(
    1,
    Math.ceil((new Date(bounds.to).getTime() - new Date(bounds.from).getTime()) / 86400000) + 1
  );

  // Compare with prior equivalent period
  const priorFrom = format(subDays(new Date(bounds.from), duration), 'yyyy-MM-dd');
  const priorTo = format(subDays(new Date(bounds.from), 1), 'yyyy-MM-dd');
  const previous = totals(
    data.transactions.filter(
      t =>
        inRange(t, priorFrom, priorTo) &&
        (account === 'all' || t.accountId === account || t.toAccountId === account) &&
        (category === 'all' || t.categoryId === category)
    )
  );

  const incomeChange = previous.income
    ? Math.round(((result.income - previous.income) / previous.income) * 100)
    : 0;

  const expenseChange = previous.expense
    ? Math.round(((result.expense - previous.expense) / previous.expense) * 100)
    : 0;

  // Expense categories ranking
  const expenseCategories = useMemo(() => {
    const list = data.categories
      .filter(c => c.type === 'expense')
      .map(c => {
        const spent = filtered
          .filter(t => t.type === 'expense' && t.status === 'completed' && t.categoryId === c.id)
          .reduce((n, t) => n + t.amount, 0);
        return {
          id: c.id,
          name: c.name,
          value: spent,
          color: c.color,
          pct: result.expense > 0 ? Math.round((spent / result.expense) * 100) : 0
        };
      })
      .filter(c => c.value > 0)
      .sort((a, b) => b.value - a.value);

    return list;
  }, [data.categories, filtered, result.expense]);

  // Unified Composed Dataset (Inflow + Outflow + Net Surplus/Deficit + Net Worth)
  const unifiedTrend = useMemo(() => {
    const isDayAggregate = duration <= 35;
    const map = new Map<
      string,
      {
        key: string;
        fullDate: string;
        displayDate: string;
        shortLabel: string;
        income: number;
        expense: number;
        net: number;
        netWorth: number;
        savingsRate: number;
      }
    >();

    for (const t of filtered) {
      if (t.type === 'transfer' || t.status !== 'completed') continue;
      const groupKey = isDayAggregate ? t.date : t.date.slice(0, 7);
      const existing = map.get(groupKey) || {
        key: groupKey,
        fullDate: t.date,
        displayDate: isDayAggregate ? formatVnDate(t.date) : `Tháng ${formatVnMonth(t.date)}`,
        shortLabel: isDayAggregate ? format(parseISO(t.date), 'dd/MM') : formatVnMonth(t.date),
        income: 0,
        expense: 0,
        net: 0,
        netWorth: 0,
        savingsRate: 0
      };
      existing[t.type] += t.amount;
      existing.net = existing.income - existing.expense;
      existing.savingsRate =
        existing.income > 0 ? Math.round(((existing.income - existing.expense) / existing.income) * 100) : 0;
      map.set(groupKey, existing);
    }

    const sorted = [...map.values()].sort((a, b) => a.key.localeCompare(b.key));

    // Calculate actual net worth at each milestone
    for (const row of sorted) {
      row.netWorth = netWorthAt(data, row.fullDate);
    }

    return sorted;
  }, [filtered, duration, data]);

  // Cashflow Waterfall Reconciliation Data
  const startNetWorth = useMemo(() => netWorthAt(data, bounds.from), [data, bounds.from]);
  const endNetWorth = useMemo(() => netWorthAt(data, bounds.to), [data, bounds.to]);
  const netWorthDelta = endNetWorth - startNetWorth;
  const netWorthGrowthPct = startNetWorth > 0 ? Math.round((netWorthDelta / startNetWorth) * 100) : 0;

  const handleExportCsv = () => {
    if (!isPro) {
      openPricing('Xuất dữ liệu báo cáo phân tích CSV/Excel là tính năng Tích Sản VIP Gold');
      return;
    }
    const csv = [
      ['Khoảng thời gian', formatVnDate(bounds.from), formatVnDate(bounds.to)],
      ['Tổng thu nhập', result.income],
      ['Tổng chi tiêu', result.expense],
      ['Thặng dư ròng', difference],
      ['Tỷ lệ tiết kiệm', `${savingsRate}%`],
      [],
      ['Danh mục', 'Số tiền chi', 'Tỷ lệ %'],
      ...expenseCategories.map(c => [c.name, c.value, `${c.pct}%`])
    ];
    downloadCsv('finora-bao-cao.csv', csv);
  };

  // Custom Fintech Tooltip for Composed Chart
  const CustomComposedTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload.length) return null;
    const item = payload[0]?.payload;
    if (!item) return null;

    return (
      <Box
        sx={{
          bgcolor: 'background.paper',
          border: '1px solid var(--border-subtle)',
          borderRadius: '8px',
          p: 1.75,
          boxShadow: '0 12px 28px rgba(0,0,0,0.28)',
          minWidth: 230
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 1.25, pb: 1, borderBottom: '1px solid var(--border-subtle)' }}>
          <Calendar size={13} color="var(--brand-primary)" />
          <Typography variant="caption" sx={{ fontWeight: 600, fontSize: 12.5, color: 'text.primary' }}>
            Thời gian: {item.displayDate}
          </Typography>
        </Box>

        {showIncome && (
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'var(--accent-income-fill)' }} />
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12 }}>Thu nhập:</Typography>
            </Box>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'var(--accent-income)', fontVariantNumeric: 'tabular-nums' }}>
              +{<PrivateAmount>{money(item.income)}</PrivateAmount>}
            </Typography>
          </Box>
        )}

        {showExpense && (
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'var(--accent-expense)' }} />
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12 }}>Chi tiêu:</Typography>
            </Box>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'var(--accent-expense)', fontVariantNumeric: 'tabular-nums' }}>
              -{<PrivateAmount>{money(item.expense)}</PrivateAmount>}
            </Typography>
          </Box>
        )}

        {showNet && (
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.75, pt: 0.5, borderTop: '1px dashed var(--border-subtle)' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'var(--chart-net)' }} />
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12, fontWeight: 600 }}>Dòng tiền ròng:</Typography>
            </Box>
            <Typography variant="caption" sx={{ fontWeight: 600, color: item.net >= 0 ? 'var(--accent-income)' : 'var(--accent-expense)', fontVariantNumeric: 'tabular-nums' }}>
              {item.net >= 0 ? '+' : ''}{<PrivateAmount>{money(item.net)}</PrivateAmount>}
            </Typography>
          </Box>
        )}

        {showNetWorth && (
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 0.5, pt: 0.5, borderTop: '1px dashed var(--border-subtle)' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'var(--chart-income)' }} />
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12, fontWeight: 600 }}>Tài sản ròng:</Typography>
            </Box>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'var(--brand-primary)', fontVariantNumeric: 'tabular-nums' }}>
              {<PrivateAmount>{money(item.netWorth)}</PrivateAmount>}
            </Typography>
          </Box>
        )}

        {item.income > 0 && (
          <Box sx={{ mt: 1, pt: 0.75, display: 'flex', justifyContent: 'space-between', alignItems: 'center', bgcolor: 'action.hover', px: 1, py: 0.4, borderRadius: 1.5 }}>
            <Typography variant="caption" sx={{ fontSize: 11, color: 'text.secondary' }}>Tỷ lệ tiết kiệm:</Typography>
            <Typography variant="caption" sx={{ fontWeight: 600, fontSize: 11, color: item.savingsRate >= 20 ? 'var(--accent-income)' : 'var(--accent-warning)' }}>
              {item.savingsRate}%
            </Typography>
          </Box>
        )}
      </Box>
    );
  };

  const renderHeroComposedChart = (
    chartHeight: number | `${number}%` = 380,
    _chartWidth: number | `${number}%` = '100%',
    isFullscreen = false
  ) => {
    // When isFullscreen, auto expand horizontally as much as possible for full info
    const minCalculatedWidth = isFullscreen
      ? (unifiedTrend.length > 6 ? Math.max(760, unifiedTrend.length * 60) : '100%')
      : (isCompactViewport ? '100%' : (unifiedTrend.length > 7 ? Math.max(520, unifiedTrend.length * 44) : '100%'));
    const renderedHeight = unifiedTrend.length ? chartHeight : (isCompactViewport ? 140 : 180);

    return (
      <Box
        sx={{
          width: '100%',
          maxWidth: '100%',
          minWidth: 0,
          height: isFullscreen ? '100%' : 'auto',
          flex: isFullscreen ? 1 : 'unset',
          overflowX: 'auto',
          overflowY: 'hidden',
          WebkitOverflowScrolling: 'touch',
          pb: isFullscreen ? 0 : 0.5,
          '&::-webkit-scrollbar': { height: 6 },
          '&::-webkit-scrollbar-track': { bgcolor: 'transparent' },
          '&::-webkit-scrollbar-thumb': {
            bgcolor: 'var(--border-subtle)',
            borderRadius: 3,
            '&:hover': { bgcolor: 'var(--text-muted)' }
          }
        }}
      >
        <Box
          sx={{
            width: '100%',
            minWidth: minCalculatedWidth,
            height: renderedHeight,
            minHeight: typeof renderedHeight === 'number' ? renderedHeight : 180
          }}
        >
          {unifiedTrend.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={unifiedTrend}
                margin={{ top: 16, right: isCompactViewport ? 8 : (showNetWorth && showSavingsRate ? 88 : showNetWorth ? 42 : showSavingsRate ? 58 : 22), left: 0, bottom: 24 }}
              >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
              <XAxis
                dataKey="shortLabel"
                stroke="var(--text-secondary)"
                fontSize={isCompactViewport ? 10 : 11}
                minTickGap={isCompactViewport ? 24 : 12}
                tickMargin={8}
                tickLine={false}
                axisLine={{ stroke: 'var(--border-subtle)' }}
              />
              <YAxis
                yAxisId="cashflow"
                stroke="var(--text-secondary)"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={val => balanceVisible ? shortMoney(val) : '•••'}
                tickMargin={8}
                width={isCompactViewport ? 48 : 66}
              />
              {showNetWorth && (
                <YAxis
                  yAxisId="wealth"
                  orientation="right"
                  stroke="var(--chart-income)"
                  fontSize={11.5}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={val => balanceVisible ? shortMoney(val) : '•••'}
                  tickMargin={8}
                  width={52}
                />
              )}
              {showSavingsRate && (
                <YAxis yAxisId="rate" orientation="right" stroke="var(--chart-net)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={value => `${value}%`} domain={['dataMin - 10', 'dataMax + 10']} width={46} />
              )}
              <ReferenceLine yAxisId="cashflow" y={0} stroke="var(--border-subtle)" strokeWidth={1.5} />
              <RechartsTooltip cursor={false} content={<CustomComposedTooltip />} />

              {showIncome && (
                <Bar
                  yAxisId="cashflow"
                  dataKey="income"
                  name="Thu nhập"
                  fill="var(--chart-income)"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
              )}
              {showExpense && (
                <Bar
                  yAxisId="cashflow"
                  dataKey="expense"
                  name="Chi tiêu"
                  fill="var(--chart-expense)"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
              )}
              {showNet && (
                <Bar
                  yAxisId="cashflow"
                  dataKey="net"
                  name="Dòng tiền ròng"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={20}
                >
                  {unifiedTrend.map((item, index) => <Cell key={`net-${index}`} fill={item.net >= 0 ? 'var(--accent-income)' : 'var(--accent-expense)'} />)}
                </Bar>
              )}
              {showNetWorth && (
                <Line
                  yAxisId="wealth"
                  type="monotone"
                  dataKey="netWorth"
                  name="Tài sản ròng"
                  stroke="var(--chart-income)"
                  strokeWidth={2.75}
                  dot={{ r: 2.5, fill: 'var(--chart-income)', strokeWidth: 1.5, stroke: 'var(--bg-surface)' }}
                  activeDot={{ r: 5 }}
                />
              )}
              {showSavingsRate && (
                <Line yAxisId="rate" type="monotone" dataKey="savingsRate" name="Tỷ lệ tiết kiệm" stroke="var(--chart-net)" strokeWidth={2.5} strokeDasharray="5 3" dot={false} activeDot={{ r: 5 }} />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        ) : (
          <Box sx={{ height: renderedHeight, minHeight: renderedHeight, display: 'flex', alignItems: 'center', justifyContent: 'center', px: 2 }}>
            <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: 'center', fontSize: 13 }}>
              Chưa có dữ liệu dòng tiền trong khoảng thời gian này
            </Typography>
          </Box>
        )}
      </Box>
    </Box>
    );
  };

  return (
    <>
      <PageHead
        title="Báo cáo & Thống kê"
        subtitle="Dòng tiền, số dư và tài sản trong kỳ."
        actions={
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <HelpButton pageKey="reports" />
            <Button
              variant="contained"
              color="primary"
              startIcon={<Download size={14} />}
              onClick={handleExportCsv}
              sx={{ fontWeight: 600, fontSize: 13 }}
            >
              Xuất CSV {!isPro && '(Pro)'}
            </Button>
          </Box>
        }
      />

      <HorizontalScrollBox ariaLabel="Các nhóm báo cáo" buttonSize={28} scrollStep={180} sx={{ mb: 1.25 }} contentSx={{ pb: 0.25 }}>
        <Box role="group" aria-label="Loại báo cáo" sx={{ display: 'flex', flexWrap: 'nowrap', minWidth: 'max-content' }}>
        {([
          ['all', 'Tất cả', 1],
          ['health', 'Sức khỏe tài chính', 3],
          ['overview', 'Dòng tiền', 2],
          ['rollover', 'Chuyển số dư', 3],
          ['savings', 'Tài sản & tiết kiệm', 3],
          ['planning', 'Kế hoạch dài hạn', 3]
        ] as const).map(([tab, label]) => (
          <Button
            key={tab}
            className="finora-segment-tab"
            data-active={activeReportTab === tab}
            aria-pressed={activeReportTab === tab}
            onClick={() => setActiveReportTab(tab)}
            sx={{
              flex: '0 0 auto',
              minHeight: '40px !important', minWidth: 'max-content', px: { xs: 1.5, sm: 2 }, borderRadius: '6px !important',
              textTransform: 'none', whiteSpace: 'nowrap', fontSize: { xs: 12, sm: 13 }, fontWeight: activeReportTab === tab ? 600 : 500,
              color: activeReportTab === tab ? '#FFFFFF' : 'text.secondary',
              bgcolor: activeReportTab === tab ? 'var(--brand-primary)' : 'transparent',
              '&:hover': { bgcolor: activeReportTab === tab ? 'var(--brand-primary-hover)' : 'action.hover' }
            }}
          >
            {label}
          </Button>
        ))}
        </Box>
      </HorizontalScrollBox>

      {activeReportTab !== 'health' && activeReportTab !== 'rollover' && activeReportTab !== 'planning' && (
        <Paper
          id="tour-reports-timeframe"
          variant="outlined"
          square
          className="report-filter-fields"
          sx={{ p: { xs: 1.25, sm: 1.75 }, mb: 2, borderColor: 'divider', borderRadius: 0 }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: '6px 12px', flexWrap: 'wrap' }}>
            <Box sx={{ width: { xs: 156, sm: 200 }, maxWidth: '100%' }}>
              <MuiSelect
                label="Thời gian"
                value={period}
                onChange={val => handlePeriodPreset(val as Period)}
                options={[
                  { value: '7days', label: '7 ngày qua' },
                  { value: '30days', label: '30 ngày qua' },
                  { value: 'month', label: 'Tháng này' },
                  { value: 'year', label: 'Cả năm (Pro)' },
                  { value: 'custom', label: 'Tùy chỉnh ngày' }
                ]}
              />
            </Box>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12 }}>
              {formatVnDate(bounds.from)} – {formatVnDate(bounds.to)}
            </Typography>
          </Box>

          {/* Detailed inputs (shown when custom period or filters needed) */}
          {period === 'custom' && (
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
                gap: { xs: 1.25, sm: 1.5 },
                mt: 2,
                pt: 2,
                borderTop: '1px solid var(--border-subtle)'
              }}
            >
              <MuiDatePicker label="Từ ngày" value={from} onChange={val => setFrom(val)} />
              <MuiDatePicker label="Đến ngày" value={to} onChange={val => setTo(val)} />
              <MuiSelect
                label="Lọc tài khoản"
                value={account}
                onChange={val => setAccount(val)}
                options={[
                  { value: 'all', label: 'Tất cả tài khoản' },
                  ...data.accounts.map(a => ({ value: a.id, label: a.name }))
                ]}
              />
              <MuiSelect
                label="Danh mục"
                value={category}
                onChange={val => setCategory(val)}
                options={[
                  { value: 'all', label: 'Tất cả danh mục' },
                  ...data.categories.map(c => ({ value: c.id, label: c.name }))
                ]}
              />
            </Box>
          )}
        </Paper>
      )}

      {/* 0. PRIORITY MODULE: SỨC KHỎE TÀI CHÍNH & KHUYẾN NGHỊ (ƯU TIÊN LÊN ĐẦU TIÊN) */}
      {(activeReportTab === 'all' || activeReportTab === 'health') && (
        <Box sx={{ mt: 1, mb: 3 }}>
          <FinancialHealthFutureSection />
        </Box>
      )}

      {/* 1. OVERVIEW & CASHFLOW MODULE */}
      {(activeReportTab === 'all' || activeReportTab === 'overview') && (
        <>
          {/* Executive Financial Health Strip (3 Distinct Vibrant Tone Cards) */}
          <Box
            id="tour-reports-kpi"
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' },
              gap: { xs: 1, sm: 2 },
              mb: { xs: 2, sm: 3 },
              '& > :last-child': { gridColumn: { xs: 'span 2', sm: 'auto' } }
            }}
          >
            {/* Total Inflow Card - Emerald Tint */}
            <Paper
              variant="outlined"
              sx={{
                p: { xs: 1.25, sm: 2 },
                borderRadius: '8px',
                bgcolor: 'background.paper',
                border: 0,
                boxShadow: 'var(--card-rest-shadow)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                '&:hover': {
                  boxShadow: 'var(--card-rest-shadow)',
                  transform: 'translateY(-1px)'
                }
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: { xs: 11, sm: 12 }, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Thu nhập trong kỳ
                </Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {(() => {
                    const colors = getPercentChangeColor(incomeChange, isDark);
                    return (
                      <Box
                        sx={{
                          px: 0.85,
                          py: 0.35,
                          borderRadius: '6px',
                          bgcolor: colors.bgColor,
                          color: colors.color,
                          border: '1px solid',
                          borderColor: colors.borderColor,
                          fontWeight: 600,
                          fontSize: 11,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 0.4
                        }}
                      >
                        {incomeChange > 0 ? <ArrowUpRight size={13} /> : incomeChange < 0 ? <ArrowDownRight size={13} /> : null}
                        <span>{formatPercent(incomeChange, true)}</span>
                      </Box>
                    );
                  })()}
                  <Box
                    sx={{
                      width: 28,
                      height: 28,
                      borderRadius: '8px',
                      bgcolor: 'rgba(21, 150, 107, 0.14)',
                      color: 'var(--accent-income)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <TrendingUp size={15} />
                  </Box>
                </Box>
              </Box>
              <Box sx={{ mt: 1.25 }}>
                <Typography
                  variant="h5"
                  sx={{
                    fontWeight: 600,
                    fontSize: { xs: '1.2rem', sm: '1.5rem' },
                    color: 'var(--accent-income)',
                    letterSpacing: '-0.02em',
                    fontFeatureSettings: '"tnum"',
                    fontVariantNumeric: 'tabular-nums'
                  }}
                >
                  +{<PrivateAmount>{money(result.income)}</PrivateAmount>}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: { xs: 11, sm: 12 }, display: 'block', mt: 0.35 }}>
                  Kỳ trước <strong>{<PrivateAmount>{money(previous.income)}</PrivateAmount>}</strong>
                </Typography>
              </Box>
            </Paper>

            {/* Total Outflow Card - Rose Coral Tint */}
            <Paper
              variant="outlined"
              sx={{
                p: { xs: 1.5, sm: 2 },
                borderRadius: '8px',
                bgcolor: 'background.paper',
                border: 0,
                boxShadow: 'var(--card-rest-shadow)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                '&:hover': {
                  boxShadow: 'var(--card-rest-shadow)',
                  transform: 'translateY(-1px)'
                }
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: { xs: 11, sm: 12 }, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Chi tiêu trong kỳ
                </Typography>
                {(() => {
                  const colors = getPercentChangeColor(expenseChange, isDark);
                  return (
                    <Box
                      sx={{
                        px: 0.85,
                        py: 0.35,
                        borderRadius: '6px',
                        bgcolor: colors.bgColor,
                        color: colors.color,
                        border: '1px solid',
                        borderColor: colors.borderColor,
                        fontWeight: 600,
                        fontSize: 11,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.4
                      }}
                    >
                      {expenseChange > 0 ? <ArrowUpRight size={13} /> : expenseChange < 0 ? <ArrowDownRight size={13} /> : null}
                      <span>{formatPercent(expenseChange, true)}</span>
                    </Box>
                  );
                })()}
              </Box>
              <Box sx={{ mt: 1.25 }}>
                <Typography
                  variant="h5"
                  sx={{
                    fontWeight: 600,
                    fontSize: { xs: '1.2rem', sm: '1.5rem' },
                    color: 'var(--accent-expense)',
                    letterSpacing: '-0.02em',
                    fontFeatureSettings: '"tnum"',
                    fontVariantNumeric: 'tabular-nums'
                  }}
                >
                  -{<PrivateAmount>{money(result.expense)}</PrivateAmount>}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: { xs: 11, sm: 12 }, display: 'block', mt: 0.35 }}>
                  Kỳ trước <strong>{<PrivateAmount>{money(previous.expense)}</PrivateAmount>}</strong>
                </Typography>
              </Box>
            </Paper>

            {/* Net Cashflow & Savings Rate Card - Indigo Sapphire Tint */}
            <Paper
              variant="outlined"
              sx={{
                p: { xs: 1.5, sm: 2 },
                borderRadius: '8px',
                bgcolor: 'background.paper',
                border: 0,
                boxShadow: 'var(--card-rest-shadow)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                '&:hover': {
                  boxShadow: 'var(--card-rest-shadow)',
                  transform: 'translateY(-1px)'
                }
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: { xs: 11, sm: 12 }, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Dòng tiền ròng & Tiết kiệm
                </Typography>
                <Chip
                  label={`Tiết kiệm ${savingsRate}%`}
                  size="small"
                  sx={{
                    height: 20,
                    fontSize: 10,
                    fontWeight: 600,
                    bgcolor: savingsRate >= 20 ? 'rgba(21, 150, 107, 0.15)' : 'rgba(214, 91, 88, 0.15)',
                    color: savingsRate >= 20 ? 'var(--accent-income)' : 'var(--accent-expense)',
                    border: `1px solid ${savingsRate >= 20 ? 'rgba(21, 150, 107, 0.3)' : 'rgba(214, 91, 88, 0.3)'}`
                  }}
                />
              </Box>
              <Box sx={{ mt: 1.25 }}>
                <Typography
                  variant="h5"
                  sx={{
                    fontWeight: 600,
                    fontSize: { xs: '1.2rem', sm: '1.5rem' },
                    color: difference >= 0 ? 'var(--accent-income)' : 'var(--accent-expense)',
                    letterSpacing: '-0.02em',
                    fontFeatureSettings: '"tnum"',
                    fontVariantNumeric: 'tabular-nums'
                  }}
                >
                  {difference >= 0 ? '+' : ''}
                  {<PrivateAmount>{money(difference)}</PrivateAmount>}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: { xs: 11, sm: 12 }, display: 'block', mt: 0.35 }}>
                  Tài sản ròng hiện tại: <strong>{<PrivateAmount>{money(netWorth(data))}</PrivateAmount>}</strong>
                </Typography>
              </Box>
            </Paper>
          </Box>

      {/* HERO SECTION: BIỂU ĐỒ HỢP NHẤT TOÀN DIỆN (COMPOSED FINANCIAL CANVAS) */}
      <Paper
        id="tour-reports-charts"
        variant="outlined"
        sx={{
          p: { xs: 1.5, sm: 2.75 },
          mb: { xs: 2, sm: 3 },
          borderRadius: '8px',
          bgcolor: 'background.paper',
          borderColor: 'var(--border-subtle)',
          boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
          overflow: 'hidden',
          width: '100%',
          maxWidth: '100%',
          minWidth: 0,
          boxSizing: 'border-box'
        }}
      >
        {/* Composed Chart Control Bar */}
        <Box
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', lg: 'row' },
            justifyContent: 'space-between',
            alignItems: { xs: 'flex-start', lg: 'center' },
            gap: 2,
            mb: 2.5
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: { xs: '100%', lg: 'auto' } }}>
            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Layers size={19} color="var(--brand-primary)" />
                <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: { xs: 15, sm: 16.5 } }}>
                  Dòng tiền & tài sản
                </Typography>
              </Box>
            </Box>
          </Box>

          {/* Metric Toggle Chips & Fullscreen Action at Top-Right */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.25,
              justifyContent: { xs: 'space-between', lg: 'flex-end' },
              width: { xs: '100%', lg: 'auto' }
            }}
          >
            <HorizontalScrollBox gap="6px" buttonSize={22} scrollStep={140} sx={{ flex: 1, minWidth: 0 }}>
              <Chip
                label="Thu nhập"
                size="small"
                clickable
                data-active={showIncome}
                aria-pressed={showIncome}
                variant={showIncome ? 'filled' : 'outlined'}
                onClick={() => setShowIncome(prev => !prev)}
                sx={{
                  fontSize: { xs: 11, sm: 12 },
                  fontWeight: 550,
                  height: { xs: 28, sm: 30 },
                  bgcolor: showIncome ? 'var(--accent-income)' : 'transparent',
                  color: showIncome ? '#FFFFFF' : 'text.secondary',
                  border: 0,
                  flexShrink: 0
                }}
              />
              <Chip
                label="Chi tiêu"
                size="small"
                clickable
                data-active={showExpense}
                aria-pressed={showExpense}
                variant={showExpense ? 'filled' : 'outlined'}
                onClick={() => setShowExpense(prev => !prev)}
                sx={{
                  fontSize: { xs: 11, sm: 12 },
                  fontWeight: 550,
                  height: { xs: 28, sm: 30 },
                  bgcolor: showExpense ? 'var(--accent-expense)' : 'transparent',
                  color: showExpense ? '#FFFFFF' : 'text.secondary',
                  border: 0,
                  flexShrink: 0
                }}
              />
              <Chip
                label="Dòng tiền ròng (±)"
                size="small"
                clickable
                data-active={showNet}
                aria-pressed={showNet}
                variant={showNet ? 'filled' : 'outlined'}
                onClick={() => setShowNet(prev => !prev)}
                sx={{
                  fontSize: { xs: 11, sm: 12 },
                  fontWeight: 550,
                  height: { xs: 28, sm: 30 },
                  bgcolor: showNet ? 'var(--chart-net)' : 'transparent',
                  color: showNet ? '#FFFFFF' : 'text.secondary',
                  border: 0,
                  flexShrink: 0
                }}
              />
              <Chip
                label="Tài sản ròng"
                size="small"
                clickable
                data-active={showNetWorth}
                aria-pressed={showNetWorth}
                variant={showNetWorth ? 'filled' : 'outlined'}
                onClick={() => setShowNetWorth(prev => !prev)}
                sx={{
                  fontSize: { xs: 11, sm: 12 },
                  fontWeight: 550,
                  height: { xs: 28, sm: 30 },
                  bgcolor: showNetWorth ? 'var(--chart-income)' : 'transparent',
                  color: showNetWorth ? '#FFFFFF' : 'text.secondary',
                  border: 0,
                  flexShrink: 0
                }}
              />
              <Chip
                label="Tỷ lệ tiết kiệm (%)"
                size="small"
                clickable
                data-active={showSavingsRate}
                aria-pressed={showSavingsRate}
                variant={showSavingsRate ? 'filled' : 'outlined'}
                onClick={() => setShowSavingsRate(prev => !prev)}
                sx={{ fontSize: { xs: 11, sm: 12 }, fontWeight: 550, height: { xs: 28, sm: 30 }, bgcolor: showSavingsRate ? 'var(--chart-net)' : 'transparent', color: showSavingsRate ? '#FFFFFF' : 'text.secondary', border: 0, flexShrink: 0 }}
              />
            </HorizontalScrollBox>

            {/* Expanded fullscreen button positioned at top-right of chart */}
            <FullscreenButton
              onClick={() => setFullscreenChartOpen(true)}
              title="Mở rộng xem biểu đồ toàn màn hình (Khung nhìn ngang)"
              size={18}
            />
          </Box>
        </Box>

        {/* The Recharts Composed Canvas with responsive fit */}
        {renderHeroComposedChart(isCompactViewport ? 240 : 320)}

        {/* CASHFLOW WATERFALL RECONCILIATION BRIDGE - Distinct Card Row Segments (2/2 ON MOBILE) */}
        <Box
          sx={{
            mt: { xs: 2, sm: 3 },
            display: 'grid',
            gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
            gap: { xs: 1, sm: 1.5 },
            alignItems: 'stretch'
          }}
        >
          {/* Card 1: Số dư đầu kỳ */}
          <Box
            sx={{
              p: { xs: 0.75, sm: 1 },
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center'
            }}
          >
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 550, fontSize: { xs: 12, sm: 13 }, lineHeight: 1.25 }}>
              Số dư đầu kỳ · {formatVnDate(bounds.from)}
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums', mt: 0.5, fontSize: { xs: '0.92rem', sm: 15 } }}>
              {<PrivateAmount>{money(startNetWorth)}</PrivateAmount>}
            </Typography>
          </Box>

          {/* Card 2: Dòng thu */}
          <Box
            sx={{
              p: { xs: 0.75, sm: 1 },
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center'
            }}
          >
            <Typography variant="caption" sx={{ color: 'var(--accent-income)', fontWeight: 550, fontSize: { xs: 12, sm: 13 }, lineHeight: 1.25 }}>
              Tổng dòng thu
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, color: 'var(--accent-income)', fontVariantNumeric: 'tabular-nums', mt: 0.5, fontSize: { xs: '0.92rem', sm: 15 } }}>
              +{<PrivateAmount>{money(result.income)}</PrivateAmount>}
            </Typography>
          </Box>

          {/* Card 3: Dòng chi */}
          <Box
            sx={{
              p: { xs: 0.75, sm: 1 },
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center'
            }}
          >
            <Typography variant="caption" sx={{ color: 'var(--accent-expense)', fontWeight: 550, fontSize: { xs: 12, sm: 13 }, lineHeight: 1.25 }}>
              Tổng dòng chi
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, color: 'var(--accent-expense)', fontVariantNumeric: 'tabular-nums', mt: 0.5, fontSize: { xs: '0.92rem', sm: 15 } }}>
              -{<PrivateAmount>{money(result.expense)}</PrivateAmount>}
            </Typography>
          </Box>

          {/* Card 4: Số dư cuối kỳ */}
          <Box
            sx={{
              p: { xs: 0.75, sm: 1 },
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center'
            }}
          >
            <Typography variant="caption" sx={{ color: 'var(--brand-primary)', fontWeight: 550, fontSize: { xs: 12, sm: 13 }, lineHeight: 1.25 }}>
              Số dư cuối kỳ · {formatVnDate(bounds.to)}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 0.5, mt: 0.5, flexWrap: 'wrap' }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, color: 'text.primary', fontVariantNumeric: 'tabular-nums', fontSize: { xs: '0.92rem', sm: 15 } }}>
                {<PrivateAmount>{money(endNetWorth)}</PrivateAmount>}
              </Typography>
              <Chip
                label={`${netWorthGrowthPct >= 0 ? '+' : ''}${netWorthGrowthPct}%`}
                size="small"
                sx={{
                  height: 18,
                  fontSize: 9.5,
                  fontWeight: 600,
                  bgcolor: netWorthGrowthPct >= 0 ? 'rgba(21, 150, 107, 0.15)' : 'rgba(214, 91, 88, 0.15)',
                  color: netWorthGrowthPct >= 0 ? 'var(--accent-income)' : 'var(--accent-expense)',
                  border: 0
                }}
              />
            </Box>
          </Box>
        </Box>
      </Paper>

      {/* SECONDARY ROW: EXPENSE CATEGORIES DONUT & TIMELINE LEDGER TABLE */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: '1fr 1.25fr' },
          gap: 2.5
        }}
      >
        {/* LEFT: EXPENSE BREAKDOWN (DONUT + CATEGORY ROW CARDS) */}
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 1.5, sm: 2.5 },
            borderRadius: '8px',
            bgcolor: 'background.paper',
            borderColor: 'var(--border-subtle)',
            boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minWidth: 0,
            maxWidth: '100%',
            overflow: 'hidden',
            boxSizing: 'border-box'
          }}
        >
          <Box sx={{ mb: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PieIcon size={18} color="var(--brand-primary)" />
              <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: 16 }}>
                Chi tiêu theo danh mục
              </Typography>
            </Box>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12 }}>
              {expenseCategories.length
                ? `Nhóm "${expenseCategories[0].name}" chiếm tỷ trọng lớn nhất (${expenseCategories[0].pct}%)`
                : 'Chưa có khoản chi nào trong kỳ'}
            </Typography>
          </Box>

          {/* Donut Canvas */}
          <Box sx={{ width: '100%', height: 175, minHeight: 175, minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {expenseCategories.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <RechartsPieChart>
                  <Pie
                    data={expenseCategories}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={42}
                    outerRadius={70}
                    paddingAngle={3}
                  >
                    {expenseCategories.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color || '#27866A'} />
                    ))}
                  </Pie>
                  <RechartsTooltip
                    cursor={false}
                    formatter={(val: any) => [balanceVisible ? money(Number(val)) : '••••••', 'Số tiền chi']}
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
            ) : (
              <Empty text="Không có dữ liệu chi tiêu" />
            )}
          </Box>

          {/* Top Categories Ranking List - Card Dòng Phân Tách Rõ Ràng */}
          <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
            {expenseCategories.slice(0, 5).map((c, idx) => (
              <Box
                key={c.id}
                sx={{
                  p: 1.25,
                  borderRadius: '8px',
                  bgcolor: 'action.hover',
                  border: '1px solid var(--border-subtle)',
                  transition: 'background-color 0.2s ease, transform 0.2s ease',
                  '&:hover': {
                    bgcolor: 'action.selected',
                    borderColor: 'var(--brand-primary)',
                    transform: 'translateX(2px)'
                  }
                }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}>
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
                  <Box sx={{ textAlign: 'right' }}>
                    <Typography variant="body2" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums', fontSize: 13 }}>
                      {<PrivateAmount>{money(c.value)}</PrivateAmount>}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11, fontWeight: 600 }}>
                      {c.pct}% tổng chi
                    </Typography>
                  </Box>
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
        </Paper>

        {/* RIGHT: TIMELINE LEDGER TABLE / ROW-CARDS */}
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 1.5, sm: 2.5 },
            borderRadius: '8px',
            bgcolor: 'background.paper',
            borderColor: 'var(--border-subtle)',
            boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
            display: 'flex',
            flexDirection: 'column',
            minWidth: 0,
            maxWidth: '100%',
            overflow: 'hidden',
            boxSizing: 'border-box'
          }}
        >
          <Box sx={{ mb: 2, display: 'flex', justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, flexWrap: 'wrap', gap: 1 }}>
            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <TableIcon size={18} color="var(--brand-primary)" />
                <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: 16 }}>
                  Dòng tiền theo kỳ
                </Typography>
              </Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12, display: 'block', mt: 0.25 }}>
                Thu, chi và dòng tiền ròng.
              </Typography>
            </Box>

            {/* View Mode Toggle: Row-Cards vs Table */}
            <ToggleButtonGroup
              size="small"
              value={timelineViewMode}
              exclusive
              onChange={(_e, next) => {
                if (next) setTimelineViewMode(next);
              }}
              sx={{
                height: 28,
                bgcolor: 'action.hover',
                '& .MuiToggleButton-root': {
                  px: 1,
                  py: 0.25,
                  fontSize: 11,
                  fontWeight: 600,
                  border: 'none',
                  textTransform: 'none',
                  color: 'text.secondary',
                  '&.Mui-selected': {
                    bgcolor: 'primary.main',
                    color: '#fff',
                    '&:hover': { bgcolor: 'primary.dark' }
                  }
                }
              }}
            >
              <ToggleButton value="cards">
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <LayoutList size={13} />
                  <span>Thẻ dòng</span>
                </Box>
              </ToggleButton>
              <ToggleButton value="table">
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <TableIcon size={13} />
                  <span>Bảng biểu</span>
                </Box>
              </ToggleButton>
            </ToggleButtonGroup>
          </Box>

          {/* VIEW MODE 1: ROW CARDS (Tối ưu cho cả Mobile & Desktop, phân tách rõ rệt) */}
          {timelineViewMode === 'cards' ? (
            <Box
              sx={{
                flex: 1,
                maxHeight: 460,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 1.25,
                pr: 0.5,
                '&::-webkit-scrollbar': { width: 5 },
                '&::-webkit-scrollbar-thumb': { bgcolor: 'var(--border-subtle)', borderRadius: 3 }
              }}
            >
              {unifiedTrend.length ? (
                unifiedTrend.map(row => {
                  const isPositive = row.net >= 0;
                  return (
                    <Box
                      key={row.key}
                      sx={{
                        p: 1.5,
                        borderRadius: '8px',
                        bgcolor: 'action.hover',
                        border: '1px solid var(--border-subtle)',
                        borderLeft: `4px solid ${isPositive ? 'var(--accent-income)' : 'var(--accent-expense)'}`,
                        transition: 'background-color 0.2s ease, transform 0.15s ease',
                        '&:hover': {
                          bgcolor: 'action.selected',
                          borderColor: isPositive ? 'rgba(21, 150, 107, 0.4)' : 'rgba(214, 91, 88, 0.4)',
                          transform: 'translateX(2px)'
                        }
                      }}
                    >
                      {/* Top Header Line: Date and Status Badge */}
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                          <Calendar size={14} color="var(--brand-primary)" />
                          <Typography variant="body2" sx={{ fontWeight: 600, fontSize: 13, color: 'text.primary' }}>
                            {row.displayDate}
                          </Typography>
                        </Box>
                        <Chip
                          label={isPositive ? `Thặng dư +${row.savingsRate}%` : `Thâm hụt ${row.savingsRate}%`}
                          size="small"
                          sx={{
                            height: 20,
                            fontSize: 10,
                            fontWeight: 600,
                            bgcolor: isPositive ? 'rgba(21, 150, 107, 0.14)' : 'rgba(214, 91, 88, 0.14)',
                            color: isPositive ? 'var(--accent-income)' : 'var(--accent-expense)',
                            border: `1px solid ${isPositive ? 'rgba(21, 150, 107, 0.3)' : 'rgba(214, 91, 88, 0.3)'}`
                          }}
                        />
                      </Box>

                      {/* 3 Metric Columns: Thu - Chi - Ròng */}
                      <Box
                        sx={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(3, 1fr)',
                          gap: 1,
                          pt: 0.75,
                          borderTop: '1px dashed var(--border-subtle)'
                        }}
                      >
                        <Box>
                          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 10.5, display: 'block', fontWeight: 600 }}>
                            Thu nhập
                          </Typography>
                          <Typography
                            variant="body2"
                            sx={{
                              fontWeight: 600,
                              fontSize: 12.5,
                              color: row.income > 0 ? 'var(--accent-income)' : 'text.secondary',
                              fontVariantNumeric: 'tabular-nums'
                            }}
                          >
                            {row.income > 0 ? (balanceVisible ? `+${money(row.income)}` : '••••••') : '—'}
                          </Typography>
                        </Box>

                        <Box>
                          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 10.5, display: 'block', fontWeight: 600 }}>
                            Chi tiêu
                          </Typography>
                          <Typography
                            variant="body2"
                            sx={{
                              fontWeight: 600,
                              fontSize: 12.5,
                              color: row.expense > 0 ? 'var(--accent-expense)' : 'text.secondary',
                              fontVariantNumeric: 'tabular-nums'
                            }}
                          >
                            {row.expense > 0 ? (balanceVisible ? `-${money(row.expense)}` : '••••••') : '—'}
                          </Typography>
                        </Box>

                        <Box sx={{ textAlign: 'right' }}>
                          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 10.5, display: 'block', fontWeight: 600 }}>
                            Dòng tiền ròng
                          </Typography>
                          <Typography
                            variant="body2"
                            sx={{
                              fontWeight: 600,
                              fontSize: 13,
                              color: isPositive ? 'var(--accent-income)' : 'var(--accent-expense)',
                              fontVariantNumeric: 'tabular-nums'
                            }}
                          >
                            {row.net !== 0 ? (balanceVisible ? `${row.net >= 0 ? '+' : ''}${money(row.net)}` : '••••••') : (balanceVisible ? '0 ₫' : '••••••')}
                          </Typography>
                        </Box>
                      </Box>
                    </Box>
                  );
                })
              ) : (
                <Empty text="Chưa có dữ liệu đối soát trong kỳ" />
              )}
            </Box>
          ) : (
            /* VIEW MODE 2: TABLE VIEW WITH ENHANCED CONTRAST */
            <TableContainer sx={{ flex: 1, maxHeight: 440, overflowX: 'auto', width: '100%', maxWidth: '100%', minWidth: 0, WebkitOverflowScrolling: 'touch' }}>
              <Table size="small" stickyHeader sx={{ minWidth: 460 }}>
                <TableHead>
                  <TableRow sx={{ '& th': { bgcolor: 'action.hover', borderBottom: '1.5px solid var(--border-subtle)' } }}>
                    <TableCell sx={{ fontWeight: 600, fontSize: 11.5, color: 'text.primary' }}>Thời gian (dd/mm/yyyy)</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600, fontSize: 11.5, color: 'text.primary' }}>Thu nhập</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600, fontSize: 11.5, color: 'text.primary' }}>Chi tiêu</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600, fontSize: 11.5, color: 'text.primary' }}>Dòng tiền ròng</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 600, fontSize: 11.5, color: 'text.primary' }}>Tiết kiệm</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {unifiedTrend.length ? (
                    unifiedTrend.map(row => (
                      <TableRow
                        key={row.key}
                        hover
                        sx={{
                          '&:hover': { bgcolor: 'action.hover' },
                          borderBottom: '1px solid var(--border-subtle)'
                        }}
                      >
                        <TableCell sx={{ fontWeight: 600, fontSize: 12.5, fontVariantNumeric: 'tabular-nums' }}>
                          {row.displayDate}
                        </TableCell>
                        <TableCell align="right" sx={{ color: row.income > 0 ? 'var(--accent-income)' : 'text.secondary', fontWeight: 600, fontVariantNumeric: 'tabular-nums', fontSize: 12.5 }}>
                          {row.income > 0 ? (balanceVisible ? `+${money(row.income)}` : '••••••') : '—'}
                        </TableCell>
                        <TableCell align="right" sx={{ color: row.expense > 0 ? 'var(--accent-expense)' : 'text.secondary', fontWeight: 600, fontVariantNumeric: 'tabular-nums', fontSize: 12.5 }}>
                          {row.expense > 0 ? (balanceVisible ? `-${money(row.expense)}` : '••••••') : '—'}
                        </TableCell>
                        <TableCell align="right" sx={{ color: row.net >= 0 ? 'var(--accent-income)' : 'var(--accent-expense)', fontWeight: 600, fontVariantNumeric: 'tabular-nums', fontSize: 12.5 }}>
                          {row.net !== 0 ? (balanceVisible ? `${row.net >= 0 ? '+' : ''}${money(row.net)}` : '••••••') : (balanceVisible ? '0 ₫' : '••••••')}
                        </TableCell>
                        <TableCell align="center">
                          <Chip
                            label={`${row.savingsRate}%`}
                            size="small"
                            sx={{
                              height: 20,
                              fontSize: 10,
                              fontWeight: 600,
                              bgcolor: row.savingsRate >= 20 ? 'rgba(21, 150, 107, 0.12)' : 'action.hover',
                              color: row.savingsRate >= 20 ? 'var(--accent-income)' : 'text.secondary'
                            }}
                          />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                        <Typography variant="body2" sx={{ color: 'text.secondary', fontStyle: 'italic' }}>
                          Không có số liệu / dữ liệu (Chưa có giao dịch phát sinh)
                        </Typography>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Paper>
      </Box>
    </>
  )}

  {/* 2. MONTHLY BALANCE ROLLOVER & TRANSITION RECONCILIATION */}
  {(activeReportTab === 'all' || activeReportTab === 'rollover') && (
    <Box sx={{ mt: 1, mb: 3 }}>
      <MonthlyBalanceRolloverSection />
    </Box>
  )}

  {/* 3. ASSET & SAVINGS ANALYSIS (50/30/20 & PROJECTION) */}
  {(activeReportTab === 'all' || activeReportTab === 'savings') && (
    <Box sx={{ mt: 1, mb: 3 }}>
      <FinancialAssetSavingsSection
        filteredTransactions={filtered}
        income={result.income}
        expense={result.expense}
        difference={difference}
        savingsRate={savingsRate}
      />
    </Box>
  )}

  {(activeReportTab === 'all' || activeReportTab === 'planning') && (
    <Box sx={{ mt: 1, mb: 3 }}>
      <FinancialPlanningSuite />
    </Box>
  )}

      {/* Fullscreen Chart Modal */}
      <FullscreenModal
        open={fullscreenChartOpen}
        onClose={() => setFullscreenChartOpen(false)}
        title="Dòng tiền & tài sản"
        subtitle="Khung nhìn toàn cảnh: Cột kép Thu/Chi, Đường cong Thặng dư ròng và Quỹ đạo Tài sản"
        badge="Trình chiếu"
      >
        <FullscreenChartContent>
          {({ height }) => (
            <Box sx={{ width: '100%', height: '100%', minHeight: height, display: 'flex', flexDirection: 'column' }}>
              {renderHeroComposedChart(height, '100%', true)}
            </Box>
          )}
        </FullscreenChartContent>
      </FullscreenModal>
    </>
  );
}
