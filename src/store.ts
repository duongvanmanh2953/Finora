import { create } from 'zustand';
import type { FinanceData } from './types';
import { mockFinanceService, getAuthToken } from './services/financeService';
import { networkManager, type NetworkState } from './lib/offline/networkStatus';
import { outboxManager } from './lib/offline/outboxManager';
import { auditCollectionChanges } from './lib/activityAudit';

export interface ToastInfo {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  severity?: 'success' | 'info' | 'warning' | 'error';
}

interface State {
  data: FinanceData | null;
  loading: boolean;
  error: string | null;
  theme: 'light' | 'dark';
  balanceVisible: boolean;
  toast: ToastInfo | null;
  lastSnapshot: FinanceData | null;
  pricingOpen: boolean;
  pricingFeature: string | undefined;
  networkState: NetworkState;
  pendingCount: number;
  syncNow: () => Promise<{ synced: number; failed: number; conflicts: number; requiresPlan: number }>;
  load: () => Promise<void>;
  update: (fn: (data: FinanceData) => FinanceData, toastMessage?: string) => Promise<boolean>;
  undo: () => Promise<void>;
  setTheme: (theme: 'light' | 'dark') => void;
  setBalanceVisible: (visible: boolean) => void;
  notify: (toast: string | ToastInfo) => void;
  clearToast: () => void;
  clearError: () => void;
  openPricing: (feature?: string) => void;
  closePricing: () => void;
  register: (name: string, email: string, password?: string) => Promise<void>;
  login: (email: string, password?: string) => Promise<void>;
  oauthLogin: (name: string, email: string, provider: 'google', idToken: string) => Promise<void>;
  startGuest: () => Promise<void>;
  logout: () => Promise<void>;
}

export const useFinance = create<State>((set, get) => {
  // Subscribe to real-time network and outbox events
  networkManager.subscribe((state, count) => {
    set({ networkState: state, pendingCount: count });
  });

  if (typeof window !== 'undefined') {
    window.addEventListener('finora:reconnected', async () => {
      const current = get().data;
      if (!current?.user?.id) return;
      const userId = current.user.id;
      get().notify({
        message: 'Kết nối đã được khôi phục. Đang đồng bộ...',
        severity: 'info'
      });
      const result = await outboxManager.syncOutbox(userId, getAuthToken());
      if (result.synced > 0) {
        get().notify({
          message: `Đồng bộ thành công ${result.synced} thay đổi.`,
          severity: 'success'
        });
      }
      if (result.requiresPlan > 0) {
        get().notify({
          message: 'Dùng thử VIP Gold đã kết thúc. Một số tính năng VIP tạm dừng.',
          severity: 'warning'
        });
      }
      await get().load();
    });
  }

  return {
    data: null,
    loading: true,
    error: null,
    theme: (typeof localStorage !== 'undefined' && localStorage.getItem('finora:theme') as 'light' | 'dark') || 'dark',
    balanceVisible: typeof localStorage !== 'undefined' && localStorage.getItem('finora:balance-visible') === 'true',
    toast: null,
    lastSnapshot: null,
    pricingOpen: false,
    pricingFeature: undefined,
    networkState: networkManager.getState(),
    pendingCount: 0,

    syncNow: async () => {
      const current = get().data;
      if (!current?.user?.id) return { synced: 0, failed: 0, conflicts: 0, requiresPlan: 0 };
      const userId = current.user.id;
      get().notify({ message: 'Đang đồng bộ dữ liệu...', severity: 'info' });
      const result = await outboxManager.syncOutbox(userId, getAuthToken());
      if (result.synced > 0) {
        get().notify({ message: `Đã đồng bộ ${result.synced} thao tác`, severity: 'success' });
      } else if (result.failed > 0) {
        get().notify({ message: 'Không thể đồng bộ toàn bộ hàng đợi. Sẽ thử lại sau.', severity: 'warning' });
      } else {
        get().notify({ message: 'Dữ liệu đã được đồng bộ mới nhất', severity: 'info' });
      }
      await get().load();
      return result;
    },

    load: async () => {
      try {
        set({ loading: true, error: null });
        const loaded = await mockFinanceService.load();
        set({ data: loaded, loading: false });
      } catch {
        set({ error: 'Không thể tải dữ liệu. Vui lòng thử lại.', loading: false });
      }
    },

  update: async (fn, toastMessage) => {
    const previous = get().data;
    if (!previous) return false;
    const clonedPrev = structuredClone(previous);
    const next = fn(structuredClone(previous));
    const auditedCollections: Array<[string, unknown[] | undefined, unknown[] | undefined]> = [
      ['Tài khoản', previous.accounts, next.accounts], ['Danh mục', previous.categories, next.categories],
      ['Giao dịch', previous.transactions, next.transactions], ['Ngân sách', previous.budgets, next.budgets],
      ['Mục tiêu tiết kiệm', previous.goals, next.goals], ['Khoản nợ', previous.debts, next.debts],
      ['Khoản định kỳ', previous.recurring, next.recurring], ['Tài sản đầu tư', previous.investments, next.investments],
      ['Lệnh đầu tư', previous.investmentTransactions, next.investmentTransactions], ['Kỳ lương', previous.payrolls, next.payrolls],
      ['Hợp đồng thu nhập', previous.incomeContracts, next.incomeContracts], ['Thanh toán QR', previous.paymentIntents, next.paymentIntents],
      ['Quỹ chung', previous.sharedFunds, next.sharedFunds], ['Chia bill', previous.billSplits, next.billSplits]
    ];
    const auditEvents = auditedCollections.flatMap(([type, before, after]) => auditCollectionChanges(before, after, type).map(event => ({ ...event, actor: previous.user.name || previous.user.email })));
    next.activityLog = [...(previous.activityLog || []), ...auditEvents].slice(-2000);
    try {
      await mockFinanceService.save(next);
      const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
      const displayMsg = toastMessage
        ? isOffline
          ? `${toastMessage} (Đã lưu offline • Tự đồng bộ khi có mạng)`
          : toastMessage
        : isOffline
        ? 'Đã lưu offline trên máy'
        : 'Đã lưu thay đổi';

      set({
        data: next,
        lastSnapshot: clonedPrev,
        toast: {
          message: displayMsg,
          actionLabel: 'Hoàn tác',
          onAction: () => get().undo(),
          severity: isOffline ? 'info' : 'success'
        }
      });
      setTimeout(() => {
        if (get().toast?.message === displayMsg) {
          set({ toast: null });
        }
      }, 5000);
      return true;
    } catch {
      set({
        error: 'Không thể lưu thay đổi',
        toast: { message: 'Không thể lưu thay đổi', severity: 'error' }
      });
      return false;
    }
  },

  undo: async () => {
    const snapshot = get().lastSnapshot;
    const current = get().data;
    if (!snapshot) return;
    try {
      const undoCollections: Array<[string, unknown[] | undefined, unknown[] | undefined]> = [
        ['Giao dịch', current?.transactions, snapshot.transactions], ['Khoản nợ', current?.debts, snapshot.debts],
        ['Mục tiêu tiết kiệm', current?.goals, snapshot.goals], ['Quỹ chung', current?.sharedFunds, snapshot.sharedFunds],
        ['Chia bill', current?.billSplits, snapshot.billSplits]
      ];
      const inverseEvents = undoCollections.flatMap(([type, before, after]) => auditCollectionChanges(before, after, type).map(event => ({ ...event, detail: `Hoàn tác: ${event.detail}`, actor: current?.user.name || current?.user.email })));
      const restored = { ...snapshot, activityLog: [...(current?.activityLog || snapshot.activityLog || []), ...inverseEvents].slice(-2000) };
      await mockFinanceService.save(restored);
      set({
        data: restored,
        lastSnapshot: null,
        toast: { message: 'Đã hoàn tác thao tác vừa rồi', severity: 'info' }
      });
    } catch {
      set({ toast: { message: 'Không thể hoàn tác', severity: 'error' } });
    }
  },

  setTheme: theme => {
    // Canvas charts read CSS tokens during the render triggered by set().
    if (typeof document !== 'undefined') {
      for (const element of [document.documentElement, document.body]) {
        element.classList.toggle('dark', theme === 'dark');
        element.classList.toggle('light', theme === 'light');
      }
    }
    localStorage.setItem('finora:theme', theme);
    set({ theme });
  },

  setBalanceVisible: visible => {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('finora:balance-visible', String(visible));
    }
    set({ balanceVisible: visible });
  },

  notify: toast => {
    const info: ToastInfo =
      typeof toast === 'string'
        ? { message: toast, severity: 'success' }
        : toast;
    set({ toast: info });
    setTimeout(() => {
      if (get().toast?.message === info.message) {
        set({ toast: null });
      }
    }, 4500);
  },

  clearToast: () => set({ toast: null }),
  clearError: () => set({ error: null }),
  openPricing: feature => set({ pricingOpen: true, pricingFeature: feature }),
  closePricing: () => set({ pricingOpen: false, pricingFeature: undefined }),

  register: async (name: string, email: string, password?: string) => {
    try {
      const nextData = await mockFinanceService.registerUser(name, email, password);
      set({ data: nextData, error: null });
    } catch (err: any) {
      throw err;
    }
  },

  login: async (email: string, password?: string) => {
    try {
      const nextData = await mockFinanceService.loginUser(email, password);
      set({ data: nextData, error: null });
    } catch (err: any) {
      throw err;
    }
  },

  oauthLogin: async (name: string, email: string, provider: 'google' = 'google', idToken = '') => {
    try {
      const nextData = await mockFinanceService.oauthLoginUser(name, email, provider, idToken);
      set({ data: nextData, error: null });
    } catch (err: any) {
      throw err;
    }
  },

  startGuest: async () => {
    try {
      const nextData = await mockFinanceService.startGuestSession();
      set({ data: nextData, error: null });
    } catch (err: any) {
      throw err;
    }
  },

  logout: async () => {
    await mockFinanceService.logoutUser();
    set({ data: null, lastSnapshot: null });
  }
};
});
