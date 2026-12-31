import { ResponsiveTabs } from '../../components/ui/ResponsiveTabs';
import { useEffect, useMemo, useState } from 'react';
import { Box, Card, Chip, MenuItem, Stack, Tab, TextField, Typography } from '@mui/material';
import { History, ArrowDownLeft, ArrowUpRight, PiggyBank, HandCoins, Users, TrendingUp } from 'lucide-react';
import { useFinance } from '../../store';
import { money } from '../../lib/finance';
import { formatVnDate } from '../../lib/dateUtils';
import { PageHead } from '../../components/ui';
import { PrivateAmount } from '../../components/common/PrivateAmount';
import { listFamilyWorkspaces } from '../../services/familyWorkspaceService';
import type { FamilyWorkspace } from '../../types/familyWorkspace';
import { VirtualizedList } from '../../components/ui/VirtualizedList';
import { BankNotificationSuggestions } from '../../components/family/BankNotificationSuggestions';

type Entry = { id: string; date: string; title: string; detail: string; amount: number; kind: string; tone?: 'income' | 'expense' | 'debt' | 'savings' | 'assets' | 'cashflow'; icon: typeof History };

const investmentActionName: Record<string, string> = {
  BUY: 'Mua', SELL: 'Bán', DEPOSIT_FUND: 'Góp quỹ', REDEEM_FUND: 'Rút quỹ', DIVIDEND_CASH: 'Cổ tức tiền mặt',
  DIVIDEND_STOCK: 'Cổ tức cổ phiếu', RIGHTS_ISSUE: 'Quyền mua', BOND_COUPON: 'Coupon trái phiếu',
  MATURITY: 'Đáo hạn', STOCK_SPLIT: 'Tách/gộp cổ phiếu', TRANSFER_ACCOUNT: 'Chuyển tài khoản', ADJUSTMENT: 'Điều chỉnh'
};

export default function ActivityHistory() {
  const data = useFinance(s => s.data)!;
  const [filter, setFilter] = useState('all');
  const [section, setSection] = useState<'history' | 'actions'>('history');
  const [workspaces, setWorkspaces] = useState<FamilyWorkspace[]>([]);
  useEffect(() => { let active = true; void listFamilyWorkspaces().then(items => { if (active) setWorkspaces(items); }).catch(() => undefined); return () => { active = false; }; }, [data.user.id]);
  const entries = useMemo(() => {
    const linkedIds = new Set(data.transactions.map(tx => tx.id));
    const all: Entry[] = data.transactions.map(tx => ({ id: `tx:${tx.id}`, date: tx.date, title: tx.name, detail: `${tx.type === 'income' ? 'Thu nhập' : tx.type === 'transfer' ? 'Chuyển tiền' : 'Chi tiêu'} · ${data.accounts.find(a => a.id === tx.accountId)?.name || 'Tài khoản'}`, amount: tx.amount, kind: 'transaction', tone: tx.type === 'transfer' ? 'cashflow' : tx.type, icon: tx.type === 'income' ? ArrowDownLeft : ArrowUpRight }));
    for (const debt of data.debts || []) for (const p of debt.payments || []) all.push({ id: `debt:${debt.id}:${p.id}`, date: p.date, title: debt.kind === 'owed' ? `Trả nợ · ${debt.name}` : `Thu nợ · ${debt.name}`, detail: p.note || 'Lịch sử thanh toán nợ', amount: p.amount, kind: 'debt', tone: debt.kind === 'owed' ? 'debt' : 'income', icon: HandCoins });
    for (const goal of data.goals || []) for (const c of goal.contributions || []) all.push({ id: `goal:${goal.id}:${c.id}`, date: c.date, title: `Góp tiết kiệm · ${goal.name}`, detail: data.accounts.find(a => a.id === c.accountId)?.name || 'Mục tiêu tiết kiệm', amount: c.amount, kind: 'savings', tone: 'savings', icon: PiggyBank });
    for (const tx of data.investmentTransactions || []) all.push({ id: `investment:${tx.id}`, date: tx.date, title: `${investmentActionName[tx.type] || tx.type} · ${tx.symbol}`, detail: [tx.quantity ? `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 4 }).format(tx.quantity)} đơn vị` : '', tx.note].filter(Boolean).join(' · ') || 'Giao dịch đầu tư', amount: tx.totalAmount, kind: 'investment', tone: 'assets', icon: TrendingUp });
    for (const contract of data.incomeContracts || []) for (const milestone of contract.milestones || []) if (milestone.status === 'received' && milestone.receivedDate && (!milestone.transactionId || !linkedIds.has(milestone.transactionId))) all.push({ id: `contract:${contract.id}:${milestone.id}`, date: milestone.receivedDate, title: `Thu theo hợp đồng · ${contract.title}`, detail: milestone.name, amount: milestone.amount, kind: 'transaction', tone: 'income', icon: ArrowDownLeft });
    for (const bill of data.billSplits || []) for (const share of bill.shares || []) if (share.paidAt && (!share.transactionId || !linkedIds.has(share.transactionId))) all.push({ id: `bill:${bill.id}:${share.id}`, date: share.paidAt, title: `Thanh toán chia bill · ${bill.name}`, detail: share.person, amount: share.paidAmount, kind: 'shared', icon: Users });
    for (const fund of data.sharedFunds || []) {
      for (const c of fund.contributions || []) if (c.paidAt && (!c.transactionId || !linkedIds.has(c.transactionId))) all.push({ id: `fund-in:${fund.id}:${c.id}`, date: c.paidAt, title: `Đóng góp quỹ · ${fund.name}`, detail: c.memberName, amount: c.amount, kind: 'shared', tone: 'savings', icon: Users });
      for (const e of fund.expenses || []) if (!e.transactionId || !linkedIds.has(e.transactionId)) all.push({ id: `fund-out:${fund.id}:${e.id}`, date: e.date, title: `Chi quỹ · ${fund.name}`, detail: e.name, amount: e.amount, kind: 'shared', tone: 'expense', icon: Users });
    }
    for (const workspace of workspaces) {
      for (const event of workspace.activityLog || []) all.push({ id: `wsaudit:${workspace.id}:${event.id}`, date: event.date.slice(0, 10), title: `${event.action === 'created' ? 'Tạo' : event.action === 'updated' ? 'Sửa' : 'Xóa'} · ${event.title}`, detail: `${event.entityType} · ${event.detail} · ${event.actor || 'Thành viên'} · ${workspace.name}`, amount: event.amount ?? event.previousAmount ?? 0, kind: 'audit', icon: History });
      for (const bill of workspace.billSplits || []) for (const share of bill.shares || []) if (share.paidAt && (!share.transactionId || !linkedIds.has(share.transactionId))) all.push({ id: `wsbill:${workspace.id}:${bill.id}:${share.id}`, date: share.paidAt, title: `Thanh toán chia bill · ${bill.name}`, detail: `${share.person} · ${workspace.name}`, amount: share.paidAmount, kind: 'shared', icon: Users });
      for (const fund of workspace.sharedFunds || []) {
        for (const c of fund.contributions || []) if (c.paidAt && (!c.transactionId || !linkedIds.has(c.transactionId))) all.push({ id: `wsfund-in:${workspace.id}:${fund.id}:${c.id}`, date: c.paidAt, title: `Đóng góp quỹ · ${fund.name}`, detail: `${c.memberName} · ${workspace.name}`, amount: c.amount, kind: 'shared', tone: 'savings', icon: Users });
        for (const e of fund.expenses || []) if (!e.transactionId || !linkedIds.has(e.transactionId)) all.push({ id: `wsfund-out:${workspace.id}:${fund.id}:${e.id}`, date: e.date, title: `Chi quỹ · ${fund.name}`, detail: `${e.name} · ${workspace.name}`, amount: e.amount, kind: 'shared', tone: 'expense', icon: Users });
      }
    }
    for (const event of data.activityLog || []) all.push({ id: `audit:${event.id}`, date: event.date.slice(0, 10), title: `${event.action === 'created' ? 'Tạo' : event.action === 'updated' ? 'Sửa' : 'Xóa'} · ${event.title}`, detail: `${event.entityType} · ${event.detail} · ${event.actor || 'Bạn'}`, amount: event.amount ?? event.previousAmount ?? 0, kind: 'audit', icon: History });
    return all.sort((a, b) => b.date.localeCompare(a.date));
  }, [data, workspaces]);
  const visible = filter === 'all' ? entries : entries.filter(item => item.kind === filter);
  return <Box className="activity-history-page"><PageHead eyebrow="NHẬT KÝ TÀI CHÍNH" title="Lịch sử hoạt động" subtitle="Theo dõi hoạt động tài chính và rà soát gợi ý từ thông báo ngân hàng." actions={<History size={22} />} />
    <ResponsiveTabs value={section} onChange={(_, value) => setSection(value)} sx={{ mb: 2 }} aria-label="Lịch sử và đề xuất hành động">
      <Tab value="history" label="Lịch sử hoạt động" />
      <Tab value="actions" label="Đề xuất hành động" />
    </ResponsiveTabs>
    {section === 'actions' ? <BankNotificationSuggestions compact={false} /> : <>
    <Card className="activity-filter-card" variant="outlined" sx={{ mb: 1.5, p: { xs: 1.25, sm: 1.5 }, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(220px, 300px) minmax(0, 1fr)' }, alignItems: 'center', gap: 1.25 }}>
      <TextField select size="small" label="Loại hoạt động" value={filter} onChange={e => setFilter(e.target.value)} fullWidth>
        <MenuItem value="all">Tất cả hoạt động</MenuItem><MenuItem value="transaction">Giao dịch & thu nhập</MenuItem><MenuItem value="debt">Nợ</MenuItem><MenuItem value="savings">Tiết kiệm</MenuItem><MenuItem value="investment">Đầu tư</MenuItem><MenuItem value="shared">Quỹ chung & chia bill</MenuItem><MenuItem value="audit">Nhật ký tạo, sửa, xóa</MenuItem>
      </TextField>
      <Box sx={{ display: 'flex', justifyContent: { xs: 'space-between', sm: 'flex-end' }, alignItems: 'center', gap: 1 }}>
        <Typography variant="body2" color="text.secondary">{filter === 'all' ? 'Toàn bộ nhật ký' : 'Đang lọc theo mục đã chọn'}</Typography>
        <Chip size="small" variant="outlined" label={`${visible.length} hoạt động`} />
      </Box>
    </Card>
    {visible.length ? <VirtualizedList items={visible} getKey={item => item.id} estimateHeight={76} renderItem={item => { const Icon = item.icon; return <Card className="activity-entry-card" variant="outlined" sx={{ p: 1.25, mb: 0.75 }}><Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}><Box className="activity-entry-icon" sx={{ width: 34, height: 34, borderRadius: 1.5, bgcolor: 'action.hover', display: 'grid', placeItems: 'center', flexShrink: 0 }}><Icon size={16}/></Box><Box sx={{ flex: 1, minWidth: 0 }}><Typography className="activity-entry-title" sx={{ fontWeight: 650, fontSize: 14 }}>{item.title}</Typography><Typography className="activity-entry-detail" variant="caption" color="text.secondary">{formatVnDate(item.date)} · {item.detail}</Typography></Box><Chip className="activity-entry-amount" size="small" data-money-tone={item.tone || 'assets'} sx={{ bgcolor: 'var(--money-card-tone)', color: 'var(--money-card-ink)', fontWeight: 700 }} label={<PrivateAmount>{money(item.amount)}</PrivateAmount>} /></Stack></Card>; }} /> : <Card variant="outlined" sx={{ p: 3, textAlign: 'center' }}><Typography color="text.secondary">Chưa có hoạt động trong mục này.</Typography></Card>}
    </>}
  </Box>;
}
