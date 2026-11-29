export const OVERVIEW_PINNED_STORAGE_KEY = 'finora_overview_pinned_modules';

export type OverviewModuleId = 'assets' | 'savings' | 'debts' | 'income' | 'budgets' | 'recurring' | 'calendar';

export const ALL_OVERVIEW_MODULES: { id: OverviewModuleId; name: string; path: string }[] = [
  { id: 'assets', name: 'Tài sản & Đầu tư', path: '/assets' },
  { id: 'savings', name: 'Mục tiêu tiết kiệm', path: '/savings' },
  { id: 'debts', name: 'Quản lý nợ & Cho vay', path: '/debts' },
  { id: 'income', name: 'Thu nhập & Hợp đồng', path: '/income' },
  { id: 'budgets', name: 'Ngân sách chi tiêu', path: '/budgets' },
  { id: 'recurring', name: 'Giao dịch định kỳ', path: '/recurring' },
  { id: 'calendar', name: 'Lịch thu chi', path: '/transactions?tab=calendar' }
];

export function readPinnedOverviewModules(): string[] {
  try {
    const raw = localStorage.getItem(OVERVIEW_PINNED_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore error
  }
  return [];
}

export function isModulePinnedToOverview(moduleId: string): boolean {
  return readPinnedOverviewModules().includes(moduleId);
}

export function togglePinModuleToOverview(moduleId: string): boolean {
  const current = readPinnedOverviewModules();
  const isPinned = current.includes(moduleId);
  const next = isPinned ? current.filter(id => id !== moduleId) : [...current, moduleId];
  try {
    localStorage.setItem(OVERVIEW_PINNED_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore error
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('finora-overview-pinned-updated', { detail: { moduleId, isPinned: !isPinned } }));
  }
  return !isPinned;
}
