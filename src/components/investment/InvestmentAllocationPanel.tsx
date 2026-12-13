import { useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, ButtonBase, Card, Chip, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, LinearProgress, MenuItem, Select, TextField, Typography } from '@mui/material';
import { Save, Scale, X } from 'lucide-react';
import { useFinance } from '../../store';
import { money } from '../../lib/finance';
import { PrivateAmount } from '../common/PrivateAmount';
import type { AssetClass, InvestmentAsset, InvestmentTransaction } from '../../types';
import { PieChart } from '@mui/x-charts/PieChart';
import { Area, Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, LineChart as RechartsLineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const CLASS_NAMES: Record<AssetClass, string> = {
  stock: 'Cổ phiếu', fund: 'Quỹ mở', etf: 'ETF', bond: 'Trái phiếu', gold: 'Vàng',
  crypto: 'Tài sản số', savings: 'Tiết kiệm', real_estate: 'Bất động sản', custom: 'Khác'
};
const parseTarget = (value: string | undefined) => value?.trim() ? Number(value.trim().replace(',', '.')) : NaN;
const CHART_COLORS = ['#355E52', '#4F8A78', '#D89B45', '#6D83A8', '#B96F64', '#8B78A8', '#6E8790', '#A3A99A', '#526A50'];

export function InvestmentAllocationPanel({ assets, transactions }: { assets: Array<InvestmentAsset & { calculatedCurrentValue?: number }>; transactions: InvestmentTransaction[] }) {
  const { data, update } = useFinance();
  const values = useMemo(() => assets.reduce((result, asset) => {
    const value = asset.calculatedCurrentValue ?? (asset.quantity || 0) * (asset.currentUnitPrice || 0);
    result[asset.assetClass] = (result[asset.assetClass] || 0) + value;
    return result;
  }, {} as Partial<Record<AssetClass, number>>), [assets]);
  const classes = Object.keys(values).filter(key => (values[key as AssetClass] || 0) > 0) as AssetClass[];
  const totalValue = Object.values(values).reduce((sum, value) => sum + (value || 0), 0);
  const [expectedAnnualReturn, setExpectedAnnualReturn] = useState('8');
  const [monthlyAddition, setMonthlyAddition] = useState('0');
  const [projectionYears, setProjectionYears] = useState(10);
  const projectionData = useMemo(() => {
    const annualRate = Math.max(-95, Math.min(100, Number(expectedAnnualReturn) || 0)) / 100;
    const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;
    const contribution = Math.max(0, Number(monthlyAddition) || 0);
    let projected = totalValue;
    return Array.from({ length: projectionYears * 12 + 1 }, (_, month) => {
      if (month > 0) projected = projected * (1 + monthlyRate) + contribution;
      return { month, label: month === 0 ? 'Hiện tại' : month % 12 === 0 ? `Năm ${month / 12}` : `${month} tháng`, projectedValue: Math.round(projected), investedValue: Math.round(totalValue + contribution * month), expectedGrowth: Math.round(projected - totalValue - contribution * month) };
    });
  }, [totalValue, expectedAnnualReturn, monthlyAddition, projectionYears]);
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
  const rangeDays = period === 'week' ? 7 : period === 'month' ? 30 : 365;
  const periodStart = Date.now() - rangeDays * 86400000;
  const historyData = (data?.investmentSnapshots || [])
    .filter(point => new Date(point.capturedAt).getTime() >= periodStart)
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
        returnPct: costBasis > 0 ? (value / costBasis - 1) * 100 : 0
      };
    })
    .sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
  const cashflowData = scopedTransactions
    .filter(tx => new Date(tx.date).getTime() >= periodStart)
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
  let cumulativeProfit = 0;
  const growthData = historyData.map((point, index) => {
    const previous = historyData[index - 1];
    const pointDate = new Date(point.capturedAt).getTime();
    const flows = scopedTransactions.filter(tx => {
      const date = new Date(tx.date).getTime();
      return previous && date > new Date(previous.capturedAt).getTime() && date <= pointDate && ['BUY', 'DEPOSIT_FUND', 'RIGHTS_ISSUE', 'SELL', 'REDEEM_FUND', 'MATURITY'].includes(tx.type);
    }).reduce((sum, tx) => sum + (['SELL', 'REDEEM_FUND', 'MATURITY'].includes(tx.type) ? -tx.totalAmount : tx.totalAmount), 0);
    const realizedAndIncome = scopedTransactions.filter(tx => {
      const date = new Date(tx.date).getTime();
      return previous && date > new Date(previous.capturedAt).getTime() && date <= pointDate;
    }).reduce((sum, tx) => sum + (tx.realizedPnL || 0) + (tx.type === 'DIVIDEND_CASH' || tx.type === 'BOND_COUPON' ? tx.totalAmount : 0), 0);
    const profitChange = previous ? point.totalValue - previous.totalValue - flows + realizedAndIncome : 0;
    cumulativeProfit += profitChange;
    return { ...point, profitChange, cumulativeProfit };
  });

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
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, 1fr)' }, gap: 0, mb: 2, borderBlock: '1px solid', borderColor: 'divider' }}>
        <Summary label="Lãi/lỗ đã chốt" value={realized} onClick={() => setSelectedInsight('Lãi/lỗ đã chốt')} />
        <Summary label="Cổ tức / coupon" value={dividends} onClick={() => setSelectedInsight('Cổ tức / coupon')} />
        <Summary label="Phí & thuế ghi nhận" value={fees} onClick={() => setSelectedInsight('Phí & thuế ghi nhận')} />
        <Summary label="Giá trị danh mục" value={totalValue} onClick={() => setSelectedInsight('Giá trị danh mục')} />
      </Box>
      <Box sx={{ mb: 2.5, pb: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap', mb: 1 }}>
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Tăng trưởng tài sản & lãi kỳ vọng</Typography>
            <Typography variant="caption" color="text.secondary">Kịch bản lãi kép từ giá trị hiện tại và khoản nạp đều mỗi tháng.</Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <TextField label="Lợi suất giả định / năm" type="number" size="small" value={expectedAnnualReturn} onChange={event => setExpectedAnnualReturn(event.target.value)} slotProps={{ htmlInput: { min: -95, max: 100, step: 0.5 } }} sx={{ width: 170 }} />
            <TextField label="Nạp mỗi tháng" type="number" size="small" value={monthlyAddition} onChange={event => setMonthlyAddition(event.target.value)} slotProps={{ htmlInput: { min: 0, step: 100000 }, input: { endAdornment: <InputAdornment position="end">₫</InputAdornment> } }} sx={{ width: 165 }} />
            <Select size="small" value={projectionYears} onChange={event => setProjectionYears(Number(event.target.value))} inputProps={{ 'aria-label': 'Số năm dự phóng tài sản' }} sx={{ minWidth: 105 }}>
              {[1, 3, 5, 10].map(years => <MenuItem value={years} key={years}>{years} năm</MenuItem>)}
            </Select>
          </Box>
        </Box>
        <Box component="figure" aria-label={`Biểu đồ kết hợp dự phóng giá trị tài sản, vốn nạp và lãi kỳ vọng trong ${projectionYears} năm`} sx={{ m: 0, height: { xs: 260, md: 320 }, width: '100%' }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={projectionData.filter(point => point.month % 12 === 0)} margin={{ top: 8, right: 16, bottom: 4, left: 4 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle, #e2e8f0)" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis width={78} tick={{ fontSize: 10 }} tickFormatter={value => new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(value)} />
              <Tooltip cursor={false} formatter={value => money(Number(value))} />
              <Legend />
              <Area type="monotone" dataKey="projectedValue" name="Tổng tài sản theo kịch bản" fill="#4F8A78" fillOpacity={0.12} stroke="#355E52" strokeWidth={2.5} activeDot={{ r: 4 }} />
              <Line type="monotone" dataKey="investedValue" name="Giá trị hiện tại + vốn nạp" stroke="#6D83A8" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              <Line type="monotone" dataKey="expectedGrowth" name="Lãi kỳ vọng từ nay" stroke="#D89B45" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
            </ComposedChart>
          </ResponsiveContainer>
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
                sx={{ '& .MuiChartsTooltip-root': { zIndex: 2 } }}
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
            {historyData.length < 2 ? (
              <Alert severity="info">Chưa đủ mốc định giá để vẽ xu hướng. Finora ghi nhận mốc khi thêm vị thế hoặc đồng bộ giá; dữ liệu cũ không được suy diễn lại.</Alert>
            ) : (
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
                <Box sx={{ minWidth: 0, height: 230 }}>
                  <Typography variant="caption" color="text.secondary">Giá trị danh mục (VND)</Typography>
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsLineChart data={historyData} margin={{ top: 8, right: 12, bottom: 4, left: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle, #e5e7eb)" />
                      <XAxis dataKey="label" minTickGap={20} /><YAxis width={72} tickFormatter={value => new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(value)} />
                      <Tooltip cursor={false} formatter={value => money(Number(value))} labelFormatter={label => `Ngày ${label}`} />
                      <Line type="monotone" dataKey="totalValue" name="Giá trị" stroke="#355E52" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                    </RechartsLineChart>
                  </ResponsiveContainer>
                </Box>
                <Box sx={{ minWidth: 0, height: 230 }}>
                  <Typography variant="caption" color="text.secondary">Tỷ lệ sinh lời so với giá vốn (%)</Typography>
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsLineChart data={historyData} margin={{ top: 8, right: 12, bottom: 4, left: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle, #e5e7eb)" />
                      <XAxis dataKey="label" minTickGap={20} /><YAxis width={48} tickFormatter={value => `${Number(value).toFixed(0)}%`} />
                      <Tooltip cursor={false} formatter={value => `${Number(value).toFixed(2)}%`} labelFormatter={label => `Ngày ${label}`} />
                      <Line type="monotone" dataKey="returnPct" name="Sinh lời" stroke="#D89B45" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                    </RechartsLineChart>
                  </ResponsiveContainer>
                </Box>
                <Box sx={{ minWidth: 0, height: 230 }}>
                  <Typography variant="caption" color="text.secondary">Lãi/lỗ ước tính phát sinh giữa các mốc (VND)</Typography>
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsLineChart data={growthData} margin={{ top: 8, right: 12, bottom: 4, left: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle, #e5e7eb)" />
                      <XAxis dataKey="label" minTickGap={20} /><YAxis width={72} tickFormatter={value => new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(value)} />
                      <Tooltip cursor={false} formatter={value => money(Number(value))} labelFormatter={label => `Ngày ${label}`} />
                      <Line type="monotone" dataKey="cumulativeProfit" name="Lãi/lỗ cộng dồn ước tính" stroke="#4F8A78" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                    </RechartsLineChart>
                  </ResponsiveContainer>
                </Box>
                <Box sx={{ minWidth: 0, height: 230 }}>
                  <Typography variant="caption" color="text.secondary">Nạp thêm và rút/đáo hạn (VND)</Typography>
                  {cashflowData.length === 0 ? <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>Chưa có giao dịch nạp, bán hoặc đáo hạn trong khoảng này.</Typography> : <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={cashflowData} margin={{ top: 8, right: 12, bottom: 4, left: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle, #e5e7eb)" />
                      <XAxis dataKey="label" minTickGap={20} /><YAxis width={72} tickFormatter={value => new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(value)} />
                      <Tooltip cursor={false} formatter={value => money(Number(value))} labelFormatter={label => `Ngày ${label}`} />
                      <Bar dataKey="added" name="Nạp/mua thêm" fill="#4F8A78" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="withdrawn" name="Rút/bán/đáo hạn" fill="#D89B45" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>}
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
                  <TextField label="Tỷ trọng mục tiêu" size="medium" type="text" value={targets[assetClass] ?? ''} onChange={event => setTargets(current => ({ ...current, [assetClass]: event.target.value.replace(/[^\d.,]/g, '').replace(/(,|\.)[\d.,]*(,|\.)/g, '$1') }))} slotProps={{ htmlInput: { inputMode: 'decimal', 'aria-label': `Tỷ trọng mục tiêu ${CLASS_NAMES[assetClass]} theo phần trăm` }, input: { endAdornment: <InputAdornment position="end" sx={{ pl: 1, pr: 1.5, ml: 0.5 }}>%</InputAdornment>, sx: { pr: 0.5 } } }} />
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
          {historyData.length < 2 && cashflowData.length === 0 ? <Alert severity="info">Chưa có đủ mốc định giá hoặc giao dịch trong giai đoạn này để vẽ biểu đồ. Các mốc mới sẽ được ghi khi thêm vị thế hoặc đồng bộ giá.</Alert> : (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
              <Box sx={{ minWidth: 0, height: 280 }}>
                <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>Giá trị và vốn gốc</Typography>
                {historyData.length < 2 ? <Alert severity="info">Cần thêm mốc định giá để xem xu hướng tài sản.</Alert> : <ResponsiveContainer width="100%" height="100%"><RechartsLineChart data={historyData} margin={{ top: 8, right: 12, bottom: 4, left: 8 }}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="label" minTickGap={20} /><YAxis width={72} tickFormatter={value => new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(value)} /><Tooltip cursor={false} formatter={value => money(Number(value))} /><Line dataKey="totalValue" name="Giá trị hiện tại" stroke="#355E52" strokeWidth={2.5} dot={false} /><Line dataKey="totalCostBasis" name="Vốn gốc" stroke="#D89B45" strokeWidth={2} dot={false} /></RechartsLineChart></ResponsiveContainer>}
              </Box>
              <Box sx={{ minWidth: 0, height: 280 }}>
                <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>Tiền nạp và rút theo giao dịch</Typography>
                {cashflowData.length === 0 ? <Alert severity="info">Chưa có giao dịch nạp, bán hoặc đáo hạn trong giai đoạn này.</Alert> : <ResponsiveContainer width="100%" height="100%"><BarChart data={cashflowData} margin={{ top: 8, right: 12, bottom: 4, left: 8 }}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="label" minTickGap={20} /><YAxis width={72} tickFormatter={value => new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(value)} /><Tooltip cursor={false} formatter={value => money(Number(value))} /><Bar dataKey="added" name="Nạp/mua thêm" fill="#4F8A78" radius={[3, 3, 0, 0]} /><Bar dataKey="withdrawn" name="Rút/bán/đáo hạn" fill="#D89B45" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer>}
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
