import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { BellRing, Smartphone } from 'lucide-react';
import { App } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';

interface PermissionState { enabled: boolean }
interface BankPermissionPlugin {
  hasAccess(): Promise<PermissionState>;
  hasLocalAlertsPermission(): Promise<PermissionState>;
  openSettings(): Promise<void>;
  requestLocalAlerts(): Promise<void>;
}
const BankNotification = registerPlugin<BankPermissionPlugin>('BankNotification');

export function AndroidPermissionsNotice() {
  const nativeAndroid = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  const [notificationAccess, setNotificationAccess] = useState(true);
  const [localAlerts, setLocalAlerts] = useState(true);
  const [checking, setChecking] = useState(true);

  const refresh = useCallback(async () => {
    if (!nativeAndroid) return;
    setChecking(true);
    const [access, alerts] = await Promise.all([
      BankNotification.hasAccess().catch(() => ({ enabled: false })),
      BankNotification.hasLocalAlertsPermission().catch(() => ({ enabled: false }))
    ]);
    setNotificationAccess(access.enabled);
    setLocalAlerts(alerts.enabled);
    setChecking(false);
  }, [nativeAndroid]);

  useEffect(() => {
    if (!nativeAndroid) return;
    void refresh();
    let listener: { remove: () => Promise<void> } | undefined;
    let active = true;
    void App.addListener('appStateChange', ({ isActive }) => { if (isActive) void refresh(); })
      .then(handle => { if (active) listener = handle; else void handle.remove(); });
    return () => { active = false; void listener?.remove(); };
  }, [nativeAndroid, refresh]);

  if (!nativeAndroid || checking || (notificationAccess && localAlerts)) return null;

  return (
    <Alert severity="info" icon={<BellRing size={19} />} sx={{ mb: 2, alignItems: 'flex-start' }}>
      <Typography sx={{ fontWeight: 700, mb: 0.4 }}>Hoàn tất thiết lập thông báo</Typography>
      <Typography variant="body2" sx={{ mb: 1.25, lineHeight: 1.5, fontSize: 16 }}>
        Các quyền này là tùy chọn. Quyền đọc thông báo giúp Finora gợi ý giao dịch ngân hàng; bạn xác nhận trước khi giao dịch được lưu.
      </Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
        {!notificationAccess && <Button size="small" variant="outlined" sx={{ minHeight: 48 }} startIcon={<Smartphone size={16} />} onClick={() => void BankNotification.openSettings()}>
          Bật quyền đọc thông báo ngân hàng
        </Button>}
        {!localAlerts && <Button size="small" variant="outlined" sx={{ minHeight: 48 }} startIcon={<BellRing size={16} />} onClick={() => void BankNotification.requestLocalAlerts().then(refresh).catch(() => void refresh())}>
          Cho phép thông báo Finora
        </Button>}
      </Stack>
    </Alert>
  );
}
