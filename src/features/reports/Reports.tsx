import { ResponsiveFilterPanel } from '../../components/ui/ResponsiveFilterPanel';
import { useMemo, useState } from 'react';
import { PrivateAmount } from '../../components/common/PrivateAmount';
import {
  format,
  parseISO,
  addMonths,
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
import ReactECharts from 'echarts-for-react';
import { coloredChartTooltipRow, withFinoraChartDefaults } from '../../lib/chartUtils';
import type { EChartsOption } from 'echarts';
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
import { formatVnDate as formatDateTime } from '../../lib/dateUtils';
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
import { isProUser } from '../../lib/subscription';
import { MuiSelect } from '../../components/mui/MuiInputs';
import { CHART_PERIOD_OPTIONS, ChartPeriodFilter, type ChartPeriod } from '../../components/charts/ChartPeriodFilter';
import { CategoryAvatarBadge } from '../../lib/brandBadges';
import { MonthlyBalanceRolloverSection } from '../accounts/MonthlyBalanceRolloverSection';
import { FinancialAssetSavingsSection } from './FinancialAssetSavingsSection';
import { FinancialHealthFutureSection } from './FinancialHealthFutureSection';
import { FinancialPlanningSuite } from './FinancialPlanningSuite';

type Period = ChartPeriod;

// Keep report dates in the same visible date-time format as the rest of Finora.
const formatVnDate = (isoStr: string) => {
  return formatDateTime(isoStr);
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
  const [period, setPeriod] = useState<Period>('30days');
  const [from, setFrom] = useState(format(subDays(new Date(), 29), 'yyyy-MM-dd'));
  const [to, setTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [account, setAccount] = useState('all');
  const [category, setCategory] = useState('all');

  // Chart and report display preferences
  const [fullscreenChartOpen, setFullscreenChartOpen] = useState(false);
  const [timelineViewMode, setTimelineViewMode] = useState<'cards' | 'table'>('cards');
  const [activeReportTab, setActiveReportTab] = useState<'all' | 'overview' | 'rollover' | 'savings' | 'health' | 'planning'>('overview');

  const isPro = isProUser(data);

  const handlePeriodPreset = (newPeriod: Period) => {
    setPeriod(newPeriod);
    const now = new Date();
    if (newPeriod === '7days') {
      setFrom(format(subDays(now, 6), 'yyyy-MM-dd'));
      setTo(format(now, 'yyyy-MM-dd'));
    } else if (newPeriod === '30days') {
      setFrom(format(subDays(now, 29), 'yyyy-MM-dd'));
      setTo(format(now, 'yyyy-MM-dd'));
    } else if (newPeriod === '3months' || newPeriod === '6months' || newPeriod === '12months' || newPeriod === '5years') {
      const months = newPeriod === '3months' ? 3 : newPeriod === '6months' ? 6 : newPeriod === '12months' ? 12 : 60;
      setFrom(format(addMonths(now, -months), 'yyyy-MM-dd'));
      setTo(format(now, 'yyyy-MM-dd'));
    } else if (newPeriod === '10years') {
      setFrom(format(addMonths(now, -120), 'yyyy-MM-dd'));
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

  // Daily, monthly, or yearly cashflow buckets based on the selected range.
  const unifiedTrend = useMemo(() => {
    const isDayAggregate = period === '7days' || period === '30days';
    const isYearAggregate = period === '10years';
    const map = new Map<
      string,
      {
        key: string;
        displayDate: string;
        shortLabel: string;
        income: number;
        expense: number;
        net: number;
        savingsRate: number;
      }
    >();

    for (const t of filtered) {
      if (t.type === 'transfer' || t.status !== 'completed') continue;
      const groupKey = isDayAggregate ? t.date : isYearAggregate ? t.date.slice(0, 4) : t.date.slice(0, 7);
      const existing = map.get(groupKey) || {
        key: groupKey,
        displayDate: isDayAggregate ? formatVnDate(t.date) : isYearAggregate ? groupKey : `Tháng ${formatVnMonth(t.date)}`,
        shortLabel: isDayAggregate ? format(parseISO(t.date), 'dd/MM') : isYearAggregate ? groupKey : formatVnMonth(t.date),
        income: 0,
        expense: 0,
        net: 0,
        savingsRate: 0
      };
      existing[t.type] += t.amount;
      existing.net = existing.income - existing.expense;
      existing.savingsRate =
        existing.income > 0 ? Math.round(((existing.income - existing.expense) / existing.income) * 100) : 0;
      map.set(groupKey, existing);
    }

    const sorted = [...map.values()].sort((a, b) => a.key.localeCompare(b.key));

    // Keep every day/month in the selected range so bars stay on a regular grid.
    const complete: typeof sorted = [];
    const cursor = parseISO(isDayAggregate ? bounds.from : isYearAggregate ? `${bounds.from.slice(0, 4)}-01-01` : `${bounds.from.slice(0, 7)}-01`);
    const end = parseISO(isDayAggregate ? bounds.to : isYearAggregate ? `${bounds.to.slice(0, 4)}-01-01` : `${bounds.to.slice(0, 7)}-01`);
    while (cursor <= end) {
      const key = isDayAggregate ? format(cursor, 'yyyy-MM-dd') : isYearAggregate ? format(cursor, 'yyyy') : format(cursor, 'yyyy-MM');
      complete.push(map.get(key) || {
        key,
        displayDate: isDayAggregate ? formatVnDate(key) : isYearAggregate ? key : `Tháng ${formatVnMonth(key)}`,
        shortLabel: isDayAggregate ? format(cursor, 'dd/MM') : isYearAggregate ? key : formatVnMonth(key),
        income: 0, expense: 0, net: 0, savingsRate: 0
      });
      if (isDayAggregate) cursor.setDate(cursor.getDate() + 1);
      else if (isYearAggregate) cursor.setFullYear(cursor.getFullYear() + 1);
      else cursor.setMonth(cursor.getMonth() + 1);
    }

    return complete;
  }, [filtered, duration, bounds.from, bounds.to, period]);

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

  const renderHeroComposedChart = (
    chartHeight: number | `${number}%` = 380,
    _chartWidth: number | `${number}%` = '100%',
    _isFullscreen = false
  ) => {
    const renderedHeight = unifiedTrend.length ? chartHeight : (isCompactViewport ? 140 : 180);
    const chartOption: EChartsOption = withFinoraChartDefaults({
      animationDuration: 250,
      color: ['#168AAD', '#E07A1F'],
      grid: { top: isCompactViewport ? 18 : 42, right: isCompactViewport ? 28 : 42, bottom: 28, left: 12, containLabel: true },
      tooltip: {
        trigger: 'axis',
        triggerOn: 'mousemove|click|mousewheel',
        confine: true,
        hideDelay: 900,
        position: (point, _params, _dom, _rect, size) => {
          const x = Math.max(8, Math.min(point[0] + 12, size.viewSize[0] - size.contentSize[0] - 8));
          const y = point[1] > size.viewSize[1] * 0.55 ? point[1] - size.contentSize[1] - 12 : point[1] + 12;
          return [x, Math.max(8, y)];
        },
        axisPointer: { type: 'shadow' },
        backgroundColor: theme.palette.background.paper,
        borderColor: theme.palette.divider,
        textStyle: { color: theme.palette.text.primary },
        formatter: params => {
          const points = Array.isArray(params) ? params : [params];
          const label = String(points[0] ? (points[0] as unknown as { axisValue?: string | number }).axisValue ?? '' : '');
          const values = points.map(point => {
            const value = Number(point.value ?? 0);
            const isGrowth = String(point.seriesName).startsWith('Tăng trưởng');
            const display = isGrowth ? `${value > 0 ? '+' : ''}${value}%` : balanceVisible ? money(value) : '••••••';
            const seriesColor = typeof point.color === 'string' ? point.color : theme.palette.text.primary;
            const marker = `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${seriesColor};margin-right:6px"></span>`;
            return coloredChartTooltipRow(marker, String(point.seriesName || ''), display, seriesColor);
          });
          return [label, ...values].join('<br/>');
        }
      },
      legend: { show: !isCompactViewport, top: 2, left: 'center', textStyle: { color: theme.palette.text.secondary, fontSize: 10 }, data: ['Thu nhập', 'Chi tiêu', 'Tăng trưởng thu nhập', 'Tăng trưởng chi tiêu'] },
      xAxis: {
        type: 'category',
        data: unifiedTrend.map(item => item.shortLabel),
        axisTick: { alignWithLabel: true },
        axisLine: { lineStyle: { color: theme.palette.divider } },
        axisLabel: { color: theme.palette.text.secondary, fontSize: isCompactViewport ? 10 : 11, hideOverlap: true }
      },
      // Keep chart navigation gesture based; the slider handle was misleading here.
      dataZoom: unifiedTrend.length > 1 ? [
        { type: 'inside', xAxisIndex: 0, zoomOnMouseWheel: true, moveOnMouseMove: true, moveOnMouseWheel: true, filterMode: 'filter' },
        { type: 'inside', yAxisIndex: 0, zoomOnMouseWheel: true, moveOnMouseMove: true, moveOnMouseWheel: true, filterMode: 'filter' }
      ] : [],
      yAxis: [{
        type: 'value',
        axisLabel: { color: theme.palette.text.secondary, fontSize: 10, formatter: value => balanceVisible ? shortMoney(Number(value)) : '•••' },
        splitLine: { lineStyle: { color: theme.palette.divider, type: 'dashed' } }
      }, { type: 'value', min: -100, max: value => Math.max(100, Number(value.max)), axisLabel: { color: theme.palette.text.secondary, fontSize: 10, formatter: '{value}%' }, splitLine: { show: false } }],
      series: [
        { name: 'Thu nhập', type: 'bar', data: unifiedTrend.map(item => item.income), barMaxWidth: 18, itemStyle: { borderRadius: [4, 4, 4, 4] } },
        { name: 'Chi tiêu', type: 'bar', data: unifiedTrend.map(item => item.expense), barMaxWidth: 18, itemStyle: { borderRadius: [4, 4, 4, 4] } },
        { name: 'Tăng trưởng thu nhập', type: 'line', yAxisIndex: 1, smooth: true, showSymbol: true, symbolSize: 6, connectNulls: true, data: unifiedTrend.map((item, index) => index ? (unifiedTrend[index - 1].income > 0 ? Math.round((item.income - unifiedTrend[index - 1].income) / unifiedTrend[index - 1].income * 100) : item.income > 0 ? 100 : 0) : null), lineStyle: { width: 2.5 }, itemStyle: { color: '#356B8C' } },
        { name: 'Tăng trưởng chi tiêu', type: 'line', yAxisIndex: 1, smooth: true, showSymbol: true, symbolSize: 6, connectNulls: true, data: unifiedTrend.map((item, index) => index ? (unifiedTrend[index - 1].expense > 0 ? Math.round((item.expense - unifiedTrend[index - 1].expense) / unifiedTrend[index - 1].expense * 100) : item.expense > 0 ? 100 : 0) : null), lineStyle: { width: 2.5 }, itemStyle: { color: '#A84D4D' } }
      ]
    });
    return (
      <Box sx={{ width: '100%', minWidth: 0 }}>
        {isCompactViewport && <Box role="group" aria-label="Chú giải biểu đồ" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.25, mb: 1, px: 0.5 }}>
          {[
            ['#168AAD', 'Thu nhập'], ['#E07A1F', 'Chi tiêu'], ['#356B8C', 'Tăng trưởng thu nhập'], ['#A84D4D', 'Tăng trưởng chi tiêu']
          ].map(([color, label]) => <Box key={label} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.6, minWidth: 0 }}>
            <Box sx={{ width: 9, height: 9, borderRadius: 1, bgcolor: color, flexShrink: 0 }} />
            <Typography variant="caption" sx={{ color: 'text.secondary', lineHeight: 1.3 }}>{label}</Typography>
          </Box>)}
        </Box>}
        <Box sx={{ width: '100%', minWidth: 0, overflow: 'hidden' }}>
        <Box sx={{ width: '100%', minWidth: 0, height: renderedHeight, minHeight: typeof renderedHeight === 'number' ? renderedHeight : 180 }}>
          {unifiedTrend.length ? (
            <ReactECharts
              option={chartOption}
              style={{ width: '100%', height: '100%' }}
              opts={{ renderer: 'svg' }}
              notMerge
              aria-label={`Biểu đồ cột thu nhập và chi tiêu, ${unifiedTrend.length} mốc thời gian`}
            />
          ) : (
            <Box sx={{ height: renderedHeight, display: 'flex', alignItems: 'center', justifyContent: 'center', px: 2 }}>
              <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: 'center', fontSize: 13 }}>Chưa có dữ liệu dòng tiền trong khoảng thời gian này</Typography>
            </Box>
          )}
        </Box>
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
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(3, minmax(0, 1fr))' },
              gap: { xs: 1, sm: 2 },
              mb: { xs: 2, sm: 3 }
            }}
          >
            {/* Total Inflow Card - Emerald Tint */}
            <Paper
              variant="outlined"
              sx={{
                p: 2,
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
                  Thu nhập & chi tiêu
                </Typography>
              </Box>
            </Box>
          </Box>

<ResponsiveFilterPanel title="Bộ lọc báo cáo" summary={`${CHART_PERIOD_OPTIONS.find(option => option.value === period)?.label || period} · ${account === 'all' ? 'Tất cả tài khoản' : data.accounts.find(a => a.id === account)?.name || 'Tài khoản đã chọn'}${category === 'all' ? '' : ' · ' + (data.categories.find(c => c.id === category)?.name || 'Danh mục đã chọn')}`} activeCount={Number(account !== 'all') + Number(category !== 'all') + Number(period !== '30days')} onReset={() => { handlePeriodPreset('30days'); setAccount('all'); setCategory('all'); }}>
          <Box id="tour-reports-timeframe" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, width: { xs: '100%', lg: 'auto' } }}>
            <Box sx={{ width: { xs: '100%', sm: 170 } }}><ChartPeriodFilter value={period} onChange={handlePeriodPreset} /></Box>
            <Box sx={{ width: { xs: '100%', sm: 160 } }}>
              <MuiSelect label="Tài khoản" value={account} onChange={setAccount} options={[{ value: 'all', label: 'Tất cả tài khoản' }, ...data.accounts.map(a => ({ value: a.id, label: a.name }))]} />
            </Box>
            <Box sx={{ width: { xs: '100%', sm: 160 } }}>
              <MuiSelect label="Danh mục" value={category} onChange={setCategory} options={[{ value: 'all', label: 'Tất cả danh mục' }, ...data.categories.map(c => ({ value: c.id, label: c.name }))]} />
            </Box>
          </Box>


</ResponsiveFilterPanel>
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
            <Box role="group" aria-label="Chú giải biểu đồ" sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {[['#168AAD', 'Thu nhập'], ['#E07A1F', 'Chi tiêu']].map(([color, label]) => (
                <Box key={label} sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                  <Box sx={{ width: 9, height: 9, borderRadius: 1, bgcolor: color }} />
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>{label}</Typography>
                </Box>
              ))}
            </Box>

            {/* Expanded fullscreen button positioned at top-right of chart */}
            <FullscreenButton
              onClick={() => setFullscreenChartOpen(true)}
              title="Mở rộng xem biểu đồ toàn màn hình (Khung nhìn ngang)"
              size={18}
            />
          </Box>
        </Box>

        {/* ECharts cashflow visualization */}
        {renderHeroComposedChart(isCompactViewport ? 240 : 320)}

        {/* CASHFLOW WATERFALL RECONCILIATION BRIDGE - Distinct Card Row Segments (2/2 ON MOBILE) */}
        <Box
          sx={{
            mt: { xs: 2, sm: 3 },
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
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

          <Box sx={{ mt: 1.5, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(190px, .85fr) minmax(0, 1.15fr)' }, alignItems: 'center', gap: 1.5 }}>
          <Box sx={{ minWidth: 0, display: 'flex', justifyContent: 'center', position: 'relative' }}>
            {expenseCategories.length ? <><ReactECharts notMerge lazyUpdate style={{ width: '100%', height: 280 }} option={withFinoraChartDefaults({
              aria: { enabled: true, description: 'Tỷ trọng chi tiêu theo danh mục trong khoảng đã chọn.' },
              tooltip: { trigger: 'item', triggerOn: 'click', confine: true, formatter: (item: any) => `${item.name}<br/><strong>${money(Number(item.value))} · ${item.percent}%</strong>` },
              legend: { show: false },
              series: [{ name: 'Chi tiêu', type: 'pie', radius: ['58%', '82%'], center: ['50%', '50%'], avoidLabelOverlap: true, itemStyle: { borderWidth: 0, borderColor: 'transparent' }, label: { show: false }, emphasis: { scale: true, scaleSize: 5, itemStyle: { shadowBlur: 12, shadowColor: 'rgba(0,0,0,.16)' } }, data: expenseCategories.map((item, index) => ({ name: item.name, value: item.value, itemStyle: { color: item.color || ['#355E52', '#D89B45', '#6D83A8', '#B96F64', '#8B78A8'][index % 5] } })) }]
            } as EChartsOption)} /><Box sx={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)', width: 118, textAlign: 'center', pointerEvents: 'none' }}><Typography sx={{ display: 'block', fontSize: 10, lineHeight: 1.2, color: 'text.secondary' }}>Tổng chi tiêu</Typography><Typography sx={{ display: 'block', fontSize: 12, lineHeight: 1.25, fontWeight: 700, color: 'text.primary', fontVariantNumeric: 'tabular-nums' }}>{money(expenseCategories.reduce((sum, item) => sum + item.value, 0))}</Typography></Box></> : <Typography variant="body2" color="text.secondary">Chưa có dữ liệu chi tiêu trong kỳ.</Typography>}
          </Box>
          {/* Top Categories Ranking List */}
          <Box sx={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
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
                          gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(3, minmax(0, 1fr))' },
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
        title="Thu nhập & chi tiêu"
        subtitle="So sánh thu nhập và chi tiêu theo khoảng thời gian đã chọn"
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
