import { StatusBadge } from '../../components/ui/StatusBadge';
import { useNavigate } from 'react-router-dom';
import { PrivateAmount } from '../../components/common/PrivateAmount';
import { Alert, Box, LinearProgress, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { BarChart3, Crown, DollarSign, Users } from 'lucide-react';
import { BaseCard, MetricCard } from '../../components/ui/CardVariants';
import { FinoraButton } from '../../components/ui/FinoraButton';
import { formatVnDate } from '../../lib/dateUtils';
import { money } from '../../lib/finance';
import { useAdminData, type AdminOverview } from './adminData';

const orderStatus = {
  CREATED: 'Đã tạo', PENDING: 'Chờ thanh toán', PAID: 'Đã thanh toán', CANCELLED: 'Đã hủy',
  EXPIRED: 'Hết hạn', FAILED: 'Thất bại', REFUNDED: 'Đã hoàn tiền', REQUIRES_REVIEW: 'Chờ đối soát'
};

export function AdminDashboardView() {
  const navigate = useNavigate();
  const { data, error } = useAdminData<AdminOverview>('/api/admin/overview');
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!data) return <LinearProgress aria-label="Đang tải tổng quan quản trị" />;

  const currentMonth = data.history.at(-1);
  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' } }}>
        <MetricCard title="Doanh thu tháng này" value={<PrivateAmount>{money(currentMonth?.revenue ?? 0)}</PrivateAmount>} icon={<DollarSign size={18} />} module="income" />
        <MetricCard title="Tài khoản khách hàng" value={data.users} icon={<Users size={18} />} module="accounts" />
        <MetricCard title="Đang dùng thử" value={data.trials} icon={<Crown size={18} />} module="admin" />
        <MetricCard title="Gói trả phí còn hiệu lực" value={data.paidSubscriptions} icon={<Crown size={18} />} module="admin" />
      </Box>
      <BaseCard>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 2 }}>
          <Typography variant="h6">Đơn thanh toán gần đây</Typography>
          <FinoraButton variant="secondary" icon={<BarChart3 size={16} />} onClick={() => navigate('/admin/reports')}>
            Xem báo cáo
          </FinoraButton>
        </Box>
        {data.orders.length === 0 ? <Alert severity="info">Chưa có đơn thanh toán.</Alert> : (
          <TableContainer>
            <Table size="small">
              <TableHead><TableRow>
                <TableCell>Mã đơn</TableCell><TableCell>Khách hàng</TableCell><TableCell>Ngày tạo</TableCell>
                <TableCell align="right">Số tiền</TableCell><TableCell>Trạng thái</TableCell>
              </TableRow></TableHead>
              <TableBody>
                {data.orders.map(order => (
                  <TableRow key={order.orderCode}>
                    <TableCell>{order.orderCode}</TableCell><TableCell>{order.userEmail}</TableCell>
                    <TableCell>{formatVnDate(order.createdAt)}</TableCell><TableCell align="right">{<PrivateAmount>{money(order.amount)}</PrivateAmount>}</TableCell>
                    <TableCell><StatusBadge label={orderStatus[order.status]} status={order.status} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </BaseCard>
    </Box>
  );
}
