import { ResponsiveFilterPanel } from '../../components/ui/ResponsiveFilterPanel';
import { useState, useMemo } from 'react';
import { PrivateAmount } from '../../components/common/PrivateAmount';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Box,
  Card,
  Typography,
  Chip,
  ToggleButton,
  ToggleButtonGroup,
  Button,
  LinearProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Tooltip,
  Paper,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TableContainer
} from '@mui/material';
import {
  Briefcase,
  Plus,
  Clock,
  CheckCircle2,
  Pencil,
  Trash2,
  HelpCircle,
  RotateCw
} from 'lucide-react';
import { useFinance } from '../../store';
import { money, todayKey, uid, formatVnDate, formatVnMonth } from '../../lib/finance';
import { PageHead, Confirm } from '../../components/ui';
import { AddToOverviewButton } from '../../components/common/AddToOverviewButton';
import { HorizontalScrollBox } from '../../components/common/HorizontalScrollBox';
import {
  calculateContractProgress,
  calculateIncomeOverview,
  markMilestoneReceived
} from '../../lib/incomeEngine';
import type { IncomeContract, IncomeMilestone, IncomeSourceType } from '../../types';
import { CURRENCY_METADATA, DEFAULT_EXCHANGE_RATES, formatCurrencyAmount, type SupportedCurrency } from '../../lib/currencyEngine';
import { MuiTextField, MuiSelect, MuiDatePicker } from '../../components/mui/MuiInputs';
import Payroll from '../payroll/Payroll';

const SOURCE_OPTIONS: { value: IncomeSourceType; label: string; color: string }[] = [
  { value: 'salary', label: 'Lương cố định', color: '#3b82f6' },
  { value: 'freelance', label: 'Freelance / Dự án', color: '#10b981' },
  { value: 'business', label: 'Kinh doanh / Bán hàng', color: '#f59e0b' },
  { value: 'investment', label: 'Đầu tư / Cổ tức', color: '#8b5cf6' },
  { value: 'commission', label: 'Hoa hồng / Thưởng', color: '#ec4899' },
  { value: 'other', label: 'Thu nhập khác', color: '#64748b' }
];

export default function IncomeManagementView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeView = searchParams.get('tab') === 'payroll' ? 'payroll' : 'contracts';

  return (
    <Box sx={{ width: '100%', p: { xs: 0, sm: 2 } }}>
      <ToggleButtonGroup
        exclusive
        value={activeView}
        onChange={(_, value: 'contracts' | 'payroll' | null) => {
          if (!value) return;
          setSearchParams(value === 'contracts' ? {} : { tab: 'payroll' });
        }}
        aria-label="Chế độ quản lý thu nhập"
        sx={{
          mb: { xs: 1.5, sm: 2.5 },
          width: { xs: '100%', sm: 'auto' },
          display: 'flex',
          '& .MuiToggleButton-root': {
            flex: { xs: 1, sm: 'none' },
            minHeight: { xs: 36, sm: 40 },
            px: { xs: 1.25, sm: 2.5 },
            py: 0.5,
            fontSize: { xs: 12, sm: 13.5 },
            fontWeight: 600,
            textTransform: 'none',
            whiteSpace: 'nowrap'
          }
        }}
      >
        <ToggleButton value="contracts">Nguồn thu & hợp đồng</ToggleButton>
        <ToggleButton value="payroll">Phiếu lương & thuế</ToggleButton>
      </ToggleButtonGroup>
      {activeView === 'payroll' ? <Payroll /> : <IncomeContractsView />}
    </Box>
  );
}

function IncomeContractsView() {
  const navigate = useNavigate();
  const { data, update, notify, syncNow, load, balanceVisible } = useFinance();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      if (syncNow) await syncNow();
      else if (load) await load();
      notify('Đã cập nhật dữ liệu nguồn thu mới nhất!');
    } catch {
      notify({ message: 'Không thể làm mới dữ liệu. Vui lòng kiểm tra kết nối!', severity: 'error' });
    } finally {
      setRefreshing(false);
    }
  };

  const contracts: IncomeContract[] = data?.incomeContracts || [];
  const accounts = data?.accounts || [];
  const payrolls = data?.payrolls || [];
  const latestPayroll = payrolls[0] || null;

  const [selectedSourceFilter, setSelectedSourceFilter] = useState<string>('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<'all' | 'in_progress' | 'completed' | 'canceled'>('all');

  // Modal: Create or Edit Contract
  const [openContractModal, setOpenContractModal] = useState(false);
  const [editingContract, setEditingContract] = useState<IncomeContract | null>(null);

  // Contract Form State
  const [contractTitle, setContractTitle] = useState('');
  const [clientName, setClientName] = useState('');
  const [sourceType, setSourceType] = useState<IncomeSourceType>('freelance');
  const [contractCurrency, setContractCurrency] = useState<SupportedCurrency>('VND');
  const [contractRate, setContractRate] = useState(DEFAULT_EXCHANGE_RATES.USD);
  const [totalValue, setTotalValue] = useState('10000000');
  const [startDate, setStartDate] = useState(todayKey());
  const [expectedEndDate, setExpectedEndDate] = useState('');
  const [notes, setNotes] = useState('');
  const [milestones, setMilestones] = useState<{ id: string; name: string; amount: number; expectedDate: string }[]>([
    { id: uid(), name: 'Đợt 1 - Tạm ứng 30%', amount: 3000000, expectedDate: todayKey() },
    { id: uid(), name: 'Đợt 2 - Bàn giao 50%', amount: 5000000, expectedDate: todayKey() },
    { id: uid(), name: 'Đợt 3 - Nghiệm thu 20%', amount: 2000000, expectedDate: todayKey() }
  ]);

  // Modal: Receive Milestone Payment
  const [receiveModalOpen, setReceiveModalOpen] = useState(false);
  const [activeContractForReceive, setActiveContractForReceive] = useState<IncomeContract | null>(null);
  const [activeMilestoneForReceive, setActiveMilestoneForReceive] = useState<IncomeMilestone | null>(null);
  const [targetAccountId, setTargetAccountId] = useState(accounts[0]?.id || '');
  const [receiveDate, setReceiveDate] = useState(todayKey());
  const [receiveNote, setReceiveNote] = useState('');

  // Delete Confirm
  const [deletingContract, setDeletingContract] = useState<IncomeContract | null>(null);

  // Global calculations via incomeEngine
  const overview = useMemo(() => {
    return calculateIncomeOverview(contracts);
  }, [contracts]);
  const foreignIncomeSummary = useMemo(() => {
    const grouped = new Map<SupportedCurrency, { original: number; inVnd: number }>();
    for (const tx of data?.transactions || []) {
      if (tx.type !== 'income' || tx.status !== 'completed' || !tx.currencyCode || tx.currencyCode === 'VND' || !tx.originalAmount) continue;
      const current = grouped.get(tx.currencyCode) || { original: 0, inVnd: 0 };
      current.original += tx.originalAmount;
      current.inVnd += tx.amount;
      grouped.set(tx.currencyCode, current);
    }
    return [...grouped.entries()];
  }, [data?.transactions]);

  // Filtered contracts
  const filteredContracts = useMemo(() => {
    return contracts.filter(c => {
      if (selectedSourceFilter !== 'all' && c.sourceType !== selectedSourceFilter) return false;
      if (selectedStatusFilter !== 'all' && c.status !== selectedStatusFilter) return false;
      return true;
    });
  }, [contracts, selectedSourceFilter, selectedStatusFilter]);

  // Reset & Open Create Modal
  const handleOpenCreateModal = () => {
    setEditingContract(null);
    setContractTitle('');
    setClientName('');
    setSourceType('freelance');
    setContractCurrency('VND');
    setTotalValue('10000000');
    setStartDate(todayKey());
    setExpectedEndDate('');
    setNotes('');
    setMilestones([
      { id: uid(), name: 'Đợt 1 - Cọc 30%', amount: 3000000, expectedDate: todayKey() },
      { id: uid(), name: 'Đợt 2 - Bàn giao 50%', amount: 5000000, expectedDate: todayKey() },
      { id: uid(), name: 'Đợt 3 - Nghiệm thu 20%', amount: 2000000, expectedDate: todayKey() }
    ]);
    setOpenContractModal(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (c: IncomeContract) => {
    setEditingContract(c);
    setContractTitle(c.title);
    setClientName(c.clientName || '');
    setSourceType(c.sourceType);
    setContractCurrency(c.currencyCode || 'VND');
    setContractRate(c.exchangeRateToVnd || DEFAULT_EXCHANGE_RATES[c.currencyCode || 'USD']);
    setTotalValue(String(c.originalTotalContractValue ?? c.totalContractValue));
    setStartDate(c.startDate);
    setExpectedEndDate(c.expectedEndDate || '');
    setNotes(c.notes || '');
    setMilestones(
      c.milestones.map(m => ({
        id: m.id,
        name: m.name,
        amount: m.originalAmount ?? m.amount,
        expectedDate: m.expectedDate || todayKey()
      }))
    );
    setOpenContractModal(true);
  };

  // Preset milestone distribution
  const handlePresetMilestones = (preset: 'single' | 'two_stage' | 'three_stage') => {
    const total = parseFloat(totalValue) || 0;
    if (total <= 0) return;

    if (preset === 'single') {
      setMilestones([
        { id: uid(), name: 'Thanh toán trọn gói (100%)', amount: total, expectedDate: todayKey() }
      ]);
    } else if (preset === 'two_stage') {
      const half = Math.round(total / 2);
      setMilestones([
        { id: uid(), name: 'Đợt 1 - Tạm ứng (50%)', amount: half, expectedDate: todayKey() },
        { id: uid(), name: 'Đợt 2 - Nghiệm thu (50%)', amount: total - half, expectedDate: todayKey() }
      ]);
    } else if (preset === 'three_stage') {
      const m1 = Math.round(total * 0.3);
      const m2 = Math.round(total * 0.5);
      const m3 = total - m1 - m2;
      setMilestones([
        { id: uid(), name: 'Đợt 1 - Cọc hợp đồng (30%)', amount: m1, expectedDate: todayKey() },
        { id: uid(), name: 'Đợt 2 - Bàn giao đợt 1 (50%)', amount: m2, expectedDate: todayKey() },
        { id: uid(), name: 'Đợt 3 - Quyết toán (20%)', amount: m3, expectedDate: todayKey() }
      ]);
    }
  };

  // Add a new milestone row
  const handleAddMilestoneRow = () => {
    setMilestones(prev => [
      ...prev,
      { id: uid(), name: `Đợt ${prev.length + 1}`, amount: 0, expectedDate: todayKey() }
    ]);
  };

  // Save Contract
  const handleSaveContract = async () => {
    if (!contractTitle.trim()) {
      notify({ message: 'Vui lòng nhập tên công việc hoặc hợp đồng', severity: 'warning' });
      return;
    }

    const originalVal = parseFloat(totalValue) || 0;
    const rate = contractCurrency === 'VND' ? 1 : contractRate;
    const val = Math.round(originalVal * rate);
    if (contractCurrency !== 'VND' && (!Number.isFinite(rate) || rate <= 0)) {
      notify({ message: 'Tỷ giá phải lớn hơn 0.', severity: 'warning' });
      return;
    }
    if (originalVal <= 0) {
      notify({ message: 'Giá trị hợp đồng phải lớn hơn 0', severity: 'warning' });
      return;
    }

    const builtMilestones: IncomeMilestone[] = milestones.map(m => {
      // Keep existing received status if editing
      const existing = editingContract?.milestones.find(oldM => oldM.id === m.id);
      return {
        id: m.id,
        name: m.name.trim() || 'Đợt thanh toán',
        amount: Math.round(m.amount * rate),
        ...(contractCurrency !== 'VND' ? { originalAmount: m.amount, currencyCode: contractCurrency, exchangeRateToVnd: rate } : {}),
        expectedDate: m.expectedDate,
        status: existing?.status || 'pending',
        receivedDate: existing?.receivedDate,
        transactionId: existing?.transactionId,
        accountId: existing?.accountId
      };
    });

    const totalReceived = builtMilestones
      .filter(m => m.status === 'received')
      .reduce((sum, m) => sum + m.amount, 0);

    const isFullyDone = totalReceived >= val && val > 0;

    if (editingContract) {
      const updated: IncomeContract = {
        ...editingContract,
        title: contractTitle.trim(),
        clientName: clientName.trim() || undefined,
        sourceType,
        totalContractValue: val,
        ...(contractCurrency !== 'VND' ? { originalTotalContractValue: originalVal, currencyCode: contractCurrency, exchangeRateToVnd: rate } : { originalTotalContractValue: undefined, currencyCode: 'VND' as const, exchangeRateToVnd: 1 }),
        startDate,
        expectedEndDate: expectedEndDate || undefined,
        status: isFullyDone ? 'completed' : editingContract.status,
        milestones: builtMilestones,
        notes: notes.trim() || undefined,
        updatedAt: todayKey()
      };

      await update(d => ({
        ...d,
        incomeContracts: (d.incomeContracts || []).map(c => c.id === updated.id ? updated : c)
      }), 'Đã cập nhật hợp đồng thu nhập thành công');
    } else {
      const newContract: IncomeContract = {
        id: `ic-${uid()}`,
        title: contractTitle.trim(),
        clientName: clientName.trim() || undefined,
        sourceType,
        totalContractValue: val,
        ...(contractCurrency !== 'VND' ? { originalTotalContractValue: originalVal, currencyCode: contractCurrency, exchangeRateToVnd: rate } : { originalTotalContractValue: undefined, currencyCode: 'VND' as const, exchangeRateToVnd: 1 }),
        startDate,
        expectedEndDate: expectedEndDate || undefined,
        status: isFullyDone ? 'completed' : 'in_progress',
        milestones: builtMilestones,
        notes: notes.trim() || undefined,
        createdAt: todayKey(),
        updatedAt: todayKey()
      };

      await update(d => ({
        ...d,
        incomeContracts: [newContract, ...(d.incomeContracts || [])]
      }), 'Đã tạo hợp đồng thu nhập mới thành công');
    }

    setOpenContractModal(false);
  };

  // Open Receive Payment Dialog
  const handleOpenReceiveModal = (contract: IncomeContract, milestone: IncomeMilestone) => {
    setActiveContractForReceive(contract);
    setActiveMilestoneForReceive(milestone);
    setTargetAccountId(accounts[0]?.id || '');
    setReceiveDate(todayKey());
    setReceiveNote(`Thanh toán ${milestone.name} - ${contract.title}`);
    setReceiveModalOpen(true);
  };

  // Confirm Receiving Payment
  const handleConfirmReceivePayment = async () => {
    if (!activeContractForReceive || !activeMilestoneForReceive) return;
    if (!targetAccountId) {
      notify({ message: 'Vui lòng chọn tài khoản / ví nhận tiền', severity: 'warning' });
      return;
    }

    try {
      const { updatedContract, newTransaction } = markMilestoneReceived(
        activeContractForReceive,
        activeMilestoneForReceive.id,
        targetAccountId,
        receiveDate
      );

      if (receiveNote) {
        newTransaction.note = receiveNote;
      }

      await update(d => ({
        ...d,
        incomeContracts: (d.incomeContracts || []).map(c => c.id === updatedContract.id ? updatedContract : c),
        transactions: [newTransaction, ...(d.transactions || [])]
      }), `Đã ghi nhận tiền về: +${balanceVisible ? money(activeMilestoneForReceive.amount) : '••••••'} vào ví!`);

      setReceiveModalOpen(false);
    } catch (err: any) {
      notify({ message: err?.message || 'Lỗi khi ghi nhận đợt thanh toán', severity: 'error' });
    }
  };

  // Delete Contract
  const handleConfirmDelete = async () => {
    if (!deletingContract) return;
    await update(d => ({
      ...d,
      incomeContracts: (d.incomeContracts || []).filter(c => c.id !== deletingContract.id)
    }), 'Đã xóa hợp đồng');
    setDeletingContract(null);
  };

  // Calculate sum of current draft milestones
  const draftMilestonesSum = useMemo(() => {
    return milestones.reduce((sum, m) => sum + (Number(m.amount) || 0), 0);
  }, [milestones]);

  const targetDraftTotal = parseFloat(totalValue) || 0;
  const isMilestonesBalanced = Math.abs(draftMilestonesSum - targetDraftTotal) < 1;

  return (
    <Box sx={{ width: '100%', mt: 0.5 }}>
      {/* PAGE HEADER */}
      <PageHead
        eyebrow="NGUỒN THU & DỰ ÁN"
        title="Nguồn thu & hợp đồng"
        subtitle="Theo dõi giá trị hợp đồng, các đợt thanh toán và tiền đã nhận."
        actions={
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', width: { xs: '100%', sm: 'auto' } }}>
            <Tooltip title="Làm mới & gọi lại API cập nhật dữ liệu mới nhất">
              <Button
                variant="outlined"
                size="small"
                startIcon={<RotateCw size={14} className={refreshing ? 'animate-spin' : ''} />}
                onClick={handleRefresh}
                disabled={refreshing}
                sx={{ fontWeight: 600, borderRadius: 1, textTransform: 'none', height: { xs: 38, sm: 38 }, fontSize: { xs: 12, sm: 13 } }}
              >
                {refreshing ? 'Đang cập nhật...' : 'Cập nhật'}
              </Button>
            </Tooltip>
            <AddToOverviewButton moduleId="income" moduleName="Thu nhập & Hợp đồng" />
            <Button
              variant="contained"
              color="primary"
              size="small"
              startIcon={<Plus size={16} />}
              onClick={handleOpenCreateModal}
              sx={{ fontWeight: 600, borderRadius: 1, height: { xs: 38, sm: 38 }, fontSize: { xs: 12, sm: 13 } }}
            >
              Tạo hợp đồng
            </Button>
          </Box>
        }
      />

      {/* 4 OVERVIEW STATS CARDS (2/2 GRID ON MOBILE) */}
      <Box className="mobile-money-grid"
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, 1fr)' },
          gap: { xs: 1.25, sm: 2 },
          mb: { xs: 2, sm: 3 }
        }}
      >
        {/* 1. Expected Revenue */}
        <Card variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 }, borderRadius: 2, bgcolor: 'var(--finance-green-surface)' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: { xs: '0.68rem', sm: '0.75rem' }, lineHeight: 1.2 }}>
              Doanh thu dự kiến
            </Typography>
            <Tooltip title="Tổng giá trị các hợp đồng đang tiến hành.">
              <HelpCircle size={14} color="#94a3b8" />
            </Tooltip>
          </Box>
            <Typography variant="h5" sx={{ fontWeight: 600, mt: 0.75, color: 'var(--finance-green)', fontSize: { xs: '1.05rem', sm: '1.5rem' } }}>
            {<PrivateAmount>{money(overview.totalExpectedRevenue)}</PrivateAmount>}
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary', mt: 0.35, display: 'block', fontSize: { xs: '0.65rem', sm: '0.75rem' } }}>
            Từ {overview.activeContractsCount} hợp đồng / dự án
          </Typography>
        </Card>

        {/* 2. Actually Received */}
        <Card variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 }, borderRadius: 2, bgcolor: 'var(--finance-green-surface)', borderLeft: '4px solid var(--finance-green)' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Typography variant="caption" sx={{ color: 'var(--accent-income)', fontWeight: 600, fontSize: { xs: '0.68rem', sm: '0.75rem' }, lineHeight: 1.2 }}>
              Tiền đã nhận
            </Typography>
            <CheckCircle2 size={15} color="var(--accent-income)" />
          </Box>
          <Typography variant="h5" sx={{ fontWeight: 600, mt: 0.75, color: 'var(--accent-income)', fontSize: { xs: '1.05rem', sm: '1.5rem' } }}>
            {<PrivateAmount>{money(overview.totalActuallyReceived)}</PrivateAmount>}
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary', mt: 0.35, display: 'block', fontSize: { xs: '0.65rem', sm: '0.75rem' } }}>
            Đã cộng vào số dư ví
          </Typography>
        </Card>

        {/* 3. Pending Receivables */}
        <Card variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 }, borderRadius: 2, bgcolor: 'var(--finance-orange-surface)', borderLeft: '4px solid var(--finance-orange)' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Typography variant="caption" sx={{ color: 'var(--finance-orange)', fontWeight: 600, fontSize: { xs: '0.68rem', sm: '0.75rem' }, lineHeight: 1.2 }}>
              Còn phải thu
            </Typography>
            <Clock size={15} color="var(--finance-orange)" />
          </Box>
          <Typography variant="h5" sx={{ fontWeight: 600, mt: 0.75, color: 'var(--finance-orange)', fontSize: { xs: '1.05rem', sm: '1.5rem' } }}>
            {<PrivateAmount>{money(overview.totalPendingReceivables)}</PrivateAmount>}
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary', mt: 0.35, display: 'block', fontSize: { xs: '0.65rem', sm: '0.75rem' } }}>
            Đang chờ giải ngân
          </Typography>
        </Card>

        {/* 4. Collection Progress */}
        <Card variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 }, borderRadius: 2, bgcolor: 'var(--finance-green-surface)' }}>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: { xs: '0.68rem', sm: '0.75rem' }, lineHeight: 1.2 }}>
            Tỷ lệ thu tiền
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75, mt: 0.75 }}>
            <Typography variant="h5" sx={{ fontWeight: 600, color: 'var(--finance-green)', fontSize: { xs: '1.05rem', sm: '1.5rem' } }}>
              {overview.totalExpectedRevenue > 0
                ? Math.round((overview.totalActuallyReceived / overview.totalExpectedRevenue) * 100)
                : 0}%
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: { xs: '0.65rem', sm: '0.75rem' } }}>
              tiến độ
            </Typography>
          </Box>
          <LinearProgress
            variant="determinate"
            value={
              overview.totalExpectedRevenue > 0
                ? Math.min(100, Math.round((overview.totalActuallyReceived / overview.totalExpectedRevenue) * 100))
                : 0
            }
            sx={{
              mt: 1.25,
              height: 5,
              borderRadius: 3,
              bgcolor: 'action.hover',
              '& .MuiLinearProgress-bar': { bgcolor: '#10b981' }
            }}
          />
        </Card>
      </Box>

      {foreignIncomeSummary.length > 0 && <Card variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, mb: { xs: 2, sm: 3 }, borderRadius: 2 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>Thu nhập nhận bằng ngoại tệ</Typography>
        <Typography variant="caption" color="text.secondary">Số gốc được cộng riêng theo tiền tệ; tổng thu nhập và số dư vẫn tính theo VND quy đổi tại ngày ghi nhận.</Typography>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mt: 1 }}>
          {foreignIncomeSummary.map(([code, total]) => <Typography key={code} variant="body2" sx={{ fontWeight: 600 }}>
            {code}: {new Intl.NumberFormat('vi-VN', { maximumFractionDigits: CURRENCY_METADATA[code].decimals }).format(total.original)} {CURRENCY_METADATA[code].symbol} · {money(total.inVnd)}
          </Typography>)}
        </Box>
      </Card>}

      {/* PAYROLL SYNCHRONIZATION BANNER */}
      {latestPayroll && (
        <Paper
          elevation={0}
          sx={{
            p: 2,
            mb: 3,
            borderRadius: 2,
            border: '1px solid',
            borderColor: 'rgba(59, 130, 246, 0.25)',
            bgcolor: 'rgba(59, 130, 246, 0.05)',
            display: 'flex',
            flexDirection: { xs: 'column', md: 'row' },
            justifyContent: 'space-between',
            alignItems: { xs: 'flex-start', md: 'center' },
            gap: 2
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box
              sx={{
                width: 42,
                height: 42,
                borderRadius: '8px',
                bgcolor: '#3B82F6',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Briefcase size={22} />
            </Box>
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                Đồng bộ Bảng Lương Tháng {formatVnMonth(latestPayroll.month)}
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.82rem' }}>
                Lương thực nhận Net: <strong style={{ color: 'var(--accent-income)' }}>{<PrivateAmount>{money(latestPayroll.netSalary)}</PrivateAmount>}</strong>
                {' · '}
                Trạng thái: <strong>{latestPayroll.status === 'paid' ? 'Đã nhận vào ví' : 'Chờ thanh toán'}</strong>
                {' · '}
                Khoản lương cố định được quản lý song song cùng dòng tiền hợp đồng, không bị trùng lặp.
              </Typography>
            </Box>
          </Box>
          <Box sx={{ display: 'flex', gap: 1, flexShrink: 0, width: { xs: '100%', md: 'auto' } }}>
            <Button
              size="small"
              variant="outlined"
              onClick={() => navigate('/income?tab=payroll')}
              sx={{ flex: { xs: 1, md: 'none' }, fontWeight: 600, borderRadius: 1.5, textTransform: 'none' }}
            >
              Mở phiếu lương & thuế
            </Button>
          </Box>
        </Paper>
      )}

<ResponsiveFilterPanel title="Bộ lọc thu nhập" summary={`${SOURCE_OPTIONS.find(o => o.value === selectedSourceFilter)?.label || 'Tất cả nguồn'} · ${({all:'Tất cả trạng thái',in_progress:'Đang thực hiện',completed:'Đã hoàn tất',canceled:'Đã hủy'} as Record<string,string>)[selectedStatusFilter]}`} activeCount={Number(selectedSourceFilter !== 'all') + Number(selectedStatusFilter !== 'all')} onReset={() => { setSelectedSourceFilter('all'); setSelectedStatusFilter('all'); }}>
      {/* FILTER CONTROLS */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          justifyContent: 'space-between',
          alignItems: { xs: 'stretch', sm: 'center' },
          gap: 2,
          mb: 3
        }}
      >
        {/* Source Pills with HorizontalScrollBox */}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <HorizontalScrollBox gap="6px" buttonSize={22} scrollStep={140}>
            <Chip
              className="finora-selection-control"
              aria-pressed={selectedSourceFilter === 'all'}
              label="Tất cả nguồn"
              clickable
              size="small"
              data-active={selectedSourceFilter === 'all'}
              color={selectedSourceFilter === 'all' ? 'primary' : 'default'}
              onClick={() => setSelectedSourceFilter('all')}
              sx={{ fontWeight: 600, flexShrink: 0, fontSize: { xs: 11, sm: 12 }, height: { xs: 26, sm: 28 } }}
            />
            {SOURCE_OPTIONS.map(opt => (
              <Chip
                key={opt.value}
                className="finora-selection-control"
                aria-pressed={selectedSourceFilter === opt.value}
                label={opt.label}
                clickable
                size="small"
                data-active={selectedSourceFilter === opt.value}
                color={selectedSourceFilter === opt.value ? 'primary' : 'default'}
                onClick={() => setSelectedSourceFilter(opt.value)}
                sx={{ fontWeight: 600, flexShrink: 0, fontSize: { xs: 11, sm: 12 }, height: { xs: 26, sm: 28 } }}
              />
            ))}
          </HorizontalScrollBox>
        </Box>

        {/* Status Filter */}
        <Box sx={{ minWidth: 160 }}>
          <MuiSelect
            label="Trạng thái"
            value={selectedStatusFilter}
            onChange={(val) => setSelectedStatusFilter(val as any)}
            options={[
              { value: 'all', label: 'Tất cả trạng thái' },
              { value: 'in_progress', label: 'Đang thực hiện' },
              { value: 'completed', label: 'Đã hoàn tất' },
              { value: 'canceled', label: 'Đã hủy' }
            ]}
          />
        </Box>
      </Box>


</ResponsiveFilterPanel>
      {/* CONTRACTS LIST */}
      {filteredContracts.length === 0 ? (
        <Card variant="outlined" sx={{ p: 6, textAlign: 'center', borderRadius: 2 }}>
          <Briefcase size={48} color="#94a3b8" style={{ margin: '0 auto 16px' }} />
          <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>
            Chưa có hợp đồng hoặc nguồn thu nào
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', maxWidth: 460, mx: 'auto', mb: 3 }}>
            Tạo hợp đồng Freelance, công việc bán lẻ hoặc nguồn thu dự án để theo dõi số tiền đã nhận và các đợt chờ thanh toán.
          </Typography>
          <Button
            variant="contained"
            color="primary"
            startIcon={<Plus size={18} />}
            onClick={handleOpenCreateModal}
            sx={{ fontWeight: 600 }}
          >
            Tạo hợp đồng đầu tiên
          </Button>
        </Card>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          {filteredContracts.map(c => {
            const progress = calculateContractProgress(c);
            const sourceMeta = SOURCE_OPTIONS.find(s => s.value === c.sourceType) || SOURCE_OPTIONS[1];

            return (
              <Card
                key={c.id}
                variant="outlined"
                sx={{
                  p: { xs: 1.5, sm: 2.5 },
                  borderRadius: 2,
                  transition: 'all 0.2s',
                  '&:hover': { borderColor: 'primary.main', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }
                }}
              >
                {/* CONTRACT TOP HEADER */}
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    justifyContent: 'space-between',
                    alignItems: { xs: 'flex-start', sm: 'center' },
                    gap: 1.5,
                    mb: 1.5
                  }}
                >
                  <Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                      <Typography variant="h6" sx={{ fontWeight: 600, fontSize: { xs: '0.98rem', sm: '1.25rem' } }}>
                        {c.title}
                      </Typography>
                      <Chip
                        label={sourceMeta.label}
                        size="small"
                        sx={{
                          bgcolor: `${sourceMeta.color}15`,
                          color: sourceMeta.color,
                          fontWeight: 600,
                          fontSize: '0.72rem',
                          height: 22
                        }}
                      />
                      <Chip
                        label={c.status === 'completed' ? 'Hoàn tất' : c.status === 'canceled' ? 'Đã hủy' : 'Đang thực hiện'}
                        size="small"
                        color={c.status === 'completed' ? 'success' : c.status === 'canceled' ? 'default' : 'info'}
                        sx={{ fontWeight: 600, fontSize: '0.72rem', height: 22 }}
                      />
                    </Box>
                    {c.clientName && (
                      <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.35, fontSize: { xs: '0.78rem', sm: '0.875rem' } }}>
                        Đối tác / Khách hàng: <strong>{c.clientName}</strong>
                      </Typography>
                    )}
                  </Box>

                  {/* ACTION BUTTONS */}
                  <Box sx={{ display: 'flex', gap: 0.5, alignSelf: { xs: 'flex-end', sm: 'center' } }}>
                    <IconButton size="small" onClick={() => handleOpenEditModal(c)}>
                      <Pencil size={16} />
                    </IconButton>
                    <IconButton size="small" color="error" onClick={() => setDeletingContract(c)}>
                      <Trash2 size={16} />
                    </IconButton>
                  </Box>
                </Box>

                {/* PROGRESS METRICS */}
                <Box
                  sx={{
                    p: { xs: 1.25, sm: 2 },
                    bgcolor: 'action.hover',
                    borderRadius: 2,
                    mb: 2,
                    display: 'grid',
                    gridTemplateColumns: { xs: 'repeat(3, 1fr)', sm: 'repeat(3, 1fr)' },
                    gap: { xs: 1, sm: 2 }
                  }}
                >
                  <Box>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: { xs: '0.65rem', sm: '0.75rem' }, lineHeight: 1.2, display: 'block' }}>
                      Tổng giá trị
                    </Typography>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: { xs: '0.85rem', sm: '1rem' } }}>
                      {<PrivateAmount>{money(progress.totalValue)}</PrivateAmount>}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant="caption" sx={{ color: '#10b981', fontWeight: 600, fontSize: { xs: '0.65rem', sm: '0.75rem' }, lineHeight: 1.2, display: 'block' }}>
                      Đã nhận ({progress.progressPercent}%)
                    </Typography>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600, color: '#10b981', fontSize: { xs: '0.85rem', sm: '1rem' } }}>
                      {<PrivateAmount>{money(progress.receivedAmount)}</PrivateAmount>}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant="caption" sx={{ color: '#f59e0b', fontWeight: 600, fontSize: { xs: '0.65rem', sm: '0.75rem' }, lineHeight: 1.2, display: 'block' }}>
                      Còn phải thu
                    </Typography>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600, color: '#f59e0b', fontSize: { xs: '0.85rem', sm: '1rem' } }}>
                      {<PrivateAmount>{money(progress.receivableAmount)}</PrivateAmount>}
                    </Typography>
                  </Box>
                </Box>

                {/* MILESTONES TABLE (CONTAINED WITH HORIZONTAL SCROLL ON MOBILE) */}
                <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1, fontSize: { xs: '0.82rem', sm: '0.875rem' } }}>
                  Các đợt thanh toán ({progress.completedMilestonesCount}/{progress.totalMilestonesCount} đợt đã thanh toán)
                </Typography>
                <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 1.5, overflowX: 'auto', width: '100%', WebkitOverflowScrolling: 'touch' }}>
                  <Table size="small" sx={{ minWidth: 520 }}>
                    <TableHead sx={{ bgcolor: 'action.hover' }}>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 600 }}>Đợt thanh toán</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 600 }}>Số tiền</TableCell>
                        <TableCell sx={{ fontWeight: 600 }}>Thời gian dự kiến / Thực nhận</TableCell>
                        <TableCell sx={{ fontWeight: 600 }}>Trạng thái</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 600 }}>Thao tác</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {c.milestones.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                            <Typography variant="body2" sx={{ color: 'text.secondary', fontStyle: 'italic' }}>
                              Không có số liệu / dữ liệu
                            </Typography>
                          </TableCell>
                        </TableRow>
                      ) : (
                        c.milestones.map(m => {
                        const isReceived = m.status === 'received';
                        return (
                          <TableRow key={m.id} hover>
                            <TableCell sx={{ fontWeight: 600 }}>{m.name}</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 600, color: isReceived ? '#10b981' : 'inherit' }}>
                              {m.originalAmount !== undefined && m.currencyCode && m.currencyCode !== 'VND' ? <>
                                <PrivateAmount>{formatCurrencyAmount(m.originalAmount, m.currencyCode)}</PrivateAmount>
                                <Typography variant="caption" sx={{ display: 'block' }} color="text.secondary"><PrivateAmount>{money(m.amount)}</PrivateAmount> theo tỷ giá đã lưu</Typography>
                              </> : <PrivateAmount>{money(m.amount)}</PrivateAmount>}
                            </TableCell>
                            <TableCell>
                              <Typography variant="body2" sx={{ fontSize: '0.825rem' }}>
                                {isReceived
                                  ? `Đã nhận ngày: ${formatVnDate(m.receivedDate || todayKey())}`
                                  : `Dự kiến: ${m.expectedDate ? formatVnDate(m.expectedDate) : 'Chưa định'}`}
                              </Typography>
                            </TableCell>
                            <TableCell>
                              <Chip
                                label={isReceived ? 'Đã nhận tiền' : 'Chờ thanh toán'}
                                size="small"
                                color={isReceived ? 'success' : 'warning'}
                                variant={isReceived ? 'filled' : 'outlined'}
                                sx={{ fontWeight: 600, fontSize: '0.7rem', height: 22 }}
                              />
                            </TableCell>
                            <TableCell align="right">
                              {!isReceived ? (
                                <Button
                                  variant="contained"
                                  color="success"
                                  size="small"
                                  onClick={() => handleOpenReceiveModal(c, m)}
                                  startIcon={<CheckCircle2 size={14} />}
                                  sx={{ textTransform: 'none', fontWeight: 600, py: 0.5, px: 1.5, fontSize: '0.75rem' }}
                                >
                                  Ghi nhận tiền về
                                </Button>
                              ) : (
                                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                  Đã vào ví
                                </Typography>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Card>
            );
          })}
        </Box>
      )}

      {/* MODAL: CREATE / EDIT CONTRACT */}
      <Dialog
        open={openContractModal}
        onClose={() => setOpenContractModal(false)}
        maxWidth="sm"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: '8px', maxWidth: { xs: '100%', sm: 560 } } } }}
      >
        <DialogTitle sx={{ fontWeight: 600, pb: 1 }}>
          {editingContract ? 'Chỉnh sửa Hợp đồng / Nguồn thu' : 'Tạo Hợp đồng / Nguồn thu Mới'}
        </DialogTitle>
        <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          {/* Basic Info */}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '2fr 1fr' }, gap: 2 }}>
            <MuiTextField
              label="Tên hợp đồng / Công việc *"
              value={contractTitle}
              onChange={(e) => setContractTitle(e.target.value)}
              placeholder="VD: Thiết kế App Tài chính Finora v2"
            />
            <MuiSelect
              label="Nguồn thu nhập *"
              value={sourceType}
              onChange={(val) => setSourceType(val as IncomeSourceType)}
              options={SOURCE_OPTIONS}
            />
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
            <MuiTextField
              label="Đối tác / Khách hàng / Công ty"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="VD: Công ty TNHH Sáng Tạo"
            />
            <MuiSelect
              label="Tiền tệ hợp đồng"
              value={contractCurrency}
              onChange={value => {
                const code = value as SupportedCurrency;
                setContractCurrency(code);
                if (code !== 'VND') setContractRate(DEFAULT_EXCHANGE_RATES[code]);
              }}
              options={(Object.keys(CURRENCY_METADATA) as SupportedCurrency[]).map(code => ({ value: code, label: `${code} · ${CURRENCY_METADATA[code].name}` }))}
            />
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: contractCurrency === 'VND' ? '1fr' : '1fr 1fr' }, gap: 2 }}>
            <MuiTextField
              label={`Tổng giá trị hợp đồng (${CURRENCY_METADATA[contractCurrency].symbol}) *`}
              value={totalValue}
              onChange={event => setTotalValue(event.target.value)}
              type="number"
              slotProps={{ htmlInput: { min: 0, step: contractCurrency === 'VND' ? 1 : 0.01 } }}
            />
            {contractCurrency !== 'VND' && <MuiTextField
              label={`Tỷ giá 1 ${contractCurrency} = VND`}
              value={contractRate}
              onChange={event => setContractRate(Number(event.target.value) || 0)}
              type="number"
              slotProps={{ htmlInput: { min: 0, step: 0.01 } }}
            />}
          </Box>
          {contractCurrency !== 'VND' && <Typography variant="caption" color="text.secondary">Giá trị hợp đồng và các đợt được quy đổi sang VND theo tỷ giá đã ghi; số gốc ngoại tệ vẫn được giữ để theo dõi thu nhập.</Typography>}

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
            <MuiDatePicker
              label="Ngày bắt đầu"
              value={startDate}
              onChange={(val) => val && setStartDate(val)}
            />
            <MuiDatePicker
              label="Ngày dự kiến hoàn thành"
              value={expectedEndDate}
              onChange={(val) => setExpectedEndDate(val)}
            />
          </Box>

          {/* MILESTONE BUILDER */}
          <Box sx={{ p: 2, bgcolor: 'action.hover', borderRadius: 2, border: '1px solid var(--border-subtle)' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                Thiết lập các đợt thanh toán (Milestones)
              </Typography>
              {/* Presets */}
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button size="small" variant="outlined" onClick={() => handlePresetMilestones('single')} sx={{ fontSize: '0.75rem', py: 0.25 }}>
                  1 Đợt (100%)
                </Button>
                <Button size="small" variant="outlined" onClick={() => handlePresetMilestones('two_stage')} sx={{ fontSize: '0.75rem', py: 0.25 }}>
                  2 Đợt (50-50)
                </Button>
                <Button size="small" variant="outlined" onClick={() => handlePresetMilestones('three_stage')} sx={{ fontSize: '0.75rem', py: 0.25 }}>
                  3 Đợt (30-50-20)
                </Button>
              </Box>
            </Box>

            {/* Milestones dynamic list */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {milestones.map((m, idx) => (
                <Box
                  key={m.id}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: '2fr 1.5fr 1.5fr auto' },
                    gap: 1.5,
                    alignItems: 'center'
                  }}
                >
                  <MuiTextField
                    label={`Tên đợt ${idx + 1}`}
                    value={m.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setMilestones(prev => prev.map(item => item.id === m.id ? { ...item, name: val } : item));
                    }}
                  />
                  <MuiTextField
                    label={`Số tiền đợt (${CURRENCY_METADATA[contractCurrency].symbol})`}
                    value={String(m.amount)}
                    onChange={event => {
                      const amount = Number(event.target.value) || 0;
                      setMilestones(prev => prev.map(item => item.id === m.id ? { ...item, amount } : item));
                    }}
                    type="number"
                    slotProps={{ htmlInput: { min: 0, step: contractCurrency === 'VND' ? 1 : 0.01 } }}
                  />
                  <MuiDatePicker
                    label="Hạn thanh toán"
                    value={m.expectedDate}
                    onChange={(val) => {
                      setMilestones(prev => prev.map(item => item.id === m.id ? { ...item, expectedDate: val } : item));
                    }}
                  />
                  <IconButton
                    color="error"
                    disabled={milestones.length <= 1}
                    onClick={() => setMilestones(prev => prev.filter(item => item.id !== m.id))}
                  >
                    <Trash2 size={16} />
                  </IconButton>
                </Box>
              ))}
            </Box>

            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2 }}>
              <Button size="small" startIcon={<Plus size={16} />} onClick={handleAddMilestoneRow}>
                Thêm đợt thanh toán
              </Button>
              <Typography
                variant="body2"
                sx={{
                  fontWeight: 600,
                  color: isMilestonesBalanced ? '#10b981' : '#f59e0b'
                }}
              >
                Tổng các đợt: {<PrivateAmount>{formatCurrencyAmount(draftMilestonesSum, contractCurrency)}</PrivateAmount>} / {<PrivateAmount>{formatCurrencyAmount(targetDraftTotal, contractCurrency)}</PrivateAmount>}
                {!isMilestonesBalanced && <> (Chênh lệch: <PrivateAmount>{formatCurrencyAmount(Math.abs(draftMilestonesSum - targetDraftTotal), contractCurrency)}</PrivateAmount>)</>}
              </Typography>
            </Box>
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setOpenContractModal(false)}>Hủy</Button>
          <Button variant="contained" color="primary" onClick={handleSaveContract} sx={{ fontWeight: 600 }}>
            {editingContract ? 'Lưu thay đổi' : 'Tạo hợp đồng'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* MODAL: RECEIVE MILESTONE PAYMENT */}
      <Dialog
        open={receiveModalOpen}
        onClose={() => setReceiveModalOpen(false)}
        maxWidth="sm"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: '8px' } } }}
      >
        <DialogTitle sx={{ fontWeight: 600 }}>
          Ghi nhận Tiền về Tài khoản
        </DialogTitle>
        <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Paper variant="outlined" sx={{ p: 2, bgcolor: 'action.hover', borderRadius: 2 }}>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Hợp đồng: <strong>{activeContractForReceive?.title}</strong>
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 600, color: '#10b981', mt: 0.5 }}>
              +{activeMilestoneForReceive?.originalAmount !== undefined && activeMilestoneForReceive.currencyCode && activeMilestoneForReceive.currencyCode !== 'VND'
                ? <PrivateAmount>{formatCurrencyAmount(activeMilestoneForReceive.originalAmount, activeMilestoneForReceive.currencyCode)}</PrivateAmount>
                : <PrivateAmount>{money(activeMilestoneForReceive?.amount || 0)}</PrivateAmount>}
            </Typography>
            {activeMilestoneForReceive?.originalAmount !== undefined && <Typography variant="caption" color="text.secondary">Ghi vào sổ: <PrivateAmount>{money(activeMilestoneForReceive.amount)}</PrivateAmount></Typography>}
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Đợt thanh toán: {activeMilestoneForReceive?.name}
            </Typography>
          </Paper>

          <MuiSelect
            label="Chọn Tài khoản / Ví nhận tiền *"
            value={targetAccountId}
            onChange={(val) => setTargetAccountId(val)}
            options={accounts.map(a => ({ value: a.id, label: balanceVisible ? `${a.name} (${money(a.openingBalance)})` : `${a.name} (••••••)` }))}
          />

          <MuiDatePicker
            label="Ngày tiền về thực tế *"
            value={receiveDate}
            onChange={(val) => val && setReceiveDate(val)}
          />

          <MuiTextField
            label="Ghi chú giao dịch"
            value={receiveNote}
            onChange={(e) => setReceiveNote(e.target.value)}
          />

          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            * Thao tác này sẽ tự động tạo một giao dịch Thu nhập (Income) tương ứng trong Sổ giao dịch và cộng tiền vào tài khoản bạn chọn.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setReceiveModalOpen(false)}>Hủy</Button>
          <Button
            variant="contained"
            color="success"
            onClick={handleConfirmReceivePayment}
            startIcon={<CheckCircle2 size={16} />}
            sx={{ fontWeight: 600 }}
          >
            Xác nhận Nhận tiền
          </Button>
        </DialogActions>
      </Dialog>

      {/* CONFIRM DELETE DIALOG */}
      {deletingContract && (
        <Confirm
          open={!!deletingContract}
          title="Xóa hợp đồng / nguồn thu"
          message={`Bạn có chắc chắn muốn xóa hợp đồng "${deletingContract.title}"? Dữ liệu các đợt chưa nhận sẽ bị hủy.`}
          onClose={() => setDeletingContract(null)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </Box>
  );
}
