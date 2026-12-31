import { PrivateAmount } from '../../components/common/PrivateAmount';
import { MoneyComparison } from '../../components/common/MoneyComparison';
import { ResponsiveFilterPanel } from '../../components/ui/ResponsiveFilterPanel';
import { MobileDisclosure } from '../../components/ui/MobileDisclosure';
import { InteractiveDonut } from '../../components/charts/InteractiveDonut';
import { recordFundPeriod } from '../../lib/fundSchedule';
import { ContributionLedger } from './ContributionLedger';
import { ResponsiveTabs } from '../../components/ui/ResponsiveTabs';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Autocomplete, Box, Button, Card, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, ListItemIcon, ListItemText, Menu, MenuItem, Stack, Tab, TextField, Typography } from '@mui/material';
import { Users, ReceiptText, Check, Camera, QrCode, Copy, Share2, MoreVertical, Eye, Pencil, Trash2 } from 'lucide-react';
import { PageHead, Progress } from '../../components/ui';
import { ModalFormField, ModalFormGrid } from '../../components/ui/ModalFormGrid';
import { MuiCurrencyInput, MuiDatePicker } from '../../components/mui/MuiInputs';
import { useFinance } from '../../store';
import { money, uid, todayKey } from '../../lib/finance';
import type { BillSplit, SharedFund, Transaction } from '../../types';
import type { FamilyWorkspace } from '../../types/familyWorkspace';
import { acknowledgeBillShare as acknowledgeBillShareApi, acceptFundContribution, acceptPendingFamilyInvite, createFamilyWorkspace, inviteEmailToFamilyWorkspace, joinFamilyWorkspace, listFamilyWorkspaces, listPendingFamilyInvites, suggestFamilyUsers, transferFamilyWorkspaceOwnership, updateFamilyWorkspace } from '../../services/familyWorkspaceService';
import { ApiError } from '../../services/authenticatedApi';
import { CameraVietQrReceiptScanner, type CameraScanResult } from '../../components/camera/CameraVietQrReceiptScanner';
import { BankNotificationSuggestions } from '../../components/family/BankNotificationSuggestions';
import { processReceiptFile, readImageAsDataUrl, validateReceiptFile } from '../../lib/receiptScanner';
import { useLocation, useNavigate } from 'react-router-dom';
import { generateVietQrDeepLink } from '../../lib/vietQrScanner';
import { navigateToAuth } from '../../lib/domainRouting';
import { BANK_APP_REGISTRY } from '../../lib/banking/bankAppRegistry';
import { formatDate } from '../../utils/formatDate';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip as ChartTooltip, XAxis, YAxis } from 'recharts';

const blankFund = () => ({ name: '', purpose: 'household' as SharedFund['purpose'], purposeLabel: '', memberNames: 'Bạn, Người thân', amount: '0', dueDate: todayKey(), accountId: '', frequency: 'monthly' as 'weekly'|'monthly'|'once' });

export default function FamilyFinance() {
  const location = useLocation();
  const navigate = useNavigate();
  const data = useFinance(s => s.data)!;
  const update = useFinance(s => s.update);
  const reloadFinance = useFinance(s => s.load);
  const notify = useFinance(s => s.notify);
  const funds = data.sharedFunds || [];
  const localBills = data.billSplits || [];
  const [workspaces, setWorkspaces] = useState<FamilyWorkspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState('');
  const [workspaceSyncError, setWorkspaceSyncError] = useState('');
  const [workspaceName, setWorkspaceName] = useState('Quỹ gia đình');
  const [joinCode, setJoinCode] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [pendingInvites, setPendingInvites] = useState<Array<{id:string;workspaceName:string;role:'editor'|'viewer';expiresAt:number}>>([]);
  const [inviteRole, setInviteRole] = useState<'editor'|'viewer'>('editor');
  const fundRoute = location.pathname.match(/^\/family\/funds\/([^/]+)$/);
  const routeFundId = fundRoute ? decodeURIComponent(fundRoute[1]) : '';
  const activeWorkspace = routeFundId ? workspaces.find(w => w.sharedFunds.some(f => f.id === routeFundId)) : workspaces.find(workspace => workspace.id === activeWorkspaceId);
  const bills = activeWorkspace?.billSplits || localBills;
  const visibleFunds = activeWorkspace?.sharedFunds || funds;
  const canEditWorkspace = !activeWorkspace || activeWorkspace.members.find(member => member.userId === data.user.id)?.role !== 'viewer';
  const isWorkspaceOwner = !activeWorkspace || activeWorkspace.ownerUserId === data.user.id;
  const [fundOpen, setFundOpen] = useState(false);
  const [editingFundId, setEditingFundId] = useState<string | null>(null);
  const [deleteFundTarget, setDeleteFundTarget] = useState<SharedFund | null>(null);
  const [fundActionMenu, setFundActionMenu] = useState<{ anchor: HTMLElement; fund: SharedFund } | null>(null);
  const detailFund = visibleFunds.find(f => f.id === routeFundId);
  const [selectedContributor, setSelectedContributor] = useState<string | null>(null);
  const [fundDetailRange, setFundDetailRange] = useState(90);
  const [fundSearch, setFundSearch] = useState('');
  const [fundFromDate, setFundFromDate] = useState('');
  const [fundToDate, setFundToDate] = useState('');
  const [handoffUserId, setHandoffUserId] = useState('');
  const [billOpen, setBillOpen] = useState(false);
  const [editingBillId, setEditingBillId] = useState<string | null>(null);
  const [deleteBillTarget, setDeleteBillTarget] = useState<BillSplit | null>(null);
  const [detailBill, setDetailBill] = useState<BillSplit | null>(null);
  const [billPeople, setBillPeople] = useState<string[]>([]);
  const [peopleQuery, setPeopleQuery] = useState('');
  const [debouncedPeopleQuery, setDebouncedPeopleQuery] = useState('');
  const [accountSuggestions, setAccountSuggestions] = useState<Array<{id:string;name:string;email:string}>>([]);
  const [billAllocations, setBillAllocations] = useState<Record<string, string>>({});
  const [billStep, setBillStep] = useState(0);
  const [historyTab, setHistoryTab] = useState<'active' | 'history'>('active');
  const [billTab, setBillTab] = useState<'reminders' | 'paidByMe' | 'completed'>('reminders');
  const section: 'funds' | 'bills' = location.pathname.endsWith('/bills') ? 'bills' : 'funds';
  const isFundDetailRoute = /^\/family\/funds\/[^/]+$/.test(location.pathname);
  const [scanningBill, setScanningBill] = useState(false);
  const [cameraScanOpen, setCameraScanOpen] = useState(false);
  const [ocrConfidence, setOcrConfidence] = useState<number | null>(null);
  const [settleTarget, setSettleTarget] = useState<{ bill: BillSplit; shareId: string; person: string; amountLeft: number } | null>(null);
  const [settlementAmount, setSettlementAmount] = useState('');
  const [qrTarget, setQrTarget] = useState<{ bill: BillSplit; person: string; amount: number } | null>(null);
  const [qrImageError, setQrImageError] = useState(false);
  const [settlementAccountId, setSettlementAccountId] = useState(data.accounts[0]?.id || '');
  const [acceptTarget, setAcceptTarget] = useState<{ kind: 'fund'; fund: SharedFund; contributionId: string; name: string; amount: number } | null>(null);
  const [acceptAccountId, setAcceptAccountId] = useState(data.accounts[0]?.id || '');
  const [fundForm, setFundForm] = useState(blankFund());
  const [billForm, setBillForm] = useState({ name: '', merchant: '', total: '0', date: todayKey(), paidBy: data.user.name || 'Bạn', accountId: data.accounts[0]?.id || '', receiveAccountId: data.accounts.find(account => account.accountNumber)?.id || '', people: '', fundId: '', splitMode: 'equal' as 'equal'|'custom', sharesText: '', receiptUrl: '' });
  const receiptRef = useRef<HTMLInputElement>(null);
  const knownBillIds = useRef<Set<string> | null>(null);
  const knownWorkspaceVersions = useRef<Map<string, number> | null>(null);
  const accountName = (id: string) => data.accounts.find(a => a.id === id)?.name || (activeWorkspace ? 'Tài khoản cá nhân của thành viên' : 'Tài khoản đã xóa');
  const getPaymentDetails = (bill: BillSplit) => (bill.paymentAccount?.accountNumber ? bill.paymentAccount : undefined) || (() => {
    const account = data.accounts.find(item => item.id === (bill.paymentAccountId || bill.accountId));
    return account?.accountNumber ? { bankCode: account.bankCode, bankBin: account.bankBin, accountNumber: account.accountNumber, accountHolderName: account.accountHolderName } : undefined;
  })();
  const getPaymentQr = (bill: BillSplit, person: string, amount: number) => {
    const account = getPaymentDetails(bill);
    if (!account?.accountNumber) return undefined;
    const bankCode = (account.bankCode || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const bank = BANK_APP_REGISTRY.find(item => [item.id, item.shortName, item.name].some(value => value.toLowerCase().replace(/[^a-z0-9]/g, '') === bankCode) || item.bin === account.bankBin);
    const bankIdentifier = account.bankBin?.length === 6 ? account.bankBin : bank?.bin;
    return bankIdentifier ? generateVietQrDeepLink(bankIdentifier, account.accountNumber, amount, `Tra bill ${bill.name} ${person}`).replace('-compact2.png', '-qr_only.png') : undefined;
  };
  const copyBillPayment = async () => {
    if (!qrTarget) return;
    const account = getPaymentDetails(qrTarget.bill);
    const qr = getPaymentQr(qrTarget.bill, qrTarget.person, qrTarget.amount);
    if (!account || !qr) return;
    const details = `Thanh toán bill ${qrTarget.bill.name}\nNgân hàng: ${account.bankCode || account.bankBin}\nSố tài khoản: ${account.accountNumber}\nChủ tài khoản: ${account.accountHolderName || qrTarget.bill.paidBy}\nSố tiền: ${qrTarget.amount.toLocaleString('vi-VN')}\nNội dung: Tra bill ${qrTarget.bill.name} ${qrTarget.person}\nMã VietQR: ${qr}`;
    try { await navigator.clipboard.writeText(details); notify('Đã sao chép thông tin và liên kết VietQR để gửi.'); }
    catch { notify({ message: 'Không thể sao chép tự động. Hãy mở mã VietQR rồi chụp hoặc chia sẻ ảnh.', severity: 'warning' }); }
  };
  const shareBillQr = async () => {
    if (!qrTarget) return;
    const url = getPaymentQr(qrTarget.bill, qrTarget.person, qrTarget.amount);
    if (!url) return;
    const title = `QR trả bill ${qrTarget.bill.name}`;
    const text = `${qrTarget.person} chuyển ${money(qrTarget.amount)} cho ${qrTarget.bill.paidBy}.`;
    try {
      if (navigator.share && navigator.canShare) {
        const response = await fetch(url);
        if (!response.ok) throw new Error('QR image unavailable');
        const file = new File([await response.blob()], `vietqr-${qrTarget.bill.id}-${qrTarget.person}.png`, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) await navigator.share({ title, text, files: [file] });
        else await navigator.share({ title, text, url });
      } else if (navigator.share) await navigator.share({ title, text, url });
      else await copyBillPayment();
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      await copyBillPayment();
    }
  };
  const openBillQr = (bill: BillSplit, person: string, amount: number) => { setQrImageError(false); setQrTarget({ bill, person, amount }); };
  const balances = useMemo(() => bills.flatMap(b => b.shares).filter(s => s.status !== 'paid').reduce((sum, s) => sum + Math.max(0, s.amount - s.paidAmount), 0), [bills]);
  const activeFunds = visibleFunds.filter(fund => fund.active);
  const historyFunds = visibleFunds.filter(fund => !fund.active || fund.contributions.some(contribution => Boolean(contribution.paidAt)) || fund.expenses.length > 0);
  const activeBills = bills.filter(bill => bill.shares.some(share => share.status !== 'paid'));
  const billsPaidByMe = bills.filter(bill => bill.paidBy.trim().toLocaleLowerCase() === (data.user.name || '').trim().toLocaleLowerCase());
  const historyBills = bills.filter(bill => bill.shares.length > 0 && bill.shares.every(share => share.status === 'paid'));
  const shownFunds = historyTab === 'active' ? activeFunds : historyFunds;
  const filteredShownFunds = shownFunds.filter(fund => {
    const query = fundSearch.trim().toLocaleLowerCase();
    const matchesName = !query || fund.name.toLocaleLowerCase().includes(query) || fund.memberNames.some(name => name.toLocaleLowerCase().includes(query));
    const dates = fund.contributions.map(item => item.paidAt || item.dueDate).filter(Boolean);
    const matchesDate = !fundFromDate && !fundToDate || dates.some(date => (!fundFromDate || date >= fundFromDate) && (!fundToDate || date <= fundToDate));
    return matchesName && matchesDate;
  });
  const shownBills = billTab === 'reminders' ? activeBills : billTab === 'paidByMe' ? billsPaidByMe : historyBills;
  useEffect(() => { const timer = window.setTimeout(() => setDebouncedPeopleQuery(peopleQuery.trim().toLowerCase()), 300); return () => window.clearTimeout(timer); }, [peopleQuery]);
  useEffect(() => { if (debouncedPeopleQuery.length < 3 || !debouncedPeopleQuery.includes('@')) { setAccountSuggestions([]); return; } let active = true; void suggestFamilyUsers(debouncedPeopleQuery).then(items => { if (active) setAccountSuggestions(items.map(item => ({...item}))); }).catch(() => { if (active) setAccountSuggestions([]); }); return () => { active = false; }; }, [debouncedPeopleQuery]);
  const participantOptions = useMemo(() => { const names = [data.user.name || 'Bạn', ...(activeWorkspace?.members.map(member => member.name) || []), ...bills.flatMap(bill => bill.shares.map(share => share.email ? `${share.person} <${share.email}>` : share.person))]; return [...new Set(names.filter(Boolean))]; }, [data.user.name, activeWorkspace, bills]);
  const participantSuggestions = [...new Set([...(debouncedPeopleQuery ? participantOptions.filter(person => person.toLowerCase().includes(debouncedPeopleQuery)) : participantOptions), ...accountSuggestions.map(item => `${item.name} <${item.email}>`)])].slice(0, 6);
  const allocatedTotal = billPeople.reduce((sum, person) => sum + Number(billAllocations[person] || 0), 0);
  const remainingTotal = Math.round(Number(billForm.total)) - allocatedTotal;

  const sharedAuthMessage = 'Đăng nhập lại để đồng bộ sổ chung.';
  useEffect(() => { const refresh = () => { if (document.visibilityState !== 'visible') return; void listFamilyWorkspaces().then(items => { setWorkspaceSyncError(''); const versions = new Map(items.map(workspace => [workspace.id, workspace.version])); if (knownWorkspaceVersions.current) { const hasRemoteChange = items.some(workspace => workspace.ownerUserId === data.user.id && (knownWorkspaceVersions.current?.get(workspace.id) || 0) < workspace.version); if (hasRemoteChange) void reloadFinance(); } knownWorkspaceVersions.current = versions; const newMine = items.flatMap(workspace => workspace.billSplits.flatMap(bill => bill.shares.filter(share => share.email?.toLowerCase() === data.user.email?.toLowerCase() && share.status !== 'paid').map(share => ({workspace, bill, share})))); const currentIds = new Set(items.flatMap(workspace => workspace.billSplits.map(bill => bill.id))); if (knownBillIds.current) { for (const item of newMine) if (!knownBillIds.current.has(item.bill.id)) notify(`Bạn được chia ${money(item.share.amount)} trong bill “${item.bill.name}” ở sổ ${item.workspace.name}.`); } knownBillIds.current = currentIds; setWorkspaces(items); setActiveWorkspaceId(current => current || items[0]?.id || ''); }).catch(error => { if (error instanceof ApiError && error.status === 401) setWorkspaceSyncError(sharedAuthMessage); }); void listPendingFamilyInvites().then(setPendingInvites).catch(error => { if (error instanceof ApiError && error.status === 401) setWorkspaceSyncError(sharedAuthMessage); }); }; refresh(); const timer = window.setInterval(refresh, 15000); return () => window.clearInterval(timer); }, [data.user.email, data.user.id, notify, reloadFinance]);

  const saveFamilyData = async (nextFunds: SharedFund[], nextBills: BillSplit[], message: string): Promise<boolean> => {
    if (activeWorkspace) {
      try {
        const saved = await updateFamilyWorkspace(activeWorkspace, nextFunds, nextBills);
        setWorkspaces(current => current.map(item => item.id === saved.id ? saved : item));
        notify(message);
        return true;
      } catch (error) {
        const refreshed = await listFamilyWorkspaces().catch(() => workspaces);
        setWorkspaces(refreshed);
        notify({ message: error instanceof Error ? error.message : 'Không thể đồng bộ sổ chung.', severity: 'error' });
        return false;
      }
    }
    return await update(d => ({ ...d, sharedFunds: nextFunds, billSplits: nextBills }), message);
  };

  const saveFund = async () => {
    const amount = Math.round(Number(fundForm.amount));
    const parsedMembers = fundForm.memberNames.split(',').map(raw => { const value = raw.trim(); const match = value.match(/^(.*?)\s*<([^<>]+)>$/); const email = match?.[2]?.trim().toLowerCase() || (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? value.toLowerCase() : undefined); return { name: (match?.[1] || (email ? email.split('@')[0] : value)).trim(), email }; }).filter(member => member.name);
    const members = [...new Set(parsedMembers.map(member => member.name))];
    const previous = visibleFunds.find(item => item.id === editingFundId);
    const invitedEmails = [...new Set(parsedMembers.filter(member=>!previous?.contributions.some(c=>c.memberEmail === member.email)).map(member => member.email).filter((email): email is string => Boolean(email)))];
    if (invitedEmails.length && !activeWorkspace) { notify({message:'Hãy tạo hoặc chọn sổ chung trước khi mời email vào quỹ.',severity:'warning'}); return; }
    if (!fundForm.name.trim() || amount <= 0 || members.length === 0 || !fundForm.accountId) { notify({ message: 'Hãy nhập tên quỹ, số tiền góp và tài khoản nguồn.', severity: 'warning' }); return; }
    if (invitedEmails.length) {
      try { for (const email of invitedEmails) await inviteEmailToFamilyWorkspace(activeWorkspace!.id, email, 'editor'); }
      catch (error) { notify({message:error instanceof Error ? error.message : 'Không gửi được lời mời email.',severity:'error'}); return; }
    }
    const retained = previous?.contributions.filter(c => members.includes(c.memberName) || c.paidAt || c.transactionId) || [];
    const additions = parsedMembers.filter(member => !previous?.memberNames.includes(member.name));
    const contributions: SharedFund['contributions'] = [...retained, ...additions.map(({name:memberName,email}) => ({
      id:uid(), memberName, ...(email ? {memberEmail:email, approvalStatus:'pending' as const} : {}),
      amount, dueDate:fundForm.dueDate, frequency:fundForm.frequency, accountId:fundForm.accountId, fundAccountId:fundForm.accountId
    }))];
    const receiver = data.accounts.find(a => a.id === fundForm.accountId);
    const paymentAccount = receiver?.accountNumber ? { bankCode:receiver.bankCode, bankBin:receiver.bankBin, accountNumber:receiver.accountNumber, accountHolderName:receiver.accountHolderName } : undefined;
    const fund: SharedFund = { ...previous, paymentAccountId: fundForm.accountId, paymentAccount, id: editingFundId || uid(), name: fundForm.name.trim(), purpose: fundForm.purpose, purposeLabel: fundForm.purpose === 'custom' ? fundForm.purposeLabel.trim() : undefined, currency: 'VND', memberNames: members, createdAt: previous?.createdAt || todayKey(), active: previous?.active ?? true, contributions: contributions.map(c => c.paidAt ? c : {...c,fundAccountId:fundForm.accountId}), expenses: previous?.expenses || [] };
    const nextFunds = editingFundId ? visibleFunds.map(item => item.id === editingFundId ? fund : item) : [...visibleFunds, fund];
    if (!await saveFamilyData(nextFunds, bills, editingFundId ? 'Đã cập nhật quỹ.' : 'Đã tạo quỹ góp hàng tháng.')) return;
    setFundOpen(false); setFundForm(blankFund());
    setEditingFundId(null);
  };

  const openEditFund = (fund: SharedFund) => { const contribution = fund.contributions.find(c=>!c.paidAt) || fund.contributions[0]; setEditingFundId(fund.id); setFundForm({ name: fund.name, purpose: fund.purpose, purposeLabel: fund.purposeLabel || '', memberNames: fund.memberNames.join(', '), amount: String(contribution?.amount || 0), dueDate: contribution?.dueDate || todayKey(), accountId: fund.paymentAccountId || contribution?.fundAccountId || contribution?.accountId || data.accounts[0]?.id || '', frequency: contribution?.frequency || 'monthly' }); setFundOpen(true); };
  const transferFundOwnership = async () => {
    if (!activeWorkspace || !handoffUserId) return;
    try {
      const saved = await transferFamilyWorkspaceOwnership(activeWorkspace.id, handoffUserId);
      setWorkspaces(current => current.map(item => item.id === saved.id ? saved : item));
      setHandoffUserId('');
      notify('Đã bàn giao quyền chủ quỹ.');
    } catch (error) { notify({ message: error instanceof Error ? error.message : 'Không thể bàn giao quyền chủ quỹ.', severity: 'error' }); }
  };
  const deleteFund = async () => { if (!deleteFundTarget) return; const nextFunds = visibleFunds.filter(fund => fund.id !== deleteFundTarget.id); const nextBills = bills.map(bill => bill.fundId === deleteFundTarget.id ? { ...bill, fundId: undefined } : bill); if (await saveFamilyData(nextFunds, nextBills, 'Đã xóa quỹ. Bill liên quan vẫn được giữ lại.')) setDeleteFundTarget(null); };

  const approveFundUse = async (fund: SharedFund, contributionId: string) => {
    const contribution = fund.contributions.find(item => item.id === contributionId);
    if (!contribution) return;
    setAcceptTarget({ kind: 'fund', fund, contributionId, name: fund.name, amount: contribution.amount });
    setAcceptAccountId(data.accounts[0]?.id || '');
  };

  const acknowledgeBillShare = async (bill: BillSplit, shareId: string) => {
    const share = bill.shares.find(item => item.id === shareId);
    if (!share || share.status === 'paid' || share.status === 'accepted') return;
    if (activeWorkspace) {
      try {
        const saved = await acknowledgeBillShareApi(activeWorkspace.id, bill.id, shareId);
        setWorkspaces(current => current.map(item => item.id === saved.id ? saved : item));
        setBillTab('reminders');
        notify('Đã đồng ý khoản nợ. Bill vẫn nằm trong Nhắc nợ; dùng QR của chủ bill để thanh toán.');
      } catch (error) { notify({ message: error instanceof Error ? error.message : 'Không thể xác nhận khoản nợ.', severity: 'error' }); }
      return;
    }
    const updated = { ...bill, shares: bill.shares.map(item => item.id === shareId ? { ...item, status: 'accepted' as const, acceptedAt: todayKey() } : item) };
    if (await saveFamilyData(visibleFunds, bills.map(item => item.id === bill.id ? updated : item), 'Đã đồng ý khoản nợ. Bill vẫn nằm trong Nhắc nợ để bạn thanh toán bằng QR.')) setBillTab('reminders');
  };

  const acceptAndRecord = async () => {
    if (!acceptTarget || !acceptAccountId || acceptTarget.amount <= 0) return;
    const transactionId = uid();
    const transaction: Transaction = {
      id: transactionId,
      name: `Góp quỹ · ${acceptTarget.name}`,
      amount: acceptTarget.amount,
      type: 'expense',
      categoryId: data.categories.find(category => /tiết kiệm|quỹ|ăn uống|hóa đơn|khác/i.test(category.name))?.id,
      accountId: acceptAccountId,
      date: todayKey(),
      method: 'shared_finance_acceptance',
      note: `Đã chấp thuận và góp vào quỹ ${acceptTarget.name}.`,
      status: 'completed'
    };
    const savedLocally = await update(current => ({ ...current, transactions: [transaction, ...(current.transactions || [])] }), '');
    if (!savedLocally) return;
    if (!activeWorkspace) { await update(current => ({ ...current, transactions: current.transactions.filter(item => item.id !== transactionId) }), 'Đã hoàn tác khoản chi vì sổ chung không còn được chọn.'); notify({message:'Chọn lại sổ chung để chấp thuận yêu cầu.',severity:'warning'}); return; }
    try {
      const saved = await acceptFundContribution(activeWorkspace.id, acceptTarget.fund.id, acceptTarget.contributionId, acceptAccountId, transactionId);
      setWorkspaces(current => current.map(item => item.id === saved.id ? saved : item));
      setAcceptTarget(null);
      notify(`Đã ghi chi ${money(acceptTarget.amount)} vào tài khoản và góp vào quỹ chung.`);
    } catch (error) {
      await update(current => ({ ...current, transactions: current.transactions.filter(item => item.id !== transactionId) }), 'Đã hoàn tác khoản chi vì chưa chấp thuận được yêu cầu.');
      notify({message:error instanceof Error ? error.message : 'Không thể chấp thuận yêu cầu.',severity:'error'});
    }
  };

  const markContribution = async (fund: SharedFund, contributionId: string) => {
    const nextFunds = visibleFunds.map(f => {
      if (f.id !== fund.id) return f;
      const current = f.contributions.find(c => c.id === contributionId);
      if (!current || current.paidAt) return f;
      return { ...f, contributions: recordFundPeriod(f.contributions, {...current, paidAt:todayKey()}) };
    });
    await saveFamilyData(nextFunds, bills, 'Đã ghi nhận kỳ góp và tạo kỳ tháng sau. Hãy ghi giao dịch thực tế riêng nếu tiền đã chuyển.');
  };

  const saveBill = async () => {
    const total = Math.round(Number(billForm.total));
    let allocations: Array<{ person: string; amount: number; email?: string }>;
    if (billPeople.length >= 2) {
      const equalAmount = Math.floor(total / billPeople.length);
      let remainder = total - equalAmount * billPeople.length;
      allocations = billPeople.map(personRaw => {
        const match = personRaw.match(/^(.*?)\s*<([^<>]+)>$/);
        const amount = billForm.splitMode === 'custom' ? Math.round(Number(billAllocations[personRaw] || 0)) : equalAmount + (remainder-- > 0 ? 1 : 0);
        return { person: (match?.[1] || personRaw).trim(), email: match?.[2]?.trim().toLowerCase(), amount };
      }).filter(item => item.amount > 0);
      if (allocations.reduce((sum, item) => sum + item.amount, 0) !== total) { notify({ message: `Còn thiếu hoặc dư ${money(total - allocations.reduce((sum, item) => sum + item.amount, 0))}. Hãy cân bằng tổng phần chia.`, severity: 'warning' }); return; }
    } else if (billForm.splitMode === 'custom') {
      allocations = billForm.sharesText.split(',').map(part => { const [personRaw, raw] = part.split(':'); const person = (personRaw || '').trim(); const match = person.match(/^(.*?)\s*<([^<>]+)>$/); return { person: (match?.[1] || person).trim(), email: match?.[2]?.trim().toLowerCase(), amount: Number((raw || '').replace(/[^0-9]/g, '')) }; }).filter(item => item.person && item.amount > 0);
      if (allocations.reduce((sum, item) => sum + item.amount, 0) !== total) { notify({ message: 'Tổng phần chia phải bằng đúng tổng bill.', severity: 'warning' }); return; }
    } else {
      const people = [...new Set(billForm.people.split(',').map(raw => { const value = raw.trim(); const match = value.match(/^(.*?)\s*<([^<>]+)>$/); return { person: (match?.[1] || value).trim(), email: match?.[2]?.trim().toLowerCase() }; }).filter(item => item.person) )];
      if (people.length < 2) { notify({ message: 'Nhập ít nhất hai người tham gia.', severity: 'warning' }); return; }
      const per = Math.floor(total / people.length); let remainder = total - per * people.length;
      allocations = people.map(({person,email}) => ({ person, email, amount: per + (remainder-- > 0 ? 1 : 0) }));
    }
    if (!billForm.name.trim() || total <= 0 || !billForm.accountId || allocations.length < 2) { notify({ message: 'Nhập mô tả, tổng tiền, tài khoản và ít nhất hai phần chia hợp lệ.', severity: 'warning' }); return; }
    const oldBill = bills.find(bill => bill.id === editingBillId);
    if (!oldBill && !allocations.some(item => item.person.trim().toLocaleLowerCase() === (billForm.paidBy.trim() || data.user.name).trim().toLocaleLowerCase())) { notify({ message: 'Danh sách chia phải có phần của người đã trả bill.', severity: 'warning' }); return; }
    const payoutAccount = data.accounts.find(account => account.id === billForm.receiveAccountId && account.accountNumber);
    const split: BillSplit = { id: editingBillId || uid(), name: billForm.name.trim(), merchant: billForm.merchant.trim() || undefined, total, date: billForm.date, paidBy: billForm.paidBy.trim() || data.user.name, accountId: billForm.accountId, paymentAccountId: payoutAccount?.id || oldBill?.paymentAccountId, paymentAccount: payoutAccount?.accountNumber ? { bankCode: payoutAccount.bankCode, bankBin: payoutAccount.bankBin, accountNumber: payoutAccount.accountNumber, accountHolderName: payoutAccount.accountHolderName } : oldBill?.paymentAccount, fundId: billForm.fundId || undefined, receiptUrl: billForm.receiptUrl || undefined, shares: allocations.map(({ person, amount, email }) => { const oldShare = oldBill?.shares.find(share => (email && share.email?.toLowerCase() === email.toLowerCase()) || share.person.trim().toLocaleLowerCase() === person.trim().toLocaleLowerCase()); const paidAmount = oldShare?.paidAmount ?? (person === (billForm.paidBy.trim() || data.user.name) ? amount : 0); return { id: oldShare?.id || uid(), person, email, amount, paidAmount: Math.min(amount, paidAmount), status: paidAmount >= amount ? 'paid' : paidAmount > 0 ? 'partial' : 'owed' }; }) };
    const nextFunds = visibleFunds.map(f => ({ ...f, expenses: f.expenses.filter(expense => expense.id !== split.id) })).map(f => f.id !== split.fundId ? f : { ...f, expenses: [{ id: split.id, name: split.name, amount: split.total, date: split.date, paidBy: split.paidBy, accountId: split.accountId }, ...f.expenses] });
    const nextBills = editingBillId ? bills.map(bill => bill.id === editingBillId ? split : bill) : [split, ...bills];
    if (!await saveFamilyData(nextFunds, nextBills, editingBillId ? 'Đã cập nhật bill.' : 'Đã lưu bill và các khoản cần thu hồi. Bill này chỉ theo dõi đối soát, chưa tạo giao dịch chi.')) return;
    setBillOpen(false); setBillForm({ name: '', merchant: '', total: '0', date: todayKey(), paidBy: data.user.name || 'Bạn', accountId: data.accounts[0]?.id || '', receiveAccountId: data.accounts.find(account => account.accountNumber)?.id || '', people: '', fundId: '', splitMode: 'equal', sharesText: '', receiptUrl: '' });
    setBillPeople([]); setBillAllocations({}); setEditingBillId(null);
  };

  const openEditBill = (bill: BillSplit) => { setEditingBillId(bill.id); setBillStep(0); setBillPeople(bill.shares.map(share => share.email ? `${share.person} <${share.email}>` : share.person)); setBillAllocations(Object.fromEntries(bill.shares.map(share => [share.email ? `${share.person} <${share.email}>` : share.person, String(share.amount)]))); setBillForm({ name: bill.name, merchant: bill.merchant || '', total: String(bill.total), date: bill.date, paidBy: bill.paidBy, accountId: bill.accountId, receiveAccountId: bill.paymentAccountId || bill.accountId, people: '', fundId: bill.fundId || '', splitMode: 'custom', sharesText: '', receiptUrl: bill.receiptUrl || '' }); setBillOpen(true); };
  const deleteBill = async () => { if (!deleteBillTarget) return; const nextFunds = visibleFunds.map(fund => ({ ...fund, expenses: fund.expenses.filter(expense => expense.id !== deleteBillTarget.id) })); if (await saveFamilyData(nextFunds, bills.filter(bill => bill.id !== deleteBillTarget.id), 'Đã xóa bill.')) setDeleteBillTarget(null); };
  const openNewBill = () => { setEditingBillId(null); setBillStep(0); setBillPeople([]); setBillAllocations({}); setPeopleQuery(''); setBillForm({ name: '', merchant: '', total: '0', date: todayKey(), paidBy: data.user.name || 'Bạn', accountId: data.accounts[0]?.id || '', receiveAccountId: data.accounts.find(account => account.accountNumber)?.id || '', people: '', fundId: '', splitMode: 'equal', sharesText: '', receiptUrl: '' }); setBillOpen(true); };
  const closeBillDialog = () => { setBillOpen(false); setEditingBillId(null); setBillStep(0); setBillPeople([]); setBillAllocations({}); setPeopleQuery(''); };


  const scanBill = async (file?: File) => {
    if (!file) return;
    const validation = validateReceiptFile(file);
    if (!validation.valid) { notify({ message: validation.error || 'Ảnh không hợp lệ.', severity: 'warning' }); return; }
    setScanningBill(true);
    try {
      const result = await processReceiptFile(file);
      setOcrConfidence(result.confidence);
      setBillForm(f => ({ ...f, merchant: result.merchantName, name: f.name || `Bill ${result.merchantName}`, total: String(result.amount), date: result.date, receiptUrl: result.receiptDataUrl || '' }));
      notify({ message: `Đọc được ${money(result.amount)} từ ${result.merchantName}. Kiểm tra lại trước khi chia.`, severity: 'info' });
    } catch (error) {
      setOcrConfidence(null);
      const preview = await readImageAsDataUrl(file).catch(() => '');
      setBillForm(f => ({ ...f, receiptUrl: preview || f.receiptUrl }));
      notify({ message: `${error instanceof Error ? error.message : 'Không đọc được hóa đơn.'} Bạn vẫn có thể nhập số tiền thủ công.`, severity: 'warning' });
    }
    finally { setScanningBill(false); }
    if (receiptRef.current) receiptRef.current.value = '';
  };

  const handleBillCameraResult = (result: CameraScanResult) => {
    const merchant = result.accountName || result.name;
    setBillForm(current => ({
      ...current,
      merchant,
      name: current.name || `Bill ${merchant}`,
      total: String(result.amount),
      date: result.date || todayKey(),
      receiptUrl: result.receiptUrl || current.receiptUrl
    }));
    setCameraScanOpen(false);
    notify({ message: `Đã lấy ${money(result.amount)} từ mã/ảnh. Tiếp tục chia bill sau khi quay lại từ ngân hàng.`, severity: 'info' });
  };

  const settleShare = async () => {
    if (!settleTarget) return;
    const received = Math.round(Number(settlementAmount));
    if (received <= 0 || received > settleTarget.amountLeft) { notify({ message: 'Số tiền nhận phải lớn hơn 0 và không vượt quá khoản còn nợ.', severity: 'warning' }); return; }
    if (!settlementAccountId) { notify({message:'Chọn tài khoản nhận tiền trước khi ghi thu.',severity:'warning'}); return; }
    const { bill, shareId } = settleTarget;
    const transactionId = uid();
    const incomeTransaction: Transaction = { id: transactionId, name: `Thu tiền chia bill · ${bill.name}`, amount: received, type: 'income', categoryId: data.categories.find(category => /khác|thu nhập khác/i.test(category.name))?.id, accountId: settlementAccountId, date: todayKey(), method: 'shared_bill_settlement', note: `Ghi nhận đã nhận từ ${settleTarget.person} cho bill ${bill.name}.`, status: 'completed' };
    const nextBills = bills.map(b => b.id !== bill.id ? b : { ...b, shares: b.shares.map(s => {
      if (s.id !== shareId) return s;
      const paidAmount = s.paidAmount + received;
      return { ...s, paidAmount, status: paidAmount >= s.amount ? 'paid' as const : 'partial' as const, paidAt: paidAmount >= s.amount ? todayKey() : s.paidAt, transactionId };
    }) });
    const recorded = await update(current => ({ ...current, transactions: [incomeTransaction, ...(current.transactions || [])] }), `Đã ghi thu ${money(received)} vào tài khoản nhận.`);
    if (!recorded) return;
    if (!await saveFamilyData(visibleFunds, nextBills, `Đã ghi nhận tiền thu ${money(received)}.`)) {
      await update(current => ({ ...current, transactions: current.transactions.filter(item => item.id !== transactionId) }), 'Đã hoàn tác khoản thu do đồng bộ sổ chung thất bại.');
      return;
    }
    setSettleTarget(null); setSettlementAmount('');
  };

  const createWorkspace = async () => {
    try { const workspace = await createFamilyWorkspace(workspaceName); setWorkspaces(items => [...items, workspace]); setActiveWorkspaceId(workspace.id); notify('Đã tạo sổ chung có đồng bộ giữa các thành viên.'); }
    catch (error) { notify({ message: error instanceof Error ? error.message : 'Không thể tạo sổ chung.', severity: 'error' }); }
  };
  const joinWorkspace = async () => {
    try { const workspace = await joinFamilyWorkspace(joinCode.trim()); setWorkspaces(items => [...items.filter(item => item.id !== workspace.id), workspace]); setActiveWorkspaceId(workspace.id); setJoinCode(''); notify(`Đã tham gia sổ ${workspace.name}.`); }
    catch (error) {
      const message = error instanceof Error ? error.message : 'Không thể tham gia sổ.';
      if (error instanceof ApiError && error.status === 401) {
        setWorkspaceSyncError(sharedAuthMessage);
        return;
      }
      notify({ message, severity: 'error' });
    }
  };
  const generateInvite = async () => {
    if (!activeWorkspace) return;
    try { await inviteEmailToFamilyWorkspace(activeWorkspace.id, inviteEmail, inviteRole); setInviteCode(inviteEmail); setInviteEmail(''); notify('Đã gửi lời mời qua email. Người nhận cần chấp thuận trong Finora để vào sổ chung.'); }
    catch (error) { notify({ message: error instanceof Error ? error.message : 'Không tạo được mã mời.', severity: 'error' }); }
  };
  const acceptInvite = async (id: string) => { try { const workspace = await acceptPendingFamilyInvite(id); setWorkspaces(items => [...items.filter(item => item.id !== workspace.id), workspace]); setActiveWorkspaceId(workspace.id); setPendingInvites(items => items.filter(item => item.id !== id)); notify(`Đã chấp thuận và tham gia sổ ${workspace.name}.`); } catch (error) { notify({message: error instanceof Error ? error.message : 'Không thể chấp thuận lời mời.', severity:'error'}); } };

  return <Box>
    {!isFundDetailRoute && <>
    <PageHead eyebrow="TÀI CHÍNH CHUNG" title={section === 'funds' ? 'Quỹ chung' : 'Chia bill & khoản cần thu'} subtitle={activeWorkspace ? `Sổ ${activeWorkspace.name} đang đồng bộ với ${activeWorkspace.members.length} thành viên.` : section === 'funds' ? 'Lập kế hoạch góp tiền chung theo người, kỳ hạn và tài khoản.' : 'Ghi khoản bạn đã ứng, chia cho từng người và theo dõi tiền đã thu.'} actions={<Button disabled={section === 'funds' ? !isWorkspaceOwner : !canEditWorkspace} startIcon={section === 'funds' ? <Users size={17}/> : <ReceiptText size={17}/>} variant="contained" onClick={() => section === 'funds' ? (setFundForm(blankFund()), setEditingFundId(null), setFundOpen(true)) : openNewBill()}>{section === 'funds' ? 'Tạo quỹ chung' : 'Chia bill'}</Button>} />
    <BankNotificationSuggestions bills={bills} onConfirmBillSettlement={updatedBill => saveFamilyData(visibleFunds, bills.map(bill => bill.id === updatedBill.id ? updatedBill : bill), 'Đã xác nhận thanh toán bill trong sổ chung.')} />
    <MobileDisclosure title="Lời mời & nhắc thanh toán" hideWhenEmpty>
    {pendingInvites.map(invite => <Alert key={invite.id} severity="info" sx={{ mb: 1 }} action={<Button color="inherit" size="small" onClick={() => void acceptInvite(invite.id)}>Chấp thuận</Button>}>Lời mời tham gia sổ “{invite.workspaceName}”. Chấp thuận để xem và sử dụng quỹ, bill được chia sẻ.</Alert>)}
    {section === 'funds' && visibleFunds.flatMap(fund => fund.contributions.filter(contribution => contribution.memberEmail && contribution.memberEmail.toLowerCase() === data.user.email?.toLowerCase() && !contribution.paidAt && contribution.dueDate <= todayKey()).map(contribution => <Alert key={`fund-request-${fund.id}-${contribution.id}`} severity="info" sx={{ mb: 1 }} action={<Button color="inherit" size="small" onClick={() => navigate('/family/funds/'+encodeURIComponent(fund.id)+'?qr='+encodeURIComponent(contribution.id))}>Xem QR kỳ góp</Button>}>Quỹ “{fund.name}” đề nghị bạn góp {money(contribution.amount)} vào {formatDate(contribution.dueDate)}. Mở kỳ góp để xem QR và ghi nhận sau khi chuyển tiền.</Alert>))}
    {section === 'bills' && bills.flatMap(bill => bill.shares.filter(share => share.email?.toLowerCase() === data.user.email?.toLowerCase() && share.status === 'owed').map(share => <Alert key={`bill-request-${bill.id}-${share.id}`} severity="info" sx={{ mb: 1 }} action={<Button color="inherit" size="small" onClick={() => void acknowledgeBillShare(bill, share.id)}>Đồng ý sẽ trả</Button>}>Bạn được nhắc trả {money(share.amount-share.paidAmount)} cho “{bill.name}”, chủ bill {bill.paidBy}. Đồng ý chỉ chuyển khoản này vào mục Nhắc nợ; bạn sẽ thanh toán bằng QR của chủ bill.</Alert>))}
    </MobileDisclosure>
        {workspaceSyncError && <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => navigateToAuth('login', navigate)}>Đăng nhập lại</Button>}>{workspaceSyncError}</Alert>}
    <MobileDisclosure title="Sổ chung & thành viên" summary={activeWorkspace?.name || 'Sổ cá nhân'}>
    <Card variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, mb: 2 }}>
      <Stack spacing={1.5}>
        <Alert severity="info" sx={{ alignItems: 'flex-start', '& .MuiAlert-message': { minWidth: 0 } }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.25 }}>Sổ chung có đồng bộ</Typography>
          <Typography variant="body2">Chỉ chia sẻ quỹ và bill trong sổ nhóm. Tài khoản cá nhân không được chia sẻ.</Typography>
        </Alert>
        {workspaces.length > 0 && <TextField select size="small" label="Không gian" value={activeWorkspaceId} onChange={e => {setActiveWorkspaceId(e.target.value);setInviteCode('');}} sx={{ width: { xs: '100%', sm: 320 }, maxWidth: '100%' }}><MenuItem value="">Sổ cá nhân</MenuItem>{workspaces.map(w => <MenuItem key={w.id} value={w.id}>{w.name} · {w.members.length} người</MenuItem>)}</TextField>}
      </Stack>
      {activeWorkspace ? <Stack direction="row" sx={{ gap:1, flexWrap:'wrap', alignItems:'center', mt:1.5 }}><Typography variant="body2">Thành viên: {activeWorkspace.members.map(m => `${m.name} (${m.role === 'owner' ? 'chủ' : m.role === 'viewer' ? 'xem' : 'sửa'})`).join(' · ')}</Typography>{activeWorkspace.members.find(m => m.userId === data.user.id)?.role === 'owner' && <><TextField size="small" type="email" label="Email người được mời" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} sx={{ minWidth:220 }} /><TextField select size="small" label="Quyền được mời" value={inviteRole} onChange={e => setInviteRole(e.target.value as 'editor'|'viewer')} sx={{ minWidth:140 }}><MenuItem value="editor">Được sửa</MenuItem><MenuItem value="viewer">Chỉ xem</MenuItem></TextField><Button variant="outlined" size="small" disabled={!inviteEmail.trim()} onClick={() => void generateInvite()}>Gửi lời mời</Button></>}{inviteCode && <Chip color="success" label={`Đã gửi đến ${inviteCode}`} />}</Stack> : <Stack direction="row" sx={{ gap:1, flexWrap:'wrap', mt:1.5 }}><TextField size="small" label="Tên sổ mới" value={workspaceName} onChange={e => setWorkspaceName(e.target.value)} /><Button variant="outlined" onClick={() => void createWorkspace()}>Tạo sổ và đồng bộ</Button><TextField size="small" label="Mã mời từ thành viên" value={joinCode} onChange={e => setJoinCode(e.target.value)} /><Button variant="contained" disabled={!joinCode.trim()} onClick={() => void joinWorkspace()}>Tham gia sổ</Button></Stack>}
    </Card>
    </MobileDisclosure>
    {section === 'funds' && <MobileDisclosure title="Tổng quan quỹ" summary={`${activeFunds.length} quỹ đang hoạt động`}><Card variant="outlined" className="family-summary money-surface" data-money-tone="savings" sx={{ p: 0, mb: 2, overflow: 'hidden' }}><Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' } }}><Box sx={{ p: 2, borderBottom: { xs: '1px solid', sm: 0 }, borderColor: 'divider', borderRight: { sm: '1px solid' } }}><Typography variant="caption" color="text.secondary">Quỹ đang hoạt động</Typography><Typography variant="h5" sx={{ fontWeight: 700 }}>{visibleFunds.filter(f => f.active).length}</Typography></Box><Box sx={{ p: 2, borderBottom: { xs: '1px solid', sm: 0 }, borderColor: 'divider', borderRight: { sm: '1px solid' } }}><Typography variant="caption" color="text.secondary">Kỳ góp chưa ghi nhận</Typography><Typography variant="h5" sx={{ fontWeight: 700, color: 'var(--money-budget-accent)' }}>{money(visibleFunds.flatMap(f => f.contributions).filter(c => !c.paidAt).reduce((sum, c) => sum + c.amount, 0))}</Typography></Box><Box sx={{ p: 2 }}><Typography variant="caption" color="text.secondary">Chi đã gắn quỹ</Typography><Typography variant="h5" sx={{ fontWeight: 700, color: 'var(--money-expense-accent)' }}>{money(visibleFunds.flatMap(f => f.expenses).reduce((sum, expense) => sum + expense.amount, 0))}</Typography></Box></Box></Card></MobileDisclosure>}
    {section === 'funds' && <><Typography variant="h6" sx={{ mb: 1 }}>Quỹ và khoản góp</Typography>
    <ResponsiveTabs value={historyTab} onChange={(_, value) => setHistoryTab(value)} sx={{ mb: 1.5, borderBottom: 1, borderColor: 'divider' }}><Tab value="active" label={`Đang hoạt động (${activeFunds.length})`} /><Tab value="history" label={`Lịch sử (${historyFunds.length})`} /></ResponsiveTabs>
    <ResponsiveFilterPanel title="Bộ lọc quỹ chung" summary={`${fundSearch || 'Tất cả quỹ'}${fundFromDate || fundToDate ? ' · ' + (fundFromDate || '…') + ' → ' + (fundToDate || '…') : ' · Mọi thời gian'}`} activeCount={Number(Boolean(fundSearch)) + Number(Boolean(fundFromDate || fundToDate))} onReset={() => { setFundSearch(''); setFundFromDate(''); setFundToDate(''); }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 1.5 }}><TextField size="small" label="Tìm quỹ hoặc thành viên" value={fundSearch} onChange={event => setFundSearch(event.target.value)} sx={{ flex: 1 }} /><TextField size="small" type="date" label="Từ ngày" value={fundFromDate} onChange={event => setFundFromDate(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} /><TextField size="small" type="date" label="Đến ngày" value={fundToDate} onChange={event => setFundToDate(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} /></Stack>
    </ResponsiveFilterPanel>
    {filteredShownFunds.length === 0 ? <Card variant="outlined" sx={{ p: 2, mb: 2 }}><Typography color="text.secondary">{shownFunds.length ? 'Không có quỹ khớp bộ lọc.' : historyTab === 'active' ? 'Chưa có quỹ hoặc kỳ góp nào đang chờ. Tạo quỹ để bắt đầu theo dõi khoản góp.' : 'Chưa có lịch sử góp tiền hoặc chi tiêu quỹ.'}</Typography></Card> : <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' }, gap: 1.5, mb: 2 }}>
      {filteredShownFunds.map(f => {
        const contributed = f.contributions.filter(c => c.paidAt).reduce((sum, c) => sum + c.amount, 0);
        const spent = f.expenses.reduce((sum, e) => sum + e.amount, 0);
        const target = f.target || f.contributions.reduce((sum, c) => sum + c.amount, 0);
        const progress = target > 0 ? Math.min(100, contributed / target * 100) : 0;
        return (
          <Card key={f.id} className="money-surface" data-money-tone="savings" variant="outlined" sx={{ p: 2, position: 'relative', minWidth: 0, overflowWrap: 'anywhere' }}>
            <IconButton size="small" aria-label={`Thao tác quỹ ${f.name}`} disabled={!isWorkspaceOwner}
              onClick={event => setFundActionMenu({ anchor: event.currentTarget, fund: f })} sx={{ position: 'absolute', top: 8, right: 8, zIndex: 1 }}>
              <MoreVertical size={18} />
            </IconButton>
            <Stack direction="row" sx={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, pr: 4 }}>
              <Box>
                <Typography sx={{ fontWeight: 700 }}>{f.name}</Typography>
                <Typography variant="caption" color="text.secondary">{f.memberNames.join(' · ')} · Chi từ quỹ ghi nhận trên {accountName(f.contributions[0]?.accountId || '')}</Typography>
              </Box>
              <Stack direction="row" sx={{ alignItems: 'center', gap: .5, flexWrap: 'wrap' }}>
                <Chip size="small" variant="outlined" label="Chung quỹ" sx={{ width: 'fit-content' }} />
                <Chip size="small" label={f.purpose === 'custom' ? (f.purposeLabel || 'Khác') : f.purpose === 'parents' ? 'Gửi bố mẹ' : f.purpose === 'trip' ? 'Du lịch' : 'Góp chung'} />
              </Stack>
            </Stack>
            <Typography variant="caption" sx={{ display: 'block', mt: 2 }}>Số dư quỹ</Typography>
            <Typography variant="h4" color="var(--money-card-ink)" sx={{ fontWeight: 700 }}><PrivateAmount>{money(contributed - spent)}</PrivateAmount></Typography>
            <Typography variant="body2" sx={{ mt: 1 }}>
              Chi đã gắn quỹ <strong style={{ color: 'var(--money-expense-accent)' }}><PrivateAmount>{money(spent)}</PrivateAmount></strong>
            </Typography>
            <Box sx={{ mt: 1.5 }}>
              <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
                <Typography variant="caption" color="text.secondary">
                  Đã góp <MoneyComparison actual={<PrivateAmount>{money(contributed)}</PrivateAmount>} reference={<PrivateAmount>{money(target)}</PrivateAmount>} color="var(--money-savings-accent)" />
                </Typography>
                <Typography variant="caption" sx={{ fontWeight: 700, color: 'var(--money-savings-accent)' }}>{Math.round(progress)}%</Typography>
              </Stack>
              <Progress value={progress} color="var(--money-savings-accent)" label={`Tiến độ quỹ ${f.name}`} />
            </Box>
            <Button size="small" variant="contained" startIcon={<Eye size={15} />} sx={{ mt: 2 }} onClick={() => navigate(`/family/funds/${encodeURIComponent(f.id)}`)}>Xem chi tiết quỹ</Button>
          </Card>
        );
      })}
    </Box>}
    </>}
    {section === 'bills' && <><Card variant="outlined" sx={{ p: 0, mb: 2, overflow: 'hidden' }} className="money-surface" data-money-tone="debt"><Box sx={{ p: 2, display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: '1fr auto auto' }, '& > :first-child': { gridColumn: { xs: '1 / -1', sm: 'auto' } }, gap: { xs: 1, sm: 4 }, alignItems: 'center' }}><Box><Typography variant="caption" color="text.secondary">Tổng còn cần thu</Typography><Typography variant="h4" sx={{ fontWeight: 750, color: 'var(--money-debt-accent)', fontVariantNumeric: 'tabular-nums' }}>{money(balances)}</Typography></Box><Box><Typography variant="caption" color="text.secondary">Người còn nợ</Typography><Typography variant="h6" sx={{ fontWeight: 700 }}>{bills.flatMap(b => b.shares).filter(s => s.status !== 'paid').length}</Typography></Box><Box><Typography variant="caption" color="text.secondary">Phần đã quyết toán</Typography><Typography variant="h6" sx={{ fontWeight: 700, color: 'var(--money-income-accent)' }}>{bills.reduce((sum, bill) => sum + bill.shares.filter(share => share.status === 'paid').length, 0)}</Typography></Box></Box></Card>{bills.some(bill => bill.shares.some(share => share.status !== 'paid' && !getPaymentQr(bill, share.person, share.amount - share.paidAmount))) && <Alert severity="info" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={() => navigate('/accounts')}>Cài đặt tài khoản nhận</Button>}>Thêm ngân hàng, số tài khoản và tên chủ tài khoản để tạo VietQR đúng số tiền cho từng người nợ.</Alert>}<Typography variant="h6" sx={{ mb: 1 }}>Bill đã chia</Typography>
    <ResponsiveTabs value={billTab} onChange={(_, value) => setBillTab(value)} sx={{ mb: 1.5, borderBottom: 1, borderColor: 'divider' }}><Tab value="reminders" label={`Nhắc nợ (${activeBills.length})`} /><Tab value="paidByMe" label={`Tôi đã ứng (${billsPaidByMe.length})`} /><Tab value="completed" label={`Đã hoàn thành (${historyBills.length})`} /></ResponsiveTabs>
    {shownBills.length === 0 ? <Card variant="outlined" sx={{ p: 2 }}><Typography color="text.secondary">{billTab === 'reminders' ? 'Không còn khoản nợ cần nhắc.' : billTab === 'paidByMe' ? 'Bạn chưa có bill nào đã ứng.' : 'Chưa có khoản nào hoàn thành.'}</Typography></Card> : <Stack spacing={1.5}>{shownBills.map(b => <Card key={b.id} variant="outlined" sx={{ p: 2 }}><Stack direction="row" sx={{ justifyContent:'space-between', flexWrap:'wrap', gap:1 }}><Box><Typography sx={{ fontWeight:700 }}>{b.name}{b.merchant ? ` · ${b.merchant}` : ''}</Typography><Typography variant="caption" color="text.secondary">{formatDate(b.date)} · {b.paidBy} đã trả {money(b.total)} từ {accountName(b.accountId)}{b.fundId ? ` · gắn quỹ ${visibleFunds.find(f => f.id === b.fundId)?.name || ''}` : ''} · đối soát độc lập</Typography></Box><Stack direction="row" spacing={0.5} sx={{ alignItems: "center", flexWrap:'wrap' }}><Chip label={`${b.shares.filter(s => s.status === 'paid').length}/${b.shares.length} đã quyết toán`} color={b.shares.every(share => share.status === 'paid') ? 'success' : 'warning'} /><Button size="small" startIcon={<Eye size={15}/>} onClick={() => setDetailBill(b)}>Chi tiết</Button><Button size="small" disabled={!canEditWorkspace} onClick={() => openEditBill(b)}>Sửa</Button><Button size="small" color="error" disabled={!canEditWorkspace} onClick={() => setDeleteBillTarget(b)}>Xóa</Button></Stack></Stack><Stack direction="row" sx={{ gap:1, flexWrap:'wrap', mt:1.25 }}>{b.shares.map(s => <Stack key={s.id} direction="row" spacing={.5} sx={{ alignItems: 'center' }}>{s.email?.toLowerCase() === data.user.email?.toLowerCase() && s.status === 'owed' ? <Button size="small" color="warning" variant="outlined" onClick={() => void acknowledgeBillShare(b,s.id)}>Đồng ý sẽ trả</Button> : <Chip color={s.status === 'paid' ? 'success' : s.status === 'accepted' ? 'info' : 'warning'} icon={s.status === 'paid' ? <Check size={14}/> : undefined} label={`${s.person}: ${s.status === 'paid' ? 'Đã hoàn thành' : s.status === 'accepted' ? 'Đã đồng ý · đang nợ' : `${money(s.amount - s.paidAmount)} còn nợ`}${s.paidAmount > 0 && s.status !== 'paid' ? ` (đã trả ${money(s.paidAmount)})` : ''}`} onClick={s.status === 'paid' || !canEditWorkspace || s.email?.toLowerCase() === data.user.email?.toLowerCase() ? undefined : () => { setSettleTarget({ bill:b, shareId:s.id, person:s.person, amountLeft:s.amount-s.paidAmount }); setSettlementAmount(String(s.amount-s.paidAmount)); setSettlementAccountId(data.accounts[0]?.id || ''); }} />}{s.status !== 'paid' && <Button size="small" startIcon={<QrCode size={14}/>} onClick={() => openBillQr(b, s.person, Math.max(0, s.amount - s.paidAmount))}>QR</Button>}</Stack>)}</Stack></Card>)}</Stack>}

    </>}
    </>}
    <Menu anchorEl={fundActionMenu?.anchor || null} open={Boolean(fundActionMenu)} onClose={() => setFundActionMenu(null)}>
      <MenuItem onClick={() => { if (fundActionMenu) navigate('/family/funds/'+encodeURIComponent(fundActionMenu.fund.id)); setFundActionMenu(null); }}><ListItemIcon><Pencil size={16}/></ListItemIcon><ListItemText>Sửa quỹ</ListItemText></MenuItem>
      <MenuItem sx={{ color: 'error.main' }} onClick={() => { if (fundActionMenu) setDeleteFundTarget(fundActionMenu.fund); setFundActionMenu(null); }}><ListItemIcon sx={{ color: 'error.main' }}><Trash2 size={16}/></ListItemIcon><ListItemText>Xóa quỹ</ListItemText></MenuItem>
    </Menu>
    <Dialog open={Boolean(detailBill)} onClose={() => setDetailBill(null)} fullWidth maxWidth="md" slotProps={{ paper: { sx: { borderRadius: 3 } } }}>
      <DialogTitle>Chi tiết bill · {detailBill?.name || ''}</DialogTitle>
      <DialogContent>
        {detailBill && <Stack spacing={1.5} sx={{ pt: 1 }}>
          <Card variant="outlined" sx={{ p: 1.5 }}><Typography variant="body2">{formatDate(detailBill.date)} · {detailBill.paidBy} đã ứng {money(detailBill.total)} · {detailBill.merchant || 'Không có thông tin nơi bán'}</Typography><Typography variant="caption" color="text.secondary">Tiền hoàn sẽ chuyển về tài khoản của chủ bill: {getPaymentDetails(detailBill)?.accountHolderName || detailBill.paidBy} · {getPaymentDetails(detailBill)?.bankCode || getPaymentDetails(detailBill)?.bankBin || 'chưa chọn ngân hàng'} · {getPaymentDetails(detailBill)?.accountNumber || 'chưa có số tài khoản'}.</Typography></Card>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Phần của từng người</Typography>
          {detailBill.shares.map(share => { const remaining = Math.max(0, share.amount - share.paidAmount); const canPay = remaining > 0; return <Card key={share.id} variant="outlined" sx={{ p: 1.5 }}><Stack direction={{ xs: 'column', sm: 'row' }} sx={{ alignItems: { xs: 'stretch', sm: 'center' }, justifyContent: 'space-between', gap: 1 }}><Box sx={{ minWidth: 0 }}><Typography sx={{ fontWeight: 650 }}>{share.person}{share.email ? ` · ${share.email}` : ''}</Typography><Typography variant="body2" color="text.secondary">Phần {money(share.amount)}{share.paidAmount > 0 ? ` · Đã trả ${money(share.paidAmount)}` : ''} · Còn {money(remaining)}</Typography></Box><Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Chip size="small" color={share.status === 'paid' ? 'success' : share.status === 'accepted' ? 'info' : share.status === 'partial' ? 'warning' : 'default'} label={share.status === 'paid' ? 'Đã hoàn thành' : share.status === 'accepted' ? 'Đã đồng ý · đang nợ' : share.status === 'partial' ? 'Trả một phần' : 'Chưa đồng ý'} />{canPay && <Button size="small" variant="outlined" startIcon={<QrCode size={15}/>} onClick={() => openBillQr(detailBill, share.person, remaining)}>QR {money(remaining)}</Button>}</Stack></Stack></Card>; })}
        </Stack>}
      </DialogContent>
      <DialogActions><Button onClick={() => setDetailBill(null)}>Đóng</Button><Button disabled={!canEditWorkspace || !detailBill} onClick={() => { if (detailBill) openEditBill(detailBill); setDetailBill(null); }}>Chỉnh sửa bill</Button></DialogActions>
    </Dialog>
    {isFundDetailRoute && <Box sx={{ '& .MuiButton-text:not(.Mui-disabled), & .MuiButton-outlined:not(.Mui-disabled)': { color: 'var(--brand-primary)' }, '& .MuiButton-outlined:not(.Mui-disabled)': { borderColor: 'var(--brand-primary)' } }}>
      {detailFund ? <PageHead eyebrow="QUỸ CHUNG" title={detailFund.name} actions={isWorkspaceOwner && <Button variant="outlined" onClick={()=>openEditFund(detailFund)}>Sửa thông tin quỹ</Button>} /> : <Alert severity="info">Chưa tìm thấy quỹ trong các sổ đã tải.</Alert>}
        {detailFund && <Stack spacing={2} sx={{ pt: 1 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', gap: 1, alignItems: { sm: 'center' } }}>
            <Typography variant="body2" color="text.secondary">Theo dõi nhịp góp, tỷ trọng thành viên và tiến độ mục tiêu.</Typography>
            <TextField select size="small" label="Lịch sử" value={fundDetailRange} onChange={event => setFundDetailRange(Number(event.target.value))} sx={{ minWidth: 150 }}><MenuItem value={30}>30 ngày</MenuItem><MenuItem value={90}>3 tháng</MenuItem><MenuItem value={365}>12 tháng</MenuItem><MenuItem value={3650}>Toàn bộ</MenuItem></TextField>
          </Stack>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }, gap: 3 }}>
            {(() => {
              const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - fundDetailRange);
              const paid = detailFund.contributions.filter(item => item.paidAt && new Date(item.paidAt).getTime() >= cutoff.getTime());
              const rows = [...new Set(detailFund.contributions.map(c=>c.memberName))].map(name => ({ name, actual: paid.filter(c => c.memberName === name).reduce((sum, c) => sum + c.amount, 0), target: detailFund.contributions.filter(c => c.memberName === name && c.frequency !== 'once').reduce((sum, c) => sum + c.amount, 0) }));
              const mix = rows.filter(row => row.actual > 0).map(row => ({ name: row.name, value: row.actual }));
              const monthly = new Map<string, number>();
              paid.forEach(item => { const key = (item.paidAt || '').slice(0, 7); monthly.set(key, (monthly.get(key) || 0) + item.amount); });
              const pace = [...monthly].sort(([a], [b]) => a.localeCompare(b)).map(([key, amount]) => ({ month: key.slice(5) + '/' + key.slice(0, 4), amount }));
              const target = detailFund.target || detailFund.contributions.reduce((sum, c) => sum + c.amount, 0);
              const contributed = detailFund.contributions.filter(c => c.paidAt).reduce((sum, c) => sum + c.amount, 0);
              return <>
                <Card variant="outlined" sx={{ p: 2.5, minWidth: 0, display: 'flex', flexDirection: 'column' }}><Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 2 }}>Tốc độ đóng góp</Typography>{pace.length ? <Box sx={{ flex: 1, minHeight: 320, height: { xs: 320, md: 'auto' } }}><ResponsiveContainer width="100%" height="100%"><LineChart accessibilityLayer={false} data={pace} margin={{ top: 8, right: 12, bottom: 4, left: 4 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="month" /><YAxis width={64} tickFormatter={value => new Intl.NumberFormat('vi-VN', { notation: 'compact' }).format(value)} /><ChartTooltip formatter={value => money(Number(value))} /><Line type="monotone" dataKey="amount" name="Đã góp" stroke="var(--chart-income)" strokeWidth={2.5} dot={{ r: 3 }} /></LineChart></ResponsiveContainer></Box> : <Box sx={{ height: 220, display: 'grid', placeItems: 'center' }}><Typography variant="body2" color="text.secondary">Chưa có dữ liệu đóng góp trong khoảng này.</Typography></Box>}</Card>
                <Card variant="outlined" sx={{ p: 2.5, minWidth: 0 }}><Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 2 }}>Tỷ trọng đóng góp</Typography>{mix.length ? <><InteractiveDonut items={mix.map(item => ({ id: item.name, label: item.name, value: item.value }))} totalLabel="Tổng đã góp" selectedId={selectedContributor} onSelect={setSelectedContributor} height={240} /></> : <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>Chưa có khoản góp được ghi nhận.</Typography>}<Box sx={{ mt: 1.5 }}><Stack direction="row" sx={{ justifyContent: 'space-between' }}><Typography variant="caption" color="text.secondary">Mục tiêu chung</Typography><Typography variant="caption"><MoneyComparison actual={<PrivateAmount>{money(contributed)}</PrivateAmount>} reference={<PrivateAmount>{money(target)}</PrivateAmount>} color="var(--money-savings-accent)" /></Typography></Stack><Progress value={target ? contributed / target * 100 : 0} color="var(--money-savings-accent)" label="Tiến độ mục tiêu chung" /></Box></Card>
              </>;
            })()}
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(3, 1fr)' }, gap: 1 }}>
            <Card className="money-surface" data-money-tone="savings" variant="outlined" sx={{ p: 1.5 }}><Typography variant="caption" color="text.secondary">Đã góp</Typography><Typography sx={{ fontWeight: 700, color: 'var(--money-card-ink)' }}>{money(detailFund.contributions.filter(c => c.paidAt).reduce((sum, c) => sum + c.amount, 0))}</Typography></Card>
            <Card className="money-surface" data-money-tone="expense" variant="outlined" sx={{ p: 1.5 }}><Typography variant="caption" color="text.secondary">Đã chi</Typography><Typography sx={{ fontWeight: 700, color: 'var(--money-card-ink)' }}>{money(detailFund.expenses.reduce((sum, e) => sum + e.amount, 0))}</Typography></Card>
            <Card className="money-surface" data-money-tone="budget" variant="outlined" sx={{ p: 1.5 }}><Typography variant="caption" color="text.secondary">Còn cần góp</Typography><Typography sx={{ fontWeight: 700, color: 'var(--money-card-ink)' }}>{money(detailFund.contributions.filter(c => !c.paidAt).reduce((sum, c) => sum + c.amount, 0))}</Typography></Card>
          </Box>
          <ContributionLedger key={detailFund.id} fund={detailFund} owner={isWorkspaceOwner} userEmail={data.user.email}
            save={entries => saveFamilyData(visibleFunds.map(f => f.id === detailFund.id ? {
              ...f, contributions: entries.map(entry => entry.paidAt || !f.paymentAccountId ? entry : {...entry, fundAccountId:f.paymentAccountId})
            } : f), bills, 'Đã lưu kỳ đóng góp.')}
            record={c=>{ if(c.memberEmail && c.memberEmail.toLowerCase() === data.user.email?.toLowerCase()) void approveFundUse(detailFund,c.id); else void markContribution(detailFund,c.id); }}
            qr={c=>{
              const receiver = detailFund.paymentAccount || (isWorkspaceOwner ? data.accounts.find(a=>a.id===(detailFund.paymentAccountId || c.fundAccountId || c.accountId)) : undefined);
              const bin = receiver?.bankBin || BANK_APP_REGISTRY.find(b=>b.id.toLowerCase()===receiver?.bankCode?.toLowerCase())?.bin;
              return receiver?.accountNumber && bin ? generateVietQrDeepLink(bin, receiver.accountNumber, c.amount, [detailFund.name,c.memberName,c.dueDate].join(' ')) : undefined;
            }}/>



          {isWorkspaceOwner && activeWorkspace && <Card variant="outlined" sx={{ p: 1.5 }}><Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Bàn giao quyền chủ quỹ</Typography><Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}><TextField select size="small" label="Thành viên nhận bàn giao" value={handoffUserId} onChange={event => setHandoffUserId(event.target.value)} fullWidth><MenuItem value="">Chọn thành viên</MenuItem>{activeWorkspace.members.filter(member => member.userId !== data.user.id).map(member => <MenuItem key={member.userId} value={member.userId}>{member.name}</MenuItem>)}</TextField><Button variant="outlined" disabled={!handoffUserId} onClick={() => void transferFundOwnership()}>Bàn giao chủ quỹ</Button></Stack><Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: .75 }}>Quyền quản lý quỹ sẽ chuyển sang thành viên được chọn; bạn sẽ trở thành người chỉnh sửa.</Typography></Card>}
        </Stack>}
    </Box>}
    <Dialog open={fundOpen} onClose={() => setFundOpen(false)} fullWidth maxWidth="md" slotProps={{ paper: { sx: { borderRadius: 3 } } }}>
      <DialogTitle sx={{ pb: 0.5 }}>{editingFundId ? 'Chỉnh sửa quỹ chung' : 'Tạo quỹ chung'}</DialogTitle>
      <DialogContent><ModalFormGrid sx={{ pt: 1.5 }}>
        <ModalFormField><TextField label="Tên quỹ" value={fundForm.name} onChange={e => setFundForm({...fundForm,name:e.target.value})} fullWidth /></ModalFormField>
        <ModalFormField><TextField select label="Mục đích" value={fundForm.purpose} onChange={e => setFundForm({...fundForm,purpose:e.target.value as SharedFund['purpose']})} fullWidth>
          <MenuItem value="household">Sinh hoạt chung</MenuItem><MenuItem value="parents">Gửi bố mẹ</MenuItem><MenuItem value="trip">Du lịch</MenuItem><MenuItem value="custom">Khác</MenuItem>
        </TextField></ModalFormField>
        {fundForm.purpose === 'custom' && <ModalFormField><TextField label="Tên mục đích" value={fundForm.purposeLabel} onChange={e => setFundForm({...fundForm,purposeLabel:e.target.value})} fullWidth /></ModalFormField>}
        <ModalFormField wide><Autocomplete multiple freeSolo options={participantSuggestions} value={fundForm.memberNames.split(',').map(value => value.trim()).filter(Boolean)} inputValue={peopleQuery} onInputChange={(_, value) => setPeopleQuery(value)} onChange={(_, values) => setFundForm({...fundForm,memberNames:[...new Set(values.map(value => value.trim()).filter(Boolean))].join(', ')})} noOptionsText={peopleQuery.trim().length >= 3 ? 'Không tìm thấy tài khoản. Nhấn Enter để thêm email.' : 'Nhập tên hoặc email để tìm thành viên'} renderInput={params => <TextField {...params} label="Thành viên quỹ" placeholder="Tên hoặc email" helperText="Chọn gợi ý hoặc nhập email rồi nhấn Enter. Email được mời vào sổ chung." fullWidth />} /></ModalFormField>
        {!editingFundId && <><ModalFormField><MuiCurrencyInput label="Mỗi người góp (₫)" value={fundForm.amount} onChange={v => setFundForm({...fundForm,amount:v})} /></ModalFormField>
        <ModalFormField><MuiDatePicker label="Ngày góp kỳ đầu" value={fundForm.dueDate} onChange={v => setFundForm({...fundForm,dueDate:v || todayKey()})} /></ModalFormField>
        <ModalFormField><TextField select label="Chu kỳ góp" value={fundForm.frequency} onChange={e => setFundForm({...fundForm,frequency:e.target.value as 'weekly'|'monthly'|'once'})} fullWidth><MenuItem value="weekly">Hàng tuần</MenuItem><MenuItem value="monthly">Hàng tháng</MenuItem><MenuItem value="once">Một lần</MenuItem></TextField></ModalFormField>
        </>}<ModalFormField><TextField select label="Tài khoản giữ quỹ (dự kiến)" value={fundForm.accountId} onChange={e => setFundForm({...fundForm,accountId:e.target.value})} fullWidth>{data.accounts.map(a => <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>)}</TextField></ModalFormField>
        <ModalFormField wide><Typography variant="body2" color="text.secondary">Lịch góp chỉ là kế hoạch. Ghi nhận khoản góp không tự trừ tiền trong tài khoản.</Typography></ModalFormField>
      </ModalFormGrid></DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}><Button onClick={() => {setFundOpen(false);setEditingFundId(null);}}>Hủy</Button><Button disabled={!isWorkspaceOwner} variant="contained" onClick={() => void saveFund()}>{editingFundId ? 'Lưu thay đổi' : 'Tạo quỹ'}</Button></DialogActions>
    </Dialog>
    <Dialog open={billOpen} onClose={closeBillDialog} fullWidth maxWidth="md" slotProps={{ paper: { sx: { borderRadius: 3 } } }}>
      <DialogTitle sx={{ pb: 0.5 }}>{editingBillId ? 'Chỉnh sửa bill' : 'Chia bill'}</DialogTitle>
      <DialogContent>
        <Stack direction="row" spacing={1} sx={{ mt: 1, mb: 2 }} aria-label="Các bước chia bill">
          {['Thông tin bill', 'Chọn người', 'Chia tiền'].map((label, index) => <Box key={label} onClick={() => setBillStep(index)} role="button" tabIndex={0} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') setBillStep(index); }} sx={{ flex: 1, borderBottom: 2, borderColor: index <= billStep ? 'primary.main' : 'divider', pb: 1, cursor: 'pointer' }}><Typography variant="caption" color={index === billStep ? 'primary.main' : 'text.secondary'} sx={{ fontWeight: index === billStep ? 700 : 500 }}>{index + 1}. {label}</Typography></Box>)}
        </Stack>
        <ModalFormGrid sx={{ mt: 0.5 }}>
          {billStep === 0 && <>
            <input ref={receiptRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic" hidden onChange={e => void scanBill(e.target.files?.[0])} />
            <ModalFormField wide><Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
              <Button variant="contained" startIcon={<Camera size={16} />} onClick={() => setCameraScanOpen(true)}>Bật camera / quét QR</Button>
              <Button variant="outlined" disabled={scanningBill} onClick={() => receiptRef.current?.click()}>{scanningBill ? 'Đang đọc ảnh hóa đơn…' : 'Chọn ảnh hóa đơn'}</Button>
            </Stack></ModalFormField>
            <ModalFormField><TextField label="Nội dung bill" value={billForm.name} onChange={e => setBillForm({...billForm,name:e.target.value})} fullWidth /></ModalFormField>
            <ModalFormField><TextField label="Quán / người bán (không bắt buộc)" value={billForm.merchant} onChange={e => setBillForm({...billForm,merchant:e.target.value})} fullWidth /></ModalFormField>
            <ModalFormField><MuiCurrencyInput label="Tổng bill (₫)" value={billForm.total} onChange={v => setBillForm({...billForm,total:v})} /></ModalFormField>
            <ModalFormField><MuiDatePicker label="Ngày thanh toán" value={billForm.date} onChange={v => setBillForm({...billForm,date:v || todayKey()})} /></ModalFormField>
            <ModalFormField><TextField label="Người đã trả" value={billForm.paidBy} onChange={e => setBillForm({...billForm,paidBy:e.target.value})} fullWidth /></ModalFormField>
            <ModalFormField><TextField select label="Tài khoản đã trả" value={billForm.accountId} onChange={e => setBillForm({...billForm,accountId:e.target.value})} fullWidth>{data.accounts.map(a => <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>)}</TextField></ModalFormField>
            <ModalFormField><TextField select label="Tài khoản chủ bill nhận tiền" value={billForm.receiveAccountId} onChange={e => setBillForm({...billForm,receiveAccountId:e.target.value})} fullWidth helperText="Đây là tài khoản nhận tiền hoàn; khác với tài khoản đã dùng thanh toán bill." slotProps={{ select: { renderValue: (selected: unknown) => { const account = data.accounts.find(item => item.id === selected); return account ? `${account.name} · ${account.accountNumber}` : 'Chưa chọn tài khoản nhận'; } } }}><MenuItem value="">Chưa chọn tài khoản nhận</MenuItem>{data.accounts.filter(account => account.accountNumber).map(account => <MenuItem key={account.id} value={account.id} sx={{ maxWidth: '100%' }}><Typography noWrap sx={{ minWidth: 0 }}>{account.name} · {account.accountNumber} · {account.accountHolderName || data.user.name}</Typography></MenuItem>)}</TextField>{billForm.receiveAccountId && <Button size="small" sx={{ mt: .25 }} onClick={() => setBillForm(current => ({...current, receiveAccountId: ''}))}>Bỏ chọn tài khoản nhận</Button>}</ModalFormField>
            {visibleFunds.length > 0 && <ModalFormField><TextField select label="Quỹ chịu khoản chi (không bắt buộc)" value={billForm.fundId} onChange={e => setBillForm({...billForm,fundId:e.target.value})} fullWidth><MenuItem value="">Không gắn quỹ</MenuItem>{visibleFunds.map(f => <MenuItem key={f.id} value={f.id}>{f.name}</MenuItem>)}</TextField></ModalFormField>}
            {billForm.receiptUrl && <ModalFormField wide><Box><img src={billForm.receiptUrl} alt="Ảnh hóa đơn đã tải lên" style={{ maxWidth:'100%', maxHeight:180, objectFit:'contain', borderRadius:8 }} />{ocrConfidence !== null && <Alert severity={ocrConfidence >= .75 ? 'success' : 'warning'} sx={{ mt:1 }}>Độ tin cậy đọc ảnh khoảng {Math.round(ocrConfidence*100)}%. Hãy kiểm tra tổng tiền và ngày.</Alert>}</Box></ModalFormField>}
          </>}
          {billStep === 1 && <>
            <ModalFormField wide><Typography variant="body2" color="text.secondary">Nhập email hoặc tên, rồi chọn nhiều người tham gia. Có thể thêm người chưa có trong gợi ý bằng cách nhấn Enter.</Typography></ModalFormField>
            <ModalFormField wide><Autocomplete multiple freeSolo options={participantSuggestions} value={billPeople} inputValue={peopleQuery} onInputChange={(_, value) => setPeopleQuery(value)} onChange={(_, values) => { const next = [...new Set(values.map(value => value.trim()).filter(Boolean))]; setBillPeople(next); const total = Math.round(Number(billForm.total)); const each = Math.floor(total / Math.max(next.length, 1)); let remainder = total - each * Math.max(next.length, 1); setBillAllocations(current => Object.fromEntries(next.map(person => [person, current[person] ?? String(each + (remainder-- > 0 ? 1 : 0))]))); }} noOptionsText={peopleQuery.trim().length >= 3 ? 'Không tìm thấy tài khoản phù hợp. Nhấn Enter để thêm email này.' : 'Nhập ít nhất 3 ký tự để tìm tài khoản'} renderInput={params => <TextField {...params} label="Tìm hoặc thêm người" placeholder="Tên hoặc email" helperText={peopleQuery.trim().length >= 3 && participantSuggestions.length === 0 ? 'Không có gợi ý. Bạn vẫn có thể thêm email thủ công.' : 'Gợi ý thành viên và người từng chia bill sẽ hiện khi bạn nhập.'} />} /></ModalFormField>
            {billPeople.length > 0 && <ModalFormField wide><Box><Typography variant="subtitle2" sx={{ mb: 1 }}>Đã chọn ({billPeople.length})</Typography><Stack spacing={0.75}>{billPeople.map(person => <Stack key={person} direction="row" sx={{ justifyContent:'space-between', alignItems:'center', borderBottom:1, borderColor:'divider', py:0.75 }}><Typography>{person}</Typography><Button size="small" onClick={() => {setBillPeople(current => current.filter(item => item !== person)); setBillAllocations(current => {const next={...current}; delete next[person]; return next;});}}>Bỏ chọn</Button></Stack>)}</Stack></Box></ModalFormField>}
          </>}
          {billStep === 2 && <>
            <ModalFormField wide><Stack direction="row" sx={{ alignItems:'center', justifyContent:'space-between', gap:1 }}><Box><Typography variant="subtitle1" sx={{ fontWeight:700 }}>Phân bổ {money(Number(billForm.total))}</Typography><Typography variant="body2" color="text.secondary">{billPeople.length} người tham gia</Typography></Box><Button variant="outlined" onClick={() => { const total=Math.round(Number(billForm.total)); const each=Math.floor(total/Math.max(billPeople.length,1)); let remainder=total-each*Math.max(billPeople.length,1); setBillAllocations(Object.fromEntries(billPeople.map(person => [person,String(each+(remainder-- > 0 ? 1 : 0))]))); setBillForm(current => ({...current,splitMode:'equal'})); }}>Chia đều</Button></Stack></ModalFormField>
            {billPeople.map(person => <ModalFormField key={person} wide><Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems:{ xs:'stretch', sm:'center' }, justifyContent:'space-between', borderBottom:1, borderColor:'divider', pb:1, minWidth: 0 }}><Typography sx={{ flex:1, minWidth:0, overflowWrap:'break-word', wordBreak:'normal' }}>{person}</Typography><MuiCurrencyInput fitContent label="Số tiền" value={billAllocations[person] ?? ''} showCalculator={false} onChange={value => {setBillForm(current => ({...current,splitMode:'custom'})); setBillAllocations(current => ({...current,[person]:value}));}} sx={{ width:{xs:'100%',sm:190}, maxWidth:190, flexShrink: 0, '& .MuiInputBase-root': { minHeight: 40 }, '& .MuiInputBase-input': { py: 1 } }} /></Stack></ModalFormField>)}
            <ModalFormField wide><Alert severity={remainingTotal === 0 ? 'success' : 'warning'}>Còn lại <MoneyComparison actual={<PrivateAmount>{money(remainingTotal)}</PrivateAmount>} reference={<PrivateAmount>{money(Number(billForm.total))}</PrivateAmount>} color={remainingTotal === 0 ? 'var(--money-income-accent)' : 'var(--money-debt-accent)'} />.</Alert></ModalFormField>
            <ModalFormField wide><Typography variant="body2" color="text.secondary">Người đã trả bill cũng cần có trong danh sách chia. Tổng các phần phải khớp với tổng bill.</Typography></ModalFormField>
          </>}
          <ModalFormField wide><Typography variant="caption" color="text.secondary">Lưu bill chỉ tạo khoản đối soát, không tự trừ số dư. Khi thu tiền, hãy ghi giao dịch thực tế riêng.</Typography></ModalFormField>
        </ModalFormGrid>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, justifyContent:'space-between' }}>
        <Button variant="outlined" onClick={billStep === 0 ? closeBillDialog : () => setBillStep(current => current - 1)}>{billStep === 0 ? 'Hủy' : 'Quay lại'}</Button>
        {billStep < 2 ? <Button variant="contained" disabled={!canEditWorkspace || (billStep === 0 && (!billForm.name.trim() || Number(billForm.total) <= 0 || !billForm.accountId))} onClick={() => { if (billStep === 1 && billPeople.length < 2) {notify({message:'Chọn ít nhất hai người tham gia.',severity:'warning'}); return;} if (!editingBillId && billStep === 1 && !billPeople.some(person => person.trim().toLocaleLowerCase() === (billForm.paidBy.trim() || data.user.name).trim().toLocaleLowerCase())) {notify({message:'Danh sách chia cần có người đã trả bill.',severity:'warning'}); return;} setBillStep(current => current + 1); }}>Tiếp tục</Button> : <Button disabled={!canEditWorkspace || remainingTotal !== 0 || billPeople.length < 2} variant="contained" onClick={() => void saveBill()}>{editingBillId ? 'Lưu thay đổi' : 'Lưu bill'}</Button>}
      </DialogActions>
    </Dialog>
    <Dialog open={cameraScanOpen} onClose={() => setCameraScanOpen(false)} fullWidth maxWidth="sm" slotProps={{ paper: { sx: { borderRadius: 3 } } }}>
      <DialogTitle>Quét hóa đơn hoặc QR thanh toán</DialogTitle>
      <DialogContent><CameraVietQrReceiptScanner onScanComplete={handleBillCameraResult} onClose={() => setCameraScanOpen(false)} /></DialogContent>
      <DialogActions><Button onClick={() => setCameraScanOpen(false)}>Đóng · quay lại chia bill</Button></DialogActions>
    </Dialog>
    <Dialog open={!!qrTarget} onClose={() => setQrTarget(null)} fullWidth maxWidth="sm" slotProps={{ paper: { sx: { maxHeight: "calc(100dvh - 32px)", borderRadius: 1 } } }}>
      <DialogTitle sx={{ flexShrink: 0 }}>VietQR thanh toán bill</DialogTitle>
      <DialogContent sx={{ overflowY: "auto", minHeight: 0 }}>
        {qrTarget && (() => {
          const account = getPaymentDetails(qrTarget.bill);
          const qr = getPaymentQr(qrTarget.bill, qrTarget.person, qrTarget.amount);
          return qr && account ? <Stack spacing={1.5} sx={{ pt: 1, alignItems: 'center' }}>
            <Typography sx={{ textAlign: 'center' }}>{qrTarget.person} · {qrTarget.bill.name}</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>{money(qrTarget.amount)}</Typography>
            {!qrImageError && <Box component="img" src={qr} onError={() => setQrImageError(true)} alt={`VietQR ${money(qrTarget.amount)} đồng cho bill ${qrTarget.bill.name}`} sx={{ width: { xs: 'min(78vw, 320px)', sm: 320 }, height: { xs: 'min(78vw, 320px)', sm: 320 }, objectFit: 'contain', p: 2, bgcolor: '#fff', colorScheme: 'only light', border: '1px solid #E5E7EB', borderRadius: 0, imageRendering: 'pixelated' }} />}{qrImageError && <Alert severity="warning" sx={{ width: '100%' }}>Không tải được ảnh QR từ VietQR. Bạn vẫn có thể sao chép STK, số tiền và nội dung chuyển khoản bên dưới.</Alert>}
            <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>{account.bankCode || account.bankBin} · {account.accountNumber}<br />{account.accountHolderName || qrTarget.bill.paidBy}</Typography>
            <Alert severity="info" sx={{ width: '100%' }}>Người nợ có thể quét mã bằng app ngân hàng. Nếu họ không dùng Finora, hãy gửi ảnh QR hoặc sao chép thông tin chuyển khoản cho họ.</Alert>
          </Stack> : <Alert severity="warning">Bill này chưa có STK nhận tiền. Chủ bill cần nhập ngân hàng, số tài khoản và tên chủ tài khoản trong Tài khoản để tạo VietQR.</Alert>;
        })()}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setQrTarget(null)}>Đóng</Button>
        <Button startIcon={<Copy size={16}/>} disabled={!qrTarget || !getPaymentQr(qrTarget.bill, qrTarget.person, qrTarget.amount)} onClick={() => void copyBillPayment()}>Sao chép thông tin</Button>
        <Button startIcon={<Share2 size={16}/>} disabled={!qrTarget || !getPaymentQr(qrTarget.bill, qrTarget.person, qrTarget.amount)} onClick={() => void shareBillQr()}>Gửi QR cho người này</Button>
      </DialogActions>
    </Dialog>
    <Dialog open={!!deleteFundTarget} onClose={() => setDeleteFundTarget(null)} fullWidth maxWidth="xs" slotProps={{ paper:{ sx:{ borderRadius:3 } } }}><DialogTitle sx={{pb:.5}}>Xóa quỹ chung?</DialogTitle><DialogContent><Typography color="text.secondary">Quỹ “{deleteFundTarget?.name}” sẽ bị xóa. Các bill đã gắn với quỹ vẫn được giữ lại.</Typography></DialogContent><DialogActions sx={{px:3,pb:2.5}}><Button onClick={() => setDeleteFundTarget(null)}>Giữ lại</Button><Button color="error" variant="contained" onClick={() => void deleteFund()}>Xóa quỹ</Button></DialogActions></Dialog>
    <Dialog open={!!deleteBillTarget} onClose={() => setDeleteBillTarget(null)} fullWidth maxWidth="xs" slotProps={{ paper:{ sx:{ borderRadius:3 } } }}><DialogTitle sx={{pb:.5}}>Xóa bill này?</DialogTitle><DialogContent><Typography color="text.secondary">“{deleteBillTarget?.name}” và các khoản đối soát liên quan sẽ bị xóa khỏi sổ chung.</Typography></DialogContent><DialogActions sx={{px:3,pb:2.5}}><Button onClick={() => setDeleteBillTarget(null)}>Giữ lại</Button><Button color="error" variant="contained" onClick={() => void deleteBill()}>Xóa bill</Button></DialogActions></Dialog>
    <Dialog open={!!acceptTarget} onClose={() => setAcceptTarget(null)} fullWidth maxWidth="xs"><DialogTitle>Chấp thuận khoản góp quỹ</DialogTitle><DialogContent><Stack spacing={1.5} sx={{pt:1}}><Alert severity="info">Khi chấp thuận, Finora sẽ ghi khoản chi {money(acceptTarget?.amount || 0)} vào sổ và trừ số dư tài khoản bạn chọn.</Alert><Typography variant="body2">{acceptTarget ? `Khoản góp vào quỹ “${acceptTarget.name}”.` : ''}</Typography><TextField select label="Trừ từ tài khoản" value={acceptAccountId} onChange={e => setAcceptAccountId(e.target.value)}>{data.accounts.map(account => <MenuItem key={account.id} value={account.id}>{account.name}</MenuItem>)}</TextField></Stack></DialogContent><DialogActions><Button onClick={() => setAcceptTarget(null)}>Để sau</Button><Button disabled={!acceptAccountId || data.accounts.length === 0} variant="contained" onClick={() => void acceptAndRecord()}>Chấp thuận & ghi khoản chi</Button></DialogActions></Dialog>
    <Dialog open={!!settleTarget} onClose={() => setSettleTarget(null)} fullWidth maxWidth="xs"><DialogTitle>Ghi nhận tiền đã thu</DialogTitle><DialogContent><Stack spacing={1.5} sx={{pt:1}}><Typography>{settleTarget?.person} còn nợ {money(settleTarget?.amountLeft || 0)}. Khi xác nhận, khoản thu được cộng vào tài khoản nhận.</Typography><MuiCurrencyInput label="Số tiền nhận lần này (₫)" value={settlementAmount} onChange={setSettlementAmount} /><TextField select label="Cộng vào tài khoản" value={settlementAccountId} onChange={e => setSettlementAccountId(e.target.value)}>{data.accounts.map(account => <MenuItem key={account.id} value={account.id}>{account.name}</MenuItem>)}</TextField></Stack></DialogContent><DialogActions><Button onClick={() => setSettleTarget(null)}>Hủy</Button><Button disabled={!canEditWorkspace || !settlementAccountId} variant="contained" onClick={() => void settleShare()}>Ghi thu & cộng tiền</Button></DialogActions></Dialog>
  </Box>;
}
