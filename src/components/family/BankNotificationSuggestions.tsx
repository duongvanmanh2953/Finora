import { useEffect, useState } from 'react';
import { Alert, Box, Button, Card, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { BellRing, Check, Smartphone } from 'lucide-react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { useFinance } from '../../store';
import { parseBankNotificationText } from '../../lib/banking/transactionMatchingEngine';
import { uid, money, dateLabel } from '../../lib/finance';
import type { BillSplit, PendingBankSuggestion, RecurringTransaction, Transaction } from '../../types';
import type { Account } from '../../types';
import { BANK_APP_REGISTRY } from '../../lib/banking/bankAppRegistry';
import { MuiCurrencyInput } from '../mui/MuiInputs';
import { App } from '@capacitor/app';

interface BankEvent { packageName: string; amount: number; direction: 'IN'|'OUT'; timestamp: number; notificationKey?: string; title?: string; text?: string }
interface BankNotificationPlugin { hasAccess(): Promise<{ enabled: boolean }>; openSettings(): Promise<void>; requestLocalAlerts(): Promise<void>; scheduleRecurringReminders(options: { schedules: RecurringTransaction[] }): Promise<void>; drainPending(): Promise<{ events: BankEvent[] }>; addListener(eventName: 'transaction', listener: (event: BankEvent) => void): Promise<PluginListenerHandle> }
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
  if (byAccountNumber.length === 1) return byAccountNumber[0];
  return candidates.length === 1 ? candidates[0] : undefined;
}

async function ingestBankEvent(event: BankEvent, userId: string, accounts: Account[]) {
  const fallback = `${event.direction === 'OUT' ? '-' : '+'}${Number(event.amount).toLocaleString('en-US')} VND`;
  const parsed = parseBankNotificationText(event.packageName, event.title || '', event.text || fallback, event.timestamp);
  if (!parsed || parsed.amount !== Number(event.amount)) return;
  const fingerprint = event.notificationKey
    ? `${parsed.packageName}:${event.notificationKey}:${parsed.amount}:${parsed.direction}:${parsed.timestamp}`
    : `${parsed.bankCode}:${parsed.amount}:${parsed.direction}:${parsed.referenceId || Math.floor(parsed.timestamp / 30000)}`;
  const existing = readInbox(userId);
  if (existing.some(item => item.fingerprint === fingerprint)) return;
  const matchedAccount = matchBankAccount(event, parsed.bankCode, accounts);
  const suggestion: PendingBankSuggestion = { id: uid(), fingerprint, packageName: parsed.packageName, bankCode: parsed.bankCode, amount: parsed.amount, direction: parsed.direction, timestamp: parsed.timestamp, description: parsed.description || parsed.recipientInfo || event.text, accountId: matchedAccount?.id, status: 'pending' };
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
    const drain = async () => { const result = await BankNotification.drainPending().catch(() => ({ events: [] })); if (active && userId) await Promise.all((result.events || []).map(event => ingestBankEvent(event, userId, accounts))); };
    void drain();
    void BankNotification.addListener('transaction', event => { if (userId) void ingestBankEvent(event, userId, accounts); }).then(handle => { listener = handle; });
    void App.addListener('appStateChange', ({ isActive }) => { if (isActive) void drain(); }).then(handle => { appListener = handle; });
    return () => { active = false; void listener?.remove(); void appListener?.remove(); };
  }, [native, userId, accounts]);
  return null;
}

export function BankNotificationSuggestions({ bills, onConfirmBillSettlement }: { bills?: BillSplit[]; onConfirmBillSettlement?: (bill: BillSplit) => Promise<boolean> }) {
  const data = useFinance(s => s.data)!;
  const update = useFinance(s => s.update);
  const userId = data.user.id;
  const [localSuggestions, setLocalSuggestions] = useState<PendingBankSuggestion[]>(() => readInbox(userId));
  const [enabled, setEnabled] = useState(false);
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
    void BankNotification.hasAccess().then(result => { if (active) setEnabled(result.enabled); });
    const handle = App.addListener('appStateChange', ({ isActive }) => { if (isActive) void BankNotification.hasAccess().then(result => setEnabled(result.enabled)); });
    return () => { active = false; void handle.then(item => item.remove()); };
  }, [native]);

  const confirm = async () => {
    if (!selected || !accountId || Number(transactionAmount) <= 0) return;
    const saved = await update(current => ({ ...current,
      transactions: [{ id: uid(), name: transactionName.trim() || `${selected.bankCode || 'Ngân hàng'} · Giao dịch đã xác nhận`, amount: Math.round(Number(transactionAmount)), type: selected.direction === 'OUT' ? 'expense' : 'income', categoryId: categoryId || undefined, accountId, date: new Date(selected.timestamp).toISOString().slice(0,10), method: 'bank_notification', note: `Xác nhận từ thông báo ${selected.bankCode || 'ngân hàng'}. Đối chiếu sao kê để tránh ghi trùng.`, status: 'completed' as const }, ...current.transactions],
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
    setTransactionName(prior?.name || item.description || `${item.bankCode || 'Ngân hàng'} · Giao dịch`);
    setTransactionAmount(String(item.amount));
    setCategoryId(prior?.categoryId || data.categories.find(c => c.type === type && !c.hidden)?.id || '');
    setPreviousMatch(candidate ? `Nội dung người chuyển có thể khớp giao dịch đã ghi: ${candidate.name}.` : prior ? `Gợi ý từ giao dịch trước: ${prior.name}${prior.note ? ` · ${prior.note}` : ''}` : null);
  };
  const dismiss = (item: PendingBankSuggestion) => { const next = localSuggestions.map(s => s.id === item.id ? { ...s, status: 'dismissed' as const } : s); writeInbox(userId, next); setLocalSuggestions(next); };
  const pending = localSuggestions.filter(item => item.status === 'pending');
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const matchedSettlement = (item: PendingBankSuggestion) => {
    if (!item.description) return undefined;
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
  const confirmSettlement = async (item: PendingBankSuggestion) => {
    const match = matchedSettlement(item);
    if (!match) return;
    const transactionId = uid();
    const transaction: Transaction = {
      id: transactionId,
      name: `${item.direction === 'OUT' ? 'Trả phần chia bill' : 'Thu tiền chia bill'} · ${match.bill.name}`,
      amount: match.remaining,
      type: item.direction === 'OUT' ? 'expense' : 'income',
      accountId: item.accountId || data.accounts[0]?.id || '',
      date: new Date(item.timestamp).toISOString().slice(0, 10),
      method: 'bank_notification',
      note: `Người dùng xác nhận khớp thông báo ${item.bankCode || 'ngân hàng'} với bill ${match.bill.name}.`,
      status: 'completed'
    };
    if (!transaction.accountId) return;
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
  return <Box sx={{ mb: 2 }}><Card variant="outlined" sx={{ p: 2 }}><Stack direction="row" sx={{ justifyContent:'space-between', gap:1, flexWrap:'wrap', alignItems:'center' }}><Box><Typography sx={{ fontWeight:700, display:'flex', alignItems:'center', gap:.8 }}><BellRing size={17}/> Gợi ý giao dịch từ ngân hàng</Typography><Typography variant="caption" color="text.secondary">Chỉ Android có thể đọc thông báo ngân hàng sau khi bạn bật quyền hệ thống. Gợi ý giữ trên thiết bị, không tải lên; giao dịch chỉ lưu sau khi bạn xác nhận.</Typography></Box>{native ? <Stack direction="row" spacing={1} sx={{ flexWrap:'wrap' }}><Button size="small" variant="outlined" onClick={() => void BankNotification.requestLocalAlerts()}>Bật thông báo cục bộ</Button><Button size="small" startIcon={<Smartphone size={16}/>} variant="outlined" onClick={() => void BankNotification.openSettings()}>{enabled ? 'Quản lý quyền đọc' : 'Bật quyền đọc'}</Button></Stack> : <Chip size="small" label="Không đọc được thông báo ngân hàng trên web / iOS" />}</Stack>
    {native && <Alert severity={enabled ? 'success' : 'info'} sx={{ mt: 1.5 }}>{enabled ? 'Quyền đọc thông báo đang bật. Finora chỉ lọc ứng dụng ngân hàng được hỗ trợ.' : 'Chưa bật quyền. Bạn có thể bật hoặc thu hồi quyền trong cài đặt Android.'} iOS và trình duyệt không thể đọc thông báo từ ứng dụng ngân hàng khác.</Alert>}
    {pending.length > 0 && <Stack spacing={1} sx={{ mt: 1.5 }}>{pending.map(item => { const settlement = matchedSettlement(item); const matchedAccount = data.accounts.find(account => account.id === item.accountId); return <Box key={item.id} sx={{ borderTop:'1px solid', borderColor:'divider', pt:1 }}><Stack direction="row" sx={{ display:'flex', justifyContent:'space-between', alignItems:'center', gap:1, flexWrap:'wrap' }}><Box><Typography variant="body2">{item.direction === 'OUT' ? 'Tiền ra' : 'Tiền vào'} · {money(item.amount)}₫ · {item.bankCode || 'Ngân hàng'}{matchedAccount ? ` · ${matchedAccount.name}` : ''}</Typography><Typography variant="caption" color="text.secondary">{new Date(item.timestamp).toLocaleString('vi-VN')}{item.description ? ` · ${item.description}` : ''}</Typography></Box><Stack direction="row" spacing={1}><Button size="small" onClick={() => void dismiss(item)}>Bỏ qua</Button><Button size="small" variant="contained" onClick={() => startReview(item)}>Kiểm tra & ghi sổ</Button></Stack></Stack>{settlement && <Alert severity="info" sx={{ mt:1 }} action={<Button color="inherit" size="small" onClick={() => void confirmSettlement(item)}>Xác nhận đã trả</Button>}>Có thể bạn đã thanh toán phần bill “{settlement.bill.name}” của {settlement.share.person} ({money(settlement.remaining)}₫). Nội dung và số tiền khớp; hãy xác nhận để cập nhật lịch sử.</Alert>}</Box>; })}</Stack>}
  </Card><Dialog open={!!selected} onClose={() => { setSelected(null); setPossibleExisting(null); }} fullWidth maxWidth="xs"><DialogTitle>Kiểm tra giao dịch</DialogTitle><DialogContent><Typography sx={{ mb:1 }}>Thông báo ngân hàng gợi ý {selected?.direction === 'OUT' ? 'chi tiêu' : 'thu nhập'}. Sửa thông tin trước khi lưu; hãy kiểm tra giao dịch chưa được ghi nhận ở nơi khác.</Typography>{previousMatch && <Alert severity={possibleExisting ? 'warning' : 'info'} sx={{ mb:1 }} action={possibleExisting ? <Button color="inherit" size="small" onClick={() => void confirmExisting()}>Đã ghi nhận</Button> : undefined}>{previousMatch}{possibleExisting ? ` · ${money(possibleExisting.amount)}₫ ngày ${dateLabel(possibleExisting.date)}. Đối chiếu vào giao dịch này để tránh ghi trùng.` : ''}</Alert>}<Stack spacing={1.25}><TextField label="Tên giao dịch" value={transactionName} onChange={e => setTransactionName(e.target.value)} /><MuiCurrencyInput label="Số tiền (₫)" value={transactionAmount} onChange={setTransactionAmount} /><TextField select fullWidth label="Danh mục" value={categoryId} onChange={e => setCategoryId(e.target.value)}><MenuItem value="">Chưa phân loại</MenuItem>{data.categories.filter(c => c.type === (selected?.direction === 'OUT' ? 'expense' : 'income') && !c.hidden).map(c => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}</TextField><TextField select fullWidth label="Tài khoản" value={accountId} onChange={e => setAccountId(e.target.value)}>{data.accounts.map(a => <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>)}</TextField></Stack></DialogContent><DialogActions><Button onClick={() => { setSelected(null); setPossibleExisting(null); }}>Hủy</Button><Button variant="contained" startIcon={<Check size={16}/>} onClick={() => void confirm()}>Thêm giao dịch</Button></DialogActions></Dialog></Box>;
}
