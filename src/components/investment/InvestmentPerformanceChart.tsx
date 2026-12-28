import { useMemo, useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import { Maximize2 } from 'lucide-react';
import { Bar, CartesianGrid, Cell, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { InvestmentAsset } from '../../types';
import { money } from '../../lib/finance';
import { useFinance } from '../../store';
import { PrivateAmount } from '../common/PrivateAmount';
import { FullscreenChartContent, FullscreenModal } from '../ui/FullscreenModal';

type PerformancePoint = { date: string; label: string; value: number; expected: number; unrealized: number; realized: number; income: number };

export function InvestmentPerformanceChart({ assets, selectedAssetIds, endDate }: { assets: Array<InvestmentAsset & { calculatedCurrentValue?: number }>; selectedAssetIds: string[]; startDate: string; endDate: string }) {
  const { data, balanceVisible } = useFinance();
  const metric = 'value';
  const [expanded, setExpanded] = useState(false);
  const effectiveStartDate = useMemo(() => {
    const end = new Date(`${endDate}T12:00:00`);
    const start = new Date(end);
    start.setDate(start.getDate() - 364);
    return start.toISOString().slice(0, 10);
  }, [endDate]);
  const filteredAssets = assets.filter(asset => selectedAssetIds.includes(asset.id));
  const snapshots = useMemo(() => (data?.investmentSnapshots || [])
    .filter(point => point.capturedAt.slice(0, 10) >= effectiveStartDate && point.capturedAt.slice(0, 10) <= endDate)
    .sort((a, b) => a.capturedAt.localeCompare(b.capturedAt)), [data?.investmentSnapshots, effectiveStartDate, endDate]);
  const transactions = (data?.investmentTransactions || []).filter(tx => selectedAssetIds.includes(tx.assetId));
  const expectedAnnualPct = filteredAssets.reduce((sum, asset) => {
    const value = asset.calculatedCurrentValue ?? (asset.quantity || 0) * (asset.currentUnitPrice || 0);
    const rate = Number.isFinite(asset.expectedAnnualReturnPct) ? Number(asset.expectedAnnualReturnPct) : Number(asset.annualYieldRate || 0);
    return sum + value * rate;
  }, 0) / Math.max(1, filteredAssets.reduce((sum, asset) => sum + (asset.calculatedCurrentValue ?? (asset.quantity || 0) * (asset.currentUnitPrice || 0)), 0));
  const points = snapshots.map(snapshot => {
    if (!snapshot.assetValues || !snapshot.assetCostBasis) return { date: snapshot.capturedAt, label: snapshot.capturedAt.slice(0, 10), value: null as number | null };
    const value = selectedAssetIds.reduce((sum, id) => sum + (snapshot.assetValues?.[id] || 0), 0);
    const basis = selectedAssetIds.reduce((sum, id) => sum + (snapshot.assetCostBasis?.[id] || 0), 0);
    const day = snapshot.capturedAt.slice(0, 10);
    const realized = transactions.filter(tx => tx.date.slice(0, 10) <= day).reduce((sum, tx) => sum + (tx.realizedPnL || 0), 0);
    const income = transactions.filter(tx => tx.date.slice(0, 10) <= day && (tx.type === 'DIVIDEND_CASH' || tx.type === 'BOND_COUPON')).reduce((sum, tx) => sum + tx.totalAmount - tx.tax - tx.fee, 0);
    const unrealized = value - basis;
    const elapsedYears = Math.max(0, (new Date(snapshot.capturedAt).getTime() - new Date(effectiveStartDate).getTime()) / (365.25 * 86400000));
    const expectedValue = metric === 'value' ? basis * (Math.pow(1 + expectedAnnualPct / 100, elapsedYears) - 1) : expectedAnnualPct * elapsedYears;
    return { date: snapshot.capturedAt, label: new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: '2-digit' }).format(new Date(snapshot.capturedAt)), value: metric === 'value' ? unrealized + realized + income : basis > 0 ? unrealized / basis * 100 : 0, expected: expectedValue, unrealized, realized, income };
  });
  const hasLegacy = points.some(point => point.value === null);
  const validPoints = points.filter((point): point is PerformancePoint => point.value !== null);
  const currentProfit = filteredAssets.reduce((sum, asset) => sum + (asset.calculatedCurrentValue ?? (asset.quantity || 0) * (asset.currentUnitPrice || 0)) - (asset.totalCostBasis || 0), 0);
  const currentBasis = filteredAssets.reduce((sum, asset) => sum + (asset.totalCostBasis || 0), 0);
  const actualPoints: PerformancePoint[] = validPoints.length ? validPoints : filteredAssets.length ? [{
    date: new Date().toISOString(),
    label: 'Hiện tại',
    value: metric === 'value' ? currentProfit : currentBasis > 0 ? currentProfit / currentBasis * 100 : 0, expected: 0,
    unrealized: currentProfit,
    realized: transactions.reduce((sum, tx) => sum + (tx.realizedPnL || 0), 0),
    income: transactions.filter(tx => tx.type === 'DIVIDEND_CASH' || tx.type === 'BOND_COUPON').reduce((sum, tx) => sum + tx.totalAmount - tx.tax - tx.fee, 0)
  }] : [];
  const latest = actualPoints.at(-1);
  const forecastPoints: PerformancePoint[] = latest ? Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    const date = new Date(latest.date);
    date.setMonth(date.getMonth() + month);
    const basis = filteredAssets.reduce((sum, asset) => sum + (asset.totalCostBasis || 0), 0);
    const yearsFromStart = Math.max(0, (date.getTime() - new Date(effectiveStartDate).getTime()) / (365.25 * 86400000));
    const expected = metric === 'value'
      ? basis * (Math.pow(1 + expectedAnnualPct / 100, yearsFromStart) - 1)
      : expectedAnnualPct * yearsFromStart;
    const contribution = filteredAssets.reduce((sum, asset) => sum + (asset.recurringContributionAmount || 0) * Math.floor(month / Math.max(1, asset.recurringContributionIntervalMonths || 1)), 0);
    return {
      date: date.toISOString(),
      label: new Intl.DateTimeFormat('vi-VN', { month: 'short', year: '2-digit' }).format(date),
      value: null as unknown as number,
      expected: expected + (metric === 'value' ? contribution : 0),
      unrealized: 0,
      realized: 0,
      income: 0
    };
  }) : [];
  const chartPoints = actualPoints.length
    ? [...actualPoints, ...forecastPoints]
    : [{ date: new Date().toISOString(), label: 'Hiện tại', value: 0, expected: 0, unrealized: 0, realized: 0, income: 0 }];
  const color = (token: string) => `var(${token})`;
  const amount = (value: number) => balanceVisible ? money(value) : '••••••';
  const chart = (height: number | `${number}%`) => <ResponsiveContainer width="100%" height={height}>
    <ComposedChart data={chartPoints} margin={{ top: 4, right: 4, bottom: 2, left: 0 }}>
      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={color('--chart-grid')} />
      <XAxis dataKey="label" tick={{ fill: color('--text-secondary'), fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={24} />
      <YAxis width={48} tick={{ fill: color('--text-secondary'), fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={value => new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(value)} />
      <ReferenceLine y={0} stroke={color('--chart-grid')} strokeDasharray="4 4" />
      {latest && <ReferenceLine x={latest.label} stroke={color('--text-secondary')} strokeDasharray="3 5" label={{ value: 'Hiện tại', position: 'insideTopRight', fill: color('--text-secondary'), fontSize: 10 }} />}
      <Tooltip cursor={{ stroke: color('--chart-grid'), strokeDasharray: '3 3' }} content={({ active, payload, label }) => {
        const point = payload?.[0]?.payload as PerformancePoint | undefined;
        if (!active || !point) return null;
        const hasActual = Number.isFinite(point.value);
        const rows = [
          ...(hasActual ? [
          [`${point.value >= 0 ? 'Lãi' : 'Lỗ'} tổng`, amount(point.value), point.value >= 0 ? color('--chart-income') : color('--chart-expense')],
          ['Kỳ vọng', amount(point.expected), color('--chart-series-3')],
          ['Chưa chốt', amount(point.unrealized), point.unrealized >= 0 ? color('--chart-income') : color('--chart-expense')],
          ['Đã chốt', amount(point.realized), point.realized >= 0 ? color('--chart-income') : color('--chart-expense')],
          ['Cổ tức/lãi nhận', amount(point.income), color('--chart-series-3')]
          ] : [['Kỳ vọng', amount(point.expected), color('--chart-series-3')]])];
        return <Box sx={{ p: 1.1, minWidth: 175, bgcolor: 'background.paper', border: '1px solid var(--border-subtle)', borderRadius: 1, boxShadow: '0 8px 24px rgba(0,0,0,.16)' }}>
          <Typography variant="caption" sx={{ display: 'block', color: 'text.primary', fontWeight: 600, mb: .5 }}>{label}</Typography>
          {rows.map(([name, value, tone]) => <Box key={name} sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, py: .2 }}><Typography variant="caption" sx={{ color: 'text.secondary' }}>{name}</Typography><Typography variant="caption" sx={{ color: tone, fontWeight: 600 }}>{value}</Typography></Box>)}
        </Box>;
      }} />
      <Bar dataKey="value" name="Kết quả thực tế" maxBarSize={24} radius={[4, 4, 1, 1]}>
        {chartPoints.map((point, index) => <Cell key={`${point.date}-${index}`} fill={point.value >= 0 ? color('--chart-income') : color('--chart-expense')} />)}
      </Bar>
      <Line type="monotone" dataKey="expected" name="Kỳ vọng theo năm" stroke={color('--chart-series-3')} strokeWidth={2} strokeDasharray="6 4" dot={false} activeDot={{ r: 4 }} />
    </ComposedChart>
  </ResponsiveContainer>;

  return <Box sx={{ mb: 1, pb: 1, borderBottom: '1px solid', borderColor: 'divider' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: { xs: 'stretch', md: 'center' }, flexDirection: { xs: 'column', md: 'row' }, gap: 1, mb: 1 }}>
      <Box sx={{ minWidth: 0, flex: 1 }}><Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Hiệu quả đầu tư</Typography><Typography variant="caption" color="text.secondary">Kết quả đã ghi nhận và kỳ vọng theo lợi suất bạn đặt.</Typography></Box>
      <Box sx={{ display: 'flex', gap: .75, alignItems: 'center' }}>
        <IconButton aria-label="Mở rộng biểu đồ hiệu quả đầu tư" title="Mở rộng biểu đồ" onClick={() => setExpanded(true)} size="small"><Maximize2 size={17} /></IconButton>
      </Box>
    </Box>
    <>
      <Box sx={{ height: { xs: 300, md: 260 }, width: '100%', position: 'relative' }}>{chart('100%')}{!actualPoints.length && <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}><Typography variant="body2" color="text.secondary" sx={{ px: 2, py: .75, bgcolor: 'background.paper', borderRadius: 1 }}>Chưa có dữ liệu đầu tư trong khoảng này</Typography></Box>}</Box>
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', gap: .5, textAlign: 'center' }}>
        <Typography variant="caption" color="text.secondary">{filteredAssets.length} sản phẩm · {validPoints.length ? `${validPoints.length} mốc định giá đã lưu` : 'giá trị hiện tại và vốn gốc'}{hasLegacy ? ' · bỏ qua mốc cũ chưa có dữ liệu theo sản phẩm' : ''}</Typography>
        {latest && <Typography variant="caption" sx={{ color: latest.value >= 0 ? 'var(--chart-income)' : 'var(--chart-expense)', fontWeight: 600 }}>{latest.value >= 0 ? 'Lãi' : 'Lỗ'} hiện tại: {metric === 'value' ? <PrivateAmount>{money(latest.value)}</PrivateAmount> : `${latest.value >= 0 ? '+' : ''}${latest.value.toFixed(2)}%`}</Typography>}
      </Box>
      <Box aria-label="Chú giải biểu đồ" sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', gap: 2, mt: .75 }}>
        {[['Kết quả thực tế', 'var(--chart-income)'], ['Kỳ vọng', 'var(--chart-series-3)']].map(([label, tone]) => <Box key={label} sx={{ display: 'flex', alignItems: 'center', gap: .65 }}><Box sx={{ width: 10, height: 10, borderRadius: .5, bgcolor: tone }} /><Typography variant="caption" color="text.secondary">{label}</Typography></Box>)}
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center', mt: .5 }}>Kỳ vọng dựa trên lợi suất năm bạn đã nhập và được nối qua các mốc lịch sử để so sánh; phần sau vạch “Hiện tại” là mô phỏng 12 tháng, không phải cam kết lợi nhuận.</Typography>
    </>
    <FullscreenModal open={expanded} onClose={() => setExpanded(false)} title="Hiệu quả đầu tư" subtitle="Kết quả thực tế · kỳ vọng theo thời gian · dự phóng 12 tháng">
      <FullscreenChartContent>{({ height }) => <Box sx={{ width: '100%', height, minHeight: 300, display: 'flex', flexDirection: 'column' }}><Box sx={{ minHeight: 0, flex: 1 }}>{chart('100%')}{!actualPoints.length && <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', mt: -16, pointerEvents: 'none' }}>Chưa có dữ liệu đầu tư trong khoảng này</Typography>}</Box><Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center', pt: 1 }}>Kết quả thực tế đến mốc định giá gần nhất · bên phải là mô phỏng 12 tháng theo lợi suất bạn nhập.</Typography></Box>}</FullscreenChartContent>
    </FullscreenModal>
  </Box>;
}
