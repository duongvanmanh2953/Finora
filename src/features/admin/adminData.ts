import { useEffect, useState } from 'react';
import { authenticatedApi } from '../../services/authenticatedApi';
import type { PaymentOrder } from '../../server/db/database';

export interface AdminOverview {
  users: number;
  trials: number;
  paidSubscriptions: number;
  history: { month: string; signups: number; paidOrders: number; revenue: number }[];
  orders: Pick<PaymentOrder, 'orderCode' | 'userEmail' | 'amount' | 'status' | 'createdAt'>[];
  gemini: { totalRequests: number; totalTokens: number };
}

export interface AdminHealth {
  timestamp: number;
  uptimeSeconds: number;
  services: {
    database: 'available' | 'unavailable';
    email: boolean;
    googleOAuth: boolean;
    facebookOAuth: boolean;
    gemini: boolean;
    payOS: { enabled: boolean; paymentsEnabled: boolean; legalApproved: boolean; credentialsConfigured: boolean };
  };
  system: { nodeVersion: string; heapUsedMB: number; heapTotalMB: number; rssMB: number };
}

export function useAdminData<T>(endpoint: string, interval?: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const next = await authenticatedApi<T>(endpoint, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setData(next);
        setError('');
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu quản trị.');
      }
    };
    void refresh();
    const timer = interval ? setInterval(refresh, interval) : undefined;
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [endpoint, interval]);

  return { data, error };
}
