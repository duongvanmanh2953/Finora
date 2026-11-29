import { nextDate, todayKey, uid } from '../../lib/finance';
import { useFinance } from '../../store';
import type { RecurringTransaction, Transaction } from '../../types';

let recording = false;

export async function recordRecurring(occurrence: RecurringTransaction) {
  if (recording) return;
  const { data, update, notify } = useFinance.getState();
  const schedule = data?.recurring.find(item => item.id === occurrence.id);
  if (!data || !schedule?.active || schedule.nextDate !== occurrence.nextDate) return;
  if (data.transactions.some(tx => tx.recurringId === schedule.id && tx.date === schedule.nextDate)) {
    notify('Kỳ này đã được ghi nhận trước đó');
    return;
  }

  const status = schedule.nextDate <= todayKey() ? 'completed' : 'pending';
  const transaction: Transaction = {
    id: uid(),
    name: schedule.name,
    amount: schedule.amount,
    type: schedule.type,
    categoryId: schedule.categoryId,
    accountId: schedule.accountId,
    date: schedule.nextDate,
    method: 'Định kỳ',
    note: 'Tạo từ lịch định kỳ',
    status,
    recurringId: schedule.id
  };

  recording = true;
  try {
    await update(current => ({
      ...current,
      transactions: [transaction, ...current.transactions],
      recurring: current.recurring.map(item =>
        item.id === schedule.id ? { ...item, nextDate: nextDate(item) } : item
      )
    }), status === 'completed'
      ? `Đã ghi nhận kỳ thanh toán "${schedule.name}"`
      : `Đã thêm "${schedule.name}" vào giao dịch chờ xử lý`);
  } finally {
    recording = false;
  }
}
