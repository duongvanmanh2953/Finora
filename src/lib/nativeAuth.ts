export const nativeAuthScheme = 'vn.finora.app';
export const nativeAuthStateKey = 'finora:native-auth-state';

export function getNativeAuthSession(url: string) {
  const callback = new URL(url);
  if (callback.protocol !== `${nativeAuthScheme}:` || callback.hostname !== 'auth') return null;

  const state = callback.searchParams.get('state');
  const session = callback.searchParams.get('session');
  const token = callback.searchParams.get('token');
  if (!state || state !== localStorage.getItem(nativeAuthStateKey) || !session || !token) return null;

  const user = JSON.parse(session);
  if (typeof user?.id !== 'string' || typeof user?.email !== 'string') return null;

  localStorage.removeItem(nativeAuthStateKey);
  return { session, token };
}
