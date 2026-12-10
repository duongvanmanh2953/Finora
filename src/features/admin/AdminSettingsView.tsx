import { Alert, Box, LinearProgress, Typography } from '@mui/material';
import { BaseCard } from '../../components/ui/CardVariants';
import { useAdminData, type AdminHealth } from './adminData';

export function AdminSettingsView() {
  const { data, error } = useAdminData<AdminHealth>('/api/admin/system-health');
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!data) return <LinearProgress aria-label="Đang tải cấu hình quản trị" />;

  const { gemini, email, googleOAuth, facebookOAuth, payOS } = data.services;
  const settings = [
    ['Gemini', gemini], ['Email Resend', email], ['Google OAuth', googleOAuth], ['Facebook OAuth', facebookOAuth],
    ['Bật thanh toán', payOS.paymentsEnabled], ['Bật payOS', payOS.enabled],
    ['Thông tin xác thực payOS', payOS.credentialsConfigured], ['Phê duyệt thanh toán', payOS.legalApproved]
  ] as const;
  return (
    <BaseCard>
      <Typography variant="h6">Cấu hình đang chạy trên máy chủ</Typography>
      <Box component="dl" sx={{ m: 0, mt: 2 }}>
        {settings.map(([label, enabled]) => (
          <Box key={label} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 1.5, borderBottom: 1, borderColor: 'divider' }}>
            <Typography component="dt">{label}</Typography>
            <Typography component="dd" sx={{ m: 0, color: 'text.secondary', textAlign: 'right' }}>{enabled ? 'Có' : 'Chưa bật / chưa cấu hình'}</Typography>
          </Box>
        ))}
      </Box>
    </BaseCard>
  );
}
