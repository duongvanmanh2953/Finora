import { useState, useMemo } from 'react';
import {
  Box,
  Button,
  Card,
  Chip,
  IconButton,
  InputAdornment,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Snackbar,
  Alert,
  Typography,
  ToggleButtonGroup,
  ToggleButton,
  useTheme
} from '@mui/material';
import SearchRounded from '@mui/icons-material/SearchRounded';
import ClearRounded from '@mui/icons-material/ClearRounded';
import AddRounded from '@mui/icons-material/AddRounded';
import EditRounded from '@mui/icons-material/EditRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import { format, subDays, startOfMonth, endOfMonth, subMonths } from 'date-fns';

import { useFinance } from '../store';
import { money, todayKey, uid, formatVnDate } from '../lib/finance';
import { BudgetCategoryBadge } from './BudgetCategoryIcons';
import { AssetLogoBadge } from '../lib/brandBadges';
import { MuiCurrencyInput, MuiSelect, MuiTextField, MuiDatePicker } from './mui/MuiInputs';
import { Confirm } from './ui';
import { StatusBadge } from './ui/StatusBadge';
import { FullscreenModal, FullscreenButton, FullscreenChartContent } from './ui/FullscreenModal';
import { MobileBottomSheet } from './ui/MobileBottomSheet';
import { HorizontalScrollBox } from './common/HorizontalScrollBox';
import { networkManager } from '../lib/offline/networkStatus';
import { CameraVietQrReceiptScanner, type CameraScanResult } from './camera/CameraVietQrReceiptScanner';
import { SmartCalendarView } from '../features/calendar/SmartCalendarView';
import { Camera, Zap, List, CalendarDays, RotateCcw } from 'lucide-react';
import type { Transaction, TxType } from '../types';

export function TransactionManagerCRUD() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { data, update, notify, undo } = useFinance();

  // View Mode: 'table' vs 'calendar'
  const [viewMode, setViewMode] = useState<'table' | 'calendar'>('table');

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [datePreset, setDatePreset] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  // Modal State
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addMode, setAddMode] = useState<'form' | 'camera'>('form');
  const [fullscreenTableOpen, setFullscreenTableOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [undoToastOpen, setUndoToastOpen] = useState(false);

  // Form State for Add / Edit
  const [form, setForm] = useState({
    name: '',
    amount: 50000,
    type: 'expense' as TxType,
    categoryId: 'food',
    accountId: 'bank',
    date: todayKey(),
    note: ''
  });

  const transactions = data?.transactions || [];
  const categories = data?.categories || [];
  const accounts = data?.accounts || [];

  const handleDatePresetChange = (preset: string) => {
    setDatePreset(preset);
    const now = new Date();
    if (preset === 'all') {
      setDateFrom('');
      setDateTo('');
    } else if (preset === 'today') {
      const todayStr = format(now, 'yyyy-MM-dd');
      setDateFrom(todayStr);
      setDateTo(todayStr);
    } else if (preset === '7days') {
      setDateFrom(format(subDays(now, 6), 'yyyy-MM-dd'));
      setDateTo(format(now, 'yyyy-MM-dd'));
    } else if (preset === '30days') {
      setDateFrom(format(subDays(now, 29), 'yyyy-MM-dd'));
      setDateTo(format(now, 'yyyy-MM-dd'));
    } else if (preset === 'thisMonth') {
      setDateFrom(format(startOfMonth(now), 'yyyy-MM-dd'));
      setDateTo(format(endOfMonth(now), 'yyyy-MM-dd'));
    } else if (preset === 'lastMonth') {
      const lastM = subMonths(now, 1);
      setDateFrom(format(startOfMonth(lastM), 'yyyy-MM-dd'));
      setDateTo(format(endOfMonth(lastM), 'yyyy-MM-dd'));
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setFilterType('all');
    setFilterCategory('all');
    setDatePreset('all');
    setDateFrom('');
    setDateTo('');
  };

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
    filterType !== 'all' ||
    filterCategory !== 'all' ||
    datePreset !== 'all' ||
    dateFrom ||
    dateTo
  );

  // Filtered transactions list
  const filteredList = useMemo(() => {
    return transactions.filter(tx => {
      // Type filter
      if (filterType !== 'all') {
        if (filterType === 'invest') {
          if (tx.categoryId !== 'invest' && tx.categoryId !== 'investment') return false;
        } else if (tx.type !== filterType) {
          return false;
        }
      }

      // Category filter
      if (filterCategory !== 'all' && tx.categoryId !== filterCategory) {
        return false;
      }

      // Date filter
      if (dateFrom && tx.date < dateFrom) return false;
      if (dateTo && tx.date > dateTo) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = tx.name.toLowerCase().includes(q);
        const matchesNote = (tx.note || '').toLowerCase().includes(q);
        const matchesAmount = String(tx.amount).includes(q);
        if (!matchesName && !matchesNote && !matchesAmount) {
          return false;
        }
      }

      return true;
    });
  }, [transactions, filterType, filterCategory, dateFrom, dateTo, searchQuery]);

  // Live Counts for Type tabs
  const typeCounts = useMemo(() => {
    let all = 0, expense = 0, income = 0, invest = 0;
    for (const tx of transactions) {
      if (filterCategory !== 'all' && tx.categoryId !== filterCategory) continue;
      if (dateFrom && tx.date < dateFrom) continue;
      if (dateTo && tx.date > dateTo) continue;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = tx.name.toLowerCase().includes(q);
        const matchesNote = (tx.note || '').toLowerCase().includes(q);
        const matchesAmount = String(tx.amount).includes(q);
        if (!matchesName && !matchesNote && !matchesAmount) continue;
      }
      all++;
      if (tx.categoryId === 'invest' || tx.categoryId === 'investment') invest++;
      if (tx.type === 'expense') expense++;
      else if (tx.type === 'income') income++;
    }
    return { all, expense, income, invest };
  }, [transactions, filterCategory, dateFrom, dateTo, searchQuery]);

  // Totals for filtered list
  const totalsSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filteredList) {
      if (tx.type === 'income') income += tx.amount;
      else if (tx.type === 'expense') expense += tx.amount;
    }
    return { income, expense, net: income - expense };
  }, [filteredList]);

  const handleOpenAdd = () => {
    setForm({
      name: '',
      amount: 50000,
      type: 'expense',
      categoryId: categories[0]?.id || 'food',
      accountId: accounts[0]?.id || 'bank',
      date: todayKey(),
      note: ''
    });
    setAddMode('form');
    setAddModalOpen(true);
  };

  const handleScanInModal = (res: CameraScanResult) => {
    setForm(prev => ({
      ...prev,
      name: res.name,
      amount: res.amount,
      type: 'expense',
      categoryId: res.suggestedCategoryId || prev.categoryId,
      date: res.date || todayKey(),
      note: res.note || ''
    }));
    setAddMode('form');
    notify(`Đã nhận diện: ${res.name} (${money(res.amount)})`);
  };

  const crudPresets = useMemo(() => [
    { label: '☕ Cafe', name: 'Cà phê sáng', amount: 30000, type: 'expense' as TxType, catKey: 'food' },
    { label: '🍱 Cơm trưa', name: 'Cơm trưa văn phòng', amount: 45000, type: 'expense' as TxType, catKey: 'food' },
    { label: '⛽ Đổ xăng', name: 'Đổ xăng xe máy', amount: 70000, type: 'expense' as TxType, catKey: 'transport' },
    { label: '🛒 Siêu thị', name: 'Mua thực phẩm siêu thị', amount: 150000, type: 'expense' as TxType, catKey: 'groceries' },
    { label: '💰 Tiền lương', name: 'Nhận lương tháng', amount: 25000000, type: 'income' as TxType, catKey: 'salary' }
  ], []);

  const handleApplyCrudPreset = (preset: typeof crudPresets[0]) => {
    const matchedCat = categories.find(c => c.id === preset.catKey || c.name.toLowerCase().includes(preset.catKey));
    setForm(prev => ({
      ...prev,
      name: preset.name,
      amount: preset.amount,
      type: preset.type,
      categoryId: matchedCat ? matchedCat.id : prev.categoryId
    }));
  };

  const handleOpenEdit = (tx: Transaction) => {
    setEditingTx(tx);
    setForm({
      name: tx.name,
      amount: tx.amount,
      type: tx.type,
      categoryId: tx.categoryId || 'other',
      accountId: tx.accountId,
      date: tx.date,
      note: tx.note || ''
    });
  };

  const handleSaveAdd = async () => {
    if (!form.name.trim() || form.amount <= 0) {
      notify('Vui lòng nhập tên giao dịch và số tiền hợp lệ (> 0đ)');
      return;
    }

    const isOffline = networkManager.getState() === 'OFFLINE';
    const newTx: Transaction = {
      id: uid(),
      name: form.name.trim(),
      amount: form.amount,
      type: form.type,
      categoryId: form.categoryId,
      accountId: form.accountId,
      date: form.date,
      method: form.type === 'income' ? 'Chuyển khoản' : 'Tiền mặt',
      note: form.note.trim(),
      status: 'completed',
      is_synced: !isOffline,
      sync_status: isOffline ? 'PENDING' : 'SYNCED'
    };

    await update(d => ({
      ...d,
      transactions: [newTx, ...d.transactions]
    }), `Đã thêm giao dịch "${newTx.name}" (${money(newTx.amount)})${isOffline ? ' (Lưu Offline)' : ''}`);

    setAddModalOpen(false);
  };

  const handleSaveEdit = async () => {
    if (!editingTx || !form.name.trim() || form.amount <= 0) return;

    await update(d => ({
      ...d,
      transactions: d.transactions.map(t =>
        t.id === editingTx.id
          ? {
              ...t,
              name: form.name.trim(),
              amount: form.amount,
              type: form.type,
              categoryId: form.categoryId,
              accountId: form.accountId,
              date: form.date,
              note: form.note.trim()
            }
          : t
      )
    }), `Đã cập nhật giao dịch "${form.name}"!`);

    setEditingTx(null);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingTx) return;
    const removedTx = deletingTx;

    await update(d => ({
      ...d,
      transactions: d.transactions.filter(t => t.id !== removedTx.id)
    }), `Đã xóa giao dịch "${removedTx.name}"`);

    setDeletingTx(null);
    setUndoToastOpen(true);
  };

  return (
    <Card
      elevation={0}
      sx={{
        borderRadius: '6px', // Strictly 6px outer container
        border: '1px solid',
        borderColor: 'divider',
        p: 2.5
      }}
    >
      {/* 0. Section Header with Breathing Room & Responsive Actions */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          justifyContent: 'space-between',
          alignItems: { xs: 'stretch', md: 'center' },
          gap: 1.5,
          mb: 2.5
        }}
      >
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 800, fontSize: { xs: 15, sm: 16 } }}>
            Lịch sử & Quản lý Giao dịch
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11.5 }}>
            Toàn quyền đối soát, thêm mới, sửa sai và quản lý dữ liệu chi tiêu
          </Typography>
        </Box>

        {/* Action Controls: View Switcher (Table vs Calendar) + Fullscreen + Add Transaction */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          {/* View mode switcher */}
          <ToggleButtonGroup
            size="small"
            value={viewMode}
            exclusive
            onChange={(_, val) => val && setViewMode(val)}
            sx={{
              height: 36,
              bgcolor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#F1F5F9',
              borderRadius: '8px',
              p: 0.3,
              '& .MuiToggleButton-root': {
                border: 'none',
                borderRadius: '6px',
                fontWeight: 700,
                fontSize: '0.78rem',
                textTransform: 'none',
                px: 1.25,
                py: 0.4,
                gap: 0.5,
                color: 'text.secondary',
                '&.Mui-selected': {
                  bgcolor: isDark ? 'rgba(255, 255, 255, 0.12)' : '#FFFFFF',
                  color: 'text.primary',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
                }
              }
            }}
          >
            <ToggleButton value="table">
              <List size={15} /> Bảng dữ liệu
            </ToggleButton>
            <ToggleButton value="calendar">
              <CalendarDays size={15} /> Lịch thu chi
            </ToggleButton>
          </ToggleButtonGroup>

          <FullscreenButton
            onClick={() => setFullscreenTableOpen(true)}
            title="Xem bảng toàn màn hình (Khung nhìn ngang)"
            size={17}
          />
          <Button
            variant="contained"
            startIcon={<AddRounded sx={{ color: '#fff' }} />}
            onClick={handleOpenAdd}
            sx={{
              bgcolor: '#10B981',
              '&:hover': { bgcolor: '#059669' },
              color: '#ffffff',
              fontWeight: 800,
              fontSize: '0.82rem',
              py: 0.8,
              px: 2,
              borderRadius: '6px',
              boxShadow: '0 2px 6px rgba(16, 185, 129, 0.25)',
              textTransform: 'none',
              minHeight: 36
            }}
          >
            Thêm giao dịch
          </Button>
        </Box>
      </Box>

      {/* 1. Filter & Search Toolbar (Redesigned & Clean) */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5,
          p: { xs: 1.5, sm: 2 },
          borderRadius: '10px',
          bgcolor: isDark ? 'rgba(255, 255, 255, 0.02)' : '#F8FAFC',
          border: '1px solid',
          borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : '#E2E8F0',
          mb: 2.5
        }}
      >
        {/* Row 1: Search + Category + Date Preset Dropdowns */}
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 1.25,
            alignItems: 'center'
          }}
        >
          {/* Search box with clear button */}
          <TextField
            size="small"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên, ghi chú, mã CK, số tiền..."
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRounded sx={{ fontSize: 18, color: 'text.secondary' }} />
                  </InputAdornment>
                ),
                endAdornment: searchQuery ? (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={() => setSearchQuery('')} edge="end" sx={{ p: 0.5 }}>
                      <ClearRounded sx={{ fontSize: 16 }} />
                    </IconButton>
                  </InputAdornment>
                ) : null
              }
            }}
            sx={{
              minWidth: { xs: '100%', sm: 260 },
              flex: { xs: '1 1 100%', sm: '1 1 auto' },
              '& .MuiOutlinedInput-root': {
                height: 38,
                borderRadius: '8px',
                bgcolor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#FFFFFF'
              }
            }}
          />

          {/* Category Dropdown */}
          <Box sx={{ minWidth: { xs: '100%', sm: 170 }, flex: { xs: '1 1 100%', sm: '0 0 auto' } }}>
            <MuiSelect
              label=""
              value={filterCategory}
              onChange={v => setFilterCategory(v)}
              options={[
                { value: 'all', label: 'Tất cả danh mục' },
                ...categories.map(c => ({ value: c.id, label: c.name }))
              ]}
            />
          </Box>

          {/* Date Range Preset Dropdown */}
          <Box sx={{ minWidth: { xs: '100%', sm: 160 }, flex: { xs: '1 1 100%', sm: '0 0 auto' } }}>
            <MuiSelect
              label=""
              value={datePreset}
              onChange={val => handleDatePresetChange(val)}
              options={[
                { value: 'all', label: 'Tất cả thời gian' },
                { value: 'today', label: 'Hôm nay' },
                { value: '7days', label: '7 ngày qua' },
                { value: '30days', label: '30 ngày qua' },
                { value: 'thisMonth', label: 'Tháng này' },
                { value: 'lastMonth', label: 'Tháng trước' },
                { value: 'custom', label: 'Tuỳ chọn khoảng ngày...' }
              ]}
            />
          </Box>

          {/* Custom Date Inputs if custom selected */}
          {datePreset === 'custom' && (
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', width: { xs: '100%', sm: 'auto' } }}>
              <TextField
                type="date"
                size="small"
                value={dateFrom}
                onChange={e => setDateFrom(e.target.value)}
                sx={{
                  width: 140,
                  '& .MuiOutlinedInput-root': { height: 38, borderRadius: '8px' }
                }}
              />
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>đến</Typography>
              <TextField
                type="date"
                size="small"
                value={dateTo}
                onChange={e => setDateTo(e.target.value)}
                sx={{
                  width: 140,
                  '& .MuiOutlinedInput-root': { height: 38, borderRadius: '8px' }
                }}
              />
            </Box>
          )}
        </Box>

        {/* Row 2: Type Filter Pills + Active Filter Badges & Summary */}
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.25,
            pt: 0.5,
            borderTop: '1px dashed',
            borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#E2E8F0'
          }}
        >
          {/* Type Filter Buttons with Live Count */}
          <HorizontalScrollBox gap="6px" buttonSize={24} scrollStep={160} sx={{ maxWidth: '100%' }}>
            {[
              { id: 'all', label: 'Tất cả', count: typeCounts.all },
              { id: 'expense', label: 'Chi tiêu', count: typeCounts.expense },
              { id: 'income', label: 'Thu nhập', count: typeCounts.income },
              { id: 'invest', label: 'Đầu tư', count: typeCounts.invest }
            ].map(tab => {
              const isActive = filterType === tab.id;
              return (
                <Chip
                  key={tab.id}
                  label={`${tab.label} (${tab.count})`}
                  clickable
                  onClick={() => setFilterType(tab.id)}
                  sx={{
                    borderRadius: '6px',
                    px: 0.5,
                    height: 30,
                    fontWeight: 750,
                    fontSize: '0.76rem',
                    bgcolor: isActive
                      ? 'var(--brand-primary, #2041F6)'
                      : isDark ? 'rgba(255, 255, 255, 0.05)' : '#FFFFFF',
                    color: isActive ? '#FFFFFF' : 'text.secondary',
                    border: '1px solid',
                    borderColor: isActive
                      ? 'var(--brand-primary, #2041F6)'
                      : isDark ? 'rgba(255, 255, 255, 0.1)' : '#CBD5E1',
                    flexShrink: 0
                  }}
                />
              );
            })}
          </HorizontalScrollBox>

          {/* Right Summary & Reset Button */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, ml: 'auto', flexWrap: 'wrap' }}>
            <Typography variant="caption" sx={{ fontWeight: 650, color: 'text.secondary', fontSize: '0.74rem' }}>
              Hiển thị <Box component="span" sx={{ color: 'text.primary', fontWeight: 800 }}>{filteredList.length}</Box> gd
              {totalsSummary.expense > 0 && (
                <Box component="span" sx={{ ml: 0.8, color: isDark ? '#F87171' : '#DC2626', fontWeight: 750 }}>
                  • Chi: -{money(totalsSummary.expense)}
                </Box>
              )}
              {totalsSummary.income > 0 && (
                <Box component="span" sx={{ ml: 0.8, color: isDark ? '#34D399' : '#059669', fontWeight: 750 }}>
                  • Thu: +{money(totalsSummary.income)}
                </Box>
              )}
            </Typography>

            {hasActiveFilters && (
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<RotateCcw size={13} />}
                onClick={handleResetFilters}
                sx={{
                  height: 28,
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  textTransform: 'none',
                  borderRadius: '6px',
                  color: 'text.secondary',
                  borderColor: isDark ? 'rgba(255, 255, 255, 0.15)' : '#CBD5E1'
                }}
              >
                Đặt lại
              </Button>
            )}
          </Box>
        </Box>
      </Box>

      {/* 2. Content: Conditional Calendar View vs Table/Card View */}
      {viewMode === 'calendar' ? (
        <SmartCalendarView
          onAddTransaction={(date, type) => {
            setForm({
              name: '',
              amount: 50000,
              type: type || 'expense',
              categoryId: categories[0]?.id || 'food',
              accountId: accounts[0]?.id || 'bank',
              date: date || todayKey(),
              note: ''
            });
            setAddMode('form');
            setAddModalOpen(true);
          }}
          onEditTransaction={handleOpenEdit}
          onDeleteTransaction={tx => setDeletingTx(tx)}
          onViewTransaction={handleOpenEdit}
        />
      ) : (
        <>
          {/* Desktop Table View */}
          <TableContainer
        component={Paper}
        variant="outlined"
        sx={{
          borderRadius: '6px',
          overflowX: 'auto',
          WebkitOverflowScrolling: 'touch',
          width: '100%',
          display: { xs: 'none', md: 'block' }
        }}
      >
        <Table size="small" sx={{ minWidth: 640 }}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 700, width: 110 }}>Ngày</TableCell>
              <TableCell sx={{ fontWeight: 700, width: 180 }}>Danh mục</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Mô tả & Ghi chú</TableCell>
              <TableCell sx={{ fontWeight: 700, width: 120 }}>Trạng thái</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700, width: 150 }}>Số tiền (₫)</TableCell>
              <TableCell align="center" sx={{ fontWeight: 700, width: 110 }}>Thao tác</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredList.length > 0 ? (
              filteredList.slice(0, 30).map(tx => {
                const isIncome = tx.type === 'income';
                const isInvest = tx.categoryId === 'invest' || tx.categoryId === 'investment';
                const assetSymbol = isInvest && tx.name.split(' ')[1];

                return (
                  <TableRow key={tx.id} hover>
                    <TableCell sx={{ color: 'text.secondary', fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
                      {formatVnDate(tx.date)}
                    </TableCell>

                    <TableCell>
                      <BudgetCategoryBadge categoryKey={tx.categoryId} showLabel size={26} />
                    </TableCell>

                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {assetSymbol && (
                          <AssetLogoBadge symbol={assetSymbol} name={assetSymbol} size="small" />
                        )}
                        <Box>
                          <Box sx={{ fontWeight: 700, fontSize: '0.8rem', color: 'text.primary' }}>
                            {tx.name}
                          </Box>
                          {tx.note && (
                            <Box sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>
                              {tx.note}
                            </Box>
                          )}
                        </Box>
                      </Box>
                    </TableCell>

                    <TableCell>
                      <StatusBadge
                        label={tx.status === 'completed' ? 'Hoàn tất' : 'Chờ xử lý'}
                        status={tx.status === 'completed' ? 'success' : 'warning'}
                        variant="soft"
                        size="small"
                      />
                    </TableCell>

                    <TableCell align="right">
                      <Box
                        sx={{
                          fontWeight: 850,
                          fontSize: '0.86rem',
                          fontVariantNumeric: 'tabular-nums',
                          color: isIncome
                            ? (isDark ? '#34D399' : '#047857')
                            : isInvest
                            ? (isDark ? '#60A5FA' : '#1D4ED8')
                            : (isDark ? '#F87171' : '#B91C1C')
                        }}
                      >
                        {isIncome ? '+' : '-'}{money(tx.amount)}
                      </Box>
                    </TableCell>

                    <TableCell align="center">
                      <Box sx={{ display: 'flex', justifyContent: 'center', gap: 0.5 }}>
                        <Tooltip title="Chỉnh sửa giao dịch">
                          <IconButton
                            size="small"
                            onClick={() => handleOpenEdit(tx)}
                            sx={{ borderRadius: '4px', p: 0.6 }}
                          >
                            <EditRounded sx={{ fontSize: 16 }} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Xóa giao dịch">
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => setDeletingTx(tx)}
                            sx={{ borderRadius: '4px', p: 0.6 }}
                          >
                            <DeleteOutlineRounded sx={{ fontSize: 16 }} />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={6} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  Không tìm thấy giao dịch nào phù hợp với bộ lọc.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Mobile Card List View (Ultra-Optimized for Handheld & Touch UX) */}
      <Box sx={{ display: { xs: 'flex', md: 'none' }, flexDirection: 'column', gap: 1.25 }}>
        {filteredList.length > 0 ? (
          filteredList.slice(0, 30).map(tx => {
            const isIncome = tx.type === 'income';
            const isInvest = tx.categoryId === 'invest' || tx.categoryId === 'investment';
            const assetSymbol = isInvest && tx.name.split(' ')[1];

            return (
              <Paper
                key={`mobile-${tx.id}`}
                variant="outlined"
                sx={{
                  p: 1.5,
                  borderRadius: '6px',
                  bgcolor: 'background.paper',
                  borderColor: 'var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1,
                  transition: 'border-color 0.15s ease',
                  '&:active': { bgcolor: 'action.hover' }
                }}
              >
                {/* Top Row: Category Avatar + Name & Amount */}
                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0, flex: 1 }}>
                    <BudgetCategoryBadge categoryKey={tx.categoryId} showLabel={false} size={30} />
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        {assetSymbol && (
                          <AssetLogoBadge symbol={assetSymbol} name={assetSymbol} size="small" />
                        )}
                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: 800,
                            fontSize: '0.88rem',
                            color: 'text.primary',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                        >
                          {tx.name}
                        </Typography>
                      </Box>
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.72rem' }}>
                        {formatVnDate(tx.date)}
                      </Typography>
                    </Box>
                  </Box>

                  {/* Amount */}
                  <Typography
                    variant="body2"
                    sx={{
                      fontWeight: 850,
                      fontSize: '0.95rem',
                      fontFeatureSettings: '"tnum"',
                      fontVariantNumeric: 'tabular-nums',
                      whiteSpace: 'nowrap',
                      color: isIncome ? '#10B981' : isInvest ? '#2563EB' : '#EF4444'
                    }}
                  >
                    {isIncome ? '+' : '-'}{money(tx.amount)}
                  </Typography>
                </Box>

                {/* Optional Note */}
                {tx.note && (
                  <Box
                    sx={{
                      px: 1,
                      py: 0.5,
                      borderRadius: '4px',
                      bgcolor: 'action.hover',
                      fontSize: '0.74rem',
                      color: 'text.secondary',
                      fontStyle: 'italic'
                    }}
                  >
                    {tx.note}
                  </Box>
                )}

                {/* Bottom Row: Status Badge + Action Buttons */}
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    pt: 0.75,
                    borderTop: '1px dashed var(--border-subtle)'
                  }}
                >
                  <StatusBadge
                    label={tx.status === 'completed' ? 'Hoàn tất' : 'Chờ xử lý'}
                    status={tx.status === 'completed' ? 'success' : 'warning'}
                    variant="soft"
                    size="small"
                  />

                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => handleOpenEdit(tx)}
                      startIcon={<EditRounded sx={{ fontSize: 14 }} />}
                      sx={{
                        minHeight: 28,
                        py: 0.2,
                        px: 1,
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        textTransform: 'none',
                        borderRadius: '4px',
                        color: 'text.secondary',
                        borderColor: 'var(--border-subtle)'
                      }}
                    >
                      Sửa
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      color="error"
                      onClick={() => setDeletingTx(tx)}
                      startIcon={<DeleteOutlineRounded sx={{ fontSize: 14 }} />}
                      sx={{
                        minHeight: 28,
                        py: 0.2,
                        px: 1,
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        textTransform: 'none',
                        borderRadius: '4px'
                      }}
                    >
                      Xóa
                    </Button>
                  </Box>
                </Box>
              </Paper>
            );
          })
        ) : (
          <Paper
            variant="outlined"
            sx={{ p: 4, textAlign: 'center', color: 'text.secondary', borderRadius: '6px' }}
          >
            Không tìm thấy giao dịch nào phù hợp với bộ lọc.
          </Paper>
        )}
      </Box>
      </>
      )}

      {/* 3. Bottom Sheet / Modal Thêm Mới */}
      <MobileBottomSheet
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Thêm Giao Dịch Mới"
        subtitle="Ghi chép tức thì, quét VietQR / Hóa đơn hoặc chọn mẫu 1-chạm"
        maxWidth="sm"
        actions={
          addMode === 'form' ? (
            <>
              <Button onClick={() => setAddModalOpen(false)} sx={{ borderRadius: '8px' }}>
                Hủy
              </Button>
              <Button variant="contained" onClick={handleSaveAdd} sx={{ borderRadius: '8px', minHeight: 40, px: 2.5 }}>
                Lưu Giao Dịch
              </Button>
            </>
          ) : (
            <Button onClick={() => setAddMode('form')} sx={{ borderRadius: '8px' }}>
              Quay lại biểu mẫu
            </Button>
          )
        }
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 0.5 }}>
          {/* Top Switcher: Biểu mẫu vs Quét Camera VietQR */}
          <Box sx={{ display: 'flex', gap: 1, p: 0.5, bgcolor: 'action.hover', borderRadius: '10px' }}>
            <Button
              size="small"
              variant={addMode === 'form' ? 'contained' : 'text'}
              onClick={() => setAddMode('form')}
              startIcon={<Zap size={15} />}
              sx={{
                flex: 1,
                borderRadius: '8px',
                textTransform: 'none',
                fontWeight: 750,
                fontSize: 13
              }}
            >
              Nhập biểu mẫu
            </Button>
            <Button
              size="small"
              variant={addMode === 'camera' ? 'contained' : 'text'}
              onClick={() => setAddMode('camera')}
              startIcon={<Camera size={15} />}
              sx={{
                flex: 1,
                borderRadius: '8px',
                textTransform: 'none',
                fontWeight: 750,
                fontSize: 13,
                color: addMode === 'camera' ? '#FFFFFF' : '#3B82F6',
                bgcolor: addMode === 'camera' ? '#3B82F6' : 'transparent',
                '&:hover': {
                  bgcolor: addMode === 'camera' ? '#2563EB' : 'action.selected'
                }
              }}
            >
              Camera VietQR & Hóa đơn
            </Button>
          </Box>

          {addMode === 'camera' ? (
            <CameraVietQrReceiptScanner onScanComplete={handleScanInModal} />
          ) : (
            <>
              {/* Quick 1-Touch Presets Row */}
              <Box>
                <Typography variant="caption" sx={{ fontWeight: 800, color: 'text.secondary', fontSize: 11, textTransform: 'uppercase', mb: 0.75, display: 'block' }}>
                  ⚡ Mẫu chi tiêu nhanh 1-chạm:
                </Typography>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  {crudPresets.map((p, idx) => (
                    <Chip
                      key={idx}
                      label={`${p.label} (${money(p.amount)})`}
                      size="small"
                      clickable
                      onClick={() => handleApplyCrudPreset(p)}
                      sx={{
                        fontWeight: 750,
                        fontSize: 11.5,
                        bgcolor: 'background.paper',
                        border: '1px solid var(--border-subtle)',
                        '&:hover': { bgcolor: 'action.hover', borderColor: 'var(--brand-primary)' }
                      }}
                    />
                  ))}
                </Box>
              </Box>

              <MuiTextField
                label="Tên giao dịch / Chi tiết"
                placeholder="VD: Mua thực phẩm, Cơm trưa..."
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                fullWidth
                autoFocus
              />
              <MuiCurrencyInput
                label="Số tiền (₫)"
                value={form.amount}
                onChange={val => setForm({ ...form, amount: Number(val) || 0 })}
              />
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
                <MuiSelect
                  label="Loại giao dịch"
                  value={form.type}
                  onChange={v => setForm({ ...form, type: v as TxType })}
                  options={[
                    { value: 'expense', label: 'Chi tiêu' },
                    { value: 'income', label: 'Thu nhập' },
                    { value: 'transfer', label: 'Chuyển khoản' }
                  ]}
                />
                <MuiSelect
                  label="Danh mục"
                  value={form.categoryId}
                  onChange={v => setForm({ ...form, categoryId: v })}
                  options={categories.map(c => ({ value: c.id, label: c.name }))}
                />
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
                <MuiSelect
                  label="Tài khoản thanh toán"
                  value={form.accountId}
                  onChange={v => setForm({ ...form, accountId: v })}
                  options={accounts.map(a => ({ value: a.id, label: a.name }))}
                />
                <MuiDatePicker
                  label="Ngày thực hiện"
                  value={form.date}
                  onChange={v => setForm({ ...form, date: v })}
                />
              </Box>
              <MuiTextField
                label="Ghi chú thêm"
                placeholder="Ghi chú chi tiết (nếu có)..."
                value={form.note}
                onChange={e => setForm({ ...form, note: e.target.value })}
                fullWidth
              />
            </>
          )}
        </Box>
      </MobileBottomSheet>

      {/* 4. Bottom Sheet / Modal Sửa Giao Dịch */}
      <MobileBottomSheet
        open={Boolean(editingTx)}
        onClose={() => setEditingTx(null)}
        title="Chỉnh Sửa Giao Dịch"
        subtitle="Cập nhật thông tin giao dịch"
        maxWidth="sm"
        actions={
          <>
            <Button onClick={() => setEditingTx(null)} sx={{ borderRadius: '8px' }}>
              Hủy
            </Button>
            <Button variant="contained" onClick={handleSaveEdit} sx={{ borderRadius: '8px', minHeight: 40, px: 2.5 }}>
              Cập Nhật
            </Button>
          </>
        }
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 0.5 }}>
          <MuiTextField
            label="Tên giao dịch"
            value={form.name}
            onChange={e => setForm({ ...form, name: e.target.value })}
            fullWidth
          />
          <MuiCurrencyInput
            label="Số tiền (₫)"
            value={form.amount}
            onChange={val => setForm({ ...form, amount: Number(val) || 0 })}
          />
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
            <MuiSelect
              label="Loại"
              value={form.type}
              onChange={v => setForm({ ...form, type: v as TxType })}
              options={[
                { value: 'expense', label: 'Chi tiêu' },
                { value: 'income', label: 'Thu nhập' },
                { value: 'transfer', label: 'Chuyển khoản' }
              ]}
            />
            <MuiSelect
              label="Danh mục"
              value={form.categoryId}
              onChange={v => setForm({ ...form, categoryId: v })}
              options={categories.map(c => ({ value: c.id, label: c.name }))}
            />
          </Box>
          <MuiDatePicker
            label="Ngày giao dịch"
            value={form.date}
            onChange={v => setForm({ ...form, date: v })}
          />
          <MuiTextField
            label="Ghi chú"
            value={form.note}
            onChange={e => setForm({ ...form, note: e.target.value })}
            fullWidth
          />
        </Box>
      </MobileBottomSheet>

      {/* 5. Delete Confirmation Modal */}
      <Confirm
        open={Boolean(deletingTx)}
        title="Xóa giao dịch này?"
        message={`Bạn có chắc muốn xóa "${deletingTx?.name}" (${money(deletingTx?.amount || 0)})? Thao tác có thể hoàn tác ngay sau khi xóa.`}
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeletingTx(null)}
      />

      {/* 6. Undo Snackbar Toast displayed at TOP */}
      <Snackbar
        open={undoToastOpen}
        autoHideDuration={6000}
        onClose={() => setUndoToastOpen(false)}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        sx={{
          top: { xs: 16, sm: 24 },
          zIndex: 99998,
          maxWidth: { xs: 'calc(100vw - 32px)', sm: 480 }
        }}
        action={
          <Button
            color="inherit"
            size="small"
            onClick={() => {
              undo();
              setUndoToastOpen(false);
            }}
            sx={{ fontWeight: 800, textDecoration: 'underline' }}
          >
            HOÀN TÁC
          </Button>
        }
      >
        <Alert
          severity="info"
          onClose={() => setUndoToastOpen(false)}
          sx={{
            borderRadius: '12px',
            boxShadow: '0 12px 36px rgba(0,0,0,0.28)',
            backdropFilter: 'blur(10px)',
            fontWeight: 650
          }}
        >
          Đã xóa giao dịch thành công.
        </Alert>
      </Snackbar>

      {/* 7. Fullscreen Modal for Table */}
      <FullscreenModal
        open={fullscreenTableOpen}
        onClose={() => setFullscreenTableOpen(false)}
        title="Sổ Giao Dịch Chi Tiết (Toàn Màn Hình)"
        subtitle="Xem và quản lý toàn bộ các giao dịch tài chính với đầy đủ cột dữ liệu và đối soát"
      >
        <FullscreenChartContent>
          {({ height }) => (
            <TableContainer sx={{ width: '100%', height, maxHeight: height, overflow: 'auto', flex: 1 }}>
              <Table size="small" sx={{ minWidth: 700 }}>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 800, width: 120 }}>Ngày</TableCell>
                    <TableCell sx={{ fontWeight: 800, width: 180 }}>Danh mục</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>Mô tả & Ghi chú</TableCell>
                    <TableCell sx={{ fontWeight: 800, width: 120 }}>Trạng thái</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 800, width: 150 }}>Số tiền (₫)</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 800, width: 110 }}>Thao tác</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredList.map(tx => {
                    const isIncome = tx.type === 'income';
                    return (
                      <TableRow key={tx.id} hover>
                        <TableCell sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}>{formatVnDate(tx.date)}</TableCell>
                        <TableCell><BudgetCategoryBadge categoryKey={tx.categoryId} showLabel size={32} /></TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>{tx.name}</Typography>
                          {tx.note && <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>{tx.note}</Typography>}
                        </TableCell>
                        <TableCell><StatusBadge label={tx.status === 'completed' ? 'Hoàn tất' : 'Chờ xử lý'} status={tx.status === 'completed' ? 'success' : 'warning'} variant="soft" size="small" /></TableCell>
                        <TableCell align="right">
                          <Typography variant="body2" sx={{ fontWeight: 800, color: isIncome ? 'success.main' : 'text.primary' }}>
                            {isIncome ? '+' : '-'}{money(tx.amount)}
                          </Typography>
                        </TableCell>
                        <TableCell align="center">
                          <IconButton size="small" onClick={() => handleOpenEdit(tx)} title="Sửa"><EditRounded fontSize="small" /></IconButton>
                          <IconButton size="small" onClick={() => setDeletingTx(tx)} title="Xóa" sx={{ color: 'error.main' }}><DeleteOutlineRounded fontSize="small" /></IconButton>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </FullscreenChartContent>
      </FullscreenModal>
    </Card>
  );
}
