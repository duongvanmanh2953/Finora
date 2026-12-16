import { useState } from 'react';
import { Alert, Box, LinearProgress, MenuItem, TextField, Typography } from '@mui/material';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BaseCard } from '../../components/ui/CardVariants';
import { money } from '../../lib/finance';
import { useFinance } from '../../store';
import { useAdminData, type AdminOverview } from './adminData';

const metrics = {
  signups: 'Tài khoản hiện có theo tháng đăng ký',
  paidOrders: 'Đơn đã thanh toán',
  revenue: 'Doanh thu từ đơn đã thanh toán'
};
type Metric = keyof typeof metrics;

export function AdminReportsView() {
  const { data, error } = useAdminData<AdminOverview>('/api/admin/overview');
  const balanceVisible = useFinance(state => state.balanceVisible);
  const [metric, setMetric] = useState<Metric>('signups');
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!data) return <LinearProgress aria-label="Đang tải báo cáo quản trị" />;

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <BaseCard>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 2, mb: 2 }}>
          <Typography variant="h6">12 tháng gần nhất</Typography>
          <TextField select size="small" label="Chỉ số" value={metric} onChange={event => setMetric(event.target.value as Metric)} sx={{ minWidth: 220 }}>
            {Object.entries(metrics).map(([key, label]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}
          </TextField>
        </Box>
        {data.history.some(row => row[metric] > 0) ? (
          <ResponsiveContainer width="100%" height={290}>
            <BarChart data={data.history}>
              <CartesianGrid vertical={false} stroke="var(--border-subtle)" />
              <XAxis dataKey="month" tickFormatter={value => value.slice(5)} />
              <YAxis allowDecimals={false} tickFormatter={v => Intl.NumberFormat('vi', { notation: 'compact' }).format(v)} />
              <Tooltip formatter={value => metric === 'revenue' ? (balanceVisible ? money(Number(value)) : '••••••') : Number(value).toLocaleString('vi-VN')} />
              <Bar dataKey={metric} name={metrics[metric]} fill="var(--brand-primary, #176B52)" radius={[4, 4, 4, 4]} />
            </BarChart>
          </ResponsiveContainer>
        ) : <Alert severity="info">Chưa có dữ liệu cho chỉ số này trong 12 tháng gần nhất.</Alert>}
      </BaseCard>
      <BaseCard>
        <Typography variant="h6">Mức sử dụng Gemini</Typography>
        <Typography>{data.gemini.totalRequests} lượt gọi · {data.gemini.totalTokens.toLocaleString('vi-VN')} token kể từ khi máy chủ khởi động.</Typography>
      </BaseCard>
      <Alert severity="info">Lượt xem trang, người dùng hoạt động theo ngày và tỷ lệ giữ chân chưa có nguồn đo.</Alert>
    </Box>
  );
}
