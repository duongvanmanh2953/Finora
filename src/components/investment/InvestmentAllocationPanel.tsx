import { useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, ButtonBase, Card, Chip, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, LinearProgress, MenuItem, Select, TextField, Typography } from '@mui/material';
import { Maximize2, Save, Scale, X } from 'lucide-react';
import { useFinance } from '../../store';
import { money } from '../../lib/finance';
import { PrivateAmount } from '../common/PrivateAmount';
import type { AssetClass, InvestmentAsset, InvestmentTransaction } from '../../types';
import { ChartPeriodFilter, CHART_PERIOD_OPTIONS, type ChartPeriod } from '../charts/ChartPeriodFilter';
import { PieChart } from '@mui/x-charts/PieChart';
import ReactECharts from 'echarts-for-react';
import type { EChartsOption } from 'echarts';

const CLASS_NAMES: Record<AssetClass, string> = {
  stock: 'Cổ phiếu', fund: 'Quỹ mở', etf: 'ETF', bond: 'Trái phiếu', gold: 'Vàng',
  crypto: 'Tài sản số', currency: 'Ngoại tệ', savings: 'Tiết kiệm', real_estate: 'Bất động sản', custom: 'Khác'
};
const parseTarget = (value: string | undefined) => value?.trim() ? Number(value.trim().replace(',', '.')) : NaN;
const CHART_COLORS = ['#355E52', '#4F8A78', '#D89B45', '#6D83A8', '#B96F64', '#8B78A8', '#6E8790', '#A3A99A', '#526A50', '#0D9488'];

export function InvestmentAllocationPanel({ assets, transactions }: { assets: Array<InvestmentAsset & { calculatedCurrentValue?: number }>; transactions: InvestmentTransaction[] }) {
  const { data, update, balanceVisible } = useFinance();
  const chartColor = (token: string, fallback: string) => typeof window === 'undefined'
    ? fallback
    : getComputedStyle(document.documentElement).getPropertyValue(token).trim() || fallback;
  const chartText = chartColor('--text-secondary', '#66736F');
  const chartGrid = chartColor('--chart-grid', '#E4E8E6');
  const chartBorder = chartColor('--border-subtle', '#D8DFDC');
  const chartSurface = chartColor('--bg-surface', '#FFFFFF');
  const values = useMemo(() => assets.reduce((result, asset) => {
    const value = asset.calculatedCurrentValue ?? (asset.quantity || 0) * (asset.currentUnitPrice || 0);
    result[asset.assetClass] = (result[asset.assetClass] || 0) + value;
    return result;
  }, {} as Partial<Record<AssetClass, number>>), [assets]);
  const classes = Object.keys(values).filter(key => (values[key as AssetClass] || 0) > 0) as AssetClass[];
  const totalValue = Object.values(values).reduce((sum, value) => sum + (value || 0), 0);
  const costBasis = assets.reduce((sum, asset) => sum + (asset.totalCostBasis || 0), 0);
  const actualProfit = totalValue - costBasis;
  const expectedAnnualRate = assets.reduce((sum, asset) => {
    const base = asset.calculatedCurrentValue ?? (asset.quantity || 0) * (asset.currentUnitPrice || 0);
    const rate = Number.isFinite(asset.expectedAnnualReturnPct)
      ? Number(asset.expectedAnnualReturnPct)
      : Number.isFinite(asset.annualYieldRate) ? Number(asset.annualYieldRate) : 0;
    return sum + base * rate;
  }, 0) / Math.max(1, totalValue);
  const [projectionPeriod, setProjectionPeriod] = useState<3 | 6 | 12 | 36 | 60 | 120>(120);
  const projectionMonths = projectionPeriod;
  const projectionPeriodLabel = projectionPeriod < 12
    ? `${projectionPeriod} tháng`
    : `${projectionPeriod / 12} năm`;
  const projectionData = useMemo(() => {
    const annualRate = Math.max(-95, Math.min(100, expectedAnnualRate)) / 100;
    const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;
    const actualReturnPct = costBasis > 0 ? (totalValue / costBasis - 1) * 100 : 0;
    let projected = totalValue;
    return Array.from({ length: projectionMonths + 1 }, (_, month) => {
      const contribution = assets.reduce((sum, asset) => {
          const interval = Math.max(1, asset.recurringContributionIntervalMonths || 1);
          return month > 0 && month % interval === 0 ? sum + (asset.recurringContributionAmount || 0) : sum;
        }, 0);
      if (month > 0) projected = projected * (1 + monthlyRate) + contribution;
      const invested = totalValue + assets.reduce((sum, asset) => {
        const interval = Math.max(1, asset.recurringContributionIntervalMonths || 1);
        const amount = asset.recurringContributionAmount || 0;
        return sum + Math.floor(month / interval) * amount;
      }, 0);
      const expectedGrowth = Math.round(projected - invested);
      const projectedValue = Math.round(projected);
      const investedValue = Math.round(invested);
      const label = month === 0 ? 'Hiện tại' : month % 12 === 0 ? `Năm ${month / 12}` : `Tháng ${month}`;
      return { month, label, projectedValue, investedValue, barScaleValue: Math.max(projectedValue, investedValue), expectedGrowth, actualReturnPct, expectedReturnPct: invested > 0 ? (expectedGrowth / invested) * 100 : 0 };
    });
  }, [assets, totalValue, costBasis, expectedAnnualRate, projectionMonths]);
  const projectionChartData = projectionData.filter(point => point.month === 0 || point.month === projectionMonths || point.month % (projectionMonths <= 12 ? 1 : projectionMonths <= 36 ? 3 : 12) === 0);
  const projectionChartOption: EChartsOption = {
    animationDuration: 500,
    aria: { enabled: true, description: `Mô phỏng giá trị danh mục trong ${projectionPeriodLabel}, có tính vốn hiện tại và lịch góp định kỳ đã thiết lập cho từng tài sản.` },
    grid: { top: 28, right: 48, bottom: 38, left: 68 },
    tooltip: {
      trigger: 'axis',
      triggerOn: 'click',
      backgroundColor: chartSurface,
      borderColor: chartBorder,
      textStyle: { color: chartColor('--text-primary', '#202A26') },
      formatter: (items: any) => {
        const index = Array.isArray(items) ? items[0]?.dataIndex : items?.dataIndex;
        const point = projectionChartData[index];
        if (!point) return '';
        const pnl = point.projectedValue - point.investedValue;
        const amount = (value: number) => balanceVisible ? money(value) : '••••••';
        return [
          `<strong>${point.label}</strong>`,
          `Vốn gốc: ${amount(point.investedValue)}`,
          `${pnl >= 0 ? 'Lãi dự kiến' : 'Lỗ dự kiến'}: ${pnl >= 0 ? '+' : ''}${amount(pnl)}`,
          `Tổng giá trị danh mục: ${amount(point.projectedValue)}`,
          `Tỷ lệ kỳ vọng: ${point.expectedReturnPct.toFixed(2)}%`,
          `Tỷ lệ thực tế hiện tại: ${point.actualReturnPct.toFixed(2)}%`
        ].join('<br/>');
      }
    },
    legend: { show: false },
    dataZoom: projectionChartData.length > 8 ? [
      { type: 'inside', xAxisIndex: 0, zoomOnMouseWheel: true, moveOnMouseMove: true, moveOnMouseWheel: true },
      { type: 'inside', yAxisIndex: 0, zoomOnMouseWheel: true, moveOnMouseMove: true, moveOnMouseWheel: true }
    ] : [],
    xAxis: { type: 'category', data: projectionChartData.map(point => point.label), axisLabel: { color: chartText }, axisLine: { lineStyle: { color: chartBorder } }, axisTick: { show: false } },
    yAxis: [
      { type: 'value', name: 'Giá trị', axisLabel: { color: chartText, formatter: (value: number) => new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(value) }, splitLine: { lineStyle: { color: chartGrid } } },
      { type: 'value', name: 'Tỷ lệ', position: 'right', axisLabel: { color: chartText, formatter: (value: number) => `${value}%` }, splitLine: { show: false } }
    ],
    series: [
      { name: 'Vốn gốc', type: 'bar', stack: 'portfolio', barMaxWidth: 34, data: projectionChartData.map(point => point.investedValue), itemStyle: { color: '#3977C5' } },
      { name: 'Lãi / lỗ mô phỏng', type: 'bar', stack: 'portfolio', barMaxWidth: 34, data: projectionChartData.map(point => point.projectedValue - point.investedValue), itemStyle: { color: actualProfit >= 0 ? '#2F9B67' : '#D84444' } },
      { name: 'Tỷ lệ kỳ vọng', type: 'line', yAxisIndex: 1, data: projectionChartData.map(point => point.expectedReturnPct), smooth: 0.22, smoothMonotone: 'x', showSymbol: false, lineStyle: { color: '#3977C5', width: 2.75, cap: 'round', join: 'round' }, emphasis: { focus: 'series', scale: 1.2 } },
      { name: 'Tỷ lệ thực tế', type: 'line', yAxisIndex: 1, data: projectionChartData.map(point => point.actualReturnPct), smooth: 0.22, smoothMonotone: 'x', showSymbol: false, lineStyle: { color: '#D89B45', width: 2.75, cap: 'round', join: 'round' }, emphasis: { focus: 'series', scale: 1.2 } }
    ]
  };
  const allocationItems = classes.length === 1
    ? assets.map(asset => ({ id: asset.id, label: `${asset.symbol} · ${asset.name}`, value: asset.calculatedCurrentValue ?? (asset.quantity || 0) * (asset.currentUnitPrice || 0) })).filter(item => item.value > 0)
    : classes.map(assetClass => ({ id: assetClass, label: CLASS_NAMES[assetClass], value: values[assetClass] || 0 }));
  const [targets, setTargets] = useState<Record<string, string>>({});
  const [period, setPeriod] = useState<ChartPeriod>('7days');
  const [selectedInsight, setSelectedInsight] = useState<string | null>(null);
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

  const selectedAssetIds = new Set(assets.map(asset => asset.id));
  const scopedTransactions = transactions.filter(transaction => selectedAssetIds.has(transaction.assetId));
  const periodStart = new Date();
  periodStart.setHours(0, 0, 0, 0);
  if (period === '7days') periodStart.setDate(periodStart.getDate() - 6);
  else if (period === '30days') periodStart.setDate(periodStart.getDate() - 29);
  else if (period === '10years') periodStart.setFullYear(periodStart.getFullYear() - 9, 0, 1);
  else {
    const months = period === '3months' ? 3 : period === '6months' ? 6 : period === '12months' ? 12 : 36;
    periodStart.setMonth(periodStart.getMonth() - months + 1, 1);
  }
  const periodStartTime = periodStart.getTime();
  const periodTransactions = scopedTransactions.filter(transaction => new Date(`${transaction.date.slice(0, 10)}T00:00:00`).getTime() >= periodStartTime);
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
    .filter(point => new Date(point.capturedAt).getTime() >= periodStartTime)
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
    .filter(point => new Date(point.capturedAt).getTime() < periodStartTime)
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
    const end = new Date();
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
    .filter(tx => new Date(tx.date).getTime() >= periodStartTime)
    .reduce((result, tx) => {
      const key = tx.date.slice(0, 10);
      const isWithdrawal = tx.type === 'SELL' || tx.type === 'REDEEM_FUND' || tx.type === 'MATURITY';
      const isAddition = tx.type === 'BUY' || tx.type === 'DEPOSIT_FUND' || tx.type === 'RIGHTS_ISSUE';
      if (!isWithdrawal && !isAddition) return result;
      const row = result.find(item => item.date === key) || { date: key, label: new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' }).format(new Date(key)), added: 0, withdrawn: 0 };
      if (!result.includes(row)) result.push(row);
      if (isAddition) row.added += tx.totalAmount;
      if (isWithdrawal) row.withdrawn += tx.totalAmount;
      return result;
    }, [] as Array<{ date: string; label: string; added: number; withdrawn: number }>)
    .sort((a, b) => a.date.localeCompare(b.date));
  const cashflowData = period === '7days' || period === '30days' ? Array.from({ length: period === '7days' ? 7 : 30 }, (_, offset) => {
    const date = new Date(periodStart);
    date.setDate(date.getDate() + offset);
    const key = new Intl.DateTimeFormat('sv-SE').format(date);
    const existing = cashflowByDate.find(row => row.date === key);
    return existing || { date: key, label: new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' }).format(date), added: 0, withdrawn: 0 };
  }) : (() => {
    const buckets = new Map<string, { date: string; label: string; added: number; withdrawn: number }>();
    cashflowByDate.forEach(row => {
      const date = new Date(`${row.date}T00:00:00`);
      const key = period === '10years' ? row.date.slice(0, 4) : row.date.slice(0, 7);
      const label = new Intl.DateTimeFormat('vi-VN', period === '10years' ? { year: 'numeric' } : { month: 'short', year: '2-digit' }).format(date);
      const bucket = buckets.get(key) || { date: key, label, added: 0, withdrawn: 0 };
      bucket.added += row.added; bucket.withdrawn += row.withdrawn; buckets.set(key, bucket);
    });
    const cursor = new Date(periodStart);
    cursor.setDate(1);
    const end = new Date(); end.setHours(0, 0, 0, 0);
    const complete = [];
    while (cursor <= end) {
      const key = period === '10years' ? String(cursor.getFullYear()) : new Intl.DateTimeFormat('sv-SE').format(cursor).slice(0, 7);
      const date = new Date(cursor);
      const label = new Intl.DateTimeFormat('vi-VN', period === '10years' ? { year: 'numeric' } : { month: 'short', year: '2-digit' }).format(date);
      complete.push(buckets.get(key) || { date: key, label, added: 0, withdrawn: 0 });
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
        <Box sx={{ width: { xs: '100%', sm: 190 }, flexShrink: 0 }}><ChartPeriodFilter value={period} onChange={setPeriod} /></Box>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(5, 1fr)' }, gap: 0, mb: 2, borderBlock: '1px solid', borderColor: 'divider' }}>
        <Summary label="Lãi/lỗ thực tế theo giá hiện tại" value={actualProfit} onClick={() => setSelectedInsight('Lãi/lỗ thực tế theo giá hiện tại')} />
        <Summary label="Lãi/lỗ đã chốt trong kỳ" value={realized} onClick={() => setSelectedInsight('Lãi/lỗ đã chốt trong kỳ')} />
        <Summary label="Cổ tức / coupon trong kỳ" value={dividends} onClick={() => setSelectedInsight('Cổ tức / coupon trong kỳ')} />
        <Summary label="Phí & thuế trong kỳ" value={fees} onClick={() => setSelectedInsight('Phí & thuế trong kỳ')} />
        <Summary label="Giá trị danh mục" value={totalValue} onClick={() => setSelectedInsight('Giá trị danh mục')} />
      </Box>
      <Box sx={{ mb: 2.5, pb: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap', mb: 1 }}>
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Tăng trưởng tài sản & mô phỏng</Typography>
            <Typography variant="caption" color="text.secondary">Khoảng mô phỏng: {projectionPeriodLabel}. Tính vốn hiện tại cùng mọi khoản góp một lần và lịch góp định kỳ đã đặt; tài sản chưa có lợi suất được tính 0%.</Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Select size="small" value={projectionPeriod} onChange={event => setProjectionPeriod(Number(event.target.value) as typeof projectionPeriod)} inputProps={{ 'aria-label': 'Khoảng thời gian mô phỏng' }} sx={{ minWidth: 160 }}><MenuItem value={3}>3 tháng</MenuItem><MenuItem value={6}>6 tháng</MenuItem><MenuItem value={12}>1 năm</MenuItem><MenuItem value={36}>3 năm</MenuItem><MenuItem value={60}>5 năm</MenuItem><MenuItem value={120}>10 năm</MenuItem></Select>
          </Box>
        </Box>
        <Box component="figure" aria-label={`Biểu đồ vốn gốc và tỷ lệ lãi/lỗ kỳ vọng, thực tế trong ${projectionPeriodLabel}`} sx={{ m: 0, width: '100%' }}>
          <Box sx={{ height: { xs: 280, md: 320 }, width: '100%' }}>
          <ReactECharts option={projectionChartOption} notMerge lazyUpdate style={{ height: '100%', width: '100%' }} />
          </Box>
          <Typography variant="caption" color="text.secondary" component="figcaption">Mỗi cột là một mốc trong khoảng đã chọn. Cột xanh là vốn hiện có cộng các khoản góp; đoạn xanh lá/đỏ là lãi/lỗ mô phỏng. Đường xanh biểu thị lợi suất kỳ vọng, đường vàng là tỷ lệ lãi/lỗ thực tế hiện tại. Hover hoặc chạm mốc để xem số tiền chi tiết.</Typography>
          <Box sx={{ display: 'flex', justifyContent: 'center', columnGap: { xs: 1.5, sm: 3 }, rowGap: 1, flexWrap: 'wrap', mt: 2, mb: 1 }}>
            <Typography variant="caption" sx={{ color: '#3977C5', whiteSpace: 'nowrap' }}>■ Vốn gốc</Typography>
            <Typography variant="caption" sx={{ color: actualProfit >= 0 ? '#2F9B67' : '#D84444', whiteSpace: 'nowrap' }}>■ Lãi / lỗ</Typography>
            <Typography variant="caption" sx={{ color: '#3977C5', whiteSpace: 'nowrap' }}>━ Tỷ lệ kỳ vọng</Typography>
            <Typography variant="caption" sx={{ color: '#D89B45', whiteSpace: 'nowrap' }}>━ Tỷ lệ thực tế</Typography>
          </Box>
        </Box>
        <Typography variant="caption" color="text.secondary">Giả định lợi suất cố định để minh họa, không phải cam kết hay dự báo. Chưa tính phí, thuế, lạm phát hoặc các năm âm/dương khác nhau; kết quả thực tế có thể thấp hơn vốn đầu tư.</Typography>
      </Box>
      {classes.length === 0 ? (
        <Alert severity="info">Thêm tài sản đầu tư để theo dõi phân bổ.</Alert>
      ) : (
        <>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(180px, 0.7fr) 1.3fr' }, alignItems: 'center', gap: 2, mb: 2 }}>
            <Box component="figure" aria-label={`Biểu đồ cơ cấu danh mục, tổng giá trị ${money(totalValue)}`} sx={{ m: 0, display: 'flex', justifyContent: 'center', py: 1, position: 'relative' }}>
              <IconButton aria-label="Phóng to biểu đồ cơ cấu danh mục" onClick={() => setAllocationPieOpen(true)} size="small" sx={{ position: 'absolute', right: 0, top: 0, zIndex: 1 }}><Maximize2 size={16} /></IconButton>
              <PieChart
                height={220}
                width={260}
                colors={classes.map((_, index) => CHART_COLORS[index % CHART_COLORS.length])}
                series={[{ data: allocationItems.map(item => ({ id: item.id, value: item.value, label: item.label })), innerRadius: 48, outerRadius: 84, paddingAngle: 2, cornerRadius: 3, highlightScope: { fade: 'global', highlight: 'item' } }]}
                hideLegend
                sx={{ '& .MuiChartsTooltip-root': { zIndex: 2, backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-subtle)', borderRadius: 1 } }}
              />
            </Box>
            <Box component="ul" aria-label="Tỷ trọng theo nhóm tài sản" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 0.75 }}>
              {allocationItems.map((item, index) => <Box component="li" key={item.id} sx={{ display: 'grid', gridTemplateColumns: '12px 1fr auto', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
                <Box aria-hidden="true" sx={{ width: 10, height: 10, borderRadius: '2px', bgcolor: CHART_COLORS[index % CHART_COLORS.length] }} />
                <Typography variant="body2" noWrap title={item.label}>{item.label}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{(item.value / totalValue * 100).toFixed(1)}%</Typography>
              </Box>)}
            </Box>
          </Box>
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
      <Dialog open={Boolean(selectedInsight)} onClose={() => setSelectedInsight(null)} fullWidth maxWidth="md">
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
          <Box><Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{selectedInsight}</Typography><Typography variant="caption" color="text.secondary">Phân tích danh mục · {CHART_PERIOD_OPTIONS.find(option => option.value === period)?.label}</Typography></Box>
          <IconButton aria-label="Đóng biểu đồ" onClick={() => setSelectedInsight(null)}><X size={18} /></IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {historyData.length < 2 && cashflowByDate.length === 0 ? <Alert severity="info">Chưa có đủ mốc định giá hoặc giao dịch trong giai đoạn này để vẽ biểu đồ. Các mốc mới sẽ được ghi khi thêm vị thế hoặc đồng bộ giá.</Alert> : (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
              <Box sx={{ minWidth: 0, height: 280 }}>
                <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>Giá trị và vốn gốc</Typography>
                <Typography variant="caption" color="text.secondary">Giá trị danh mục lấy từ snapshot đã lưu; vốn gốc là chi phí mua tích lũy ở cùng mốc.</Typography>
                {historyData.length < 2 ? <Alert severity="info">Cần thêm mốc định giá để xem xu hướng tài sản.</Alert> : <ReactECharts notMerge lazyUpdate style={{ height: '100%', width: '100%' }} option={{
                  animationDuration: 450,
                  aria: { enabled: true, description: 'Giá trị danh mục và vốn gốc theo các mốc đã ghi nhận.' },
                  grid: { top: 12, right: 16, bottom: historyData.length > 12 ? 54 : 36, left: 62 },
                  dataZoom: historyData.length > 12 ? [
                    { type: 'inside', xAxisIndex: 0, zoomOnMouseWheel: false, moveOnMouseMove: true, moveOnMouseWheel: true, filterMode: 'filter', startValue: Math.max(0, historyData.length - 12), endValue: historyData.length - 1 },
                    { type: 'slider', xAxisIndex: 0, height: 12, bottom: 2, showDetail: false, brushSelect: false, startValue: Math.max(0, historyData.length - 12), endValue: historyData.length - 1 }
                  ] : [],
                  tooltip: { trigger: 'axis', triggerOn: 'click', backgroundColor: chartSurface, borderColor: chartBorder, textStyle: { color: chartColor('--text-primary', '#202A26') }, formatter: (items: any) => {
                    const rows = Array.isArray(items) ? items : [items];
                    const point = historyData[rows[0]?.dataIndex];
                    const amount = (value: number | null) => value == null ? '—' : balanceVisible ? money(value) : '••••••';
                    return `${point?.label ?? ''}<br/>${rows.map(row => `${row.marker}${row.seriesName}: ${amount(row.value)}`).join('<br/>')}`;
                  } },
                  legend: { bottom: 0, textStyle: { color: 'var(--text-secondary)', fontSize: 10 } },
                  xAxis: { type: 'category', boundaryGap: false, data: historyData.map(point => point.label), axisLabel: { color: chartText, hideOverlap: true }, axisLine: { lineStyle: { color: chartBorder } }, axisTick: { show: false } },
                  yAxis: { type: 'value', axisLabel: { color: chartText, formatter: (value: number) => new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(value) }, splitLine: { lineStyle: { color: chartGrid } } },
                  series: [
                    { name: 'Giá trị hiện tại', type: 'line', data: historyData.map(point => point.totalValue), smooth: 0.24, smoothMonotone: 'x', showSymbol: false, connectNulls: false, lineStyle: { color: '#355E52', width: 2.5, cap: 'round', join: 'round' }, emphasis: { focus: 'series', scale: 1.2 } },
                    { name: 'Vốn gốc', type: 'line', data: historyData.map(point => point.totalCostBasis), smooth: 0.24, smoothMonotone: 'x', showSymbol: false, connectNulls: false, lineStyle: { color: '#D89B45', width: 2, type: 'dashed', cap: 'round', join: 'round' }, emphasis: { focus: 'series', scale: 1.2 } }
                  ]
                } as EChartsOption} />}
              </Box>
              <Box sx={{ minWidth: 0, height: 280 }}>
                <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>Tiền nạp và rút theo giao dịch</Typography>
                <Typography variant="caption" color="text.secondary">Nạp/mua thêm và rút/bán/đáo hạn được cộng theo ngày giao dịch trong khoảng đã chọn.</Typography>
                {cashflowByDate.length === 0 ? <Alert severity="info">Chưa có giao dịch nạp, bán hoặc đáo hạn trong giai đoạn này; các ngày vẫn hiển thị ở mức 0.</Alert> : <ReactECharts notMerge lazyUpdate style={{ height: '100%', width: '100%' }} option={{
                  animationDuration: 400,
                  aria: { enabled: true, description: 'Tiền nạp và rút theo các giao dịch đã ghi nhận.' },
                  grid: { top: 12, right: 14, bottom: cashflowData.length > 12 ? 56 : 38, left: 62 },
                  dataZoom: cashflowData.length > 12 ? [
                    { type: 'inside', xAxisIndex: 0, zoomOnMouseWheel: false, moveOnMouseMove: true, moveOnMouseWheel: true, filterMode: 'filter', startValue: Math.max(0, cashflowData.length - 12), endValue: cashflowData.length - 1 },
                    { type: 'slider', xAxisIndex: 0, height: 12, bottom: 2, showDetail: false, brushSelect: false, startValue: Math.max(0, cashflowData.length - 12), endValue: cashflowData.length - 1 }
                  ] : [],
                  tooltip: { trigger: 'axis', triggerOn: 'click', backgroundColor: chartSurface, borderColor: chartBorder, textStyle: { color: chartColor('--text-primary', '#202A26') }, formatter: (items: any) => {
                    const rows = Array.isArray(items) ? items : [items];
                    const point = cashflowData[rows[0]?.dataIndex];
                    const amount = (value: number) => balanceVisible ? money(value) : '••••••';
                    return `${point?.label ?? ''}<br/>${rows.map(row => `${row.marker}${row.seriesName}: ${amount(Number(row.value))}`).join('<br/>')}`;
                  } },
                  legend: { bottom: 0, textStyle: { color: 'var(--text-secondary)', fontSize: 10 } },
                  xAxis: { type: 'category', data: cashflowData.map(point => point.label), axisLabel: { color: chartText, hideOverlap: true }, axisLine: { lineStyle: { color: chartBorder } }, axisTick: { show: false } },
                  yAxis: { type: 'value', axisLabel: { color: chartText, formatter: (value: number) => new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(value) }, splitLine: { lineStyle: { color: chartGrid } } },
                  series: [
                    { name: 'Nạp/mua thêm', type: 'bar', data: cashflowData.map(point => point.added), itemStyle: { color: '#168AAD', borderRadius: [4, 4, 0, 0] }, barMaxWidth: 22 },
                    { name: 'Rút/bán/đáo hạn', type: 'bar', data: cashflowData.map(point => point.withdrawn), itemStyle: { color: '#E07A1F', borderRadius: [4, 4, 0, 0] }, barMaxWidth: 22 }
                  ]
                } as EChartsOption} />}
              </Box>
            </Box>
          )}
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>Giá trị được lấy từ snapshot đã lưu; dòng tiền lấy từ sổ giao dịch. Không nội suy dữ liệu lịch sử chưa được ghi nhận.</Typography>
        </DialogContent>
      </Dialog>
      <Dialog open={allocationPieOpen} onClose={() => setAllocationPieOpen(false)} fullWidth maxWidth="sm" slotProps={{ paper: { sx: { maxHeight: 'calc(100dvh - 32px)', m: 1 } } }}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
          <Box><Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Cơ cấu danh mục đầu tư</Typography><Typography variant="caption" color="text.secondary">Tỷ trọng theo giá trị hiện tại</Typography></Box>
          <IconButton aria-label="Đóng biểu đồ" onClick={() => setAllocationPieOpen(false)}><X size={18} /></IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', justifyItems: 'center', alignContent: 'start', gap: .5, p: { xs: 1, sm: 2 }, overflowX: 'hidden' }}>
          <PieChart
            height={300}
            width={allocationPieWidth}
            colors={classes.map((_, index) => CHART_COLORS[index % CHART_COLORS.length])}
            series={[{ data: allocationItems.map(item => ({ id: item.id, value: item.value, label: item.label })), innerRadius: 52, outerRadius: 112, paddingAngle: 2, cornerRadius: 3, highlightScope: { fade: 'global', highlight: 'item' } }]}
            hideLegend
            sx={{ maxWidth: '100%', '& .MuiChartsTooltip-root': { zIndex: 2, backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-subtle)', borderRadius: 1 } }}
          />
          <Box component="ul" aria-label="Chú giải cơ cấu danh mục đầu tư" sx={{ listStyle: 'none', p: 0, m: 0, width: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: .5 }}>
            {allocationItems.map((item, index) => <Box component="li" key={item.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: .5, p: .6, minWidth: 0, borderRadius: 1, bgcolor: 'action.hover' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}><Box sx={{ width: 10, height: 10, flexShrink: 0, borderRadius: '2px', bgcolor: CHART_COLORS[index % CHART_COLORS.length] }} /><Typography variant="body2" noWrap title={item.label}>{item.label}</Typography></Box>
              <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>{(item.value / totalValue * 100).toFixed(1)}% · {balanceVisible ? money(item.value) : '••••••'}</Typography>
            </Box>)}
          </Box>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function Summary({ label, value, onClick }: { label: string; value: number; onClick: () => void }) {
  return <ButtonBase onClick={onClick} aria-label={`Mở biểu đồ: ${label}`} sx={{ p: 1.25, minWidth: 0, display: 'block', textAlign: 'left', '&:nth-of-type(2n)': { borderInlineStart: { xs: '1px solid', sm: 'none' }, borderColor: 'divider' }, '&:nth-of-type(n+3)': { borderBlockStart: { xs: '1px solid', sm: 'none' }, borderColor: 'divider' }, '&:not(:nth-of-type(4))': { borderInlineEnd: { sm: '1px solid' }, borderColor: 'divider' }, '&:hover': { bgcolor: 'action.hover' } }}>
    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{label}</Typography>
    <Typography variant="body2" sx={{ fontWeight: 600 }}>{<PrivateAmount>{money(value)}</PrivateAmount>}</Typography>
  </ButtonBase>;
}
