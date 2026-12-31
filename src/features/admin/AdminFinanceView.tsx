import { useState, type FormEvent } from 'react';
import { PrivateAmount } from '../../components/common/PrivateAmount';
import {
  Alert, Box, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, MenuItem,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography
} from '@mui/material';
import { Plus } from 'lucide-react';
import { BaseCard } from '../../components/ui/CardVariants';
import { FinoraButton } from '../../components/ui/FinoraButton';
import { formatVnDate } from '../../lib/dateUtils';
import { money, todayKey } from '../../lib/finance';
import { authenticatedApi } from '../../services/authenticatedApi';
import type { ThirdPartyCost } from '../../server/db/database';
import { useAdminData, type AdminOverview } from './adminData';

const categories = {
  server: 'Máy chủ', domain: 'Tên miền', email: 'Email', ai: 'AI', storage: 'Lưu trữ', payment_gateway: 'Cổng thanh toán'
};
const statuses = { paid: 'Đã thanh toán', pending: 'Chờ thanh toán', overdue: 'Quá hạn' };
const cycles = { monthly: 'Hàng tháng', annual: 'Hàng năm', usage_based: 'Theo mức dùng' };
const initial = () => ({ provider: '', amount: '', dueDate: todayKey(), currency: 'VND', category: 'server', billingCycle: 'monthly' });

export function AdminFinanceView() {
  const { data, error } = useAdminData<ThirdPartyCost[]>('/api/admin/third-party-costs');
  const overview = useAdminData<AdminOverview>('/api/admin/overview');
  const [added, setAdded] = useState<ThirdPartyCost[]>([]);
  const [draft, setDraft] = useState(initial);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const close = () => { if (!saving) setOpen(false); };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setSaveError('');
    try {
      const created = await authenticatedApi<ThirdPartyCost>('/api/admin/third-party-costs', {
        method: 'POST', body: JSON.stringify({ ...draft, amount: Number(draft.amount), status: 'pending' })
      });
      setAdded(previous => [created, ...previous]);
      setOpen(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Không thể thêm chi phí.');
    } finally {
      setSaving(false);
    }
  };

  const costs = [...added, ...(data ?? [])];
  const currentMonth = overview.data?.history.at(-1);
  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <BaseCard sx={{ bgcolor: 'var(--money-income-bg)', borderColor: 'var(--money-income-border)' }}>
        <Typography variant="h6">Doanh thu tháng này</Typography>
        {overview.error ? <Alert severity="error">{overview.error}</Alert> : currentMonth ? (
          <Typography><strong style={{ color: 'var(--money-income-accent)' }}><PrivateAmount>{money(currentMonth.revenue)}</PrivateAmount></strong> · {currentMonth.paidOrders} đơn có trạng thái đã thanh toán trong sổ hệ thống</Typography>
        ) : <LinearProgress aria-label="Đang tải doanh thu" />}
      </BaseCard>
      <BaseCard>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', alignItems: 'center', gap: 1, mb: 2 }}>
          <Typography variant="h6">Chi phí vận hành đã ghi nhận</Typography>
          <FinoraButton variant="primary" icon={<Plus size={16} />} onClick={() => {
            setDraft(initial());
            setSaveError('');
            setOpen(true);
          }}>Thêm chi phí</FinoraButton>
        </Box>
        {error ? <Alert severity="error">{error}</Alert> : !data ? <LinearProgress aria-label="Đang tải chi phí" /> : costs.length === 0 ? (
          <Alert severity="info">Chưa có chi phí vận hành.</Alert>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead><TableRow>
                <TableCell>Nhà cung cấp</TableCell><TableCell>Danh mục</TableCell><TableCell>Chu kỳ</TableCell>
                <TableCell>Đến hạn</TableCell><TableCell align="right">Số tiền</TableCell><TableCell>Trạng thái</TableCell>
              </TableRow></TableHead>
              <TableBody>{costs.map(cost => (
                <TableRow key={cost.id}>
                  <TableCell>{cost.provider}</TableCell><TableCell>{categories[cost.category]}</TableCell>
                  <TableCell>{cycles[cost.billingCycle]}</TableCell><TableCell>{formatVnDate(cost.dueDate)}</TableCell>
                  <TableCell align="right" sx={{ color: 'var(--money-expense-accent)', fontWeight: 600 }}>{new Intl.NumberFormat('vi-VN', { style: 'currency', currency: cost.currency }).format(cost.amount)}</TableCell>
                  <TableCell>{statuses[cost.status]}</TableCell>
                </TableRow>
              ))}</TableBody>
            </Table>
          </TableContainer>
        )}
      </BaseCard>
      <Dialog open={open} onClose={close} fullWidth maxWidth="sm">
        <Box component="form" onSubmit={save}>
          <DialogTitle>Thêm chi phí vận hành</DialogTitle>
          <DialogContent sx={{ display: 'grid', gap: 2, pt: '12px !important' }}>
            {saveError && <Alert severity="error">{saveError}</Alert>}
            <TextField autoFocus required label="Nhà cung cấp" value={draft.provider} onChange={e => setDraft({ ...draft, provider: e.target.value })} />
            <TextField select label="Danh mục" value={draft.category} onChange={e => setDraft({ ...draft, category: e.target.value })}>
              {Object.entries(categories).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
            </TextField>
            <TextField select label="Chu kỳ" value={draft.billingCycle} onChange={e => setDraft({ ...draft, billingCycle: e.target.value })}>
              {Object.entries(cycles).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
            </TextField>
            <TextField type="date" required label="Ngày đến hạn" slotProps={{ inputLabel: { shrink: true } }} value={draft.dueDate} onChange={e => setDraft({ ...draft, dueDate: e.target.value })} />
            <TextField type="number" required label="Số tiền" slotProps={{ htmlInput: { min: 0, step: 'any' } }} value={draft.amount} onChange={e => setDraft({ ...draft, amount: e.target.value })} />
            <TextField select label="Tiền tệ" value={draft.currency} onChange={e => setDraft({ ...draft, currency: e.target.value })}>
              <MenuItem value="VND">VND</MenuItem><MenuItem value="USD">USD</MenuItem>
            </TextField>
          </DialogContent>
          <DialogActions>
            <FinoraButton variant="secondary" disabled={saving} onClick={close}>Hủy</FinoraButton>
            <FinoraButton variant="primary" type="submit" disabled={saving}>{saving ? 'Đang lưu…' : 'Lưu chi phí'}</FinoraButton>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
}
