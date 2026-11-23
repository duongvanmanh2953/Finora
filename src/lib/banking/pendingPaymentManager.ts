import { useEffect } from 'react';
import { App } from '@capacitor/app';

export interface PendingPaymentItem {
  id: string;
  sourceType: 'vietqr' | 'receipt' | 'invoice';
  amount: number;
  name: string;
  note?: string;
  date: string;
  bankName?: string;
  accountNumber?: string;
  accountName?: string;
  receiptUrl?: string;
  rawPayload?: string;
  suggestedCategoryId?: string;
  payingBankId?: string;
  payingBankName?: string;
  createdAt: number;
}

const STORAGE_KEY = 'finora_pending_payment_handoff';
const MAX_EXPIRY_MS = 30 * 60 * 1000; // 30 minutes

let memoryStore: Record<string, string> = {};

function getStorage() {
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    return window.localStorage;
  }
  return {
    getItem: (key: string) => memoryStore[key] || null,
    setItem: (key: string, val: string) => { memoryStore[key] = val; },
    removeItem: (key: string) => { delete memoryStore[key]; }
  };
}

export function setPendingPayment(item: PendingPaymentItem): void {
  try {
    getStorage().setItem(STORAGE_KEY, JSON.stringify(item));
  } catch (err) {
    console.debug('Failed to set pending payment:', err);
  }
}

export function getPendingPayment(): PendingPaymentItem | null {
  try {
    const raw = getStorage().getItem(STORAGE_KEY);
    if (!raw) return null;
    const item: PendingPaymentItem = JSON.parse(raw);
    const now = Date.now();
    if (now - item.createdAt > MAX_EXPIRY_MS) {
      clearPendingPayment();
      return null;
    }
    return item;
  } catch (err) {
    return null;
  }
}

export function clearPendingPayment(): void {
  try {
    getStorage().removeItem(STORAGE_KEY);
  } catch (err) {
    console.debug('Failed to clear pending payment:', err);
  }
}

/**
 * Hook to listen for app return (focus / resume / visibilitychange / Capacitor App state change)
 */
export function usePendingPaymentResume(
  onPendingDetected: (item: PendingPaymentItem) => void
) {
  useEffect(() => {
    const checkPending = () => {
      const item = getPendingPayment();
      if (item) {
        onPendingDetected(item);
      }
    };

    // 1. Initial check on mount
    checkPending();

    // 2. Visibility change listener (Web & Hybrid)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkPending();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // 3. Window focus
    window.addEventListener('focus', checkPending);

    // 4. Native Capacitor App state change listener
    let removeAppListener: (() => void) | undefined;
    try {
      const sub = App.addListener('appStateChange', ({ isActive }) => {
        if (isActive) {
          checkPending();
        }
      });
      removeAppListener = () => {
        sub.then(handle => handle.remove()).catch(() => {});
      };
    } catch {}

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', checkPending);
      if (removeAppListener) removeAppListener();
    };
  }, [onPendingDetected]);
}
