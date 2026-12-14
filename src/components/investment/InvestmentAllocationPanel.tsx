import { useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, ButtonBase, Card, Chip, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, LinearProgress, MenuItem, Select, TextField, Typography } from '@mui/material';
import { Save, Scale, X } from 'lucide-react';
import { useFinance } from '../../store';
import { money } from '../../lib/finance';
import { PrivateAmount } from '../common/PrivateAmount';
import type { AssetClass, InvestmentAsset, InvestmentTransaction } from '../../types';
import { BarChart as MuiBarChart } from '@mui/x-charts/BarChart';
import { PieChart } from '@mui/x-charts/PieChart';
import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, LineChart as RechartsLineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ZeroBaselineBar } from '../charts/ZeroBaselineBar';

const CLASS_NAMES: Record<AssetClass, string> = {
  stock: 'Cổ phiếu', fund: 'Quỹ mở', etf: 'ETF', bond: 'Trái phiếu', gold: 'Vàng',
  crypto: 'Tài sản số', savings: 'Tiết kiệm', real_estate: 'Bất động sản', custom: 'Khác'
};
const parseTarget = (value: string | undefined) => value?.trim() ? Number(value.trim().replace(',', '.')) : NaN;
const CHART_COLORS = ['#355E52', '#4F8A78', '#D89B45', '#6D83A8', '#B96F64', '#8B78A8', '#6E8790', '#A3A99A', '#526A50'];
const chartTooltipStyle = { backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', borderRadius: 8, color: 'var(--text-primary)', boxShadow: '0 8px 24px rgba(20, 24, 22, 0.18)' };

function NavCompositionBar({ x, y, width, height, payload }: any) {
  const nav = Number(payload?.totalValue) || 0;
  const principal = Math.max(0, Number(payload?.totalCostBasis) || 0);
  if (nav <= 0 || height <= 0) return null;
  const pixelsPerUnit = height / nav;
  const baseline = y + height;
  const principalY = baseline - principal * pixelsPerUnit;
  const navY = baseline - nav * pixelsPerUnit;
  const profit = nav >= principal;
  const pnlTop = Math.min(principalY, navY);
  const pnlHeight = Math.abs(principalY - navY);
  return <g>
    <rect x={x} y={principalY} width={width} height={baseline - principalY} fill="#3977C5" />
    {pnlHeight > 0 && <rect x={x} y={pnlTop} width={width} height={pnlHeight} fill={profit ? '#2F9B67' : '#D84444'} />}
  </g>;
}

function ProjectionCompositionBar({ x, y, width, height, payload }: any) {
  const total = Math.max(0, Number(payload?.projectedValue) || 0);
  const principal = Math.max(0, Number(payload?.investedValue) || 0);
  const baseline = y + height;
  const scaleBase = Math.max(total, principal, Number(payload?.barScaleValue) || 0);
  if (width <= 0) return null;
  if (scaleBase === 0 || height <= 0) return <rect x={x} y={baseline - 1} width={width} height={2} fill="#3977C5" />;
  const pixelsPerUnit = height / scaleBase;
  const principalY = baseline - principal * pixelsPerUnit;
  const totalY = baseline - total * pixelsPerUnit;
  const gainOrLossHeight = Math.abs(totalY - principalY);
  return <g>
    <rect x={x} y={principalY} width={width} height={Math.max(0, baseline - principalY)} fill="#3977C5" />
    {gainOrLossHeight > 0 && <rect x={x} y={Math.min(principalY, totalY)} width={width} height={gainOrLossHeight} fill={total >= principal ? '#2F9B67' : '#D84444'} />}
  </g>;
}

function ProjectionTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;
  if (!point) return null;
  const profitLoss = Number(point.projectedValue) - Number(point.investedValue);
  const rows = [
    ['#3977C5', 'Vốn gốc', money(Number(point.investedValue))],
    [profitLoss >= 0 ? '#2F9B67' : '#D84444', profitLoss >= 0 ? 'Lãi dự kiến' : 'Lỗ dự kiến', `${profitLoss >= 0 ? '+' : ''}${money(profitLoss)}`],
    ['#168AAD', 'Tổng giá trị danh mục', money(Number(point.projectedValue))],
    ['#168AAD', 'Tỷ lệ lãi/lỗ kỳ vọng', `${Number(point.expectedReturnPct).toFixed(2)}%`],
    ['#D89B45', 'Tỷ lệ lãi/lỗ thực tế', `${Number(point.actualReturnPct).toFixed(2)}%`]
  ];
  return <Box sx={{ bgcolor: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-subtle)', borderRadius: 1, p: 1.25, boxShadow: '0 8px 24px rgba(20,24,22,.18)' }}>
    <Typography variant="caption" sx={{ display: 'block', fontWeight: 700, mb: 0.75 }}>{point.label}</Typography>
    {rows.map(([color, label, value]) => <Box key={label} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, mb: 0.25 }}>
      <Typography variant="caption" sx={{ color: 'text.secondary' }}><Box component="span" sx={{ color, mr: 0.5 }}>●</Box>{label}</Typography>
      <Typography variant="caption" sx={{ color, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{value}</Typography>
    </Box>)}
  </Box>;
}

export function InvestmentAllocationPanel({ assets, transactions }: { assets: Array<InvestmentAsset & { calculatedCurrentValue?: number }>; transactions: InvestmentTransaction[] }) {
  const { data, update } = useFinance();
  const values = useMemo(() => assets.reduce((result, asset) => {
    const value = asset.calculatedCurrentValue ?? (asset.quantity || 0) * (asset.currentUnitPrice || 0);
    result[asset.assetClass] = (result[asset.assetClass] || 0) + value;
    return result;
  }, {} as Partial<Record<AssetClass, number>>), [assets]);
  const classes = Object.keys(values).filter(key => (values[key as AssetClass] || 0) > 0) as AssetClass[];
  const totalValue = Object.values(values).reduce((sum, value) => sum + (value || 0), 0);
  const costBasis = assets.reduce((sum, asset) => sum + (asset.totalCostBasis || 0), 0);
  const actualProfit = totalValue - costBasis;
  const [expectedAnnualReturn, setExpectedAnnualReturn] = useState('8');
  const expectedAnnualRate = assets.reduce((sum, asset) => {
    const base = asset.calculatedCurrentValue ?? (asset.quantity || 0) * (asset.currentUnitPrice || 0);
    const rate = Number.isFinite(asset.annualYieldRate)
      ? Number(asset.annualYieldRate)
      : ['stock', 'fund', 'etf', 'crypto', 'real_estate'].includes(asset.assetClass)
        ? Number(expectedAnnualReturn) || 0
        : 0;
    return sum + base * rate;
  }, 0) / Math.max(1, totalValue);
  const [projectionMode, setProjectionMode] = useState<'recurring' | 'once'>('recurring');
  const [projectionYears, setProjectionYears] = useState(10);
  const projectionData = useMemo(() => {
    const annualRate = Math.max(-95, Math.min(100, expectedAnnualRate)) / 100;
    const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;
    const actualReturnPct = costBasis > 0 ? (totalValue / costBasis - 1) * 100 : 0;
    let projected = totalValue;
    return Array.from({ length: projectionYears * 12 + 1 }, (_, month) => {
      const contribution = projectionMode === 'once'
        ? (month === 1 ? assets.reduce((sum, asset) => sum + (asset.recurringContributionAmount || 0), 0) : 0)
        : assets.reduce((sum, asset) => {
          const interval = Math.max(1, asset.recurringContributionIntervalMonths || 1);
          return month > 0 && month % interval === 0 ? sum + (asset.recurringContributionAmount || 0) : sum;
        }, 0);
      if (month > 0) projected = projected * (1 + monthlyRate) + contribution;
      const invested = totalValue + assets.reduce((sum, asset) => {
        const interval = Math.max(1, asset.recurringContributionIntervalMonths || 1);
        const amount = asset.recurringContributionAmount || 0;
        return sum + (projectionMode === 'once' ? (month > 0 && amount > 0 ? amount : 0) : Math.floor(month / interval) * amount);
      }, 0);
      const expectedGrowth = Math.round(projected - invested);
      const projectedValue = Math.round(projected);
      const investedValue = Math.round(invested);
      return { month, label: month === 0 ? 'Hiện tại' : `Năm ${month / 12}`, projectedValue, investedValue, barScaleValue: Math.max(projectedValue, investedValue), expectedGrowth, actualReturnPct, expectedReturnPct: invested > 0 ? (expectedGrowth / invested) * 100 : 0 };
    });
  }, [assets, totalValue, costBasis, expectedAnnualRate, projectionYears, projectionMode]);
  const allocationItems = classes.length === 1
    ? assets.map(asset => ({ id: asset.id, label: `${asset.symbol} · ${asset.name}`, value: asset.calculatedCurrentValue ?? (asset.quantity || 0) * (asset.currentUnitPrice || 0) })).filter(item => item.value > 0)
    : classes.map(assetClass => ({ id: assetClass, label: CLASS_NAMES[assetClass], value: values[assetClass] || 0 }));
  const [targets, setTargets] = useState<Record<string, string>>({});
  const [period, setPeriod] = useState<'week' | 'month' | 'year'>('month');
  const [selectedInsight, setSelectedInsight] = useState<string | null>(null);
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
  const realized = scopedTransactions.reduce((sum, transaction) => sum + (transaction.realizedPnL || 0), 0);
  const dividends = scopedTransactions.filter(transaction => transaction.type === 'DIVIDEND_CASH' || transaction.type === 'BOND_COUPON').reduce((sum, transaction) => sum + transaction.totalAmount, 0);
  const fees = scopedTransactions.reduce((sum, transaction) => sum + transaction.fee + transaction.tax, 0);
  const rangeDays = period === 'week' ? 6 : period === 'month' ? 29 : 364;
  const periodStart = new Date();
  periodStart.setHours(0, 0, 0, 0);
  periodStart.setDate(periodStart.getDate() - rangeDays);
  const periodStartTime = periodStart.getTime();
  const historyData = (data?.investmentSnapshots || [])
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
        label: new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' }).format(new Date(point.capturedAt)),
        returnPct: costBasis > 0 ? (value / costBasis - 1) * 100 : 0,
        profitAmount: value - costBasis,
      };
    })
    .sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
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
  const cashflowData = Array.from({ length: period === 'year' ? 12 : rangeDays + 1 }, (_, offset) => {
    const date = new Date(periodStart);
    if (period === 'year') date.setMonth(date.getMonth() + offset);
    else date.setDate(date.getDate() + offset);
    const key = new Intl.DateTimeFormat('sv-SE').format(date);
    const monthPrefix = key.slice(0, 7);
    const grouped = period === 'year' ? cashflowByDate.filter(row => row.date.startsWith(monthPrefix)) : [];
    const existing = period === 'year' ? null : cashflowByDate.find(row => row.date === key);
    return existing || { date: key, label: period === 'year' ? new Intl.DateTimeFormat('vi-VN', { month: '2-digit', year: '2-digit' }).format(date) : new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' }).format(date), added: grouped.reduce((sum, row) => sum + row.added, 0), withdrawn: grouped.reduce((sum, row) => sum + row.withdrawn, 0) };
  });
  const zeroMarker = Math.max(1, ...cashflowData.flatMap(row => [row.added, row.withdrawn])) * 0.008;
  const cashflowChartData = cashflowData.map(row => ({ ...row, addedChart: row.added || zeroMarker, withdrawnChart: row.withdrawn || zeroMarker }));
  const performanceComparison = useMemo(() => {
    if (historyData.length < 2) return null;
    const first = historyData[0];
    const last = historyData[historyData.length - 1];
    const startTime = new Date(first.capturedAt).getTime();
    const endTime = new Date(last.capturedAt).getTime();
    const elapsed = endTime - startTime;
    if (elapsed <= 0) return null;
    const periodTransactions = scopedTransactions.filter(tx => {
      const time = new Date(tx.date).getTime();
      return time > startTime && time <= endTime;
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
      weightedFlows += amount * ((endTime - time) / elapsed);
    }
    const denominator = first.totalValue + weightedFlows;
    if (denominator <= 0) return null;
    const actualReturnPct = ((last.totalValue - first.totalValue - netFlows + distributions) / denominator) * 100;
    if (!Number.isFinite(actualReturnPct)) return null;
    return {
      days: Math.max(1, Math.round(elapsed / 86400000)),
      actualReturnPct,
      data: [{ name: 'Thực tế · Modified Dietz', returnPct: actualReturnPct }]
    };
  }, [historyData, scopedTransactions]);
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
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.25, mb: 1.75 }}>
        <Scale size={18} color="var(--brand-primary)" />
        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Hiệu quả & phân bổ danh mục</Typography>
          <Typography variant="body2" color="text.secondary">Theo dõi định giá theo thời gian, giao dịch đã ghi nhận và tỷ trọng thực tế so với mục tiêu tự đặt.</Typography>
        </Box>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(5, 1fr)' }, gap: 0, mb: 2, borderBlock: '1px solid', borderColor: 'divider' }}>
        <Summary label="Lãi/lỗ thực tế theo giá hiện tại" value={actualProfit} onClick={() => setSelectedInsight('Lãi/lỗ thực tế theo giá hiện tại')} />
        <Summary label="Lãi/lỗ đã chốt" value={realized} onClick={() => setSelectedInsight('Lãi/lỗ đã chốt')} />
        <Summary label="Cổ tức / coupon" value={dividends} onClick={() => setSelectedInsight('Cổ tức / coupon')} />
        <Summary label="Phí & thuế ghi nhận" value={fees} onClick={() => setSelectedInsight('Phí & thuế ghi nhận')} />
        <Summary label="Giá trị danh mục" value={totalValue} onClick={() => setSelectedInsight('Giá trị danh mục')} />
      </Box>
      <Box sx={{ mb: 2.5, pb: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap', mb: 1 }}>
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Tăng trưởng tài sản & mô phỏng</Typography>
            <Typography variant="caption" color="text.secondary">Mỗi cột thể hiện tổng giá trị danh mục: vốn màu xanh dương, lãi màu xanh lá hoặc phần lỗ khuyết vào vốn màu đỏ. Hai đường so sánh tỷ lệ kỳ vọng và thực tế.</Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <TextField label="Lợi suất giả định tài sản biến động (%/năm)" type="number" size="small" value={expectedAnnualReturn} onChange={event => setExpectedAnnualReturn(event.target.value)} slotProps={{ htmlInput: { min: -95, max: 100, step: 0.5 } }} sx={{ width: 220 }} />
            <Select size="small" value={projectionMode} onChange={event => setProjectionMode(event.target.value as typeof projectionMode)} inputProps={{ 'aria-label': 'Cách góp trong dự phóng' }} sx={{ minWidth: 150 }}><MenuItem value="recurring">Theo chu kỳ đã đặt</MenuItem><MenuItem value="once">Góp một lần</MenuItem></Select>
            <Select size="small" value={projectionYears} onChange={event => setProjectionYears(Number(event.target.value))} inputProps={{ 'aria-label': 'Số năm dự phóng tài sản' }} sx={{ minWidth: 105 }}>
              {[1, 3, 5, 10].map(years => <MenuItem value={years} key={years}>{years} năm</MenuItem>)}
            </Select>
          </Box>
        </Box>
        <Box component="figure" aria-label={`Biểu đồ vốn gốc và tỷ lệ lãi/lỗ kỳ vọng, thực tế trong ${projectionYears} năm`} sx={{ m: 0, width: '100%' }}>
          <Box sx={{ height: { xs: 280, md: 320 }, width: '100%' }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={projectionData.filter(point => point.month % 12 === 0)} margin={{ top: 18, right: 36, bottom: 22, left: 12 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} tickLine={false} axisLine={{ stroke: 'var(--border-subtle)' }} />
              <YAxis yAxisId="value" width={78} tick={{ fontSize: 10, fill: 'var(--text-secondary)' }} tickLine={false} axisLine={false} tickFormatter={value => new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(value)} />
              <YAxis yAxisId="rate" orientation="right" width={46} tick={{ fontSize: 10, fill: 'var(--text-secondary)' }} tickLine={false} axisLine={false} tickFormatter={value => `${Number(value).toFixed(0)}%`} />
              <Tooltip cursor={false} content={<ProjectionTooltip />} />
              <Bar yAxisId="value" dataKey="barScaleValue" name="Tổng giá trị danh mục" shape={<ProjectionCompositionBar />} maxBarSize={30} />
              <Line yAxisId="rate" dataKey="expectedReturnPct" name="Tỷ lệ lãi/lỗ kỳ vọng" type="monotone" stroke="#3977C5" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              <Line yAxisId="rate" dataKey="actualReturnPct" name="Tỷ lệ lãi/lỗ thực tế" type="monotone" stroke="#D89B45" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
            </ComposedChart>
          </ResponsiveContainer>
          </Box>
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
            <Box component="figure" aria-label={`Biểu đồ cơ cấu danh mục, tổng giá trị ${money(totalValue)}`} sx={{ m: 0, display: 'flex', justifyContent: 'center', py: 1 }}>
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
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1 }}>
              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Tăng trưởng & dòng tiền</Typography>
                <Typography variant="caption" color="text.secondary">Nạp thêm và rút/đáo hạn được tách khỏi thay đổi giá trị; phần lãi ước tính dựa trên các mốc định giá và giao dịch đã ghi nhận.</Typography>
              </Box>
              <Select size="small" value={period} onChange={event => setPeriod(event.target.value as typeof period)} inputProps={{ 'aria-label': 'Khoảng thời gian biểu đồ danh mục' }} sx={{ minWidth: 125 }}>
                <MenuItem value="week">7 ngày</MenuItem><MenuItem value="month">30 ngày</MenuItem><MenuItem value="year">1 năm</MenuItem>
              </Select>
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
                {performanceComparison && <Box sx={{ height: 150, width: '100%', mt: 0.5 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={performanceComparison.data} margin={{ top: 8, right: 12, bottom: 4, left: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle, #e5e7eb)" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} />
                    <YAxis width={48} tickFormatter={value => `${Number(value).toFixed(1)}%`} />
                    <ReferenceLine y={0} stroke="var(--text-secondary)" />
                    <Tooltip cursor={false} formatter={value => `${Number(value).toFixed(2)}%`} contentStyle={chartTooltipStyle} labelStyle={{ color: 'var(--text-secondary)' }} />
                    <Bar dataKey="returnPct" name="Lợi suất" radius={[4, 4, 0, 0]} shape={<ZeroBaselineBar />}>
                      {performanceComparison.data.map((point, index) => <Cell key={`${point.name}-${index}`} fill={point.returnPct >= 0 ? (index === 0 ? '#355E52' : '#6D83A8') : '#B96F64'} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                </Box>}
                {performanceComparison && <Typography variant="caption" color="text.secondary">
                  Lợi suất là ước tính Modified Dietz giữa các mốc định giá, có điều chỉnh dòng tiền và cổ tức/coupon đã ghi nhận. Kết quả phụ thuộc độ đầy đủ của sổ giao dịch.
                </Typography>}
              </Box>
            )}
            {historyData.length < 2 && <Alert severity="info" sx={{ mb: 2 }}>Chưa đủ mốc định giá để vẽ xu hướng. Finora ghi nhận mốc khi thêm vị thế hoặc đồng bộ giá; dữ liệu cũ không được suy diễn lại.</Alert>}
            {(historyData.length >= 2 || cashflowData.length > 0) && (
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
                {historyData.length >= 2 && <>
                <Box sx={{ minWidth: 0, height: 230 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.6875rem' }}>Mỗi cột là NAV: vốn (xanh dương) + lãi (xanh lá) hoặc lỗ (đỏ); đường là lãi/lỗ so với vốn gốc (%)</Typography>
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={historyData.map(point => ({ ...point, profitUp: Math.max(0, point.profitAmount), lossDown: Math.min(0, point.profitAmount) }))} margin={{ top: 8, right: 12, bottom: 4, left: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle, #e5e7eb)" />
                      <XAxis dataKey="label" minTickGap={20} />
                      <YAxis yAxisId="money" width={72} domain={[0, Math.max(1, ...historyData.flatMap(point => [point.totalValue, point.totalCostBasis])) * 1.08]} tickFormatter={value => new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(value)} />
                      <YAxis yAxisId="rate" orientation="right" width={48} tickFormatter={value => `${Number(value).toFixed(0)}%`} />
                      <ReferenceLine yAxisId="money" y={0} stroke="var(--text-secondary)" />
                      <Tooltip cursor={false} formatter={(value, name) => [String(name).includes('tỷ lệ') || String(name).includes('vốn gốc') ? `${Number(value).toFixed(2)}%` : money(Number(value)), name]} labelFormatter={label => `Ngày ${label}`} contentStyle={chartTooltipStyle} labelStyle={{ color: 'var(--text-secondary)' }} />
                      <Legend />
                      <Bar yAxisId="money" dataKey="totalValue" name="NAV (vốn + lãi/lỗ)" shape={<NavCompositionBar />} />
                      <Line yAxisId="rate" type="monotone" dataKey="returnPct" name="Lãi/lỗ so với vốn gốc" stroke="#E3B52F" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </Box>
                </>}
                <Box sx={{ minWidth: 0, height: 230 }}>
                  <Typography variant="caption" color="text.secondary">Nạp thêm và rút/đáo hạn (VND) · ngày không giao dịch hiện 0</Typography>
                  <MuiBarChart
                    dataset={cashflowChartData}
                    xAxis={[{ scaleType: 'band', dataKey: 'label', tickLabelStyle: { fontSize: 9 } }]}
                    yAxis={[{ width: 72, valueFormatter: (value: number) => new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(value) }]}
                    series={[{ dataKey: 'addedChart', label: 'Nạp/mua thêm', color: '#167D9A', valueFormatter: (_value, context) => money(cashflowData[context.dataIndex]?.added || 0) }, { dataKey: 'withdrawnChart', label: 'Rút/bán/đáo hạn', color: '#D97706', valueFormatter: (_value, context) => money(cashflowData[context.dataIndex]?.withdrawn || 0) }]}
                    height={205}
                    margin={{ top: 12, right: 10, bottom: 28, left: 4 }}
                    grid={{ horizontal: true }}
                  />
                </Box>
                <Box sx={{ minWidth: 0, height: 230 }}>
                  <Typography variant="caption" color="text.secondary">Số vị thế đầu tư đang theo dõi</Typography>
                  {historyData.filter(point => Number.isFinite(point.assetCount)).length < 2 ? (
                    <Alert severity="info" sx={{ mt: 1 }}>Lịch sử số vị thế bắt đầu được ghi từ các mốc mới; dữ liệu cũ không có số lượng để so sánh.</Alert>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <RechartsLineChart data={historyData.filter(point => Number.isFinite(point.assetCount))} margin={{ top: 8, right: 12, bottom: 4, left: 8 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle, #e5e7eb)" />
                        <XAxis dataKey="label" minTickGap={20} />
                        <YAxis allowDecimals={false} width={40} />
                        <Tooltip cursor={false} formatter={value => [`${Number(value)} vị thế`, 'Số vị thế']} labelFormatter={label => `Ngày ${label}`} contentStyle={chartTooltipStyle} labelStyle={{ color: 'var(--text-secondary)' }} />
                        <Line type="stepAfter" dataKey="assetCount" name="Số vị thế" stroke="#6D83A8" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                      </RechartsLineChart>
                    </ResponsiveContainer>
                  )}
                </Box>
              </Box>
            )}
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
          <Box><Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{selectedInsight}</Typography><Typography variant="caption" color="text.secondary">Phân tích danh mục · {period === 'week' ? '7 ngày' : period === 'month' ? '30 ngày' : '1 năm'}</Typography></Box>
          <IconButton aria-label="Đóng biểu đồ" onClick={() => setSelectedInsight(null)}><X size={18} /></IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {historyData.length < 2 && cashflowByDate.length === 0 ? <Alert severity="info">Chưa có đủ mốc định giá hoặc giao dịch trong giai đoạn này để vẽ biểu đồ. Các mốc mới sẽ được ghi khi thêm vị thế hoặc đồng bộ giá.</Alert> : (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
              <Box sx={{ minWidth: 0, height: 280 }}>
                <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>Giá trị và vốn gốc</Typography>
                {historyData.length < 2 ? <Alert severity="info">Cần thêm mốc định giá để xem xu hướng tài sản.</Alert> : <ResponsiveContainer width="100%" height="100%"><RechartsLineChart data={historyData} margin={{ top: 8, right: 12, bottom: 4, left: 8 }}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="label" minTickGap={20} /><YAxis width={72} tickFormatter={value => new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(value)} /><Tooltip cursor={false} formatter={value => money(Number(value))} /><Line dataKey="totalValue" name="Giá trị hiện tại" stroke="#355E52" strokeWidth={2.5} dot={false} /><Line dataKey="totalCostBasis" name="Vốn gốc" stroke="#D89B45" strokeWidth={2} dot={false} /></RechartsLineChart></ResponsiveContainer>}
              </Box>
              <Box sx={{ minWidth: 0, height: 280 }}>
                <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>Tiền nạp và rút theo giao dịch</Typography>
                {cashflowByDate.length === 0 ? <Alert severity="info">Chưa có giao dịch nạp, bán hoặc đáo hạn trong giai đoạn này; các ngày vẫn hiển thị ở mức 0.</Alert> : <ResponsiveContainer width="100%" height="100%"><BarChart data={cashflowData} margin={{ top: 8, right: 12, bottom: 4, left: 8 }}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="label" minTickGap={20} /><YAxis width={72} tickFormatter={value => new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(value)} /><Tooltip cursor={false} formatter={value => money(Number(value))} /><Bar dataKey="added" name="Nạp/mua thêm" fill="#168AAD" radius={[3, 3, 0, 0]} /><Bar dataKey="withdrawn" name="Rút/bán/đáo hạn" fill="#E07A1F" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer>}
              </Box>
            </Box>
          )}
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>Giá trị được lấy từ snapshot đã lưu; dòng tiền lấy từ sổ giao dịch. Không nội suy dữ liệu lịch sử chưa được ghi nhận.</Typography>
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
