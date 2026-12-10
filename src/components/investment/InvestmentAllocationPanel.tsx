import { useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, Card, Chip, InputAdornment, LinearProgress, TextField, Typography } from '@mui/material';
import { Save, Scale } from 'lucide-react';
import { useFinance } from '../../store';
import { money } from '../../lib/finance';
import { PrivateAmount } from '../common/PrivateAmount';
import type { AssetClass, InvestmentAsset, InvestmentTransaction } from '../../types';

const CLASS_NAMES: Record<AssetClass, string> = {
  stock: 'Cổ phiếu', fund: 'Quỹ mở', etf: 'ETF', bond: 'Trái phiếu', gold: 'Vàng',
  crypto: 'Tài sản số', savings: 'Tiết kiệm', real_estate: 'Bất động sản', custom: 'Khác'
};
const parseTarget = (value: string | undefined) => value?.trim() ? Number(value.trim().replace(',', '.')) : NaN;

export function InvestmentAllocationPanel({ assets, transactions }: { assets: Array<InvestmentAsset & { calculatedCurrentValue?: number }>; transactions: InvestmentTransaction[] }) {
  const { data, update } = useFinance();
  const values = useMemo(() => assets.reduce((result, asset) => {
    const value = asset.calculatedCurrentValue ?? (asset.quantity || 0) * (asset.currentUnitPrice || 0);
    result[asset.assetClass] = (result[asset.assetClass] || 0) + value;
    return result;
  }, {} as Partial<Record<AssetClass, number>>), [assets]);
  const classes = Object.keys(values).filter(key => (values[key as AssetClass] || 0) > 0) as AssetClass[];
  const totalValue = Object.values(values).reduce((sum, value) => sum + (value || 0), 0);
  const [targets, setTargets] = useState<Record<string, string>>({});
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

  const realized = transactions.reduce((sum, transaction) => sum + (transaction.realizedPnL || 0), 0);
  const dividends = transactions.filter(transaction => transaction.type === 'DIVIDEND_CASH' || transaction.type === 'BOND_COUPON').reduce((sum, transaction) => sum + transaction.totalAmount, 0);
  const fees = transactions.reduce((sum, transaction) => sum + transaction.fee + transaction.tax, 0);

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
          <Typography variant="body2" color="text.secondary">Lãi/lỗ đã chốt, cổ tức, phí và tỷ trọng thực tế so với mục tiêu tự đặt.</Typography>
        </Box>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, 1fr)' }, gap: 0, mb: 2, borderBlock: '1px solid', borderColor: 'divider' }}>
        <Summary label="Lãi/lỗ đã chốt" value={realized} />
        <Summary label="Cổ tức / coupon" value={dividends} />
        <Summary label="Phí & thuế ghi nhận" value={fees} />
        <Summary label="Giá trị danh mục" value={totalValue} />
      </Box>
      {classes.length === 0 ? (
        <Alert severity="info">Thêm tài sản đầu tư để theo dõi phân bổ.</Alert>
      ) : (
        <>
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
                  <TextField label="Tỷ trọng mục tiêu" size="medium" type="text" value={targets[assetClass] ?? ''} onChange={event => setTargets(current => ({ ...current, [assetClass]: event.target.value.replace(/[^\d.,]/g, '').replace(/(,|\.)[\d.,]*(,|\.)/g, '$1') }))} slotProps={{ htmlInput: { inputMode: 'decimal', 'aria-label': `Tỷ trọng mục tiêu ${CLASS_NAMES[assetClass]} theo phần trăm` }, input: { endAdornment: <InputAdornment position="end">%</InputAdornment> } }} />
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
    </Card>
  );
}

function Summary({ label, value }: { label: string; value: number }) {
  return <Box sx={{ p: 1.25, minWidth: 0, '&:nth-of-type(2n)': { borderInlineStart: { xs: '1px solid', sm: 'none' }, borderColor: 'divider' }, '&:nth-of-type(n+3)': { borderBlockStart: { xs: '1px solid', sm: 'none' }, borderColor: 'divider' }, '&:not(:nth-of-type(4))': { borderInlineEnd: { sm: '1px solid' }, borderColor: 'divider' } }}>
    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{label}</Typography>
    <Typography variant="body2" sx={{ fontWeight: 600 }}>{<PrivateAmount>{money(value)}</PrivateAmount>}</Typography>
  </Box>;
}
