import { apiUrl } from '../lib/apiUrl';
import { getAuthToken } from './financeService';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function authenticatedApi<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  const token = getAuthToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init?.body) headers.set('Content-Type', 'application/json');
  const res = await fetch(apiUrl(path), { ...init, headers });
  const result = await res.json().catch(() => null);
  if (!res.ok || !result?.success) {
    throw new ApiError(res.status, result?.error || 'Không thể tải dữ liệu từ máy chủ.');
  }
  return result.data as T;
}
