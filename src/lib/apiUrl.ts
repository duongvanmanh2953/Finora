import { Capacitor } from '@capacitor/core';

export function apiUrl(path: string): string {
  return Capacitor.isNativePlatform() ? `https://api.tichsan.site${path}` : path;
}
