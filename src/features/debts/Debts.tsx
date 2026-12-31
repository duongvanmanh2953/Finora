import { MoneyComparison } from '../../components/common/MoneyComparison';
import { InteractiveDonut } from '../../components/charts/InteractiveDonut';
import { ResponsiveTabs } from '../../components/ui/ResponsiveTabs';
import React, { useState } from 'react';
import { MoneyMetrics, moneyCardStyle } from '../../components/common/MoneyMetrics';
import { PrivateAmount } from '../../components/common/PrivateAmount';
import { Plus, Pencil, Trash2, History, Bell, Send, Copy, AlertTriangle, CheckCircle2, LayoutGrid, List, RotateCw } from 'lucide-react';
import {
  Box,
  Button,
  Card,
  Typography,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  ToggleButtonGroup,
  ToggleButton,
  Tab,
  IconButton,
  Tooltip,
  FormControlLabel,
  Checkbox
} from '@mui/material';

import { useFinance } from '../../store';
import { balance, dateLabel, debtRemaining, money, uid, todayKey } from '../../lib/finance';
import { Confirm, PageHead, Progress } from '../../components/ui';
import { HelpButton } from '../../components/HelpButton';
import { AddToOverviewButton } from '../../components/common/AddToOverviewButton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ItemActionMenu } from '../../components/ItemActionMenu';
import { DebtLogoBadge } from '../../lib/brandBadges';
import {
  MuiTextField,
  MuiSelect,
  MuiCurrencyInput,
  MuiDatePicker
} from '../../components/mui/MuiInputs';
import type { Debt, DebtPayment, Transaction } from '../../types';
import { DebtPayoffPlanner } from './DebtPayoffPlanner';
import { FullscreenChartTooltip as ChartTooltip, FullscreenButton, ExpandableChart, FullscreenModal } from '../../components/ui/FullscreenModal';
import { evaluateInvestmentAndFinances } from '../../lib/investmentAdvisoryEngine';
import { AlertTitle } from '@mui/material';
import { Bar, BarChart, Legend, CartesianGrid, ResponsiveContainer, XAxis, YAxis } from 'recharts';

const DEBT_SOURCE_LABELS: Record<NonNullable<Debt['sourceType']>, string> = {
  bank: 'Ngân hàng', credit_card: 'Thẻ tín dụng', installment: 'Vay trả góp / BNPL',
  personal: 'Vay cá nhân', pawn: 'Cầm đồ', other: 'Khác'
};

export default function Debts() {
  const data = useFinance(s => s.data)!;
  const balanceVisible = useFinance(s => s.balanceVisible);
  const update = useFinance(s => s.update);
  const notify = useFinance(s => s.notify);
  const syncNow = useFinance(s => s.syncNow);
  const load = useFinance(s => s.load);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      if (syncNow) await syncNow();
      else if (load) await load();
      notify('Đã cập nhật dữ liệu sổ nợ mới nhất!');
    } catch {
      notify({ message: 'Không thể làm mới dữ liệu. Vui lòng kiểm tra kết nối!', severity: 'error' });
    } finally {
      setRefreshing(false);
    }
  };

  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Debt | null>(null);
  const [deleting, setDeleting] = useState<Debt | null>(null);
  const [pay, setPay] = useState<Debt | null>(null);
  const [confirmPayment, setConfirmPayment] = useState(false);
  const [history, setHistory] = useState<Debt | null>(null);
  const [reminderDebt, setReminderDebt] = useState<Debt | null>(null);
  const [copiedReminder, setCopiedReminder] = useState(false);
  const [amount, setAmount] = useState('');
  const [account, setAccount] = useState(data.accounts[0]?.id || '');
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [debtPieOpen, setDebtPieOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(6);
  const [activeKind, setActiveKind] = useState<Debt['kind']>('owed');
  const [noDeadline, setNoDeadline] = useState(false);

  const blank = {
    name: '',
    kind: 'owed' as Debt['kind'],
    sourceType: 'bank' as NonNullable<Debt['sourceType']>,
    principal: '',
    startDate: todayKey(),
    dueDate: '',
    interestRate: '0',
    interestType: 'none' as NonNullable<Debt['interestType']>,
    minimumPayment: '0'
  };
  const [form, setForm] = useState(blank);

  const start = (d?: Debt) => {
    setEdit(d || null);
    setNoDeadline(Boolean(d && !d.dueDate));
    setForm(
      d
        ? {
            name: d.name,
            kind: d.kind,
            sourceType: d.sourceType || 'other',
            principal: String(d.principal),
            startDate: d.startDate,
            dueDate: d.dueDate || '',
            interestRate: String(d.interestRate || 0),
            interestType: d.interestType || ((d.interestRate || 0) > 0 ? 'compound' : 'none'),
            minimumPayment: String(d.minimumPayment || 0)
          }
        : { ...blank, kind: activeKind }
    );
    setError('');
    setOpen(true);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const principal = Number(form.principal),
      interestRate = Number(form.interestRate),
      minimumPayment = Number(form.minimumPayment);
    if (!form.name.trim() || !Number.isInteger(principal) || principal <= 0 || (form.dueDate && form.dueDate < form.startDate) || interestRate < 0 || !Number.isInteger(minimumPayment) || minimumPayment < 0) {
      setError('Kiểm tra tên, số tiền và ngày hạn trả');
      return;
    }
    update(x => ({
      ...x,
      debts: edit
        ? x.debts.map(d => (d.id === edit.id ? { ...d, ...form, dueDate: noDeadline ? undefined : (form.dueDate || undefined), principal, interestRate: form.interestType === 'none' ? 0 : interestRate, minimumPayment } : d))
        : [...x.debts, { id: uid(), ...form, dueDate: noDeadline ? undefined : (form.dueDate || undefined), principal, interestRate: form.interestType === 'none' ? 0 : interestRate, minimumPayment, payments: [] }]
    }));
    setOpen(false);
  };

  const record = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pay) return;
    const n = Number(amount),
      a = data.accounts.find(x => x.id === account);
    if (!Number.isInteger(n) || n <= 0 || n > debtRemaining(pay) || !a) {
      setError('Số tiền phải hợp lệ và không vượt quá số dư nợ');
      return;
    }
    if (pay.kind === 'owed' && balance(a, data.transactions) < n) {
      setError('Số dư tài khoản không đủ');
      return;
    }

    setError('');
    setConfirmPayment(true);
  };

  const confirmRecord = () => {
    if (!pay) return;
    const n = Number(amount);
    const a = data.accounts.find(x => x.id === account);
    if (!Number.isInteger(n) || n <= 0 || n > debtRemaining(pay) || !a) {
      setError('Số tiền hoặc tài khoản đã thay đổi. Vui lòng kiểm tra lại.');
      setConfirmPayment(false);
      return;
    }
    if (pay.kind === 'owed' && balance(a, data.transactions) < n) {
      setError('Số dư tài khoản không đủ');
      setConfirmPayment(false);
      return;
    }
    const date = todayKey();
    const transaction: Transaction = {
      id: uid(),
      name: pay.kind === 'owed' ? `Trả nợ · ${pay.name}` : `Thu hồi nợ · ${pay.name}`,
      amount: n,
      type: 'transfer',
      accountId: pay.kind === 'owed' ? account : 'external-debt',
      toAccountId: pay.kind === 'lent' ? account : undefined,
      date,
      method: 'Chuyển khoản',
      note: 'Thanh toán khoản nợ; không tính thu chi',
      status: 'completed'
    };

    update(x => ({
      ...x,
      debts: x.debts.map(d =>
        d.id === pay.id
          ? { ...d, payments: [...d.payments, { id: uid(), amount: n, date, note: 'Thanh toán' }] }
          : d
      ),
      transactions: [transaction, ...x.transactions]
    }));

    setConfirmPayment(false);
    setPay(null);
    setAmount('');
    setError('');
  };

  const handleDeletePayment = (debtId: string, paymentId: string) => {
    update(d => ({
      ...d,
      debts: d.debts.map(debt =>
        debt.id === debtId
          ? { ...debt, payments: debt.payments.filter(p => p.id !== paymentId) }
          : debt
      )
    }), 'Đã xóa bản ghi thanh toán nợ!');
    setHistory(prev => (prev ? { ...prev, payments: prev.payments.filter(p => p.id !== paymentId) } : null));
  };

  const owed = data.debts
    .filter(d => d.kind === 'owed')
    .reduce((n, d) => n + debtRemaining(d), 0);
  const lent = data.debts
    .filter(d => d.kind === 'lent')
    .reduce((n, d) => n + debtRemaining(d), 0);

  const visibleDebts = data.debts.filter(d => d.kind === activeKind);
  const openDebts = visibleDebts.filter(d => debtRemaining(d) > 0);
  const totalPrincipal = visibleDebts.reduce((sum, d) => sum + d.principal, 0);
  const totalPaid = visibleDebts.reduce((sum, d) => sum + Math.max(0, d.principal - debtRemaining(d)), 0);
  const overdueDebts = openDebts.filter(d => d.dueDate && d.dueDate < todayKey());
  const dueWithin30Days = openDebts.filter(d => d.dueDate && d.dueDate <= new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));
  const activeTotal = activeKind === 'owed' ? owed : lent;

  const dueDebts = visibleDebts.filter(
    d =>
      debtRemaining(d) > 0 &&
      Boolean(d.dueDate) && d.dueDate! <= new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const recommendations = evaluateInvestmentAndFinances(data).recommendations.filter(r => activeKind === 'owed'
    ? r.id === 'rec-debt-clearance'
    : r.id === 'rec-debt-collection-overdue');
  const debtComposition = visibleDebts.map((debt, index) => ({
    id: debt.id,
    name: debt.name,
    value: debtRemaining(debt),
    color: ['var(--chart-expense)', 'var(--chart-series-4)', 'var(--chart-series-1)', 'var(--chart-income)', 'var(--chart-series-5)', 'var(--chart-series-6)'][index % 6]
  })).filter(debt => debt.value > 0);
  const repaymentProgress = visibleDebts.map(debt => ({
    name: debt.name,
    paid: Math.max(0, debt.principal - debtRemaining(debt)),
    remaining: debtRemaining(debt)
  })).filter(debt => debt.paid + debt.remaining > 0);

  return (
    <>
      <PageHead
        eyebrow="VAY TÀI CHÍNH & NỢ TÀI CHÍNH"
        title="Vay tài chính, nợ tài chính"
        subtitle="Theo dõi dư nợ, lãi suất, lịch đáo hạn và kế hoạch hoàn trả."
        actions={
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <HelpButton pageKey="debts" />
            <Tooltip title="Làm mới & gọi lại API cập nhật dữ liệu sổ nợ mới nhất">
              <Button
                variant="outlined"
                size="small"
                startIcon={<RotateCw size={14} className={refreshing ? 'animate-spin' : ''} />}
                onClick={handleRefresh}
                disabled={refreshing}
                sx={{ fontWeight: 600, borderRadius: '4px', textTransform: 'none', height: 36 }}
              >
                {refreshing ? 'Đang cập nhật...' : 'Cập nhật'}
              </Button>
            </Tooltip>
            <AddToOverviewButton moduleId="debts" moduleName="Vay & Nợ tài chính" />
            <Button
              id="tour-debts-add-btn"
              variant="contained"
              startIcon={<Plus size={15} />}
              onClick={() => start()}
              sx={{
                bgcolor: 'var(--accent-income-fill)',
                '&:hover': { bgcolor: '#0D7A55' },
                fontWeight: 600,
                borderRadius: '4px',
                boxShadow: '0 2px 6px rgba(21, 150, 107, 0.25)'
              }}
            >
              {activeKind === 'owed' ? 'Thêm khoản vay' : 'Thêm khoản cho vay'}
            </Button>
          </Box>
        }
      />

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3, pb: 0.5 }}>
        <ResponsiveTabs
          value={activeKind}
          onChange={(_, value: Debt['kind']) => { setActiveKind(value); setPage(0); }}
          variant="scrollable"
          scrollButtons={false}
          className="no-scrollbar"
          aria-label="Phân loại khoản vay và cho vay"
          sx={{ minHeight: 38, '& .MuiTabs-scroller': { overflowX: 'auto !important' } }}
        >
          <Tab value="owed" label="Vay tài chính" />
          <Tab value="lent" label="Nợ cần thu" />
        </ResponsiveTabs>
      </Box>

      {/* Due Date Radar Banner */}
      {dueDebts.length > 0 && (
        <Card
          variant="outlined"
          sx={{
            mb: 2.5,
            p: 2,
            borderRadius: '6px',
            bgcolor: 'action.hover',
            border: '1.5px solid #d97706'
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
            <Bell size={18} color="#d97706" />
            <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#d97706' }}>
              Lịch nhắc nợ đến hạn ({dueDebts.length} khoản cần lưu ý)
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
            {dueDebts.map(d => {
              const rem = debtRemaining(d);
              const isOverdue = Boolean(d.dueDate && d.dueDate < todayKey());
              return (
                <Chip
                  key={d.id}
                  icon={isOverdue ? <AlertTriangle size={12} color="#dc2626" /> : <Bell size={12} color="#d97706" />}
                  label={balanceVisible ? `${d.kind === 'owed' ? 'Cần trả' : 'Cần thu'} ${d.name}: ${money(rem)} (${isOverdue ? 'Quá hạn' : d.dueDate ? `Hạn ${dateLabel(d.dueDate)}` : 'Vô thời hạn'})` : `${d.kind === 'owed' ? 'Cần trả' : 'Cần thu'} ${d.name}: ••••••`}
                  size="small"
                  onClick={() => (d.kind === 'lent' ? setReminderDebt(d) : setPay(d))}
                  sx={{
                    fontWeight: 600,
                    cursor: 'pointer',
                    bgcolor: isOverdue ? '#fef0ef' : '#fff3e1',
                    color: isOverdue ? '#dc2626' : '#d97706'
                  }}
                />
              );
            })}
          </Box>
        </Card>
      )}

      {activeKind === 'owed' && <DebtPayoffPlanner debts={data.debts.filter(d => d.kind === 'owed')} />}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 2, mb: 2 }}>
      <Card variant="outlined" sx={{ p: { xs: 1.75, sm: 2.25 }, borderRadius: '8px' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}><Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Tỷ trọng {activeKind === 'owed' ? 'dư nợ' : 'khoản cần thu'}</Typography><FullscreenButton onClick={() => setDebtPieOpen(true)} title="Mở biểu đồ tỷ trọng dạng lớn" /></Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Phân bổ theo số dư còn lại của từng khoản.</Typography>
        {debtComposition.length ? <Box id="debt-composition-chart"><InteractiveDonut items={debtComposition.map(item => ({ ...item, label: item.name }))} totalLabel={activeKind === 'owed' ? 'Tổng dư nợ' : 'Tổng cần thu'} visible={balanceVisible} height={220} /></Box> : <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>Chưa có số dư để thể hiện tỷ trọng.</Typography>}
      </Card>
      <FullscreenModal open={debtPieOpen} onClose={() => setDebtPieOpen(false)} title={activeKind === 'owed' ? 'Tỷ trọng dư nợ' : 'Tỷ trọng khoản cần thu'}>
        <InteractiveDonut items={debtComposition.map(item => ({ ...item, label: item.name }))} totalLabel={activeKind === 'owed' ? 'Tổng dư nợ' : 'Tổng cần thu'} visible={balanceVisible} />
      </FullscreenModal>
      <Card variant="outlined" sx={{ p: { xs: 1.75, sm: 2.25 }, borderRadius: '8px' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}><Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{activeKind === 'owed' ? 'Đã trả và còn phải trả' : 'Đã thu và còn cần thu'}</Typography></Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Mỗi thanh là tổng khoản vay; màu xanh là {activeKind === 'owed' ? 'đã trả' : 'đã thu'}, màu {activeKind === 'owed' ? 'đỏ là còn phải trả' : 'vàng là còn cần thu'}.</Typography>
        {repaymentProgress.length ? <ExpandableChart id="debt-repayment-chart" title="Tiến độ trả và thu hồi nợ" height={Math.max(180, repaymentProgress.length * 42 + 30)}><ResponsiveContainer width="100%" height="100%"><BarChart data={repaymentProgress} layout="vertical" barCategoryGap={12} margin={{ left: 8, right: 16, top: 4, bottom: 40 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} vertical={{ stroke: 'var(--mui-palette-divider, #e5e7eb)' }} />
          <XAxis type="number" hide /><Legend verticalAlign="middle" wrapperStyle={{ top: 'auto', bottom: 0, fontSize: 12 }} />
          <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 12, fill: 'var(--mui-palette-text-secondary, #64748b)' }} tickLine={false} axisLine={false} />
          <ChartTooltip cursor={false} formatter={value => balanceVisible ? money(Number(value)) : '••••••'} />
          <Bar dataKey="paid" name={activeKind === 'owed' ? 'Đã trả' : 'Đã thu'} stackId="total" fill="var(--chart-income)" radius={[4, 0, 0, 4]} isAnimationActive={false} activeBar={false} />
          <Bar dataKey="remaining" name={activeKind === 'owed' ? 'Còn phải trả' : 'Còn cần thu'} stackId="total" fill={activeKind === 'owed' ? 'var(--chart-expense)' : 'var(--chart-series-4)'} radius={[0, 4, 4, 0]} isAnimationActive={false} activeBar={false} />
        </BarChart></ResponsiveContainer></ExpandableChart> : <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>Chưa có khoản để thể hiện tiến độ.</Typography>}
      </Card>
      </Box>

      {recommendations.length > 0 && (
        <Alert severity="warning" sx={{ mb: 2, borderRadius: '8px' }}>
          <AlertTitle sx={{ fontWeight: 700 }}>Khuyến nghị tài chính · Khoản vay</AlertTitle>
          {recommendations.map(item => <Typography key={item.id} variant="body2" sx={{ mt: 0.5 }}><strong>{item.title}</strong> — {item.summary}</Typography>)}
          <Typography variant="caption" sx={{ display: 'block', mt: 1 }}>Gợi ý tham khảo theo dữ liệu hiện có; hãy đối chiếu hợp đồng và phí thực tế trước khi quyết định.</Typography>
        </Alert>
      )}

      <section id="tour-debts-summary" aria-label={activeKind === 'owed' ? 'Tổng hợp nợ phải trả' : 'Tổng hợp khoản cho vay'}>
        <MoneyMetrics items={[
          { label: activeKind === 'owed' ? 'Tổng dư nợ phải trả' : 'Tổng cần thu hồi', value: activeTotal, tone: activeKind === 'owed' ? 'debt' : 'income', rows: [
            { label: 'Tổng gốc ban đầu', value: <PrivateAmount>{money(totalPrincipal)}</PrivateAmount> },
            { label: activeKind === 'owed' ? 'Đã trả' : 'Đã thu', value: <PrivateAmount>{money(totalPaid)}</PrivateAmount> }
          ], progress: totalPrincipal > 0 ? totalPaid / totalPrincipal * 100 : undefined, progressLabel: activeKind === 'owed' ? 'Tiến độ trả nợ' : 'Tiến độ thu hồi', detail: 'Tổng hợp theo nhóm khoản vay đang chọn' },
          { label: 'Khoản đang theo dõi', value: openDebts.length, format: 'count', tone: 'assets', rows: [
            { label: 'Đã tất toán', value: visibleDebts.length - openDebts.length },
            { label: 'Chưa có ngày đến hạn', value: openDebts.filter(d => !d.dueDate).length }
          ], detail: `${visibleDebts.length} khoản trong sổ ${activeKind === 'owed' ? 'đi vay' : 'cho vay'}` },
          { label: 'Đến hạn trong 30 ngày', value: dueWithin30Days.reduce((sum, d) => sum + debtRemaining(d), 0), tone: overdueDebts.length ? 'expense' : 'budget', rows: [
            { label: 'Số khoản đến hạn', value: dueWithin30Days.length },
            { label: 'Trong đó đã quá hạn', value: overdueDebts.length }
          ], detail: 'Bao gồm dư nợ của các khoản đã quá hạn' }
        ]} />
      </section>

      {/* View Mode Toggle Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
          {activeKind === 'owed' ? 'Danh sách khoản tôi đi vay' : 'Danh sách khoản tôi cho vay'} ({visibleDebts.length})
        </Typography>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: { xs: 'none', sm: 'inline-block' } }}>
            Chế độ xem:
          </Typography>
          <ToggleButtonGroup
            value={viewMode}
            exclusive
            onChange={(_, val) => val && setViewMode(val)}
            size="small"
            sx={{
              bgcolor: 'action.hover',
              p: 0.3,
              borderRadius: '4px',
              '& .MuiToggleButton-root': {
                borderRadius: '4px',
                border: 'none',
                px: 1.25,
                py: 0.5,
                fontWeight: 600,
                fontSize: '0.78rem',
                '&.Mui-selected': {
                  bgcolor: 'primary.main',
                  color: '#FFFFFF'
                }
              }
            }}
          >
            <ToggleButton value="grid" aria-label="Xem ô lưới">
              <LayoutGrid size={14} style={{ marginRight: 6 }} /> Ô lưới
            </ToggleButton>
            <ToggleButton value="table" aria-label="Xem danh sách">
              <List size={14} style={{ marginRight: 6 }} /> Danh sách
            </ToggleButton>
          </ToggleButtonGroup>
        </Box>
      </Box>

      {viewMode === 'grid' ? (
        /* ========================================== */
        /* BENTO GRID VIEW OF DEBTS                   */
        /* ========================================== */
        <Box>
          {visibleDebts.length === 0 ? (
            <Card variant="outlined" sx={{ p: { xs: 2.5, sm: 3 }, textAlign: 'left', border: 0, borderRadius: '8px', bgcolor: 'background.paper', boxShadow: 'var(--card-rest-shadow)' }}>
              <Typography variant="subtitle2" sx={{ color: 'text.primary', fontWeight: 600, mb: 0.5 }}>
                Sổ nợ đang trống
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1.5 }}>
                {activeKind === 'owed' ? 'Theo dõi khoản bạn đang vay, lịch trả và dư nợ còn lại.' : 'Theo dõi khoản bạn cho người khác vay, lịch thu hồi và số dư còn phải thu.'}
              </Typography>
              <Button size="small" variant="contained" startIcon={<Plus size={14} />} onClick={() => start()}>
                {activeKind === 'owed' ? 'Thêm khoản vay' : 'Thêm khoản cho vay'}
              </Button>
            </Card>
          ) : (
            <div className="tiles">
            {visibleDebts
              .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
              .map(d => {
                const remaining = debtRemaining(d);
                const overdue = Boolean(d.dueDate && d.dueDate < todayKey()) && remaining > 0;
                return (
                  <Card
                    variant="outlined"
                    className="card tile debt-record-card"
                    style={moneyCardStyle(overdue ? 'expense' : d.kind === 'owed' ? 'debt' : 'income')}
                    key={d.id}
                    sx={{
                      borderRadius: '12px',
                      borderColor: 'var(--metric-border)',
                      borderLeft: '3px solid var(--metric-accent)',
                      p: 2.5,
                      transition: 'all 0.2s ease',
                      '&:hover': {
                        borderColor: 'var(--metric-accent)'
                      }
                    }}
                  >
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                      <DebtLogoBadge debtName={d.name} lenderName={d.name} size="large" />
                      <StatusBadge
                        label={
                          remaining === 0
                            ? 'Đã tất toán'
                            : overdue
                            ? 'Quá hạn'
                            : d.kind === 'owed'
                            ? 'Phải trả'
                            : 'Cần thu'
                        }
                        status={remaining === 0 ? 'success' : overdue ? 'danger' : 'warning'}
                        variant="soft"
                        size="small"
                      />
                    </Box>

                    <Typography variant="h6" sx={{ fontWeight: 600, mb: 0.25, overflowWrap: 'anywhere' }}>
                      {d.name}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 1.5 }}>
                      {DEBT_SOURCE_LABELS[d.sourceType || 'other']} · Bắt đầu {dateLabel(d.startDate)} · {d.dueDate ? `Đáo hạn ${dateLabel(d.dueDate)}` : 'Vô thời hạn'}
                    </Typography>

                    <Typography variant="h5" sx={{ fontWeight: 600, mb: 1 }}>
                      <MoneyComparison actual={<PrivateAmount>{money(remaining)}</PrivateAmount>} reference={<PrivateAmount>{money(d.principal)}</PrivateAmount>} color="var(--metric-accent)" />
                    </Typography>

                    <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 1.5 }}>
                      Còn lại / Gốc ban đầu
                      {d.interestType === 'none' || (!d.interestType && !d.interestRate) ? ' · Không lãi' : ` · ${d.interestRate || 0}%/năm · ${d.interestType === 'simple' ? 'lãi đơn' : 'lãi kép'}`}
                    </Typography>

                    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, mb: 0.5, fontSize: 13 }}>
                      <span>{d.kind === 'owed' ? 'Đã trả' : 'Đã thu'} <strong style={{ color: d.kind === 'owed' ? 'var(--money-debt-accent)' : 'var(--money-income-accent)' }}><PrivateAmount>{money(Math.max(0, d.principal - remaining))}</PrivateAmount></strong></span>
                      <strong>{Math.round(d.principal > 0 ? ((d.principal - remaining) / d.principal) * 100 : 0)}%</strong>
                    </Box>
                    <Progress
                      label={d.kind === 'owed' ? `Tiến độ trả nợ ${d.name}` : `Tiến độ thu hồi ${d.name}`}
                      value={d.principal > 0 ? ((d.principal - remaining) / d.principal) * 100 : 0}
                      color={d.kind === 'owed' ? 'var(--money-debt-accent)' : 'var(--money-income-accent)'}
                    />

                    {/* Action Buttons: 1 Nút chính có màu + Nút More */}
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2, pt: 1.5, borderTop: '1px solid var(--border-subtle)' }}>
                      <Button
                        size="small"
                        variant="contained"
                        disabled={remaining === 0}
                        startIcon={<Plus size={14} />}
                        onClick={() => {
                          setPay(d);
                          setError('');
                        }}
                        sx={{
                          borderRadius: '4px',
                          fontWeight: 600,
                          fontSize: '0.78rem',
                          bgcolor: 'var(--brand-primary)',
                          color: '#FFFFFF',
                          boxShadow: 'none',
                          '&:hover': {
                            bgcolor: 'var(--brand-primary-hover)'
                          }
                        }}
                      >
                        {d.kind === 'owed' ? 'Ghi trả nợ' : 'Ghi thu hồi'}
                      </Button>

                      <ItemActionMenu
                        ariaLabel={`Tùy chọn khoản nợ ${d.name}`}
                        items={[
                          ...(d.kind === 'lent' && remaining > 0 ? [{
                            label: 'Soạn tin nhắc nợ lịch sự',
                            icon: <Send size={15} />,
                            onClick: () => {
                              setReminderDebt(d);
                              setCopiedReminder(false);
                            }
                          }] : []),
                          {
                            label: 'Lịch sử thanh toán',
                            icon: <History size={15} />,
                            onClick: () => setHistory(d)
                          },
                          {
                            label: 'Chỉnh sửa khoản nợ',
                            icon: <Pencil size={15} />,
                            onClick: () => start(d)
                          },
                          {
                            label: 'Xóa khoản nợ',
                            icon: <Trash2 size={15} />,
                            color: 'error' as const,
                            onClick: () => setDeleting(d)
                          }
                        ]}
                      />
                    </Box>
                  </Card>
                );
              })}
            </div>
          )}

          {/* Grid Pagination */}
          {visibleDebts.length > 0 && (
            <TablePagination
              component="div"
              count={visibleDebts.length}
              page={page}
              onPageChange={(_, p) => setPage(p)}
              rowsPerPage={rowsPerPage}
              onRowsPerPageChange={e => {
                setRowsPerPage(parseInt(e.target.value, 10));
                setPage(0);
              }}
              rowsPerPageOptions={[6, 12, 24]}
              labelRowsPerPage="Số thẻ / trang:"
              sx={{
                mt: 2,
                borderTop: '1px solid',
                borderColor: 'divider',
                bgcolor: 'background.paper',
                borderRadius: '4px'
              }}
            />
          )}
        </Box>
      ) : (
        /* ========================================== */
        /* TABLE VIEW OF DEBTS                        */
        /* ========================================== */
        <Card sx={{ p: 0, overflow: 'hidden', borderRadius: '6px' }}>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>Khoản nợ & Đối tác</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Phân loại</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600 }}>Số tiền gốc</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600 }}>Còn lại</TableCell>
                  <TableCell sx={{ fontWeight: 600, minWidth: 150 }}>Tiến độ thanh toán</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Hạn chót</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Trạng thái</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 600 }}>Thao tác</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {visibleDebts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} align="center" sx={{ py: 5, color: 'text.secondary' }}>
                      <Typography variant="body2" sx={{ color: 'text.secondary', fontStyle: 'italic' }}>
                        Chưa có khoản nợ trong sổ. Dùng nút “Thêm khoản nợ” ở đầu trang để bắt đầu.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  visibleDebts
                    .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                    .map(d => {
                    const remaining = debtRemaining(d);
                    const overdue = Boolean(d.dueDate && d.dueDate < todayKey()) && remaining > 0;
                    const pct = ((d.principal - remaining) / d.principal) * 100;
                    return (
                      <TableRow key={d.id} hover>
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                            <DebtLogoBadge debtName={d.name} lenderName={d.name} size="small" />
                            <Box>
                              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                                {d.name}
                              </Typography>
                              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                Bắt đầu: {dateLabel(d.startDate)}
                              </Typography>
                            </Box>
                          </Box>
                        </TableCell>

                        <TableCell>
                          <Chip
                            label={d.kind === 'owed' ? 'Tôi nợ' : 'Cho vay'}
                            size="small"
                            sx={{
                              height: 22,
                              fontSize: 11,
                              fontWeight: 600,
                              borderRadius: '4px',
                              bgcolor: d.kind === 'owed' ? 'rgba(245, 158, 11, 0.12)' : 'rgba(16, 185, 129, 0.12)',
                              color: d.kind === 'owed' ? '#F59E0B' : 'var(--accent-income)'
                            }}
                          />
                        </TableCell>

                        <TableCell align="right" sx={{ fontWeight: 600 }}>
                          {<PrivateAmount>{money(d.principal)}</PrivateAmount>}
                        </TableCell>

                        <TableCell align="right" sx={{ fontWeight: 600, color: d.kind === 'owed' ? 'var(--money-debt-accent)' : 'var(--money-income-accent)' }}>
                          {<PrivateAmount>{money(remaining)}</PrivateAmount>}
                        </TableCell>

                        <TableCell>
                          <Box sx={{ width: '100%' }}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5, fontSize: '0.725rem' }}>
                              <span style={{ fontWeight: 600 }}>{Math.round(pct)}%</span>
                            </Box>
                            <Progress
                              value={pct}
                              color={d.kind === 'owed' ? 'var(--money-debt-accent)' : 'var(--money-income-accent)'}
                              label={d.kind === 'owed' ? `Tiến độ trả nợ ${d.name}` : `Tiến độ thu hồi ${d.name}`}
                            />
                          </Box>
                        </TableCell>

                        <TableCell sx={{ fontSize: '0.825rem' }}>
                          {d.dueDate ? dateLabel(d.dueDate) : 'Vô thời hạn'}
                        </TableCell>

                        <TableCell>
                          <StatusBadge
                            label={
                              remaining === 0
                                ? 'Đã tất toán'
                                : overdue
                                ? 'Quá hạn'
                                : d.kind === 'owed'
                                ? 'Phải trả'
                                : 'Cần thu'
                            }
                            status={remaining === 0 ? 'success' : overdue ? 'danger' : 'warning'}
                            variant="soft"
                            size="small"
                          />
                        </TableCell>

                        <TableCell align="center">
                          <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1, alignItems: 'center' }}>
                            <Button
                              size="small"
                              variant="contained"
                              disabled={remaining === 0}
                              startIcon={<Plus size={13} />}
                              onClick={() => {
                                setPay(d);
                                setError('');
                              }}
                              sx={{
                                borderRadius: '4px',
                                fontWeight: 600,
                                fontSize: '0.75rem',
                                bgcolor: 'var(--brand-primary)',
                                color: '#FFFFFF',
                                '&:hover': {
                                  bgcolor: 'var(--brand-primary-hover)'
                                }
                              }}
                            >
                              {d.kind === 'owed' ? 'Trả' : 'Thu'}
                            </Button>

                            <ItemActionMenu
                              ariaLabel={`Tùy chọn khoản nợ ${d.name}`}
                              items={[
                                ...(d.kind === 'lent' && remaining > 0 ? [{
                                  label: 'Soạn tin nhắc nợ lịch sự',
                                  icon: <Send size={15} />,
                                  onClick: () => {
                                    setReminderDebt(d);
                                    setCopiedReminder(false);
                                  }
                                }] : []),
                                {
                                  label: 'Lịch sử thanh toán',
                                  icon: <History size={15} />,
                                  onClick: () => setHistory(d)
                                },
                                {
                                  label: 'Chỉnh sửa khoản nợ',
                                  icon: <Pencil size={15} />,
                                  onClick: () => start(d)
                                },
                                {
                                  label: 'Xóa khoản nợ',
                                  icon: <Trash2 size={15} />,
                                  color: 'error' as const,
                                  onClick: () => setDeleting(d)
                                }
                              ]}
                            />
                          </Box>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>

          <TablePagination
            component="div"
            count={visibleDebts.length}
            page={page}
            onPageChange={(_, p) => setPage(p)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={e => {
              setRowsPerPage(parseInt(e.target.value, 10));
              setPage(0);
            }}
            rowsPerPageOptions={[6, 12, 24]}
            labelRowsPerPage="Số hàng / trang:"
          />
        </Card>
      )}

      {/* Add / Edit Debt Modal */}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        maxWidth="xs"
        fullWidth
        slotProps={{
          paper: {
            sx: {
              m: { xs: 1.5, sm: 2 },
              width: { xs: 'calc(100% - 24px)', sm: 'auto' },
              borderRadius: '6px',
              maxHeight: 'calc(100% - 32px)'
            }
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: 600 }}>
          {edit ? 'Sửa khoản theo dõi' : activeKind === 'owed' ? 'Thêm khoản vay mới' : 'Thêm khoản cho vay mới'}
        </DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2, pt: '16px !important' }}>
          {error && <Alert severity="error">{error}</Alert>}
          <MuiTextField
            label="Tên người hoặc khoản nợ"
            placeholder="VD: Vay mua xe, Bạn Nam mượn, Trả góp điện thoại"
            value={form.name}
            onChange={e => setForm({ ...form, name: e.target.value })}
            required
            autoFocus
          />
          <MuiSelect
            label="Loại nợ"
            value={form.kind}
            onChange={val => setForm({ ...form, kind: val as Debt['kind'] })}
            options={[
              { value: 'owed', label: 'Tôi cần trả (Đi vay / Mua trả góp)' },
              { value: 'lent', label: 'Người khác nợ tôi (Cho vay)' }
            ]}
          />
          <MuiSelect
            label="Kênh vay / bên cho vay"
            value={form.sourceType}
            onChange={val => setForm({ ...form, sourceType: val as NonNullable<Debt['sourceType']> })}
            options={Object.entries(DEBT_SOURCE_LABELS).map(([value, label]) => ({ value, label }))}
          />
          <MuiCurrencyInput
            label="Số tiền gốc (₫)"
            value={form.principal}
            onChange={val => setForm({ ...form, principal: val })}
            required
          />
          <MuiDatePicker
            label="Ngày bắt đầu"
            value={form.startDate}
            onChange={val => setForm({ ...form, startDate: val })}
          />
          <MuiDatePicker
            label="Ngày đáo hạn (để trống nếu vô thời hạn)"
            value={form.dueDate}
            disabled={noDeadline}
            onChange={val => setForm({ ...form, dueDate: val || '' })}
          />
          <FormControlLabel control={<Checkbox checked={noDeadline} onChange={event => { setNoDeadline(event.target.checked); if (event.target.checked) setForm({ ...form, dueDate: '' }); }} />} label="Khoản vay không có ngày đáo hạn" />
          <MuiTextField
            label="Lãi suất tham khảo (%/năm)"
            type="number"
            value={form.interestRate}
            disabled={form.interestType === 'none'}
            onChange={e => setForm({ ...form, interestRate: e.target.value })}
          />
          <MuiSelect
            label="Cách tính lãi"
            value={form.interestType}
            onChange={val => setForm({ ...form, interestType: val as NonNullable<Debt['interestType']>, interestRate: val === 'none' ? '0' : form.interestRate === '0' ? '12' : form.interestRate })}
            options={[
              { value: 'none', label: 'Không lãi (vay không lãi)' },
              { value: 'simple', label: 'Lãi đơn trên dư nợ gốc' },
              { value: 'compound', label: 'Lãi kép trên dư nợ' }
            ]}
          />
          {form.kind === 'owed' && (
            <MuiCurrencyInput
              label="Khoản trả tối thiểu mỗi tháng (₫)"
              value={form.minimumPayment}
              onChange={val => setForm({ ...form, minimumPayment: val })}
            />
          )}
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            Kế hoạch trả nợ ước tính lãi kép theo tháng từ lãi suất đã nhập. Số dư sổ nợ chỉ thay đổi khi bạn ghi nhận thanh toán thực tế.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setOpen(false)}>Hủy</Button>
          <Button variant="contained" color="primary" onClick={save}>
            Lưu khoản nợ
          </Button>
        </DialogActions>
      </Dialog>

      {/* Payment / Recovery Modal */}
      <Dialog
        open={!!pay}
        onClose={() => { setConfirmPayment(false); setPay(null); }}
        maxWidth="xs"
        fullWidth
        slotProps={{
          paper: {
            sx: {
              m: { xs: 1.5, sm: 2 },
              width: { xs: 'calc(100% - 24px)', sm: 'auto' },
              borderRadius: '6px',
              maxHeight: 'calc(100% - 32px)'
            }
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: 600 }}>
          {pay?.kind === 'owed' ? 'Ghi trả nợ' : 'Ghi thu hồi nợ'} · {pay?.name || ''}
        </DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2, pt: '16px !important' }}>
          {error && <Alert severity="error">{error}</Alert>}
          <MuiSelect
            label={pay?.kind === 'owed' ? 'Trích từ tài khoản' : 'Nhận vào tài khoản'}
            value={account}
            onChange={val => setAccount(val)}
            options={data.accounts.map(a => ({
              value: a.id,
              label: a.name,
              subtitle: balanceVisible ? `Số dư: ${money(balance(a, data.transactions))}` : 'Số dư: ••••••'
            }))}
          />
          <MuiCurrencyInput
            label="Số tiền thanh toán (₫)"
            value={amount}
            onChange={val => setAmount(val)}
            required
          />
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            Khoản này chỉ điều chỉnh số dư tài khoản và dư nợ, không tính vào thu nhập hoặc chi tiêu tiêu dùng.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => { setConfirmPayment(false); setPay(null); }}>Hủy</Button>
          <Button variant="contained" color="primary" onClick={record}>
            Ghi nhận
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={confirmPayment && !!pay}
        onClose={() => setConfirmPayment(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 600 }}>Kiểm tra số tiền trước khi xác nhận</DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 1.25, pt: '16px !important' }}>
          <Typography variant="body2" color="text.secondary">{pay?.name}</Typography>
          <Typography sx={{ fontSize: 28, lineHeight: 1.2, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
            {<PrivateAmount>{money(Number(amount) || 0)}</PrivateAmount>}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {pay?.kind === 'owed' ? 'Trả từ' : 'Thu vào'} {data.accounts.find(a => a.id === account)?.name || 'tài khoản'}
          </Typography>
          {pay && <Alert severity="info" sx={{ mt: 0.5 }}>
            Còn nợ {<PrivateAmount>{money(debtRemaining(pay))}</PrivateAmount>} · Sau giao dịch còn {<PrivateAmount>{money(Math.max(0, debtRemaining(pay) - (Number(amount) || 0)))}</PrivateAmount>}
          </Alert>}
          <Typography variant="caption" color="text.secondary">
            Chưa ghi nhận giao dịch. Hãy xác nhận số tiền và tài khoản ở trên.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2, gap: 1 }}>
          <Button onClick={() => setConfirmPayment(false)}>Quay lại sửa</Button>
          <Button variant="contained" onClick={confirmRecord}>
            {pay && Number(amount) === debtRemaining(pay) ? 'Xác nhận tất toán' : 'Xác nhận thanh toán'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Payment History Modal */}
      <Dialog
        open={!!history}
        onClose={() => setHistory(null)}
        maxWidth="xs"
        fullWidth
        slotProps={{
          paper: {
            sx: {
              m: { xs: 1.5, sm: 2 },
              width: { xs: 'calc(100% - 24px)', sm: 'auto' },
              borderRadius: '6px',
              maxHeight: 'calc(100% - 32px)'
            }
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: 600 }}>
          Lịch sử thanh toán · {history?.name || ''}
        </DialogTitle>
        <DialogContent dividers>
          <div className="mini-list">
            {history?.payments.map((p: DebtPayment) => (
              <div className="mini-row" key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{dateLabel(p.date)}</span>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <strong style={{ color: 'var(--accent-income)' }}>{<PrivateAmount>{money(p.amount)}</PrivateAmount>}</strong>
                  <IconButton
                    size="small"
                    color="error"
                    onClick={() => history && handleDeletePayment(history.id, p.id)}
                    title="Xóa lần thanh toán này"
                    sx={{ p: 0.5 }}
                  >
                    <Trash2 size={14} />
                  </IconButton>
                </Box>
              </div>
            ))}
            {history?.payments.length === 0 && (
              <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: 'center', py: 2 }}>
                Chưa có lịch sử thanh toán nào.
              </Typography>
            )}
          </div>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setHistory(null)}>Đóng</Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation */}
      <Confirm
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            update(x => ({
              ...x,
              debts: x.debts.filter(d => d.id !== deleting.id)
            }));
          }
        }}
        message={`Xóa theo dõi khoản “${deleting?.name || ''}”? Lịch sử các giao dịch thanh toán đã ghi trước đây sẽ được giữ lại.`}
      />

      {/* Debt Reminder Message Modal */}
      <Dialog
        open={!!reminderDebt}
        onClose={() => setReminderDebt(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Send size={18} color="var(--accent-income)" />
          <span>Tin nhắn nhắc nợ lịch sự · {reminderDebt?.name || ''}</span>
        </DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2 }}>
          {reminderDebt && (() => {
            const rem = debtRemaining(reminderDebt);
            const defaultAcc = data.accounts.find(a => a.id === data.user.defaultAccountId) || data.accounts[0];
            const msg = `Chào ${reminderDebt.name}, Finora gửi lời nhắn giúp bạn khoản tiền ${balanceVisible ? money(rem) : '••••••'} mượn ngày ${dateLabel(reminderDebt.startDate)}${reminderDebt.dueDate ? ` đã đến hạn thanh toán (${dateLabel(reminderDebt.dueDate)})` : ''}. Khi nào tiện nhờ bạn chuyển khoản giúp mình qua tài khoản [${defaultAcc?.name || 'Ngân hàng'}] nhé. Cảm ơn bạn nhiều!`;

            return (
              <>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  Tin nhắn được định dạng lịch sự, ngắn gọn và tế nhị để bạn gửi qua Zalo, Messenger hoặc SMS:
                </Typography>

                <Box
                  sx={{
                    p: 2,
                    borderRadius: '6px',
                    bgcolor: 'action.hover',
                    border: '1px solid var(--border-subtle)',
                    fontFamily: 'inherit',
                    fontSize: 13,
                    lineHeight: 1.6
                  }}
                >
                  {msg}
                </Box>

                <Button
                  variant={copiedReminder ? 'contained' : 'outlined'}
                  color={copiedReminder ? 'success' : 'primary'}
                  startIcon={copiedReminder ? <CheckCircle2 size={16} /> : <Copy size={16} />}
                  onClick={() => {
                    navigator.clipboard.writeText(msg);
                    setCopiedReminder(true);
                    notify?.('Đã sao chép tin nhắn nhắc nợ vào bộ nhớ tạm!');
                  }}
                >
                  {copiedReminder ? 'Đã sao chép vào bộ nhớ tạm' : 'Sao chép tin nhắn'}
                </Button>
              </>
            );
          })()}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setReminderDebt(null)}>Đóng</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
