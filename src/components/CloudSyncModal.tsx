import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
  Typography,
  Button,
  Chip,
  Alert,
  LinearProgress,
  Stack
} from '@mui/material';
import {
  CloudUpload,
  HardDrive,
  ShieldCheck,
  FileDown,
  FileUp,
  UserPlus,
  LogIn,
  CircleCheck
} from 'lucide-react';
import { useFinance } from '../store';
import { stashGuestMigrationData } from '../services/financeService';
import { navigateToAuth } from '../lib/domainRouting';
import { Confirm } from './ui';
import type { FinanceData } from '../types';
import { offlineStorage, type OutboxOperation } from '../lib/offline/indexedDbAdapter';

interface CloudSyncModalProps {
  open: boolean;
  onClose: () => void;
  backupOnly?: boolean;
}

export function CloudSyncModal({ open, onClose, backupOnly = false }: CloudSyncModalProps) {
  const navigate = useNavigate();
  const { data, update, notify, syncNow } = useFinance();
  const [syncing, setSyncing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [syncSeverity, setSyncSeverity] = useState<'success' | 'warning' | 'error'>('success');
  const [outboxItems, setOutboxItems] = useState<OutboxOperation[]>([]);
  const [pendingImport, setPendingImport] = useState<FinanceData | null>(null);

  const refreshOutbox = async () => {
    const userId = data?.user?.id;
    if (userId) setOutboxItems(await offlineStorage.getOutboxOperations(userId));
  };

  useEffect(() => {
    if (open) void refreshOutbox();
  }, [open, data?.user?.id]);

  const handleClose = () => {
    setPendingImport(null);
    onClose();
  };

  if (!data) return null;

  const isGuest = Boolean(data.user?.isGuest);

  const handleRedirectToAuth = (authMode: 'register' | 'login') => {
    stashGuestMigrationData(data);
    const params: Record<string, string> = {
      migrate_guest: '1',
      sync: '1'
    };
    onClose();
    navigateToAuth(authMode, (path) => navigate(path), params);
  };

  const lastSyncStr = localStorage.getItem('finora:last_cloud_sync');
  const txCount = data.transactions.length;
  const accCount = data.accounts.length;
  const approxSizeKb = Math.round(JSON.stringify(data).length / 1024);

  const handleSyncToCloud = async () => {
    setSyncing(true);
    setStatusMsg(null);
    try {
      const result = await syncNow();
      await refreshOutbox();
      const timeStr = new Date().toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
      const failedTotal = result.failed + result.conflicts + result.requiresPlan;
      if (result.synced > 0 && failedTotal === 0) localStorage.setItem('finora:last_cloud_sync', timeStr);
      setSyncSeverity(failedTotal > 0 ? 'warning' : 'success');
      setStatusMsg(`Đồng bộ: ${result.synced} thành công, ${result.failed} lỗi, ${result.conflicts} xung đột, ${result.requiresPlan} mục cần gói dịch vụ.`);
    } catch (error) {
      setSyncSeverity('error');
      setStatusMsg(error instanceof Error ? `Đồng bộ thất bại: ${error.message}` : 'Đồng bộ thất bại. Vui lòng thử lại.');
    } finally {
      setSyncing(false);
    }
  };

  const handleExportJson = () => {
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `finora-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Đã xuất bản sao lưu Offline (.json) về máy');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async event => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (!Array.isArray(parsed.transactions) || !Array.isArray(parsed.accounts) || !parsed.user?.id || !Array.isArray(parsed.categories)) {
          throw new Error('Định dạng tệp không hợp lệ');
        }
        setPendingImport(parsed as FinanceData);
      } catch {
        notify({ message: 'Tệp JSON không hợp lệ hoặc bị lỗi định dạng', severity: 'error' });
      }
    };
    reader.readAsText(file);
  };

  const confirmImport = async () => {
    if (!pendingImport) return;
    const imported = pendingImport;
    setPendingImport(null);
    const saved = await update(() => imported, 'Đã khôi phục dữ liệu từ tệp sao lưu thành công');
    if (saved) {
      notify('Đã khôi phục dữ liệu');
      handleClose();
    }
  };

  return (
    <>
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            m: { xs: 1.5, sm: 2 },
            width: { xs: 'calc(100% - 24px)', sm: 'auto' },
            borderRadius: '6px',
            maxHeight: 'calc(100% - 32px)'
          }
        }
      }}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <HardDrive size={20} color="#0f766e" />
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            {backupOnly ? 'Sao lưu & khôi phục dữ liệu' : 'Lưu trữ Offline & Đồng bộ Cloud'}
          </Typography>
        </Box>
        <Chip
          icon={<ShieldCheck size={14} color="#15803d" />}
          label="Offline-First"
          size="small"
          sx={{
            fontWeight: 600,
            fontSize: 11,
            bgcolor: 'rgba(22, 163, 74, 0.1)',
            color: '#15803d'
          }}
        />
      </DialogTitle>

      <DialogContent sx={{ pt: 1.5 }}>
        <Alert severity="info" variant="outlined" sx={{ mb: 2.5, borderRadius: '4px' }}>
          {backupOnly
            ? <>Tệp JSON chứa dữ liệu tài chính của bạn. Hãy lưu ở nơi riêng tư. Khi khôi phục, Finora sẽ hỏi xác nhận trước khi thay thế sổ hiện tại.</>
            : <>Tích Sản hoạt động theo nguyên lý <strong>Local-First (Ưu tiên ngoại tuyến)</strong>: Toàn bộ sổ thu chi được lưu trực tiếp trên thiết bị của bạn. Chỉ khi bạn bấm &ldquo;Đồng bộ lên Cloud&rdquo;, dữ liệu mới được đẩy lên máy chủ đám mây an toàn.</>}
        </Alert>

        {syncing && <LinearProgress sx={{ mb: 2, borderRadius: 1 }} />}

        {statusMsg && (
          <Alert severity={syncSeverity} sx={{ mb: 2, borderRadius: '4px' }}>
            {statusMsg}
          </Alert>
        )}

        {/* Local Storage Stats */}
        <Box
          sx={{
            p: 2,
            borderRadius: '6px',
            bgcolor: 'var(--bg-subtle)',
            mb: 2.5,
            border: '1px solid var(--border-subtle)'
          }}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1, color: 'text.secondary', fontSize: 12 }}>
            DỮ LIỆU ĐANG LƯU TRÊN MÁY BẠN
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.5, textAlign: 'center' }}>
            <Box sx={{ p: 1, bgcolor: 'var(--bg-surface)', borderRadius: '4px' }}>
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                {txCount}
              </Typography>
              <Typography variant="caption" sx={{ color: 'var(--text-muted)' }}>
                Giao dịch
              </Typography>
            </Box>
            <Box sx={{ p: 1, bgcolor: 'var(--bg-surface)', borderRadius: '4px' }}>
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                {accCount}
              </Typography>
              <Typography variant="caption" sx={{ color: 'var(--text-muted)' }}>
                Tài khoản
              </Typography>
            </Box>
            <Box sx={{ p: 1, bgcolor: 'var(--bg-surface)', borderRadius: '4px' }}>
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                ~{approxSizeKb} KB
              </Typography>
              <Typography variant="caption" sx={{ color: 'var(--text-muted)' }}>
                Dung lượng sổ
              </Typography>
            </Box>
          </Box>
          {!backupOnly && <Box sx={{ mt: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5, color: 'var(--text-muted)' }}>
            <span>Lần đồng bộ Cloud gần nhất:</span>
            <strong style={{ color: lastSyncStr ? 'var(--text-primary)' : 'var(--text-muted)' }}>
              {lastSyncStr || 'Chưa đồng bộ (Chỉ lưu Offline)'}
            </strong>
          </Box>}
        </Box>

        {/* Action Buttons */}
        {backupOnly ? (
          <Box sx={{ display: 'flex', gap: 1.5 }}>
            <Button variant="outlined" color="inherit" startIcon={<FileDown size={15} />} onClick={handleExportJson} fullWidth sx={{ minHeight: 44, textTransform: 'none' }}>
              Xuất bản sao JSON
            </Button>
            <Button variant="outlined" color="inherit" component="label" startIcon={<FileUp size={15} />} fullWidth sx={{ minHeight: 44, textTransform: 'none' }}>
              Nhập bản sao JSON
              <input type="file" accept=".json,application/json" hidden onChange={handleImportJson} />
            </Button>
          </Box>
        ) : isGuest ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box sx={{ p: 2, borderRadius: '8px', bgcolor: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                <CircleCheck size={18} color="#10B981" />
                <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.primary' }}>
                  Đồng bộ Cloud yêu cầu tài khoản
                </Typography>
              </Box>
              <Typography variant="body2" sx={{ fontSize: 12.5, color: 'text.secondary', lineHeight: 1.5, mb: 2 }}>
                Bạn đang sử dụng phiên <b>Khách Ngoại Tuyến</b>. Để lưu trữ đám mây an toàn và đồng bộ đa thiết bị, hãy tạo tài khoản mới hoặc đăng nhập. <b>Toàn bộ giao dịch và tài khoản bạn đã nhập sẽ được giữ nguyên và tự động đồng bộ ngay sau khi đăng ký!</b>
              </Typography>

              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1.2fr 1fr' }, gap: 1 }}>
                <Button
                  variant="contained"
                  color="primary"
                  onClick={() => handleRedirectToAuth('register')}
                  startIcon={<UserPlus size={16} />}
                  sx={{ py: 1.1, fontWeight: 600, fontSize: 13, textTransform: 'none' }}
                >
                  Tạo tài khoản để đồng bộ ngay
                </Button>
                <Button
                  variant="outlined"
                  onClick={() => handleRedirectToAuth('login')}
                  startIcon={<LogIn size={15} />}
                  sx={{ py: 1.1, fontWeight: 600, fontSize: 12.5, textTransform: 'none' }}
                >
                  Đăng nhập tài khoản
                </Button>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', gap: 1.5 }}>
              <Button
                variant="outlined"
                color="inherit"
                startIcon={<FileDown size={15} />}
                onClick={handleExportJson}
                fullWidth
                sx={{ fontSize: 12 }}
              >
                Tải sao lưu (.json)
              </Button>

              <Button
                variant="outlined"
                color="inherit"
                component="label"
                startIcon={<FileUp size={15} />}
                fullWidth
                sx={{ fontSize: 12 }}
              >
                Khôi phục tệp (.json)
                <input type="file" accept=".json" hidden onChange={handleImportJson} />
              </Button>
            </Box>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Button
              variant="contained"
              color="primary"
              startIcon={<CloudUpload size={16} />}
              disabled={syncing}
              onClick={handleSyncToCloud}
              fullWidth
              sx={{ py: 1.1, fontWeight: 600 }}
            >
              {syncing ? 'Đang đồng bộ...' : 'Đồng bộ lên Cloud theo yêu cầu'}
            </Button>

            {outboxItems.length > 0 && (
              <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
                <Box sx={{ px: 1.5, py: 1.25, bgcolor: 'action.hover', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Chi tiết hàng đợi đồng bộ</Typography>
                  <Chip size="small" label={`${outboxItems.length} mục`} />
                </Box>
                <Stack divider={<Box sx={{ borderBottom: '1px solid', borderColor: 'divider' }} />} sx={{ maxHeight: 300, overflowY: 'auto' }}>
                  {outboxItems.map(item => {
                    const payload = item.payload && typeof item.payload === 'object' ? item.payload : {};
                    const label = String(payload.name || payload.title || payload.description || `${item.entity_type} · ${item.entity_id}`);
                    const statusLabel: Record<string, string> = { PENDING: 'Đang chờ', SYNCING: 'Đang gửi', FAILED: 'Lỗi', CONFLICT: 'Xung đột', REQUIRES_PLAN: 'Cần gói dịch vụ' };
                    const statusColor = item.sync_status === 'CONFLICT' || item.sync_status === 'FAILED' ? 'error' : item.sync_status === 'REQUIRES_PLAN' ? 'warning' : 'default';
                    return (
                      <Box key={item.operation_id} sx={{ px: 1.5, py: 1.25, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 0.75, alignItems: 'start' }}>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{label}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            {item.entity_type} · {item.operation_type} · {new Date(item.created_at).toLocaleString('vi-VN')}
                          </Typography>
                          {item.last_error && <Typography component="div" variant="caption" color="error.main" sx={{ mt: 0.25, overflowWrap: 'anywhere' }}>{item.last_error}</Typography>}
                        </Box>
                        <Chip size="small" color={statusColor as 'error' | 'warning' | 'default'} label={statusLabel[item.sync_status] || item.sync_status} />
                      </Box>
                    );
                  })}
                </Stack>
              </Box>
            )}

            <Box sx={{ display: 'flex', gap: 1.5 }}>
              <Button
                variant="outlined"
                color="inherit"
                startIcon={<FileDown size={15} />}
                onClick={handleExportJson}
                fullWidth
                sx={{ fontSize: 12 }}
              >
                Tải sao lưu (.json)
              </Button>

              <Button
                variant="outlined"
                color="inherit"
                component="label"
                startIcon={<FileUp size={15} />}
                fullWidth
                sx={{ fontSize: 12 }}
              >
                Khôi phục tệp (.json)
                <input type="file" accept=".json" hidden onChange={handleImportJson} />
              </Button>
            </Box>
          </Box>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={handleClose} color="inherit">
          Đóng
        </Button>
      </DialogActions>
    </Dialog>
      <Confirm
        open={Boolean(pendingImport)}
        onClose={() => setPendingImport(null)}
        onConfirm={() => void confirmImport()}
        title="Thay thế sổ hiện tại?"
        message={pendingImport ? `Tệp này có ${pendingImport.transactions.length} giao dịch và ${pendingImport.accounts.length} tài khoản. Khôi phục sẽ thay thế toàn bộ dữ liệu Finora hiện tại trên thiết bị này.` : ''}
      />
    </>
  );
}
