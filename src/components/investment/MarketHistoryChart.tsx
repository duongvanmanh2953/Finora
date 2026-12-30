import { useEffect, useMemo, useState } from 'react';
import { Alert, Box, Checkbox, FormControl, InputLabel, MenuItem, Select, Typography, useTheme } from '@mui/material';
import ReactECharts from 'echarts-for-react';
import { chartToken, coloredChartTooltipRow, withFinoraChartDefaults } from '../../lib/chartUtils';
import type { EChartsOption } from 'echarts';
import type { InvestmentAsset, InvestmentTransaction } from '../../types';
import { marketApiClient } from '../../services/marketApiClient';
import type { MarketCandle } from '../../server/marketData/types';
import { money } from '../../lib/finance';
import { useFinance } from '../../store';
import { PrivateAmount } from '../common/PrivateAmount';
import { FullscreenButton, FullscreenChartContent, FullscreenModal } from '../ui/FullscreenModal';

type Display = 'total' | 'return';
type HistoryPoint = { day: string; label: string; value: number; symbols: number; prices: Array<{ symbol: string; close: number }> };

export function MarketHistoryChart({ assets, transactions, startDate, endDate }: { assets: InvestmentAsset[]; transactions: InvestmentTransaction[]; startDate: string; endDate: string }) {
  const { balanceVisible } = useFinance();
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const stocks = assets.filter(asset => asset.assetClass === 'stock');
  const stockKey = stocks.map(asset => `${asset.id}:${asset.symbol}`).join('|');
  const [selectedStockIds, setSelectedStockIds] = useState<string[]>([]);
  const [display, setDisplay] = useState<Display>('total');
  const [candles, setCandles] = useState<Record<string, MarketCandle>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(false);
  const activeIds = selectedStockIds.length ? selectedStockIds : stocks.map(asset => asset.id);
  const activeStocks = stocks.filter(asset => activeIds.includes(asset.id));

  useEffect(() => {
    const available = new Set(stocks.map(asset => asset.id));
    setSelectedStockIds(current => {
      const next = current.filter(id => available.has(id));
      return next.length === current.length ? current : next;
    });
  }, [stockKey]);

  useEffect(() => {
    if (!activeStocks.length) { setCandles({}); return; }
    let cancelled = false;
    const since = new Date(`${startDate}T00:00:00`);
    setLoading(true);
    setError('');
    void Promise.all(activeStocks.map(async asset => {
      const buys = transactions.filter(tx => tx.assetId === asset.id && ['BUY', 'DEPOSIT_FUND', 'RIGHTS_ISSUE'].includes(tx.type));
      const firstBuy = buys.map(tx => tx.date.slice(0, 10)).sort()[0];
      const start = firstBuy ? new Date(`${firstBuy}T00:00:00`) : since;
      const from = Math.floor(Math.max(start.getTime(), since.getTime()) / 1000);
      const result = await marketApiClient.getCandles(asset.symbol, 'D', from, Math.floor(new Date(`${endDate}T23:59:59`).getTime() / 1000));
      return [asset.id, result] as const;
    })).then(results => {
      if (cancelled) return;
      const next = Object.fromEntries(results);
      setCandles(next);
      const missing = activeStocks.filter(asset => next[asset.id]?.status !== 'ok');
      setError(missing.length ? `Không tải được giá lịch sử cho: ${missing.map(asset => asset.symbol).join(', ')}.` : '');
    }).catch(() => {
      if (!cancelled) { setCandles({}); setError('Yêu cầu giá lịch sử quá thời gian hoặc API đang lỗi.'); }
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [stockKey, startDate, endDate, activeIds.join('|'), transactions]);

  const points = useMemo<HistoryPoint[]>(() => {
    const days = [...new Set(activeStocks.flatMap(asset => candles[asset.id]?.timestamp.map(time => new Date(time * 1000).toISOString().slice(0, 10)) || []))].sort();
    return days.map(day => {
      let profit = 0, contributed = 0, priced = 0;
      const prices: Array<{ symbol: string; close: number }> = [];
      for (const asset of activeStocks) {
        const history = candles[asset.id];
        if (!history || history.status !== 'ok') continue;
        let candleIndex = -1;
        for (let index = 0; index < history.timestamp.length; index += 1) {
          if (new Date(history.timestamp[index] * 1000).toISOString().slice(0, 10) <= day) candleIndex = index;
          else break;
        }
        if (candleIndex < 0) continue;
        const ledger = transactions.filter(tx => tx.assetId === asset.id && tx.date.slice(0, 10) <= day).sort((a, b) => a.date.localeCompare(b.date));
        let quantity = 0, basis = 0, realized = 0, income = 0, totalBought = 0;
        for (const tx of ledger) {
          if (['BUY', 'DEPOSIT_FUND', 'RIGHTS_ISSUE'].includes(tx.type)) {
            quantity += tx.quantity;
            basis += tx.totalAmount + tx.fee + tx.tax;
            totalBought += tx.totalAmount + tx.fee + tx.tax;
          } else if (tx.type === 'SELL' || tx.type === 'REDEEM_FUND') {
            const removedBasis = quantity > 0 ? basis * Math.min(1, tx.quantity / quantity) : 0;
            quantity = Math.max(0, quantity - tx.quantity);
            basis = Math.max(0, basis - removedBasis);
            realized += tx.realizedPnL || 0;
          } else if (tx.type === 'DIVIDEND_STOCK') quantity += tx.quantity;
          else if (tx.type === 'DIVIDEND_CASH' || tx.type === 'BOND_COUPON') income += tx.totalAmount - tx.fee - tx.tax;
        }
        const close = history.close[candleIndex];
        if (!(close > 0) || !ledger.length) continue;
        profit += quantity * close - basis + realized + income;
        contributed += totalBought;
        priced += 1;
        prices.push({ symbol: asset.symbol, close });
      }
      const value = display === 'total' ? profit : (contributed > 0 ? profit / contributed * 100 : 0);
      return { day, label: new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: '2-digit' }).format(new Date(`${day}T00:00:00`)), value, symbols: priced, prices };
    }).filter(point => point.symbols > 0);
  }, [candles, transactions, activeIds.join('|'), display]);

  const option: EChartsOption = withFinoraChartDefaults({
    animationDuration: 300,
    aria: { enabled: true, description: display === 'total' ? 'Lãi lỗ lịch sử theo ngày, tính từ giá đóng cửa thị trường và sổ giao dịch.' : 'Tỷ suất lãi lỗ theo ngày trên tổng vốn mua đã ghi nhận.' },
    grid: { top: 30, right: 16, bottom: points.length > 12 ? 58 : 36, left: display === 'total' ? 72 : 54 },
    dataZoom: points.length > 12 ? [
      { type: 'inside', xAxisIndex: 0, zoomOnMouseWheel: true, moveOnMouseMove: true, filterMode: 'filter' },

    ] : [],
    legend: { top: 0, right: 12, selectedMode: true, textStyle: { color: isDark ? '#D5DDD9' : '#52615B', fontFamily: 'inherit', fontSize: 11 } },
    tooltip: { trigger: 'axis', triggerOn: 'mousemove|click|mousewheel', confine: true, backgroundColor: isDark ? '#202A26' : '#FFFFFF', borderColor: isDark ? '#43504B' : '#D8DFDC', textStyle: { color: isDark ? '#F2F5F3' : '#202A26', fontFamily: 'Plus Jakarta Sans, sans-serif', fontSize: 12 }, extraCssText: 'border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.16);padding:10px 12px;', formatter: (items: any) => {
      const point = points[Array.isArray(items) ? items[0]?.dataIndex : items?.dataIndex];
      if (!point) return '';
      const value = display === 'total' ? (balanceVisible ? money(point.value) : '••••••') : `${point.value >= 0 ? '+' : ''}${point.value.toFixed(2)}%`;
      const color = point.value >= 0 ? chartToken('--chart-income', '#22A568') : chartToken('--chart-expense', '#ED5966');
      const marker = `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${color};margin-right:6px"></span>`;
      const priceRows = point.prices.slice(0, 8).map(item => `${item.symbol}: ${money(item.close)}`).join('<br/>');
      return [
        `<strong style="color:var(--text-secondary)">${point.label}</strong>`,
        coloredChartTooltipRow(marker, `${point.value >= 0 ? 'Lãi' : 'Lỗ'} tổng ước tính`, value, color),
        `<span style="color:var(--text-secondary);font-weight:600">Giá đóng cửa · ${point.prices.length} mã</span>`,
        `<span style="color:var(--text-primary)">${priceRows}${point.prices.length > 8 ? '<br/>…' : ''}</span>`,
        `<span style="color:var(--text-secondary)">Có giá: ${point.symbols}/${activeStocks.length}</span>`
      ].join('<br/>');
    } },
    xAxis: { type: 'category', boundaryGap: false, data: points.map(point => point.label), axisLabel: { hideOverlap: true } },
    yAxis: { type: 'value', scale: true, axisLabel: { formatter: (value: number) => display === 'total' ? new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(value) : `${value}%` }, splitLine: { lineStyle: { color: 'var(--chart-grid)' } } },
    series: [
      { name: 'Lãi', type: 'line', showSymbol: false, connectNulls: false, data: points.map(point => Math.max(0, point.value)), lineStyle: { color: chartToken('--chart-income', '#22A568'), width: 2 }, areaStyle: { color: 'rgba(39,132,91,0.16)' } },
      { name: 'Lỗ', type: 'line', showSymbol: false, connectNulls: false, data: points.map(point => Math.min(0, point.value)), lineStyle: { color: chartToken('--chart-expense', '#ED5966'), width: 2 }, areaStyle: { color: 'rgba(214,75,75,0.16)' } },
      { name: 'Mốc 0', type: 'line', data: points.map(() => 0), showSymbol: false, silent: true, lineStyle: { color: '#89938F', width: 1, type: 'dashed' } }
    ]
  });

  return <Box sx={{ mb: 2.5, pb: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexDirection: 'row', gap: 1.25, mb: 1 }}>
      <Box sx={{ minWidth: 0, flex: 1 }}><Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Giá lịch sử & lãi/lỗ cổ phiếu</Typography><Typography variant="caption" color="text.secondary">Giá đóng cửa theo ngày từ API, gắn với giao dịch đã ghi trong Finora. Chỉ tính từ lệnh mua đầu tiên có trong sổ.</Typography></Box>
      <FullscreenButton title="Mở rộng biểu đồ giá lịch sử" onClick={() => setExpanded(true)} />
    </Box>
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1, mb: 1.5 }}>
        <FormControl size="small" sx={{ minWidth: 0 }}><InputLabel id="market-history-stocks">Mã cổ phiếu</InputLabel><Select labelId="market-history-stocks" multiple value={selectedStockIds} label="Mã cổ phiếu" renderValue={value => value.length ? `${value.length} mã` : 'Tất cả cổ phiếu'}
          onChange={event => { const raw = event.target.value; const value = typeof raw === 'string' ? raw.split(',') : raw as string[]; setSelectedStockIds(value.includes('__all__') ? [] : value); }}>
          <MenuItem value="__all__"><Checkbox size="small" checked={!selectedStockIds.length} />Tất cả cổ phiếu</MenuItem>
          {stocks.map(asset => <MenuItem key={asset.id} value={asset.id}><Checkbox size="small" checked={selectedStockIds.includes(asset.id)} />{asset.symbol} · {asset.name}</MenuItem>)}
        </Select></FormControl>
        <FormControl size="small" sx={{ minWidth: 0 }}><InputLabel id="market-history-display">Hiển thị</InputLabel><Select labelId="market-history-display" value={display} label="Hiển thị" onChange={event => setDisplay(event.target.value as Display)}><MenuItem value="total">Lãi/lỗ tích lũy</MenuItem><MenuItem value="return">Tỷ suất trên vốn mua</MenuItem></Select></FormControl>
    </Box>
    {stocks.length === 0 ? <Alert severity="info">Danh mục chưa có cổ phiếu niêm yết.</Alert> : loading ? <Alert severity="info">Đang tải giá đóng cửa theo ngày… API tự dừng sau 15 giây nếu không phản hồi.</Alert> : points.length < 2 ? <Alert severity="warning">{error || 'Chưa có đủ dữ liệu giá và giao dịch mua để dựng lịch sử.'} Kiểm tra mã chứng khoán và sổ giao dịch; biểu đồ snapshot bên dưới vẫn dùng giá bạn nhập/đồng bộ.</Alert> : <>
      {error && <Alert severity="warning" sx={{ mb: 1 }}>{error} Các mã thiếu giá bị loại khỏi từng mốc; dùng giá nhập thủ công trong vị thế làm fallback cho giá hiện tại.</Alert>}
      <Box sx={{ height: { xs: 320, md: 280 } }}><ReactECharts option={option} notMerge lazyUpdate style={{ height: '100%', width: '100%' }} /></Box>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center' }}>{activeStocks.length} mã được chọn · {points.length} phiên có dữ liệu · tỷ suất = lãi/lỗ tích lũy chia tổng vốn mua đã ghi sổ (không phải TWR).</Typography>
      <Typography variant="caption" sx={{ display: 'block', textAlign: 'center', color: points.at(-1)!.value >= 0 ? chartToken('--chart-income', '#22A568') : chartToken('--chart-expense', '#ED5966'), fontWeight: 600, mt: 0.5 }}>Mốc mới nhất: {display === 'total' ? <PrivateAmount>{money(points.at(-1)!.value)}</PrivateAmount> : `${points.at(-1)!.value >= 0 ? '+' : ''}${points.at(-1)!.value.toFixed(2)}%`}</Typography>
    </>}
    <FullscreenModal open={expanded} onClose={() => setExpanded(false)} title="Giá lịch sử & lãi/lỗ cổ phiếu" subtitle={display === 'total' ? 'Lãi/lỗ tích lũy từ giá đóng cửa theo ngày' : 'Tỷ suất trên vốn mua đã ghi nhận'}>
      <FullscreenChartContent>{({ height }) => loading ? <Alert severity="info">Đang tải giá đóng cửa theo ngày…</Alert> : points.length < 2 ? <Alert severity="info">{error || 'Chưa có đủ dữ liệu giá lịch sử và giao dịch.'}</Alert> : <Box sx={{ width: '100%', height, minHeight: 0, display: 'flex', flexDirection: 'column' }}><Box sx={{ width: '100%', minHeight: 0, flex: 1 }}><ReactECharts option={option} notMerge lazyUpdate style={{ height: '100%', width: '100%' }} /></Box><Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center', pt: 1 }}>{activeStocks.length} mã · giá đóng cửa lịch sử · lãi/lỗ theo giao dịch đã ghi</Typography></Box>}</FullscreenChartContent>
    </FullscreenModal>
  </Box>;
}
