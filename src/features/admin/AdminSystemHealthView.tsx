import { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Alert,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions
} from '@mui/material';
import {
  Server,
  Cpu,
  Activity,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Radio
} from 'lucide-react';
import { BaseCard, MetricCard } from '../../components/ui/CardVariants';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { FinoraButton } from '../../components/ui/FinoraButton';
import { useAdminData, type AdminHealth } from './adminData';
import { marketApiClient } from '../../services/marketApiClient';
import type { ProviderHealth } from '../../server/marketData/types';

export function AdminSystemHealthView() {
  const [finnhubHealth, setFinnhubHealth] = useState<ProviderHealth | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    open: boolean;
    success: boolean;
    latencyMs: number;
    message: string;
    details?: any;
  } | null>(null);

  const { data: serverHealth, error: healthError } = useAdminData<AdminHealth>('/api/admin/system-health', 15000);

  useEffect(() => {
    let active = true;
    const refreshMarketHealth = () => {
      void marketApiClient.getHealth().then(data => {
        if (active) setFinnhubHealth(data);
      }).catch(() => { if (active) setFinnhubHealth(null); });
    };
    refreshMarketHealth();
    const timer = setInterval(refreshMarketHealth, 15000);
    return () => { active = false; clearInterval(timer); };
  }, []);

  const handleTestConnection = async () => {
    setTesting(true);
    try {
      const res = await marketApiClient.testConnection();
      setTestResult({
        open: true,
        success: res.success,
        latencyMs: res.latencyMs,
        message: res.message,
        details: res.details
      });
      setFinnhubHealth(await marketApiClient.getHealth());
    } finally {
      setTesting(false);
    }
  };

  const services = serverHealth?.services;
  const configured = (value: boolean) => value ? 'Đã cấu hình' : 'Chưa cấu hình';
  const serviceRows = services ? [
    ['Tệp dữ liệu JSON', services.database === 'available' ? 'Có quyền đọc và ghi' : 'Không truy cập được'],
    ['Gemini', configured(services.gemini)],
    ['Resend Email', configured(services.email)],
    ['Google OAuth', configured(services.googleOAuth)],
    ['Facebook OAuth', configured(services.facebookOAuth)],
    ['payOS', !services.payOS.enabled || !services.payOS.paymentsEnabled || !services.payOS.legalApproved
      ? 'Chưa mở thanh toán' : configured(services.payOS.credentialsConfigured)],
    ['Dữ liệu thị trường', finnhubHealth?.status ?? 'Chưa có kết quả kiểm tra']
  ] : [];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {healthError && <Alert severity="error">{healthError}</Alert>}
      {!serverHealth && !healthError && <CircularProgress size={20} aria-label="Đang tải trạng thái máy chủ" />}
      {serverHealth && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2 }}>
          <MetricCard title="Node.js" value={serverHealth.system.nodeVersion} icon={<Server size={18} />} />
          <MetricCard title="Thời gian chạy" value={`${Math.floor(serverHealth.uptimeSeconds / 60)} phút`} icon={<Activity size={18} />} />
          <MetricCard title="Bộ nhớ tiến trình" value={`${serverHealth.system.rssMB} MB`} secondary={`Heap ${serverHealth.system.heapUsedMB}/${serverHealth.system.heapTotalMB} MB`} icon={<Cpu size={18} />} />
        </Box>
      )}

      {/* Yahoo Finance Market Data Provider Dedicated Management Panel */}
      <BaseCard>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 2, mb: 2.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: '6px',
                bgcolor: 'rgba(37, 99, 235, 0.12)',
                color: '#2563EB',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Activity size={22} />
            </Box>
            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography variant="h6" sx={{ fontWeight: 600, fontSize: 16 }}>
                  Yahoo Finance API Market Provider Management
                </Typography>
                <StatusBadge
                  label={finnhubHealth?.status === 'healthy' ? 'Đang Hoạt Động (Active)' : 'Cảnh Báo / Kết Nối'}
                  status={finnhubHealth?.status === 'healthy' ? 'success' : 'warning'}
                  size="small"
                  variant="soft"
                />
              </Box>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                Cổng dữ liệu định giá thị trường tài chính quốc tế & Việt Nam thời gian thực (Cổ phiếu, Quỹ, Crypto, Forex, Vàng)
              </Typography>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', gap: 1 }}>
            <FinoraButton
              variant="primary"
              size="small"
              icon={testing ? <CircularProgress size={14} color="inherit" /> : <Radio size={14} />}
              disabled={testing}
              onClick={handleTestConnection}
            >
              {testing ? 'Đang kiểm tra...' : 'Kiểm tra kết nối (Test connection)'}
            </FinoraButton>
          </Box>
        </Box>

        {/* Telemetry Metric Cards */}
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(4, 1fr)' }, gap: 2, mb: 2.5 }}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: '6px' }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 0.5 }}>
              ĐỘNG CƠ DỮ LIỆU
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 600, fontFamily: 'monospace' }}>
              {finnhubHealth?.provider === 'yahoo' ? 'Yahoo Finance v4' : (finnhubHealth?.maskedKey || 'Chưa nạp')}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11 }}>
              Bảo mật Server-side (Zero Client Leak)
            </Typography>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2, borderRadius: '6px' }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 0.5 }}>
              TỔNG TRUY VẤN & CACHE
            </Typography>
            <Typography variant="body1" sx={{ fontWeight: 600, color: 'primary.main' }}>
              {finnhubHealth?.totalRequests ?? '—'} lượt
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11 }}>
              Bộ đệm In-Memory TTL 60s
            </Typography>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2, borderRadius: '6px' }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 0.5 }}>
              GIỚI HẠN TẦN SUẤT (HTTP 429)
            </Typography>
            <Typography variant="body1" sx={{ fontWeight: 600, color: finnhubHealth?.rateLimitHits ? 'error.main' : 'text.primary' }}>
              {finnhubHealth?.rateLimitHits ?? '—'} cảnh báo
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11 }}>
              Exponential Backoff tự động
            </Typography>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2, borderRadius: '6px' }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 0.5 }}>
              DANH MỤC HỖ TRỢ
            </Typography>
            <Typography variant="body1" sx={{ fontWeight: 600, color: '#16865B' }}>
              Toàn Cầu + HOSE/HNX
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11 }}>
              Cổ phiếu VN (.VN), Mỹ, Vàng, Tiền tệ, Crypto
            </Typography>
          </Paper>
        </Box>

        <Alert severity="info" icon={<ShieldCheck size={18} />} sx={{ borderRadius: '6px' }}>
          <strong>Nguyên tắc Bảo toàn Dữ liệu & Thị trường:</strong> Cổ phiếu Việt Nam nội địa (HOSE/HNX) và Quỹ mở được bảo vệ bằng Sổ bộ tham chiếu kiểm định và cơ chế định giá Yahoo Finance tự động. Dữ liệu thị trường chỉ đóng vai trò đầu vào định giá vị thế tài sản, tuyệt đối không tạo giao dịch ảo hay ghi đè lịch sử sổ cái tài chính của người dùng.
        </Alert>
      </BaseCard>

      {serverHealth && (
        <BaseCard>
          <Typography variant="h6">Trạng thái và cấu hình dịch vụ</Typography>
          <Typography variant="caption" color="text.secondary">
            Cập nhật lúc {new Date(serverHealth.timestamp).toLocaleTimeString('vi-VN')}
          </Typography>
          <TableContainer sx={{ mt: 1 }}>
            <Table size="small">
              <TableHead><TableRow><TableCell>Dịch vụ</TableCell><TableCell>Trạng thái</TableCell></TableRow></TableHead>
              <TableBody>{serviceRows.map(([name, status]) => (
                <TableRow key={name}><TableCell>{name}</TableCell><TableCell>{status}</TableCell></TableRow>
              ))}</TableBody>
            </Table>
          </TableContainer>
        </BaseCard>
      )}

      {/* Test Connection Result Modal */}
      <Dialog
        open={Boolean(testResult?.open)}
        onClose={() => setTestResult(null)}
        maxWidth="sm"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: '6px' } } }}
      >
        <DialogTitle sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
          {testResult?.success ? (
            <CheckCircle2 color="#16865B" size={22} />
          ) : (
            <AlertTriangle color="#D14343" size={22} />
          )}
          Kết quả Kiểm tra Finnhub API v1
        </DialogTitle>
        <DialogContent dividers>
          <Alert
            severity={testResult?.success ? 'success' : 'error'}
            sx={{ borderRadius: '4px', mb: 2 }}
          >
            {testResult?.message}
          </Alert>

          {testResult?.latencyMs ? (
            <Typography variant="body2" sx={{ mb: 1, fontWeight: 600 }}>
              Độ trễ đo được (Roundtrip Latency): <span style={{ color: '#16865B' }}>{testResult.latencyMs}ms</span>
            </Typography>
          ) : null}

          {testResult?.details ? (
            <Box sx={{ mt: 1.5 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', display: 'block', mb: 0.5 }}>
                Dữ liệu phản hồi xác thực:
              </Typography>
              <Paper
                variant="outlined"
                sx={{
                  p: 1.5,
                  borderRadius: '4px',
                  bgcolor: 'action.hover',
                  fontFamily: 'monospace',
                  fontSize: 12,
                  maxHeight: 180,
                  overflowY: 'auto'
                }}
              >
                <pre style={{ margin: 0 }}>{JSON.stringify(testResult.details, null, 2)}</pre>
              </Paper>
            </Box>
          ) : null}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <FinoraButton variant="primary" size="small" onClick={() => setTestResult(null)}>
            Đóng
          </FinoraButton>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
