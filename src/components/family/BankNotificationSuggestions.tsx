import { MobileDisclosure } from '../ui/MobileDisclosure';
import { useEffect, useState } from 'react';
import { Alert, Box, Button, Card, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { BellRing, Check, Smartphone } from 'lucide-react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { useFinance } from '../../store';
import { parseBankNotificationText } from '../../lib/banking/transactionMatchingEngine';
import { debtRemaining, uid, money, dateLabel } from '../../lib/finance';
import { formatVnDateTime } from '../../lib/dateUtils';
import type { BillSplit, PendingBankSuggestion, RecurringTransaction, Transaction } from '../../types';
import type { Account } from '../../types';
import { BANK_APP_REGISTRY } from '../../lib/banking/bankAppRegistry';
import { MuiCurrencyInput } from '../mui/MuiInputs';
import { App } from '@capacitor/app';

interface BankEvent { packageName: string; amount: number; direction: 'IN'|'OUT'; timestamp: number; notificationKey?: string; title?: string; text?: string }
interface BankNotificationPlugin { hasAccess(): Promise<{ enabled: boolean }>; hasLocalAlertsPermission(): Promise<{ enabled: boolean }>; openSettings(): Promise<void>; requestLocalAlerts(): Promise<void>; scheduleRecurringReminders(options: { schedules: RecurringTransaction[] }): Promise<void>; drainPending(): Promise<{ events: BankEvent[] }>; addListener(eventName: 'transaction', listener: (event: BankEvent) => void): Promise<PluginListenerHandle> }
const BankNotification = registerPlugin<BankNotificationPlugin>('BankNotification');
export const requestLocalFinoraNotifications = () => BankNotification.requestLocalAlerts();

const inboxKey = (userId: string) => `finora:bank-suggestions:${userId}`;
function readInbox(userId: string): PendingBankSuggestion[] {
  try { return JSON.parse(localStorage.getItem(inboxKey(userId)) || '[]') as PendingBankSuggestion[]; } catch { return []; }
}
function writeInbox(userId: string, items: PendingBankSuggestion[]) {
  try { localStorage.setItem(inboxKey(userId), JSON.stringify(items.slice(0, 50))); window.dispatchEvent(new CustomEvent('finora-bank-suggestions-updated')); } catch { /* The Android service keeps a local event queue until the next app open. */ }
}

function matchBankAccount(event: BankEvent, bankCode: string | undefined, accounts: Account[]) {
  if (!bankCode) return undefined;
  const bank = BANK_APP_REGISTRY.find(item => item.id.toUpperCase() === bankCode || item.shortName.toUpperCase() === bankCode);
  if (!bank) return undefined;
  const candidates = accounts.filter(account => account.type === 'bank' || account.type === 'savings').filter(account =>
    account.bankCode?.toLowerCase() === bank.id || (Boolean(bank.bin) && account.bankBin === bank.bin) ||
    account.name.toLowerCase().includes(bank.id) || account.name.toLowerCase().includes(bank.shortName.toLowerCase())
  );
  const raw = `${event.title || ''} ${event.text || ''}`.replace(/\s+/g, '');
  const byAccountNumber = candidates.filter(account => {
    const digits = (account.accountNumber || '').replace(/\D/g, '');
    return digits.length >= 4 && (raw.includes(digits) || raw.includes(digits.slice(-4)));
  });
  // Only attach a bank account when the notification identifies its number, or
  // there is exactly one account for this bank. Never guess across same-bank accounts.
  if (byAccountNumber.length === 1) return byAccountNumber[0];
  return candidates.length === 1 ? candidates[0] : undefined;
}

function bankAppLabel(packageName: string) {
  return BANK_APP_REGISTRY.find(bank => bank.androidPackageId === packageName)?.name || 'Ngân hàng / ứng dụng khác';
}

function bankCodeLabel(code?: string) {
  return !code || code === 'UNKNOWN' ? 'Ngân hàng khác' : code;
}

async function ingestBankEvent(event: BankEvent, userId: string, accounts: Account[]) {
  const fallback = `${event.direction === 'OUT' ? '-' : '+'}${Number(event.amount).toLocaleString('en-US')} VND`;
  const parsed = parseBankNotificationText(event.packageName, event.title || '', event.text || fallback, event.timestamp);
  if (!parsed || parsed.amount !== Number(event.amount)) return;
  const fingerprint = event.notificationKey
    ? `${parsed.packageName}:${event.notificationKey}:${parsed.amount}:${parsed.direction}`
    : `${parsed.bankCode}:${parsed.amount}:${parsed.direction}:${parsed.referenceId || Math.floor(parsed.timestamp / 30000)}`;
  const existing = readInbox(userId);
  if (existing.some(item => item.fingerprint === fingerprint)) return;
  const matchedAccount = matchBankAccount(event, parsed.bankCode, accounts);
  // The native listener has already classified credit vs debit using explicit
  // incoming phrases. Keep that classification authoritative (the parser can
  // mistake a minus sign in a reference/date for a debit).
  const recipientDigits = (parsed.recipientInfo || '').replace(/\D/g, '');
  const recipientAccount = event.direction === 'OUT' && recipientDigits.length >= 4
    ? accounts.find(account => { const number = (account.accountNumber || '').replace(/\D/g, ''); return number.length >= 6 && number === recipientDigits; })
    : undefined;
  const suggestion: PendingBankSuggestion = { id: uid(), fingerprint, packageName: parsed.packageName, bankCode: parsed.bankCode, amount: parsed.amount, direction: event.direction, timestamp: parsed.timestamp, notificationTitle: event.title, notificationText: event.text, referenceId: parsed.referenceId, senderName: parsed.senderName, senderAccountNumber: parsed.senderAccountNumber, senderBankName: parsed.senderBankName, recipientName: parsed.recipientName, recipientAccountNumber: parsed.recipientAccountNumber, recipientBankName: parsed.recipientBankName, description: parsed.description || parsed.recipientInfo || event.text, recipientInfo: parsed.recipientInfo, accountId: matchedAccount?.id, recipientAccountId: recipientAccount?.id, status: 'pending' };
  writeInbox(userId, [suggestion, ...existing]);
  // The native listener posts a generic local notification when permission is granted.
}

export function BankNotificationMonitor() {
  const userId = useFinance(s => s.data?.user.id);
  const accounts = useFinance(s => s.data?.accounts || []);
  const recurring = useFinance(s => s.data?.recurring || []);
  const native = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  useEffect(() => {
    if (!native) return;
    void BankNotification.scheduleRecurringReminders({ schedules: recurring }).catch(() => undefined);
  }, [native, recurring]);
  useEffect(() => {
    if (!native) return;
    let active = true;
    let listener: PluginListenerHandle | undefined;
    let appListener: PluginListenerHandle | undefined;
    // drainPending clears the native queue, so do not call it until the signed-in
    // user's local inbox is known. Otherwise events arriving during app startup vanish.
    const drain = async () => { if (!userId) return; const result = await BankNotification.drainPending().catch(() => ({ events: [] })); if (active) await Promise.all((result.events || []).map(event => ingestBankEvent(event, userId, accounts))); };
    void drain();
    void BankNotification.addListener('transaction', event => { if (userId) void ingestBankEvent(event, userId, accounts); }).then(handle => { listener = handle; });
    void App.addListener('appStateChange', ({ isActive }) => { if (isActive) void drain(); }).then(handle => { appListener = handle; });
    return () => { active = false; void listener?.remove(); void appListener?.remove(); };
  }, [native, userId, accounts]);
  return null;
}

export function BankNotificationSuggestions({ bills, onConfirmBillSettlement, compact = true }: { compact?: boolean; bills?: BillSplit[]; onConfirmBillSettlement?: (bill: BillSplit) => Promise<boolean> }) {
  const data = useFinance(s => s.data)!;
  const update = useFinance(s => s.update);
  const userId = data.user.id;
  const [localSuggestions, setLocalSuggestions] = useState<PendingBankSuggestion[]>(() => readInbox(userId));
  const [enabled, setEnabled] = useState(false);
  const [alertsEnabled, setAlertsEnabled] = useState(false);
  const [selected, setSelected] = useState<PendingBankSuggestion | null>(null);
  const [accountId, setAccountId] = useState(data.accounts[0]?.id || '');
  const [transactionName, setTransactionName] = useState('');
  const [transactionAmount, setTransactionAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [previousMatch, setPreviousMatch] = useState<string | null>(null);
  const [possibleExisting, setPossibleExisting] = useState<Transaction | null>(null);
  const native = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  useEffect(() => {
    const refresh = () => setLocalSuggestions(readInbox(userId));
    refresh();
    window.addEventListener('finora-bank-suggestions-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => { window.removeEventListener('finora-bank-suggestions-updated', refresh); window.removeEventListener('storage', refresh); };
  }, [userId]);

  useEffect(() => {
    if (!native) return;
    let active = true;
    const refreshPermissions = async () => {
      const [access, alerts] = await Promise.all([BankNotification.hasAccess(), BankNotification.hasLocalAlertsPermission()]);
      if (active) { setEnabled(access.enabled); setAlertsEnabled(alerts.enabled); }
    };
    void refreshPermissions();
    const handle = App.addListener('appStateChange', ({ isActive }) => { if (isActive) void refreshPermissions(); });
    return () => { active = false; void handle.then(item => item.remove()); };
  }, [native]);

  const confirm = async () => {
    if (!selected || !accountId || Number(transactionAmount) <= 0) return;
    const saved = await update(current => ({ ...current,
      transactions: [{ id: uid(), name: transactionName.trim() || `${bankCodeLabel(selected.bankCode)} · Giao dịch đã xác nhận`, amount: Math.round(Number(transactionAmount)), type: selected.direction === 'OUT' ? 'expense' : 'income', categoryId: categoryId || undefined, accountId, date: new Date(selected.timestamp).toISOString().slice(0,10), method: 'bank_notification', note: `Xác nhận từ thông báo ${bankCodeLabel(selected.bankCode)}. Đối chiếu sao kê để tránh ghi trùng.`, status: 'completed' as const }, ...current.transactions],
    }), 'Đã thêm giao dịch từ gợi ý ngân hàng. Hãy đối chiếu sao kê nếu có kết nối tự động khác.');
    if (!saved) return;
    const next = localSuggestions.map(item => item.id === selected.id ? { ...item, status: 'accepted' as const } : item);
    writeInbox(userId, next); setLocalSuggestions(next);
    setSelected(null);
  };
  const confirmExisting = async () => {
    if (!selected || !possibleExisting) return;
    const matched = possibleExisting;
    const saved = await update(current => ({ ...current, transactions: current.transactions.map(tx => tx.id === matched.id ? { ...tx, reconciledAt: new Date(selected.timestamp).toISOString() } : tx) }), 'Đã đối soát thông báo ngân hàng với giao dịch có sẵn.');
    if (!saved) return;
    const next = localSuggestions.map(item => item.id === selected.id ? { ...item, status: 'accepted' as const } : item);
    writeInbox(userId, next); setLocalSuggestions(next); setSelected(null); setPossibleExisting(null);
  };
  const startReview = (item: PendingBankSuggestion) => {
    const type = item.direction === 'OUT' ? 'expense' : 'income';
    const description = item.description?.toLowerCase();
    const prior = data.transactions.find(tx => tx.type === type && ((description && (tx.name.toLowerCase().includes(description) || tx.note.toLowerCase().includes(description))) || (tx.method === 'bank_notification' && tx.amount === item.amount)));
    const normalizedDescription = normalize(item.description || '');
    const words = normalizedDescription.split(' ').filter(word => word.length >= 4);
    const candidate = data.transactions.find(tx => {
      if (tx.type !== type || tx.amount !== item.amount || (item.accountId && tx.accountId !== item.accountId)) return false;
      const dayDiff = Math.abs(Date.parse(`${tx.date}T00:00:00`) - Date.parse(new Date(item.timestamp).toISOString().slice(0, 10) + 'T00:00:00')) / 86400000;
      if (dayDiff > 1) return false;
      const content = normalize(`${tx.name} ${tx.note}`);
      return words.some(word => content.includes(word));
    });
    setSelected(item);
    setPossibleExisting(candidate || null);
    setAccountId(prior?.accountId || item.accountId || data.accounts[0]?.id || '');
    setTransactionName(prior?.name || item.description || `${bankCodeLabel(item.bankCode)} · Giao dịch`);
    setTransactionAmount(String(item.amount));
    setCategoryId(prior?.categoryId || data.categories.find(c => c.type === type && !c.hidden)?.id || '');
    setPreviousMatch(candidate ? `Nội dung người chuyển có thể khớp giao dịch đã ghi: ${candidate.name}.` : prior ? `Gợi ý từ giao dịch trước: ${prior.name}${prior.note ? ` · ${prior.note}` : ''}` : null);
  };
  const dismiss = (item: PendingBankSuggestion) => { const next = localSuggestions.map(s => s.id === item.id ? { ...s, status: 'dismissed' as const } : s); writeInbox(userId, next); setLocalSuggestions(next); };
  const confirmInternalTransfer = async (item: PendingBankSuggestion) => {
    if (!item.accountId || !item.recipientAccountId || item.accountId === item.recipientAccountId) return;
    const source = data.accounts.find(account => account.id === item.accountId);
    const target = data.accounts.find(account => account.id === item.recipientAccountId);
    if (!source || !target) return;
    const saved = await update(current => ({ ...current, transactions: [{ id: uid(), name: `Chuyển tiền · ${source.name} → ${target.name}`, amount: item.amount, type: 'transfer', accountId: source.id, toAccountId: target.id, date: new Date(item.timestamp).toISOString().slice(0, 10), method: 'bank_notification', note: `Người dùng xác nhận thông báo ${bankCodeLabel(item.bankCode)} có số tài khoản nhận khớp tài khoản ${target.name}.`, status: 'completed' as const }, ...current.transactions] }), 'Đã ghi nhận chuyển khoản nội bộ từ gợi ý ngân hàng.');
    if (!saved) return;
    const next = localSuggestions.map(suggestion => suggestion.id === item.id ? { ...suggestion, status: 'accepted' as const } : suggestion);
    writeInbox(userId, next); setLocalSuggestions(next);
  };
  const pending = localSuggestions.filter(item => item.status === 'pending');
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const matchedSettlement = (item: PendingBankSuggestion) => {
    if (!item.description || !item.accountId) return undefined;
    const description = normalize(item.description);
    for (const bill of bills || data.billSplits || []) for (const share of bill.shares) {
      const remaining = Math.max(0, share.amount - share.paidAmount);
      const currentUserIsDebtor = share.person === data.user.name || share.email?.toLowerCase() === data.user.email?.toLowerCase();
      const directionMatches = (item.direction === 'OUT' && currentUserIsDebtor) || (item.direction === 'IN' && !currentUserIsDebtor);
      const names = [bill.name, bill.merchant, bill.paidBy, share.person].filter(Boolean).map(name => normalize(name!)).filter(name => name.length >= 3);
      if (directionMatches && remaining === item.amount && names.some(name => description.includes(name))) return { bill, share, remaining, direction: item.direction };
    }
    return undefined;
  };
  const matchedDebt = (item: PendingBankSuggestion) => {
    if (!item.description || !item.accountId) return undefined;
    const description = normalize(item.description);
    const date = new Date(item.timestamp).toISOString().slice(0, 10);
    return data.debts.find(debt => {
      const directionMatches = (item.direction === 'OUT' && debt.kind === 'owed') || (item.direction === 'IN' && debt.kind === 'lent');
      const name = normalize(debt.name);
      const alreadyRecorded = debt.payments.some(payment => payment.date === date && payment.amount === item.amount);
      return directionMatches && !alreadyRecorded && name.length >= 3 && description.includes(name) && item.amount > 0 && item.amount <= debtRemaining(debt);
    });
  };
  const matchedGoal = (item: PendingBankSuggestion) => {
    if (!item.description) return undefined;
    const description = normalize(item.description);
    return data.goals.find(goal => {
      const name = normalize(goal.name);
      if (name.length < 3 || !description.includes(name)) return false;
      const sourceId = goal.sourceAccountId || goal.accountId;
      const alreadyRecorded = goal.contributions.some(contribution => contribution.date === new Date(item.timestamp).toISOString().slice(0, 10) && contribution.amount === item.amount);
      if (alreadyRecorded) return false;
      return item.direction === 'OUT'
        ? item.accountId === sourceId && sourceId !== goal.accountId
        : item.direction === 'IN' && item.accountId === goal.accountId;
    });
  };
  const confirmDebt = async (item: PendingBankSuggestion) => {
    const debt = matchedDebt(item);
    const account = data.accounts.find(account => account.id === item.accountId);
    if (!debt || !account) return;
    const date = new Date(item.timestamp).toISOString().slice(0, 10);
    const transaction: Transaction = {
      id: uid(), name: `${debt.kind === 'owed' ? 'Trả nợ' : 'Thu hồi nợ'} · ${debt.name}`,
      amount: item.amount, type: 'transfer',
      accountId: debt.kind === 'owed' ? account.id : 'external-debt',
      toAccountId: debt.kind === 'lent' ? account.id : undefined,
      date, method: 'bank_notification',
      note: `Người dùng xác nhận khớp thông báo ${bankCodeLabel(item.bankCode)} với khoản nợ ${debt.name}.`,
      status: 'completed'
    };
    const saved = await update(current => ({
      ...current,
      debts: current.debts.map(value => value.id === debt.id
        ? { ...value, payments: [...value.payments, { id: uid(), amount: item.amount, date, note: 'Đối soát từ thông báo ngân hàng' }] }
        : value),
      transactions: [transaction, ...current.transactions]
    }), 'Đã xác nhận giao dịch ngân hàng và cập nhật khoản nợ.');
    if (saved) markAccepted(item);
  };
  const confirmGoal = async (item: PendingBankSuggestion) => {
    const goal = matchedGoal(item);
    if (!goal) return;
    const sourceId = item.direction === 'OUT' ? item.accountId || goal.sourceAccountId || goal.accountId : 'external-savings';
    const contributionAccountId = item.direction === 'OUT' ? sourceId : goal.accountId;
    const date = new Date(item.timestamp).toISOString().slice(0, 10);
    const transaction: Transaction = {
      id: uid(), name: `Góp tiết kiệm · ${goal.name}`, amount: item.amount, type: 'transfer',
      accountId: sourceId, toAccountId: goal.accountId, date, method: 'bank_notification',
      note: `Người dùng xác nhận khớp thông báo ${bankCodeLabel(item.bankCode)} với mục tiêu ${goal.name}.`, status: 'completed'
    };
    const saved = await update(current => ({
      ...current,
      goals: current.goals.map(value => value.id === goal.id
        ? { ...value, contributions: [...value.contributions, { id: uid(), amount: item.amount, date, accountId: contributionAccountId, annualInterestRate: value.annualInterestRate, termMonths: value.depositTermMonths }] }
        : value),
      transactions: [transaction, ...current.transactions]
    }), 'Đã xác nhận giao dịch ngân hàng và cập nhật mục tiêu tiết kiệm.');
    if (saved) markAccepted(item);
  };
  const markAccepted = (item: PendingBankSuggestion) => {
    const next = localSuggestions.map(suggestion => suggestion.id === item.id ? { ...suggestion, status: 'accepted' as const } : suggestion);
    writeInbox(userId, next);
    setLocalSuggestions(next);
  };
  const confirmSettlement = async (item: PendingBankSuggestion) => {
    const match = matchedSettlement(item);
    if (!match) return;
    if (!item.accountId) return;
    const transactionId = uid();
    const transaction: Transaction = {
      id: transactionId,
      name: `${item.direction === 'OUT' ? 'Trả phần chia bill' : 'Thu tiền chia bill'} · ${match.bill.name}`,
      amount: match.remaining,
      type: item.direction === 'OUT' ? 'expense' : 'income',
      accountId: item.accountId,
      date: new Date(item.timestamp).toISOString().slice(0, 10),
      method: 'bank_notification',
      note: `Người dùng xác nhận khớp thông báo ${bankCodeLabel(item.bankCode)} với bill ${match.bill.name}.`,
      status: 'completed'
    };
    const updatedBill: BillSplit = {
        ...match.bill,
        shares: match.bill.shares.map(share => share.id !== match.share.id ? share : {
          ...share,
          paidAmount: share.paidAmount + match.remaining,
          status: 'paid' as const,
          paidAt: new Date(item.timestamp).toISOString().slice(0, 10),
          transactionId
        })
      };
    const saved = await update(current => ({ ...current, transactions: [transaction, ...current.transactions] }), '');
    if (!saved) return;
    if (onConfirmBillSettlement) {
      const billSaved = await onConfirmBillSettlement(updatedBill);
      if (!billSaved) {
        await update(current => ({ ...current, transactions: current.transactions.filter(tx => tx.id !== transactionId) }), 'Đã hoàn tác giao dịch do không cập nhật được lịch sử bill.');
        return;
      }
    } else {
      await update(current => ({ ...current, billSplits: (current.billSplits || []).map(bill => bill.id === updatedBill.id ? updatedBill : bill) }), 'Đã xác nhận thanh toán bill và lưu lịch sử giao dịch.');
    }
    const next = localSuggestions.map(suggestion => suggestion.id === item.id ? { ...suggestion, status: 'accepted' as const } : suggestion);
    writeInbox(userId, next); setLocalSuggestions(next);
  };
  return <Box id="bank-notification-suggestions" sx={{ mb: 2, scrollMarginTop: 88 }}><MobileDisclosure collapseOnMobile={compact} title="Thông báo ngân hàng" summary={pending.length ? 'Cần kiểm tra' : native && !enabled ? 'Cần cấp quyền' : 'Chưa có gợi ý mới'} count={pending.length}><Card variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, overflow: 'hidden' }}><Stack direction={{ xs:'column', sm:'row' }} sx={{ justifyContent:'space-between', gap:1.25, alignItems:{ xs:'stretch', sm:'center' } }}><Box sx={{ minWidth:0 }}><Typography sx={{ fontWeight:700, display:'flex', alignItems:'center', gap:.8 }}><BellRing size={17}/> Gợi ý giao dịch từ ngân hàng {pending.length > 0 && <Chip size="small" color="primary" label={pending.length} />}</Typography><Typography variant="caption" color="text.secondary" sx={{ display:'block', mt:.35, lineHeight:1.45 }}>Android đọc thông báo ngân hàng khi được cấp quyền. Gợi ý lưu trên thiết bị; giao dịch chỉ được ghi sau khi bạn xác nhận.</Typography></Box>{native ? <Stack direction={{ xs:'column', sm:'row' }} spacing={.75} sx={{ flexShrink:0 }}>{!alertsEnabled && <Button size="small" variant="outlined" onClick={() => void BankNotification.requestLocalAlerts()}>Cấp quyền thông báo</Button>}{!enabled && <Button size="small" startIcon={<Smartphone size={16}/>} variant="outlined" onClick={() => void BankNotification.openSettings()}>Bật quyền đọc ngân hàng</Button>}</Stack> : <Chip size="small" sx={{ alignSelf:{ xs:'flex-start', sm:'center' } }} label="Chỉ hỗ trợ đọc trên Android" />}</Stack>
    {native && <Alert severity={enabled && localSuggestions.length ? 'success' : 'info'} sx={{ mt: 1.25, py: 0, '& .MuiAlert-message': { minWidth: 0, overflowWrap:'anywhere' } }}><Typography variant="body2">{enabled ? localSuggestions[0] ? `Đã cấp quyền đọc. Lần gần nhất nhận diện ${localSuggestions[0].bankCode || 'ngân hàng'} lúc ${formatVnDateTime(localSuggestions[0].timestamp)}.` : 'Đã cấp quyền đọc, nhưng Finora chưa ghi nhận thông báo giao dịch ngân hàng nào trên thiết bị này.' : 'Chưa cấp quyền đọc. Nhấn “Bật quyền đọc ngân hàng”, sau đó bật Finora trong Cài đặt Android.'}</Typography><Typography variant="body2" sx={{ mt:.4 }}>{alertsEnabled ? 'Thông báo Finora: đã được cấp quyền.' : 'Thông báo Finora: chưa được cấp quyền Android.'}</Typography></Alert>}
    {pending.length > 0 && <Stack spacing={1} sx={{ mt: 1.25 }}>{pending.map(item => { const settlement = matchedSettlement(item); const matchedAccount = data.accounts.find(account => account.id === item.accountId); const recipientAccount = data.accounts.find(account => account.id === item.recipientAccountId); const ownBank = bankAppLabel(item.packageName); return <Box key={item.id} sx={{ border:1, borderColor:'divider', borderRadius:2, p:{ xs:1.25, sm:1.5 }, minWidth:0 }}><Stack direction={{ xs:'column', sm:'row' }} sx={{ justifyContent:'space-between', alignItems:{ xs:'stretch', sm:'center' }, gap:1 }}><Box sx={{ minWidth:0 }}><Typography variant="body2" sx={{ fontWeight:700, overflowWrap:'anywhere' }}>{recipientAccount ? 'Có thể là chuyển khoản nội bộ' : item.direction === 'OUT' ? 'Tiền ra' : 'Tiền vào'} · {money(item.amount)} · {bankCodeLabel(item.bankCode)}{matchedAccount ? ` · ${matchedAccount.name}` : ''}{recipientAccount ? ` → ${recipientAccount.name}` : ''}</Typography><Typography variant="caption" color="text.secondary" sx={{ display:'block', mt:.35, overflowWrap:'anywhere' }}>{formatVnDateTime(item.timestamp)}{item.description ? ` · ${item.description}` : ''}</Typography><Box component="details" sx={{ mt:.75, fontSize:13, '& summary': { cursor:'pointer', color:'primary.main', fontWeight:600, minHeight:36, display:'flex', alignItems:'center' }, '& .bank-detail': { overflowWrap:'anywhere', mt:.4 } }}><summary>Xem dữ liệu đã đọc</summary><Typography className="bank-detail" variant="caption" sx={{ display: 'block' }}>Ứng dụng phát thông báo: {ownBank} ({item.packageName})</Typography><Typography className="bank-detail" variant="caption" sx={{ display: 'block' }}>Ngân hàng của giao dịch: {item.direction === 'OUT' ? ownBank + ' (tài khoản gửi)' : ownBank + ' (tài khoản nhận)'}{item.direction === 'OUT' ? item.recipientBankName ? ` → ${item.recipientBankName}` : '' : item.senderBankName ? ` ← ${item.senderBankName}` : ''}</Typography><Typography className="bank-detail" variant="caption" sx={{ display: 'block' }}>Người gửi: {item.senderName || (item.direction === 'OUT' ? 'Bạn (suy ra từ tiền ra)' : 'Không có trong nội dung thông báo')}{item.senderAccountNumber ? ` · STK ${item.senderAccountNumber}` : ''}{item.senderBankName ? ` · ${item.senderBankName}` : ''}</Typography><Typography className="bank-detail" variant="caption" sx={{ display: 'block' }}>Người nhận: {item.recipientName || (item.direction === 'IN' ? 'Bạn (suy ra từ tiền vào)' : 'Không có trong nội dung thông báo')}{item.recipientAccountNumber ? ` · STK ${item.recipientAccountNumber}` : ''}{item.recipientBankName ? ` · ${item.recipientBankName}` : ''}</Typography><Typography className="bank-detail" variant="caption" sx={{ display: 'block' }}>Mã giao dịch: {item.referenceId || 'Không trích xuất được'}</Typography><Typography className="bank-detail" variant="caption" sx={{ display: 'block' }}>Nội dung chuyển khoản: {item.description || 'Không trích xuất được'}</Typography><Typography className="bank-detail" variant="caption" sx={{ display: 'block' }}>Tiêu đề gốc: {item.notificationTitle || 'Trống'}</Typography><Typography className="bank-detail" variant="caption" sx={{ display: 'block' }}>Thông báo gốc: {item.notificationText || 'Trống'}</Typography></Box></Box><Stack direction={{ xs: 'column', sm: 'row' }} spacing={.75} sx={{ flexShrink:0, '& .MuiButton-root': { minHeight:40, px:1, whiteSpace:'nowrap' } }}><Button size="small" onClick={() => void dismiss(item)}>Bỏ qua</Button>{recipientAccount && matchedAccount && recipientAccount.id !== matchedAccount.id ? <Button size="small" variant="contained" onClick={() => void confirmInternalTransfer(item)}>Xác nhận chuyển khoản</Button> : <Button size="small" variant="contained" onClick={() => startReview(item)}>Kiểm tra & ghi sổ</Button>}</Stack></Stack>{(() => {
      const debt = matchedDebt(item);
      const goal = matchedGoal(item);
      const alertSx = { mt: 1, alignItems: 'flex-start' as const, '& .MuiAlert-action': { alignItems: 'center', pl: 1, mr: 0 } };
      if (settlement) return <Alert severity="info" sx={alertSx} action={<Button color="inherit" size="small" sx={{ whiteSpace: 'nowrap' }} onClick={() => void confirmSettlement(item)}>Xác nhận bill</Button>}>Nội dung và số tiền có thể khớp phần bill “{settlement.bill.name}” của {settlement.share.person} ({money(settlement.remaining)}). Xác nhận để cập nhật lịch sử.</Alert>;
      if (debt) return <Alert severity="info" sx={alertSx} action={<Button color="inherit" size="small" sx={{ whiteSpace: 'nowrap' }} onClick={() => void confirmDebt(item)}>{debt.kind === 'owed' ? 'Xác nhận trả nợ' : 'Xác nhận thu nợ'}</Button>}>Nội dung chuyển khoản khớp khoản nợ “{debt.name}”. Xác nhận để ghi thanh toán {money(item.amount)}.</Alert>;
      if (goal) return <Alert severity="info" sx={alertSx} action={<Button color="inherit" size="small" sx={{ whiteSpace: 'nowrap' }} onClick={() => void confirmGoal(item)}>Ghi nhận góp</Button>}>Nội dung chuyển khoản khớp mục tiêu tiết kiệm “{goal.name}”. Xác nhận để ghi nhận {money(item.amount)}.</Alert>;
      return null;
    })()}</Box>; })}</Stack>}
  </Card></MobileDisclosure><Dialog open={!!selected} onClose={() => { setSelected(null); setPossibleExisting(null); }} fullWidth maxWidth="xs"><DialogTitle>Kiểm tra giao dịch</DialogTitle><DialogContent><Typography sx={{ mb:1 }}>Thông báo ngân hàng gợi ý {selected?.direction === 'OUT' ? 'chi tiêu' : 'thu nhập'}. Sửa thông tin trước khi lưu; hãy kiểm tra giao dịch chưa được ghi nhận ở nơi khác.</Typography>{previousMatch && <Alert severity={possibleExisting ? 'warning' : 'info'} sx={{ mb:1 }} action={possibleExisting ? <Button color="inherit" size="small" onClick={() => void confirmExisting()}>Đã ghi nhận</Button> : undefined}>{previousMatch}{possibleExisting ? ` · ${money(possibleExisting.amount)} ngày ${dateLabel(possibleExisting.date)}. Đối chiếu vào giao dịch này để tránh ghi trùng.` : ''}</Alert>}<Stack spacing={1.25}><TextField label="Tên giao dịch" value={transactionName} onChange={e => setTransactionName(e.target.value)} /><MuiCurrencyInput label="Số tiền (₫)" value={transactionAmount} onChange={setTransactionAmount} /><TextField select fullWidth label="Danh mục" value={categoryId} onChange={e => setCategoryId(e.target.value)}><MenuItem value="">Chưa phân loại</MenuItem>{data.categories.filter(c => c.type === (selected?.direction === 'OUT' ? 'expense' : 'income') && !c.hidden).map(c => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}</TextField><TextField select fullWidth label="Tài khoản" value={accountId} onChange={e => setAccountId(e.target.value)}>{data.accounts.map(a => <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>)}</TextField></Stack></DialogContent><DialogActions><Button onClick={() => { setSelected(null); setPossibleExisting(null); }}>Hủy</Button><Button variant="contained" startIcon={<Check size={16}/>} onClick={() => void confirm()}>Thêm giao dịch</Button></DialogActions></Dialog></Box>;
}
