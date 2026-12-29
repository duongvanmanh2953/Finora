import { useCallback, useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { BiometricAuth } from '@aparajita/capacitor-biometric-auth';
import { Box, Button, Typography } from '@mui/material';
import { Fingerprint, LockKeyhole } from 'lucide-react';
import { useFinance } from '../store';

export const appLockKey = (userId: string) => `finora:app-lock-enabled:${userId}`;
export const APP_LOCK_CHANGED_EVENT = 'finora:app-lock-changed';

function getStoredUserId(): string | null {
  try {
    const user = JSON.parse(localStorage.getItem('finora:auth-user') || 'null');
    return typeof user?.id === 'string' ? user.id : null;
  } catch {
    return null;
  }
}

function isEnabled(userId: string | null): boolean {
  if (!userId) return false;
  try { return localStorage.getItem(appLockKey(userId)) === 'true'; } catch { return false; }
}

export async function authenticateWithDevice(): Promise<void> {
  const availability = await BiometricAuth.checkBiometry();
  if (!availability.isAvailable && !availability.deviceIsSecure) {
    throw new Error('Thiết bị chưa thiết lập sinh trắc học hoặc mã khóa màn hình.');
  }
  await BiometricAuth.authenticate({
    reason: 'Xác thực để mở khóa Tích Sản',
    allowDeviceCredential: true,
    iosFallbackTitle: 'Dùng mật mã thiết bị',
    androidTitle: 'Mở khóa Tích Sản',
    androidSubtitle: 'Xác thực bằng sinh trắc học hoặc khóa màn hình'
  });
}

export function AppLockGuard({ children, authReady = true }: { children: React.ReactNode; authReady?: boolean }) {
  const loadedUserId = useFinance(state => state.data?.user?.id ?? null);
  const userId = loadedUserId ?? (authReady ? null : getStoredUserId());
  const authenticating = useRef(false);
  const [locked, setLocked] = useState(() => isEnabled(getStoredUserId()));
  const [error, setError] = useState('');
  const native = Capacitor.isNativePlatform();

  useEffect(() => {
    setLocked(native && isEnabled(userId));
  }, [native, userId]);

  useEffect(() => {
    if (!native || !userId || !isEnabled(userId)) return;
    let active = true;
    const handle = CapApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive && !authenticating.current) {
        setLocked(true);
        setError('');
      }
    });
    const onVisibility = () => {
      if (document.visibilityState === 'hidden' && !authenticating.current) {
        setLocked(true);
        setError('');
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    void handle.then(listener => { if (!active) void listener.remove(); });
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibility);
      void handle.then(listener => listener.remove());
    };
  }, [native, userId]);

  useEffect(() => {
    const onSettingChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ userId: string; enabled: boolean; lockNow?: boolean }>).detail;
      if (detail?.userId === userId) setLocked(Boolean(detail.lockNow));
    };
    window.addEventListener(APP_LOCK_CHANGED_EVENT, onSettingChanged);
    return () => window.removeEventListener(APP_LOCK_CHANGED_EVENT, onSettingChanged);
  }, [userId]);

  const unlock = useCallback(async () => {
    if (authenticating.current) return;
    authenticating.current = true;
    setError('');
    try {
      await authenticateWithDevice();
      setLocked(false);
    } catch {
      setError('Chưa xác thực được. Hãy thử lại hoặc dùng mã khóa màn hình của thiết bị.');
    } finally {
      authenticating.current = false;
    }
  }, []);

  // Start the native system prompt as soon as the app becomes locked. The
  // fallback button remains available when the user cancels or the prompt fails.
  useEffect(() => {
    if (native && locked && userId && isEnabled(userId)) void unlock();
  }, [native, locked, userId, unlock]);

  // Device biometric prompts are meaningful only in the native iOS/Android app.
  if (!native || !locked || !userId || !isEnabled(userId)) return <>{children}</>;

  return (
    <Box role="dialog" aria-modal="true" aria-label="Khóa ứng dụng" sx={{
      position: 'fixed', inset: 0, zIndex: 100000, display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', gap: 2, p: 3,
      bgcolor: 'background.default', color: 'text.primary', textAlign: 'center'
    }}>
      <Box sx={{ width: 64, height: 64, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: 'action.hover' }}>
        <LockKeyhole size={28} />
      </Box>
      <Typography variant="h5" sx={{ fontWeight: 700 }}>Tích Sản đang khóa</Typography>
      <Typography color="text.secondary">Xác thực bằng sinh trắc học hoặc mã khóa màn hình để tiếp tục.</Typography>
      {error && <Typography role="alert" color="error">{error}</Typography>}
      <Button onClick={() => void unlock()} variant="contained" size="large" startIcon={<Fingerprint size={18} />}>
        Mở khóa ứng dụng
      </Button>
    </Box>
  );
}
