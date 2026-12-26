import type { SharedFund } from '../types';
import { uid } from './finance';

type Entry = SharedFund['contributions'][number];

export function recordFundPeriod(entries: Entry[], paid: Entry): Entry[] {
  const updated = entries.map(entry => entry.id === paid.id ? paid : entry);
  if (paid.frequency === 'once') return updated;
  const due = new Date(paid.dueDate + 'T12:00:00');
  while (Number.isFinite(due.getTime())) {
    if (paid.frequency === 'weekly') due.setDate(due.getDate() + 7);
    else {
      const day = due.getDate();
      due.setMonth(due.getMonth() + 1);
      if (due.getDate() !== day) due.setDate(0);
    }
    const date = [due.getFullYear(), String(due.getMonth()+1).padStart(2,'0'), String(due.getDate()).padStart(2,'0')].join('-');
    const planned = updated.find(entry => entry.memberName === paid.memberName && entry.dueDate === date);
    if (!planned) return [...updated, {...paid, id:uid(), dueDate:date, paidAt:undefined, transactionId:undefined}];
    if (!planned.paidAt) return updated.map(entry => entry.id === planned.id ? {...entry, frequency:paid.frequency} : entry);
  }
  return updated;
}
