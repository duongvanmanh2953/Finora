import type { FinanceActivityEvent } from '../types';

const titleOf = (value: Record<string, unknown>, id: string) => String(value.name || value.title || value.symbol || value.merchant || value.label || id);
const amountOf = (value: Record<string, unknown>) => {
  for (const key of ['amount', 'total', 'principal', 'target', 'limit', 'value', 'netSalary', 'totalAmount']) {
    const amount = value[key];
    if (typeof amount === 'number' && Number.isFinite(amount)) return amount;
  }
  return undefined;
};

/** Creates compact audit events for collection records changed by one finance update. */
export function auditCollectionChanges(
  previous: unknown[] | undefined,
  next: unknown[] | undefined,
  entityType: string,
  date = new Date().toISOString()
): FinanceActivityEvent[] {
  const before = new Map((previous || []).filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object' && 'id' in item)).map(item => [String(item.id), item]));
  const after = new Map((next || []).filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object' && 'id' in item)).map(item => [String(item.id), item]));
  const events: FinanceActivityEvent[] = [];
  for (const [id, item] of after) {
    const old = before.get(id);
    const action = old ? (JSON.stringify(old) === JSON.stringify(item) ? null : 'updated') : 'created';
    if (!action) continue;
    events.push({ id: globalThis.crypto.randomUUID(), date, entityType, entityId: id, action, title: titleOf(item, id), detail: action === 'created' ? 'Đã tạo mục mới.' : 'Đã cập nhật thông tin.', previousAmount: old ? amountOf(old) : undefined, amount: amountOf(item) });
  }
  for (const [id, item] of before) if (!after.has(id)) {
    events.push({ id: globalThis.crypto.randomUUID(), date, entityType, entityId: id, action: 'deleted', title: titleOf(item, id), detail: 'Mục đã xóa; bản ghi lịch sử được giữ lại.', amount: amountOf(item) });
  }
  return events;
}
