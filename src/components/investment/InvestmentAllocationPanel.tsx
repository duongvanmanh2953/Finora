import { useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, ButtonBase, Card, Chip, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, LinearProgress, Paper, TextField, Typography } from '@mui/material';
import { ChartNoAxesCombined, Maximize2, Save, Scale, X } from 'lucide-react';
import { useFinance } from '../../store';
import { money } from '../../lib/finance';
import { PrivateAmount } from '../common/PrivateAmount';
import type { AssetClass, InvestmentAsset, InvestmentTransaction } from '../../types';
import { CHART_PERIOD_OPTIONS, type ChartPeriod } from '../charts/ChartPeriodFilter';
import { FullscreenModal, FullscreenChartContent } from '../ui/FullscreenModal';
import { InteractiveDonut } from '../charts/InteractiveDonut';
import ReactECharts from 'echarts-for-react';
import { coloredChartTooltipRow, withFinoraChartDefaults } from '../../lib/chartUtils';
import type { EChartsOption } from 'echarts';
import { InvestmentPerformanceChart } from './InvestmentPerformanceChart';
import { MarketHistoryChart } from './MarketHistoryChart';

const CLASS_NAMES: Record<AssetClass, string> = {
  stock: 'Cổ phiếu', fund: 'Quỹ mở', etf: 'ETF', bond: 'Trái phiếu', gold: 'Vàng',
  crypto: 'Tài sản số', currency: 'Ngoại tệ', savings: 'Tiết kiệm', real_estate: 'Bất động sản', custom: 'Khác'
};
const parseTarget = (value: string | undefined) => value?.trim() ? Number(value.trim().replace(',', '.')) : NaN;
const CHART_COLORS = ['#355E52', '#4F8A78', '#D89B45', '#6D83A8', '#B96F64', '#8B78A8', '#6E8790', '#A3A99A', '#526A50', '#0D9488'];
export function InvestmentAllocationPanel({ assets, transactions, startDate, endDate }: { assets: Array<InvestmentAsset & { calculatedCurrentValue?: number }>; transactions: InvestmentTransaction[]; startDate: string; endDate: string }) {
  const { data, update, balanceVisible } = useFinance();
  const chartColor = (token: string, fallback: string) => typeof window === 'undefined'
    ? fallback
    : getComputedStyle(document.documentElement).getPropertyValue(token).trim() || fallback;
  const chartText = chartColor('--text-secondary', '#66736F');
  const chartGrid = chartColor('--chart-grid', '#E4E8E6');
  const chartBorder = chartColor('--border-subtle', '#D8DFDC');
  const chartSurface = chartColor('--bg-surface', '#FFFFFF');
  const visibleAssets = assets;
  const visibleIds = visibleAssets.map(asset => asset.id);
  const visibleTransactions = transactions.filter(transaction => visibleIds.includes(transaction.assetId));
  const values = useMemo(() => visibleAssets.reduce((result, asset) => {
    const value = asset.calculatedCurrentValue ?? (asset.quantity || 0) * (asset.currentUnitPrice || 0);
    result[asset.assetClass] = (result[asset.assetClass] || 0) + value;
    return result;
  }, {} as Partial<Record<AssetClass, number>>), [visibleAssets]);
  const classes = Object.keys(values).filter(key => (values[key as AssetClass] || 0) > 0) as AssetClass[];
  const totalValue = visibleAssets.reduce((sum, asset) => sum + (asset.calculatedCurrentValue ?? (asset.quantity || 0) * (asset.currentUnitPrice || 0)), 0);
  const costBasis = visibleAssets.reduce((sum, asset) => sum + (asset.totalCostBasis || 0), 0);
  const actualProfit = totalValue - costBasis;
  const expectedAnnualRate = visibleAssets.reduce((sum, asset) => {
    const base = asset.calculatedCurrentValue ?? (asset.quantity || 0) * (asset.currentUnitPrice || 0);
    const rate = Number.isFinite(asset.expectedAnnualReturnPct)
      ? Number(asset.expectedAnnualReturnPct)
      : Number.isFinite(asset.annualYieldRate) ? Number(asset.annualYieldRate) : 0;
    return sum + base * rate;
  }, 0) / Math.max(1, totalValue);
  // The historical filter must not determine the forecast horizon. Show a clear
  // one year expectation after the latest actual valuation.
  const projectionMonths = 12;
  const projectionPeriodLabel = projectionMonths < 12
    ? `${projectionMonths} tháng`
    : projectionMonths % 12 === 0 ? `${projectionMonths / 12} năm` : `${projectionMonths} tháng`;
  const projectionData = useMemo(() => {
    const annualRate = Math.max(-95, Math.min(100, expectedAnnualRate)) / 100;
    const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;
    let projected = totalValue;
    return Array.from({ length: projectionMonths + 1 }, (_, month) => {
      const contribution = visibleAssets.reduce((sum, asset) => {
          const interval = Math.max(1, asset.recurringContributionIntervalMonths || 1);
          return month > 0 && month % interval === 0 ? sum + (asset.recurringContributionAmount || 0) : sum;
        }, 0);
      if (month > 0) projected = projected * (1 + monthlyRate) + contribution;
      const invested = totalValue + visibleAssets.reduce((sum, asset) => {
        const interval = Math.max(1, asset.recurringContributionIntervalMonths || 1);
        const amount = asset.recurringContributionAmount || 0;
        return sum + Math.floor(month / interval) * amount;
      }, 0);
      const expectedGrowth = Math.round(projected - invested);
      const projectedValue = Math.round(projected);
      const investedValue = Math.round(invested);
      const label = month === 0 ? 'Hiện tại' : month % 12 === 0 ? `Năm ${month / 12}` : `Tháng ${month}`;
      return { month, label, projectedValue, investedValue, barScaleValue: Math.max(projectedValue, investedValue), expectedGrowth, expectedReturnPct: invested > 0 ? (expectedGrowth / invested) * 100 : 0 };
    });
  }, [visibleAssets, totalValue, costBasis, expectedAnnualRate, projectionMonths]);
  const projectionChartData = projectionData.filter(point => point.month === 0 || point.month === projectionMonths || point.month % (projectionMonths <= 12 ? 1 : projectionMonths <= 36 ? 3 : 12) === 0);
  const projectionChartOption: EChartsOption = withFinoraChartDefaults({
    animationDuration: 500,
    aria: { enabled: true, description: `Mô phỏng giá trị danh mục trong ${projectionPeriodLabel}, có tính vốn hiện tại và lịch góp định kỳ đã thiết lập cho từng tài sản.` },
    legend: { top: 0, left: 'center', selectedMode: true, textStyle: { color: chartText, fontSize: 10 }, data: ['Vốn gốc', 'Lãi / lỗ mô phỏng', 'Tỷ lệ kỳ vọng · lãi', 'Tỷ lệ kỳ vọng · lỗ'] },
    grid: { top: 34, right: 48, bottom: 18, left: 48, containLabel: true },
    tooltip: {
      trigger: 'axis',
      triggerOn: 'mousemove|click|mousewheel',
      confine: true,
      axisPointer: { type: 'line', label: { backgroundColor: chartSurface, color: chartText, borderColor: chartBorder, borderWidth: 1 } },
      backgroundColor: chartSurface,
      borderColor: chartBorder,
      textStyle: { color: chartColor('--text-primary', '#202A26') },
      formatter: (items: any) => {
        const index = Array.isArray(items) ? items[0]?.dataIndex : items?.dataIndex;
        const point = projectionChartData[index];
        if (!point) return '';
        const pnl = point.projectedValue - point.investedValue;
        const amount = (value: number) => balanceVisible ? money(value) : '••••••';
        const colorByName: Record<string, string> = {
          'Vốn gốc': chartColor('--chart-series-1', '#66CCEE'),
          'Tổng giá trị danh mục': chartColor('--brand-primary', '#355E52'),
          'Giá trị dự kiến': chartColor('--chart-income', '#147A45'),
          'Lãi dự kiến': chartColor('--chart-income', '#147A45'),
          'Lỗ dự kiến': chartColor('--chart-expense', '#C3444F'),
          'Tỷ lệ kỳ vọng': chartColor('--chart-series-4', '#9C7618'),
        };
        return [
          `<strong style="color:${chartText}">${point.label}</strong>`,
          ...[
            ['Vốn gốc', amount(point.investedValue)],
            [pnl >= 0 ? 'Lãi dự kiến' : 'Lỗ dự kiến', `${pnl >= 0 ? '+' : ''}${amount(pnl)}`],
            ['Tổng giá trị danh mục', amount(point.projectedValue)],
            ['Tỷ lệ kỳ vọng', `${point.expectedReturnPct.toFixed(2)}%`],
            ['Mức kỳ vọng năm', `${expectedAnnualRate.toFixed(2)}%`]
          ].map(([label, value]) => `<span style="color:${colorByName[label] || chartText};font-weight:600">${label}</span>: <strong style="color:${colorByName[label] || chartText};font-variant-numeric:tabular-nums">${value}</strong>`)
        ].join('<br/>');
      }
    },
    dataZoom: projectionChartData.length > 8 ? [
      { type: 'inside', xAxisIndex: 0, zoomOnMouseWheel: true, moveOnMouseMove: true, moveOnMouseWheel: true },
      { type: 'inside', yAxisIndex: 0, zoomOnMouseWheel: true, moveOnMouseMove: true, moveOnMouseWheel: true }
    ] : [],
    xAxis: { type: 'category', data: projectionChartData.map(point => point.label), axisLabel: { color: chartText, hideOverlap: true }, axisLine: { lineStyle: { color: chartBorder } }, axisTick: { show: false } },
    yAxis: [
      { type: 'value', name: 'Giá trị', axisLabel: { color: chartText, formatter: (value: number) => `{${value < 0 ? 'negative' : 'normal'}|${new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(value)}}`, rich: { negative: { color: '#D64B4B' }, normal: { color: chartText } } }, splitLine: { lineStyle: { color: chartGrid } } },
      { type: 'value', name: 'Tỷ lệ', position: 'right', axisLabel: { color: chartText, formatter: (value: number) => `{${value < 0 ? 'negative' : 'normal'}|${value}%}`, rich: { negative: { color: '#D64B4B' }, normal: { color: chartText } } }, splitLine: { show: false } }
    ],
    series: [
      { name: 'Vốn gốc', type: 'bar', stack: 'portfolio', barMaxWidth: 34, data: projectionChartData.map(point => point.investedValue), itemStyle: { color: '#3977C5' } },
      { name: 'Lãi / lỗ mô phỏng', type: 'bar', stack: 'portfolio', barMaxWidth: 34, data: projectionChartData.map(point => ({ value: point.projectedValue - point.investedValue, itemStyle: { color: point.projectedValue > point.investedValue ? '#27845B' : point.projectedValue < point.investedValue ? '#D64B4B' : '#89938F' } })) },
      { name: 'Tỷ lệ kỳ vọng · lãi', type: 'line', yAxisIndex: 1, data: projectionChartData.map(point => Math.max(0, point.expectedReturnPct)), smooth: 0.32, smoothMonotone: 'x', showSymbol: false, areaStyle: { color: 'rgba(39,132,91,0.14)' }, lineStyle: { color: '#27845B', width: 2.5, cap: 'round', join: 'round' }, markLine: { silent: true, symbol: 'none', data: [{ yAxis: 0 }], lineStyle: { color: '#89938F', width: 1, type: 'dashed' } }, emphasis: { focus: 'series' } },
      { name: 'Tỷ lệ kỳ vọng · lỗ', type: 'line', yAxisIndex: 1, data: projectionChartData.map(point => Math.min(0, point.expectedReturnPct)), smooth: 0.32, smoothMonotone: 'x', showSymbol: false, areaStyle: { color: 'rgba(214,75,75,0.13)' }, lineStyle: { color: '#D64B4B', width: 2.5, cap: 'round', join: 'round' }, emphasis: { focus: 'series' } }
    ]
  });
  const allocationItems = classes.length === 1
    ? assets.map(asset => ({ id: asset.id, label: `${asset.symbol} · ${asset.name}`, value: asset.calculatedCurrentValue ?? (asset.quantity || 0) * (asset.currentUnitPrice || 0) })).filter(item => item.value > 0)
    : classes.map(assetClass => ({ id: assetClass, label: CLASS_NAMES[assetClass], value: values[assetClass] || 0 }));
  const [targets, setTargets] = useState<Record<string, string>>({});
  const [selectedInsight, setSelectedInsight] = useState<string | null>(null);
  const [selectedAllocationId, setSelectedAllocationId] = useState<string | null>(null);
  const [projectionExpanded, setProjectionExpanded] = useState(false);
  const [allocationPieOpen, setAllocationPieOpen] = useState(false);
  const [allocationPieWidth, setAllocationPieWidth] = useState(() => Math.max(260, Math.min(520, window.innerWidth - 64)));
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    const next: Record<string, string> = {};
    classes.forEach(assetClass => {
      const value = data?.investmentAllocationTargets?.[assetClass];
      next[assetClass] = value === undefined ? '' : new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(value);
    });
    setTargets(next);
  }, [data?.investmentAllocationTargets, classes.join('|')]);

  const scopedTransactions = visibleTransactions;
  const periodStart = new Date(`${startDate}T00:00:00`);
  const rangeDays = Math.max(1, Math.round((new Date(`${endDate}T00:00:00`).getTime() - periodStart.getTime()) / 86400000) + 1);
  const period: ChartPeriod = rangeDays <= 7 ? '7days' : rangeDays <= 30 ? '30days' : rangeDays <= 100 ? '3months' : rangeDays <= 200 ? '6months' : rangeDays <= 400 ? '12months' : rangeDays <= 1900 ? '5years' : '10years';
  const periodStartTime = periodStart.getTime();
  const periodTransactions = scopedTransactions.filter(transaction => transaction.date.slice(0, 10) >= startDate && transaction.date.slice(0, 10) <= endDate);
  const realized = periodTransactions.reduce((sum, transaction) => sum + (transaction.realizedPnL || 0), 0);
  const dividends = periodTransactions.filter(transaction => transaction.type === 'DIVIDEND_CASH' || transaction.type === 'BOND_COUPON').reduce((sum, transaction) => sum + transaction.totalAmount, 0);
  const fees = periodTransactions.reduce((sum, transaction) => sum + transaction.fee + transaction.tax, 0);
  useEffect(() => {
    const resize = () => setAllocationPieWidth(Math.max(260, Math.min(520, window.innerWidth - 64)));
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  const allSnapshots = (data?.investmentSnapshots || [])
    .filter(point => point.capturedAt.slice(0, 10) >= startDate && point.capturedAt.slice(0, 10) <= endDate)
    .map(point => {
      const classValues = point.assetClassValues;
      const value = classValues
        ? classes.reduce((sum, assetClass) => sum + (classValues[assetClass] || 0), 0)
        : point.totalValue;
      const costBasis = point.assetClassCostBasis
        ? classes.reduce((sum, assetClass) => sum + (point.assetClassCostBasis?.[assetClass] || 0), 0)
        : point.totalCostBasis;
      return {
        ...point,
        totalValue: value,
        totalCostBasis: costBasis,
        label: new Intl.DateTimeFormat('vi-VN', period === '7days' || period === '30days' ? { day: '2-digit', month: '2-digit' } : period === '10years' ? { year: 'numeric' } : { month: 'short', year: '2-digit' }).format(new Date(point.capturedAt)),
        returnPct: costBasis > 0 ? (value / costBasis - 1) * 100 : 0,
        profitAmount: value - costBasis,
      };
    })
    .sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
  const rangeSnapshots = allSnapshots;
  const baselineSnapshot = (data?.investmentSnapshots || [])
    .filter(point => point.capturedAt.slice(0, 10) < startDate)
    .sort((a, b) => a.capturedAt.localeCompare(b.capturedAt))
    .map(point => {
      const value = point.assetClassValues
        ? classes.reduce((sum, assetClass) => sum + (point.assetClassValues?.[assetClass] || 0), 0)
        : point.totalValue;
      const costBasis = point.assetClassCostBasis
        ? classes.reduce((sum, assetClass) => sum + (point.assetClassCostBasis?.[assetClass] || 0), 0)
        : point.totalCostBasis;
      return {
        ...point,
        totalValue: value,
        totalCostBasis: costBasis,
        label: new Intl.DateTimeFormat('vi-VN', period === '7days' || period === '30days' ? { day: '2-digit', month: '2-digit' } : period === '10years' ? { year: 'numeric' } : { month: 'short', year: '2-digit' }).format(new Date(point.capturedAt)),
        returnPct: costBasis > 0 ? (value / costBasis - 1) * 100 : 0,
        profitAmount: value - costBasis
      };
    })
    .slice(-1)[0];
  const historyData = (() => {
    if (!rangeSnapshots.length) return [];
    const isDayBucket = period === '7days' || period === '30days';
    const isYearBucket = period === '10years';
    const keyFor = (date: Date) => isDayBucket
      ? new Intl.DateTimeFormat('sv-SE').format(date)
      : isYearBucket ? String(date.getFullYear()) : new Intl.DateTimeFormat('sv-SE').format(date).slice(0, 7);
    const points = new Map<string, typeof rangeSnapshots[number]>();
    rangeSnapshots.forEach(point => points.set(keyFor(new Date(point.capturedAt)), point));
    const cursor = new Date(periodStart);
    if (!isDayBucket) cursor.setDate(1);
    const end = new Date(`${endDate}T00:00:00`);
    end.setHours(0, 0, 0, 0);
    const complete: typeof rangeSnapshots = [];
    let lastPoint: typeof rangeSnapshots[number] | undefined = baselineSnapshot;
    while (cursor <= end) {
      const key = keyFor(cursor);
      const point = points.get(key);
      if (point) lastPoint = point;
      const capturedAt = new Date(cursor);
      if (isDayBucket) capturedAt.setHours(23, 59, 59, 999);
      else if (isYearBucket) capturedAt.setMonth(11, 31);
      else capturedAt.setMonth(capturedAt.getMonth() + 1, 0);
      capturedAt.setHours(23, 59, 59, 999);
      const value = lastPoint?.totalValue ?? null;
      const costBasis = lastPoint?.totalCostBasis ?? null;
      const fallbackPoint = lastPoint || { capturedAt: capturedAt.toISOString(), totalValue: 0, totalCostBasis: 0, label: '', returnPct: 0, profitAmount: 0 };
      const pointCapturedAt = point?.capturedAt || (complete.length === 0 && baselineSnapshot ? baselineSnapshot.capturedAt : capturedAt.toISOString());
      complete.push({
        ...fallbackPoint,
        capturedAt: pointCapturedAt,
        label: new Intl.DateTimeFormat('vi-VN', isDayBucket ? { day: '2-digit', month: '2-digit' } : isYearBucket ? { year: 'numeric' } : { month: 'short', year: '2-digit' }).format(cursor),
        totalValue: value,
        totalCostBasis: costBasis,
        returnPct: costBasis && costBasis > 0 && value !== null ? (value / costBasis - 1) * 100 : 0,
        profitAmount: value !== null && costBasis !== null ? value - costBasis : 0
      } as typeof rangeSnapshots[number]);
      if (isDayBucket) cursor.setDate(cursor.getDate() + 1);
      else if (isYearBucket) cursor.setFullYear(cursor.getFullYear() + 1);
      else cursor.setMonth(cursor.getMonth() + 1);
    }
    return complete;
  })();
  const cashflowByDate = scopedTransactions
    .filter(tx => new Date(tx.date).getTime() >= periodStartTime && tx.date.slice(0, 10) <= endDate)
    .reduce((result, tx) => {
      const key = tx.date.slice(0, 10);
      const isWithdrawal = tx.type === 'SELL' || tx.type === 'REDEEM_FUND' || tx.type === 'MATURITY';
      const isAddition = tx.type === 'BUY' || tx.type === 'DEPOSIT_FUND' || tx.type === 'RIGHTS_ISSUE';
      const isDistribution = tx.type === 'DIVIDEND_CASH' || tx.type === 'BOND_COUPON';
      const row = result.find(item => item.date === key) || { date: key, label: new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' }).format(new Date(key)), added: 0, withdrawn: 0, realized: 0, dividends: 0, fees: 0 };
      if (!result.includes(row)) result.push(row);
      if (isAddition) row.added += tx.totalAmount;
      if (isWithdrawal) row.withdrawn += tx.totalAmount;
      row.realized += tx.realizedPnL || 0;
      if (isDistribution) row.dividends += tx.totalAmount;
      row.fees += tx.fee + tx.tax;
      return result;
    }, [] as Array<{ date: string; label: string; added: number; withdrawn: number; realized: number; dividends: number; fees: number }>)
    .sort((a, b) => a.date.localeCompare(b.date));
  const cashflowData = period === '7days' || period === '30days' ? Array.from({ length: rangeDays }, (_, offset) => {
    const date = new Date(periodStart);
    date.setDate(date.getDate() + offset);
    const key = new Intl.DateTimeFormat('sv-SE').format(date);
    const existing = cashflowByDate.find(row => row.date === key);
    return existing || { date: key, label: new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' }).format(date), added: 0, withdrawn: 0, realized: 0, dividends: 0, fees: 0 };
  }) : (() => {
    const buckets = new Map<string, { date: string; label: string; added: number; withdrawn: number; realized: number; dividends: number; fees: number }>();
    cashflowByDate.forEach(row => {
      const date = new Date(`${row.date}T00:00:00`);
      const key = period === '10years' ? row.date.slice(0, 4) : row.date.slice(0, 7);
      const label = new Intl.DateTimeFormat('vi-VN', period === '10years' ? { year: 'numeric' } : { month: 'short', year: '2-digit' }).format(date);
      const bucket = buckets.get(key) || { date: key, label, added: 0, withdrawn: 0, realized: 0, dividends: 0, fees: 0 };
      bucket.added += row.added; bucket.withdrawn += row.withdrawn; bucket.realized += row.realized; bucket.dividends += row.dividends; bucket.fees += row.fees; buckets.set(key, bucket);
    });
    const cursor = new Date(periodStart);
    cursor.setDate(1);
    const end = new Date(`${endDate}T00:00:00`); end.setHours(0, 0, 0, 0);
    const complete = [];
    while (cursor <= end) {
      const key = period === '10years' ? String(cursor.getFullYear()) : new Intl.DateTimeFormat('sv-SE').format(cursor).slice(0, 7);
      const date = new Date(cursor);
      const label = new Intl.DateTimeFormat('vi-VN', period === '10years' ? { year: 'numeric' } : { month: 'short', year: '2-digit' }).format(date);
      complete.push(buckets.get(key) || { date: key, label, added: 0, withdrawn: 0, realized: 0, dividends: 0, fees: 0 });
      if (period === '10years') cursor.setFullYear(cursor.getFullYear() + 1);
      else cursor.setMonth(cursor.getMonth() + 1);
    }
    return complete;
  })();
  const performanceComparison = useMemo(() => {
    if (historyData.length < 2) return null;
    const first = historyData[0];
    const last = historyData[historyData.length - 1];
    const startTime = new Date(first.capturedAt).getTime();
    const periodStartForReturn = Math.max(startTime, periodStartTime);
    const endTime = new Date(last.capturedAt).getTime();
    const elapsed = endTime - periodStartForReturn;
    if (elapsed <= 0) return null;
    const periodTransactions = scopedTransactions.filter(tx => {
      const time = new Date(tx.date).getTime();
      return time >= periodStartForReturn && time <= endTime;
    });
    let netFlows = 0;
    let weightedFlows = 0;
    let distributions = 0;
    for (const tx of periodTransactions) {
      const time = new Date(tx.date).getTime();
      const isAddition = ['BUY', 'DEPOSIT_FUND', 'RIGHTS_ISSUE'].includes(tx.type);
      const isWithdrawal = ['SELL', 'REDEEM_FUND', 'MATURITY'].includes(tx.type);
      const isDistribution = tx.type === 'DIVIDEND_CASH' || tx.type === 'BOND_COUPON';
      if (isDistribution) {
        distributions += tx.totalAmount - tx.fee - tx.tax;
        continue;
      }
      if (!isAddition && !isWithdrawal) continue;
      const amount = isAddition
        ? tx.totalAmount + tx.fee + tx.tax
        : -(tx.totalAmount - tx.fee - tx.tax);
      netFlows += amount;
      weightedFlows += amount * Math.max(0, (endTime - time) / elapsed);
    }
    const denominator = first.totalValue + weightedFlows;
    if (denominator <= 0) return null;
    const actualReturnPct = ((last.totalValue - first.totalValue - netFlows + distributions) / denominator) * 100;
    if (!Number.isFinite(actualReturnPct)) return null;
    return {
      days: Math.max(1, Math.round(elapsed / 86400000)),
      actualReturnPct,
    };
  }, [historyData, scopedTransactions, periodStartTime]);
  const latestPoint = historyData.length ? historyData[historyData.length - 1] : null;
  const latestPerformance = latestPoint ? { ...latestPoint, returnPct: performanceComparison?.actualReturnPct ?? latestPoint.returnPct } : null;
  const insightHistory = selectedInsight === 'Giá trị danh mục' || selectedInsight === 'Lãi/lỗ thực tế theo giá hiện tại';
  const insightMetric = selectedInsight === 'Lãi/lỗ đã chốt trong kỳ' ? 'realized'
    : selectedInsight === 'Cổ tức / coupon trong kỳ' ? 'dividends'
      : selectedInsight === 'Phí & thuế trong kỳ' ? 'fees' : null;

  const saveTargets = async () => {
    const next: Partial<Record<AssetClass, number>> = {};
    for (const assetClass of classes) {
      const raw = targets[assetClass];
      const value = raw === '' ? NaN : parseTarget(raw);
      if (!Number.isFinite(value) || value < 0 || value > 100) {
        setError(`Nhập tỷ trọng mục tiêu từ 0 đến 100% cho ${CLASS_NAMES[assetClass]}.`);
        return;
      }
      next[assetClass] = value;
    }
    const total = Object.values(next).reduce((sum, value) => sum + (value || 0), 0);
    if (Math.abs(total - 100) > 0.01) {
      setError(`Tổng tỷ trọng mục tiêu hiện là ${total}%. Tổng các nhóm cần bằng 100%.`);
      return;
    }
    setError('');
    await update(current => ({ ...current, investmentAllocationTargets: next }));
    setMessage('Đã lưu tỷ trọng mục tiêu.');
  };

  return (
    <Card variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: '8px', boxShadow: 'none', borderColor: 'divider', backgroundImage: 'none' }}>
      <Box sx={{ display: 'flex', alignItems: { xs: 'stretch', sm: 'flex-start' }, justifyContent: 'space-between', gap: 1.25, flexDirection: { xs: 'column', sm: 'row' }, mb: 1.75 }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.25 }}>
          <Scale size={18} color="var(--brand-primary)" />
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Hiệu quả & phân bổ danh mục</Typography>
            <Typography variant="body2" color="text.secondary">Theo dõi định giá theo thời gian, giao dịch đã ghi nhận và tỷ trọng thực tế so với mục tiêu tự đặt.</Typography>
          </Box>
        </Box>

      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(5, 1fr)' }, gap: 0, mb: 2, borderBlock: '1px solid', borderColor: 'divider' }}>
        <Summary label="Lãi/lỗ thực tế theo giá hiện tại" value={actualProfit} onClick={() => setSelectedInsight('Lãi/lỗ thực tế theo giá hiện tại')} />
        <Summary label="Lãi/lỗ đã chốt trong kỳ" value={realized} onClick={() => setSelectedInsight('Lãi/lỗ đã chốt trong kỳ')} />
        <Summary label="Cổ tức / coupon trong kỳ" value={dividends} onClick={() => setSelectedInsight('Cổ tức / coupon trong kỳ')} />
        <Summary label="Phí & thuế trong kỳ" value={fees} onClick={() => setSelectedInsight('Phí & thuế trong kỳ')} />
        <Summary label="Giá trị danh mục" value={totalValue} onClick={() => setSelectedInsight('Giá trị danh mục')} />
      </Box>
      <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, mb: 2, borderRadius: 2 }}>
        <InvestmentPerformanceChart assets={visibleAssets} selectedAssetIds={visibleIds} startDate={startDate} endDate={endDate} />
      </Paper>
      <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, mb: 2, borderRadius: 2 }}>
        <MarketHistoryChart assets={visibleAssets} transactions={visibleTransactions} startDate={startDate} endDate={endDate} />
      </Paper>
      <Paper variant="outlined" sx={{ mb: 3, mt: 1, p: { xs: 2, sm: 2.5 }, borderRadius: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap', mb: 1 }}>
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Dự phóng tăng trưởng từ hiện tại</Typography>
            <Typography variant="caption" color="text.secondary">Mô phỏng riêng 12 tháng tới từ giá trị hiện tại và lịch góp định kỳ; kết quả lịch sử và kỳ vọng so với thực tế nằm ở biểu đồ Hiệu quả đầu tư phía trên.</Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <IconButton aria-label="Mở rộng biểu đồ tăng trưởng tài sản và mô phỏng" title="Mở rộng biểu đồ" onClick={() => setProjectionExpanded(true)} size="small"><Maximize2 size={17} /></IconButton>
          </Box>
        </Box>
        <Box component="figure" aria-label={`Biểu đồ dự phóng vốn gốc và lãi/lỗ kỳ vọng trong ${projectionPeriodLabel}`} sx={{ m: 0, width: '100%' }}>
          <Box sx={{ height: { xs: 280, md: 320 }, width: '100%' }}>
          <ReactECharts option={projectionChartOption} notMerge lazyUpdate style={{ height: '100%', width: '100%' }} />
          </Box>
          <Box component="figcaption" sx={{ display: 'flex', justifyContent: 'center', mt: -1, mb: .5 }}><Chip size="small" variant="outlined" label="Mô phỏng từ hiện tại · 12 tháng" sx={{ maxWidth: '100%' }} /></Box>
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center' }}>Giả định lợi suất cố định để minh họa, không phải cam kết hay dự báo. Chưa tính phí, thuế, lạm phát hoặc các năm âm/dương khác nhau; kết quả thực tế có thể thấp hơn vốn đầu tư.</Typography>
      </Paper>
      <FullscreenModal open={projectionExpanded} onClose={() => setProjectionExpanded(false)} title="Dự phóng tăng trưởng từ hiện tại" subtitle={`Khoảng mô phỏng: ${projectionPeriodLabel} · giả định do bạn đặt, không phải lợi nhuận cam kết`}>
        <FullscreenChartContent>{({ height }) => <Box sx={{ width: '100%', height: '100%', minHeight: height }}><ReactECharts option={projectionChartOption} notMerge lazyUpdate style={{ height: '100%', width: '100%' }} /></Box>}</FullscreenChartContent>
      </FullscreenModal>
      {classes.length === 0 ? (
        <Alert severity="info">Thêm tài sản đầu tư để theo dõi phân bổ.</Alert>
      ) : (
        <>
          <Paper variant="outlined" sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(300px, 0.9fr) minmax(0, 1.1fr)' }, alignItems: 'stretch', gap: 2, mb: 2, p: { xs: 1.5, sm: 2 }, borderRadius: 2 }}>
          <Box component="figure" aria-label={`Biểu đồ cơ cấu danh mục, tổng giá trị ${money(totalValue)}`} sx={{ m: 0, display: 'flex', justifyContent: 'center', py: 1, position: 'relative', minWidth: 0, overflow: 'hidden' }}>
              <IconButton aria-label="Phóng to biểu đồ cơ cấu danh mục" onClick={() => setAllocationPieOpen(true)} size="small" sx={{ position: 'absolute', right: 0, top: 0, zIndex: 1 }}><Maximize2 size={16} /></IconButton>
              <Box sx={{ width: '100%' }}><InteractiveDonut items={allocationItems.map((item, index) => ({ ...item, color: CHART_COLORS[index % CHART_COLORS.length] }))} totalLabel="Tổng danh mục" visible={balanceVisible} selectedId={selectedAllocationId} onSelect={setSelectedAllocationId} /></Box>
            </Box>
            <Box sx={{ minWidth: 0, p: { xs: 1.5, sm: 2 }, border: '1px solid', borderColor: 'divider', borderRadius: 2, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: .5, mt: 1 }}>Tỷ trọng thực tế & mục tiêu</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ mb: 1.5 }}>So sánh giá trị đang nắm giữ với tỷ lệ mục tiêu bạn đã đặt.</Typography>
              {classes.map(assetClass => {
                const value = values[assetClass] || 0;
                const actualPct = totalValue > 0 ? value / totalValue * 100 : 0;
                const targetPct = Number(data?.investmentAllocationTargets?.[assetClass] || 0);
                const color = CHART_COLORS[classes.indexOf(assetClass) % CHART_COLORS.length];
                return <Box key={assetClass} sx={{ mb: 1.25 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, mb: .45 }}>
                    <Typography variant="caption" sx={{ fontWeight: 600 }}>{CLASS_NAMES[assetClass]}</Typography>
                    <Typography variant="caption" color="text.secondary">{actualPct.toFixed(1)}% thực tế{targetPct > 0 ? ` · ${targetPct}% mục tiêu` : ' · chưa đặt mục tiêu'}</Typography>
                  </Box>
                  <Box sx={{ height: 8, borderRadius: 5, bgcolor: 'action.hover', overflow: 'hidden' }}>
                    <Box sx={{ height: '100%', width: `${Math.min(100, actualPct)}%`, bgcolor: color, borderRadius: 5 }} />
                  </Box>
                  {targetPct > 0 && <Typography variant="caption" color={Math.abs(actualPct - targetPct) > 5 ? 'warning.main' : 'text.secondary'}>Chênh lệch {actualPct - targetPct >= 0 ? '+' : ''}{(actualPct - targetPct).toFixed(1)} điểm %</Typography>}
                </Box>;
              })}
              <Typography variant="caption" color="text.secondary" sx={{ mt: 'auto', pt: 1, borderTop: '1px solid', borderColor: 'divider' }}>Tổng giá trị danh mục: <PrivateAmount>{money(totalValue)}</PrivateAmount></Typography>
            </Box>
          </Paper>
          {selectedAllocationId && allocationItems.some(item => item.id === selectedAllocationId) && (() => {
            const item = allocationItems.find(entry => entry.id === selectedAllocationId)!;
            return <Box role="status" sx={{ mb: 2, p: 1.25, border: '1px solid', borderColor: 'divider', borderRadius: 1.5 }}>
              <Typography variant="caption" color="text.secondary">Chi tiết phân bổ · {item.label}</Typography>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}><PrivateAmount>{money(item.value)}</PrivateAmount> · {(item.value / totalValue * 100).toFixed(1)}% danh mục</Typography>
            </Box>;
          })()}
          <Box sx={{ borderTop: '1px solid', borderColor: 'divider', pt: 2, mb: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap', mb: 1 }}>
              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Tăng trưởng & dòng tiền</Typography>
                <Typography variant="caption" color="text.secondary">Nạp thêm và rút/đáo hạn được tách khỏi thay đổi giá trị; phần lãi ước tính dựa trên các mốc định giá và giao dịch đã ghi nhận.</Typography>
              </Box>
            </Box>
            {latestPerformance && (
              <Box sx={{ mb: 2, p: 1.25, border: '1px solid', borderColor: 'divider', borderRadius: 1.5 }}>
                <Typography variant="caption" color="text.secondary">
                  Kết quả đến mốc định giá mới nhất · lãi/lỗ theo tiền và lợi suất đã điều chỉnh dòng tiền
                </Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(3, 1fr)' }, gap: 1, mt: 1 }}>
                  <Box sx={{ p: 1, borderRadius: 1, bgcolor: 'action.hover' }}>
                    <Typography variant="caption" color="text.secondary">Lãi/lỗ thực tế</Typography>
                    <Typography variant="subtitle2" sx={{ color: latestPerformance.profitAmount >= 0 ? '#2F9B67' : '#D84444', fontWeight: 700 }}>
                      {latestPerformance.profitAmount >= 0 ? '+' : ''}<PrivateAmount>{money(latestPerformance.profitAmount)}</PrivateAmount>
                    </Typography>
                  </Box>
                  <Box sx={{ p: 1, borderRadius: 1, bgcolor: 'action.hover' }}>
                    <Typography variant="caption" color="text.secondary">Lợi suất ước tính kỳ này</Typography>
                    <Typography variant="subtitle2" sx={{ color: '#D6A900', fontWeight: 700 }}>{latestPerformance.returnPct >= 0 ? '+' : ''}{latestPerformance.returnPct.toFixed(2)}%</Typography>
                  </Box>
                  <Box sx={{ p: 1, borderRadius: 1, bgcolor: 'action.hover', gridColumn: { xs: '1 / -1', sm: 'auto' } }}>
                    <Typography variant="caption" color="text.secondary">Thời gian đo</Typography>
                    <Typography variant="subtitle2" sx={{ color: '#8656C7', fontWeight: 700 }}>
                      {performanceComparison?.days ?? '—'} ngày
                    </Typography>
                  </Box>
                </Box>
                {performanceComparison && <Typography variant="caption" color="text.secondary">
                  Lợi suất là ước tính Modified Dietz giữa các mốc định giá, có điều chỉnh dòng tiền và cổ tức/coupon đã ghi nhận. Kết quả phụ thuộc độ đầy đủ của sổ giao dịch.
                </Typography>}
              </Box>
            )}
            {historyData.length < 2 && <Alert severity="info" sx={{ mb: 2 }}>Chưa đủ mốc định giá để vẽ xu hướng. Finora ghi nhận mốc khi thêm vị thế hoặc đồng bộ giá; dữ liệu cũ không được suy diễn lại.</Alert>}
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, columnGap: 2, px: { xs: 0, sm: 1 } }}>
            {classes.map(assetClass => {
              const actual = totalValue > 0 ? (values[assetClass] || 0) / totalValue * 100 : 0;
              const targetText = targets[assetClass];
              const parsedTarget = targetText ? parseTarget(targetText) : undefined;
              const target = parsedTarget !== undefined && Number.isFinite(parsedTarget) ? parsedTarget : undefined;
              const delta = target === undefined ? undefined : actual - target;
              return (
                <Box key={assetClass} sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr) 132px', sm: 'minmax(0, 1fr) 150px auto' }, alignItems: 'center', gap: 1.25, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                  <Box sx={{ minWidth: 0, display: 'grid', gap: 0.5 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{CLASS_NAMES[assetClass]}</Typography>
                    <Typography variant="caption" color="text.secondary">{new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(actual)}% thực tế · <PrivateAmount>{money(values[assetClass] || 0)}</PrivateAmount></Typography>
                    <LinearProgress variant="determinate" value={Math.min(100, Math.max(0, actual))} aria-label={`Tỷ trọng thực tế ${CLASS_NAMES[assetClass]}`} sx={{ height: 4, borderRadius: 2, bgcolor: 'action.hover', '& .MuiLinearProgress-bar': { borderRadius: 2 } }} />
                  </Box>
                    <TextField label="Tỷ trọng mục tiêu" size="small" type="text" value={targets[assetClass] ?? ''} onChange={event => setTargets(current => ({ ...current, [assetClass]: event.target.value.replace(/[^\d.,]/g, '').replace(/(,|\.)[\d.,]*(,|\.)/g, '$1') }))} slotProps={{ inputLabel: { sx: { fontSize: '0.75rem' } }, htmlInput: { inputMode: 'decimal', 'aria-label': `Tỷ trọng mục tiêu ${CLASS_NAMES[assetClass]} theo phần trăm`, style: { fontSize: '0.8125rem' } }, input: { endAdornment: <InputAdornment position="end" sx={{ pl: 1, pr: 1.5, ml: 0.5, '& .MuiTypography-root': { fontSize: '0.75rem' } }}>%</InputAdornment>, sx: { pr: 0.5, fontSize: '0.8125rem' } } }} />
                  <Chip sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' }, justifySelf: { xs: 'start', sm: 'auto' } }} label={delta === undefined ? 'Chưa đặt' : `Lệch ${delta >= 0 ? '+' : ''}${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(delta)} điểm`} size="small" color={delta === undefined ? 'default' : Math.abs(delta) > 5 ? 'warning' : 'success'} />
                </Box>
              );
            })}
          </Box>
          {error && <Alert severity="error" sx={{ mt: 1.25 }}>{error}</Alert>}
          {message && <Alert severity="success" sx={{ mt: 1.25 }}>{message}</Alert>}
          <Button variant="contained" startIcon={<Save size={15} />} onClick={() => void saveTargets()} sx={{ mt: 1.5, borderRadius: '6px', boxShadow: 'none' }}>Lưu tỷ trọng</Button>
        </>
      )}
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>Lãi/lỗ, cổ tức, phí và thuế chỉ tổng hợp những giao dịch đã ghi vào Finora; tỷ trọng là công cụ theo dõi, không phải khuyến nghị mua bán.</Typography>
      <Dialog open={Boolean(selectedInsight)} onClose={() => setSelectedInsight(null)} fullWidth maxWidth="lg" slotProps={{ paper: { sx: { maxHeight: 'calc(100dvh - 32px)', m: { xs: 1, sm: 2 }, width: '100%' } } }}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
          <Box sx={{ textAlign: 'center', flex: 1 }}><Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{selectedInsight}</Typography><Typography variant="caption" color="text.secondary">Lịch sử · {CHART_PERIOD_OPTIONS.find(option => option.value === period)?.label}</Typography></Box>
          <IconButton aria-label="Đóng biểu đồ" onClick={() => setSelectedInsight(null)}><X size={18} /></IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {insightHistory && historyData.length < 2 ? <Alert severity="info">Chưa có đủ mốc định giá trong giai đoạn này. Các mốc mới sẽ được ghi khi thêm vị thế hoặc đồng bộ giá.</Alert> : !insightHistory && (!insightMetric || !cashflowData.some(point => point[insightMetric] !== 0)) ? <Alert severity="info">Chưa có dữ liệu {selectedInsight?.toLocaleLowerCase('vi-VN')} trong giai đoạn đã chọn.</Alert> : (
            <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2 }}>
              {insightHistory ? <Box sx={{ minWidth: 0, height: { xs: 280, md: 360 } }}>
                <Typography variant="body2" sx={{ fontWeight: 600, mb: 1, textAlign: 'center' }}>{selectedInsight === 'Giá trị danh mục' ? 'Giá trị danh mục so với vốn gốc' : 'Lãi/lỗ thực tế theo thời gian'}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center' }}>{selectedInsight === 'Giá trị danh mục' ? 'Giá trị lấy từ snapshot đã lưu; vốn gốc là chi phí mua tích lũy ở cùng mốc.' : 'Chênh lệch giữa giá trị danh mục và vốn gốc tại từng mốc đã lưu.'}</Typography>
                <ReactECharts notMerge lazyUpdate style={{ height: 'calc(100% - 48px)', width: '100%' }} option={withFinoraChartDefaults({
                  animationDuration: 450,
                  aria: { enabled: true, description: 'Giá trị danh mục và vốn gốc theo các mốc đã ghi nhận.' },
                  grid: { top: 12, right: 16, bottom: historyData.length > 12 ? 54 : 36, left: 62 },
                  dataZoom: historyData.length > 12 ? [
                    { type: 'inside', xAxisIndex: 0, zoomOnMouseWheel: false, moveOnMouseMove: true, moveOnMouseWheel: true, filterMode: 'filter', startValue: Math.max(0, historyData.length - 12), endValue: historyData.length - 1 },

                  ] : [],
                  tooltip: { trigger: 'axis', triggerOn: 'mousemove|click|mousewheel', confine: true, backgroundColor: chartSurface, borderColor: chartBorder, textStyle: { color: chartColor('--text-primary', '#202A26') }, formatter: (items: any) => {
                    const rows = Array.isArray(items) ? items : [items];
                    const point = historyData[rows[0]?.dataIndex];
                    const amount = (value: number | null) => value == null ? '—' : balanceVisible ? money(value) : '••••••';
                    return `<strong style="color:${chartText}">${point?.label ?? ''}</strong><br/>${rows.map(row => coloredChartTooltipRow(row.marker, row.seriesName, amount(row.value), row.color)).join('<br/>')}`;
                  } },
                  legend: { bottom: 0, textStyle: { color: 'var(--text-secondary)', fontSize: 10 } },
                  xAxis: { type: 'category', boundaryGap: false, data: historyData.map(point => point.label), axisLabel: { color: chartText, hideOverlap: true }, axisLine: { lineStyle: { color: chartBorder } }, axisTick: { show: false } },
                  yAxis: { type: 'value', axisLabel: { color: chartText, formatter: (value: number) => `{${value < 0 ? 'negative' : 'normal'}|${new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(value)}}`, rich: { negative: { color: '#D64B4B' }, normal: { color: chartText } } }, splitLine: { lineStyle: { color: chartGrid } } },
                  series: selectedInsight === 'Giá trị danh mục' ? [
                    { name: 'Giá trị danh mục', type: 'line', data: historyData.map(point => point.totalValue), smooth: 0.24, smoothMonotone: 'x', showSymbol: false, connectNulls: false, lineStyle: { color: '#355E52', width: 2.5, cap: 'round', join: 'round' }, emphasis: { focus: 'series', scale: 1.2 } },
                    { name: 'Vốn gốc', type: 'line', data: historyData.map(point => point.totalCostBasis), smooth: 0.24, smoothMonotone: 'x', showSymbol: false, connectNulls: false, lineStyle: { color: '#D89B45', width: 2, type: 'dashed', cap: 'round', join: 'round' }, emphasis: { focus: 'series', scale: 1.2 } }
                  ] : [
                    { name: 'Lãi/lỗ thực tế', type: 'line', data: historyData.map(point => point.profitAmount), smooth: 0.24, smoothMonotone: 'x', showSymbol: false, connectNulls: false, lineStyle: { color: '#355E52', width: 2.5, cap: 'round', join: 'round' }, emphasis: { focus: 'series', scale: 1.2 } },
                    { name: 'Mốc 0', type: 'line', data: historyData.map(() => 0), showSymbol: false, silent: true, lineStyle: { color: '#89938F', width: 1, type: 'dashed' } }
                  ]
                } as EChartsOption)} />
              </Box> : <Box sx={{ minWidth: 0, height: { xs: 280, md: 340 } }}>
                <Typography variant="body2" sx={{ fontWeight: 600, mb: 1, textAlign: 'center' }}>{selectedInsight}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center' }}>Tổng hợp từ giao dịch đã ghi nhận trong giai đoạn đã chọn.</Typography>
                <ReactECharts notMerge lazyUpdate style={{ height: 'calc(100% - 48px)', width: '100%' }} option={withFinoraChartDefaults({
                  animationDuration: 400,
                  aria: { enabled: true, description: 'Tiền nạp và rút theo các giao dịch đã ghi nhận.' },
                  grid: { top: 12, right: 14, bottom: cashflowData.length > 12 ? 56 : 38, left: 62 },
                  dataZoom: cashflowData.length > 12 ? [
                    { type: 'inside', xAxisIndex: 0, zoomOnMouseWheel: false, moveOnMouseMove: true, moveOnMouseWheel: true, filterMode: 'filter', startValue: Math.max(0, cashflowData.length - 12), endValue: cashflowData.length - 1 },

                  ] : [],
                  tooltip: { trigger: 'axis', triggerOn: 'mousemove|click|mousewheel', confine: true, backgroundColor: chartSurface, borderColor: chartBorder, textStyle: { color: chartColor('--text-primary', '#202A26') }, formatter: (items: any) => {
                    const rows = Array.isArray(items) ? items : [items];
                    const point = cashflowData[rows[0]?.dataIndex];
                    const amount = (value: number) => balanceVisible ? money(value) : '••••••';
                    return `<strong style="color:${chartText}">${point?.label ?? ''}</strong><br/>${rows.map(row => coloredChartTooltipRow(row.marker, row.seriesName, amount(Number(row.value)), row.color)).join('<br/>')}`;
                  } },
                  legend: { bottom: 0, textStyle: { color: 'var(--text-secondary)', fontSize: 10 } },
                  xAxis: { type: 'category', data: cashflowData.map(point => point.label), axisLabel: { color: chartText, hideOverlap: true }, axisLine: { lineStyle: { color: chartBorder } }, axisTick: { show: false } },
                  yAxis: { type: 'value', axisLabel: { color: chartText, formatter: (value: number) => `{${value < 0 ? 'negative' : 'normal'}|${new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(value)}}`, rich: { negative: { color: '#D64B4B' }, normal: { color: chartText } } }, splitLine: { lineStyle: { color: chartGrid } } },
                  series: [{ name: selectedInsight || '', type: 'bar', data: cashflowData.map(point => point[insightMetric!]), itemStyle: { color: insightMetric === 'fees' ? '#D64B4B' : insightMetric === 'realized' ? '#355E52' : '#D89B45', borderRadius: [4, 4, 0, 0] }, barMaxWidth: 28 }]
                } as EChartsOption)} />
              </Box>
              }
            </Box>
          )}
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1, textAlign: 'center' }}>Giá trị được lấy từ snapshot đã lưu; dòng tiền lấy từ sổ giao dịch. Không nội suy dữ liệu lịch sử chưa được ghi nhận.</Typography>
        </DialogContent>
      </Dialog>
      <Dialog open={allocationPieOpen} onClose={() => setAllocationPieOpen(false)} fullWidth maxWidth="sm" slotProps={{ paper: { sx: { maxHeight: 'calc(100dvh - 32px)', m: 1 } } }}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
          <Box><Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Cơ cấu danh mục đầu tư</Typography><Typography variant="caption" color="text.secondary">Tỷ trọng theo giá trị hiện tại</Typography></Box>
          <IconButton aria-label="Đóng biểu đồ" onClick={() => setAllocationPieOpen(false)}><X size={18} /></IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', justifyItems: 'center', alignContent: 'start', gap: .5, p: { xs: 1, sm: 2 }, overflowX: 'hidden' }}>
          <Box sx={{ width: '100%', maxWidth: allocationPieWidth }}><InteractiveDonut items={allocationItems.map((item, index) => ({ ...item, color: CHART_COLORS[index % CHART_COLORS.length] }))} totalLabel="Tổng danh mục" visible={balanceVisible} selectedId={selectedAllocationId} onSelect={setSelectedAllocationId} /></Box>
          {allocationItems.filter(item=>item.id===selectedAllocationId).map(item=><Typography role="status" key={item.id}>{item.label} · <PrivateAmount>{money(item.value)}</PrivateAmount> · {(item.value/totalValue*100).toFixed(1)}%</Typography>)}
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function Summary({ label, value, onClick }: { label: string; value: number; onClick: () => void }) {
  return <ButtonBase onClick={onClick} aria-label={`Mở biểu đồ: ${label}`} sx={{ p: 1.25, minWidth: 0, display: 'block', textAlign: 'left', '&:nth-of-type(2n)': { borderInlineStart: { xs: '1px solid', sm: 'none' }, borderColor: 'divider' }, '&:nth-of-type(n+3)': { borderBlockStart: { xs: '1px solid', sm: 'none' }, borderColor: 'divider' }, '&:not(:nth-of-type(5))': { borderInlineEnd: { sm: '1px solid' }, borderColor: 'divider' }, '&:hover': { bgcolor: 'action.hover' }, '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 } }}>
    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: .5 }}><Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{label}</Typography><ChartNoAxesCombined size={14} aria-hidden="true" color="var(--text-secondary)" /></Box>
    <Typography variant="body2" sx={{ fontWeight: 600 }}>{<PrivateAmount>{money(value)}</PrivateAmount>}</Typography>
  </ButtonBase>;
}
