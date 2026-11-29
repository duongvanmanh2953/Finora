const storageKey = 'finora_favorite_menus';

export const defaultFavorites = ['/', '/transactions', '/budgets', '/reports'];

export function readFavorites(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (Array.isArray(saved)) {
      const urls = saved.filter((url): url is string => typeof url === 'string');
      return [...new Set(urls.map(url => (
        url === '/calendar' || url === '/recurring' ? '/transactions' :
        url === '/payroll' ? '/income' : url
      )))];
    }
  } catch {
    // An invalid saved menu falls back to the default shortcuts.
  }
  return defaultFavorites;
}
