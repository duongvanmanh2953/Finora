import { useMemo, useState, useEffect } from 'react';
import { PrivateAmount } from '../../components/common/PrivateAmount';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm, Controller } from 'react-hook-form';
import { format, subDays, startOfMonth, endOfMonth, subMonths, isMatch } from 'date-fns';
import { z } from 'zod';
import {
  Search,
  Plus,
  Download,
  Eye,
  Pencil,
  Trash2,
  ReceiptText,
  UploadCloud,
  Ellipsis,
  Tags,
  X,
  Calendar,
  CalendarClock,
  CalendarDays,
  List,
  LayoutGrid,
  RotateCcw,
  ArrowRight,
  ChevronUp,
  ChevronDown,
  Paperclip,
  Camera,
  Filter,
  RotateCw
} from 'lucide-react';
import {
  Box,
  Button,
  IconButton,
  Menu,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Paper,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Typography,
  Alert,
  ToggleButtonGroup,
  ToggleButton,
  Tooltip,
  useTheme,
  useMediaQuery
} from '@mui/material';
import HistoryRounded from '@mui/icons-material/HistoryRounded';

import { useFinance } from '../../store';
import { balance, dateLabel, downloadCsv, money, todayKey } from '../../lib/finance';
import { formatCurrencyAmount } from '../../lib/currencyEngine';
import { Confirm, Empty } from '../../components/ui';
import { HelpButton } from '../../components/HelpButton';
import { ItemActionMenu } from '../../components/ItemActionMenu';
import {
  MuiTextField,
  MuiCurrencyInput,
  MuiSelect,
  MuiDatePicker,
  MuiTransactionTypeToggle
} from '../../components/mui/MuiInputs';
import { BankLogoBadge, CategoryAvatarBadge } from '../../lib/brandBadges';
import Recurring from '../recurring/Recurring';
import { SmartCalendarView } from '../calendar/SmartCalendarView';
import { SmartQuickEntryModal, type MainEntryMode } from '../../components/SmartQuickEntry';
import { DataImportWizard } from '../../components/import/DataImportWizard';
import { BankNotificationSuggestions } from '../../components/family/BankNotificationSuggestions';
import { HorizontalScrollBox } from '../../components/common/HorizontalScrollBox';
import { getSavedQuickNotes, saveQuickNote } from '../../lib/savedNotesStorage';
import { FullscreenModal, FullscreenButton, FullscreenChartContent } from '../../components/ui/FullscreenModal';
import { MobileBottomSheet } from '../../components/ui/MobileBottomSheet';
import type { Transaction, TxType } from '../../types';
import { saveReceiptLocally } from '../../lib/localReceiptStorage';
import { LocalReceiptImage } from '../../components/common/LocalReceiptImage';
import { isLocalReceiptReference } from '../../lib/localReceiptStorage';
import { VoiceInputButton } from '../../components/common/VoiceInputButton';

type FormValues = {
  name: string;
  amount: string;
  type: TxType;
  categoryId: string;
  accountId: string;
  toAccountId: string;
  date: string;
  method: string;
  note: string;
  status: 'completed' | 'pending';
};

const schema = z.object({
  name: z.string().trim().min(2, 'Tên cần ít nhất 2 ký tự'),
  amount: z.coerce.number<number>().int().positive('Số tiền phải lớn hơn 0'),
  date: z.string().min(1, 'Vui lòng chọn ngày')
});

type TransactionView = 'timeline' | 'table' | 'calendar' | 'recurring';
type QuickEntry = { mode: MainEntryMode; date?: string; type?: 'income' | 'expense' };

const transactionViews = [
  { value: 'timeline', label: 'Danh sách', icon: List },
  { value: 'table', label: 'Bảng', icon: LayoutGrid },
  { value: 'calendar', label: 'Lịch', icon: CalendarDays },
  { value: 'recurring', label: 'Định kỳ', icon: CalendarClock }
] as const;

function getTransactionView(params: URLSearchParams): TransactionView {
  const view = params.get('view') || params.get('mode');
  if (transactionViews.some(option => option.value === view)) return view as TransactionView;
  if (params.get('tab') === 'ledger') return 'table';
  return 'timeline';
}

function matchesTransactionSearch(transaction: Transaction, search: string) {
  const query = search.trim().toLowerCase();
  return (transaction.name + ' ' + (transaction.note || '')).toLowerCase().includes(query) ||
    String(transaction.amount).includes(query);
}

export default function Transactions() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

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
      notify('Đã cập nhật dữ liệu giao dịch mới nhất!');
    } catch {
      notify({ message: 'Không thể làm mới dữ liệu. Vui lòng kiểm tra kết nối!', severity: 'error' });
    } finally {
      setRefreshing(false);
    }
  };

  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [detail, setDetail] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState<Transaction | null>(null);
  const [viewingReceipt, setViewingReceipt] = useState<string | null>(null);
  const [receiptUrl, setReceiptUrl] = useState<string>('');
  const [receiptExpanded, setReceiptExpanded] = useState(false);

  const viewMode = getTransactionView(params);
  useEffect(() => {
    if (params.get('bankNotifications') !== '1') return;
    const timer = window.setTimeout(() => {
      document.getElementById('bank-notification-suggestions')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setParams(previous => {
        const next = new URLSearchParams(previous);
        next.delete('bankNotifications');
        return next;
      }, { replace: true });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [params, setParams]);
  const changeView = (view: TransactionView) => {
    setParams(prev => {
      const next = new URLSearchParams(prev);
      next.set('view', view);
      next.delete('tab');
      return next;
    });
  };

  const [fullscreenTxTableOpen, setFullscreenTxTableOpen] = useState(false);
  const [importWizardOpen, setImportWizardOpen] = useState(false);
  const [optionsAnchor, setOptionsAnchor] = useState<HTMLElement | null>(null);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Filters
  const [search, setSearch] = useState(params.get('search') || '');
  const [type, setType] = useState('all');
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [account, setAccount] = useState('all');
  const [datePreset, setDatePreset] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sort, setSort] = useState('new');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(15);
  const [formError, setFormError] = useState('');
  const [detailedFiltersOpen, setDetailedFiltersOpen] = useState(false);

  // Active detailed filters count
  const activeDetailedFiltersCount = useMemo(() => {
    let count = 0;
    if (category !== 'all') count++;
    if (status !== 'all') count++;
    if (account !== 'all') count++;
    if (datePreset !== 'all' || from || to) count++;
    if (sort !== 'new') count++;
    return count;
  }, [category, status, account, datePreset, from, to, sort]);

  const handleDatePresetChange = (preset: string) => {
    setDatePreset(preset);
    const now = new Date();
    if (preset === 'all') {
      setFrom('');
      setTo('');
    } else if (preset === 'today') {
      const todayStr = format(now, 'yyyy-MM-dd');
      setFrom(todayStr);
      setTo(todayStr);
    } else if (preset === '7days') {
      setFrom(format(subDays(now, 6), 'yyyy-MM-dd'));
      setTo(format(now, 'yyyy-MM-dd'));
    } else if (preset === '30days') {
      setFrom(format(subDays(now, 29), 'yyyy-MM-dd'));
      setTo(format(now, 'yyyy-MM-dd'));
    } else if (preset === 'thisMonth') {
      setFrom(format(startOfMonth(now), 'yyyy-MM-dd'));
      setTo(format(endOfMonth(now), 'yyyy-MM-dd'));
    } else if (preset === 'lastMonth') {
      const lastM = subMonths(now, 1);
      setFrom(format(startOfMonth(lastM), 'yyyy-MM-dd'));
      setTo(format(endOfMonth(lastM), 'yyyy-MM-dd'));
    } else if (preset === 'thisYear') {
      setFrom(format(new Date(now.getFullYear(), 0, 1), 'yyyy-MM-dd'));
      setTo(format(now, 'yyyy-MM-dd'));
    }
  };

  const defaults: FormValues = {
    name: '',
    amount: '',
    type: 'expense',
    categoryId: 'food',
    accountId: data.accounts[0]?.id || '',
    toAccountId: '',
    date: todayKey(),
    method: 'Chuyển khoản',
    note: '',
    status: 'completed'
  };

  const {
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm<FormValues>({
    defaultValues: defaults
  });

  const formType = watch('type');
  const savedModalNotes = useMemo(() => getSavedQuickNotes(data.transactions), [data.transactions]);

  const [quickEntry, setQuickEntry] = useState<QuickEntry | null>(null);
  const openFromLink = params.get('add') === '1' || params.get('quick') === '1';
  const linkDate = params.get('date');
  const linkEntry: QuickEntry | null = openFromLink ? {
    mode: params.get('mode') === 'camera' ? 'camera' : 'daily',
    date: linkDate && isMatch(linkDate, 'yyyy-MM-dd') ? linkDate : undefined,
    type: params.get('type') === 'income' ? 'income' : 'expense'
  } : null;
  const activeEntry = quickEntry ?? linkEntry;
  const openPricing = useFinance(s => s.openPricing);

  const linkedSearch = params.get('search');
  useEffect(() => {
    setSearch(linkedSearch ?? '');
    setPage(0);
  }, [linkedSearch]);

  const handleCloseQuickAdd = () => {
    setQuickEntry(null);
    if (openFromLink) {
      setParams(prev => {
        const next = new URLSearchParams(prev);
        ['add', 'quick', 'date', 'type'].forEach(key => next.delete(key));
        if (next.get('mode') === 'camera') next.delete('mode');
        return next;
      }, { replace: true });
    }
  };

  const clearFilters = () => {
    setSearch('');
    setType('all');
    setStatus('all');
    setCategory('all');
    setAccount('all');
    setFrom('');
    setTo('');
    setDatePreset('all');
    setSort('new');
    setPage(0);
    if (params.has('search')) {
      setParams(prev => {
        const next = new URLSearchParams(prev);
        next.delete('search');
        return next;
      }, { replace: true });
    }
  };

  const close = () => {
    setEditing(null);
    setReceiptUrl('');
    setReceiptExpanded(false);
    setFormError('');
  };

  const openCalendarEntry = (date: string, type?: TxType) => {
    setQuickEntry({ mode: 'daily', date, type: type === 'income' ? 'income' : 'expense' });
  };

  const startEdit = (t: Transaction) => {
    setEditing(t);
    setReceiptUrl(t.receiptUrl || '');
    setReceiptExpanded(Boolean(t.receiptUrl));
    reset({
      name: t.name,
      amount: String(t.amount),
      type: t.type,
      categoryId: t.categoryId || 'food',
      accountId: t.accountId,
      toAccountId: t.toAccountId || '',
      date: t.date,
      method: t.method,
      note: t.note || '',
      status: t.status
    });
  };

  const matchingTransactions = useMemo(
    () => data.transactions.filter(t =>
      matchesTransactionSearch(t, search) &&
      (status === 'all' || t.status === status) &&
      (category === 'all' || t.categoryId === category) &&
      (account === 'all' || t.accountId === account || t.toAccountId === account) &&
      (!from || t.date >= from) &&
      (!to || t.date <= to)
    ),
    [data.transactions, search, status, category, account, from, to]
  );

  const filtered = useMemo(
    () => matchingTransactions
        .filter(t => type === 'all' || t.type === type)
        .sort((a, b) =>
          sort === 'old'
            ? a.date.localeCompare(b.date)
            : sort === 'high'
            ? b.amount - a.amount
            : sort === 'low'
            ? a.amount - b.amount
            : b.date.localeCompare(a.date)
        ),
    [matchingTransactions, type, sort]
  );

  // Executive KPI summary based on filtered transactions
  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    let completedCount = 0;
    let pendingCount = 0;
    const byDate = new Map<string, { income: number; expense: number }>();

    for (const t of filtered) {
      if (t.status === 'pending') {
        pendingCount++;
        continue;
      }
      completedCount++;
      if (t.type === 'transfer') continue;
      const day = byDate.get(t.date) ?? { income: 0, expense: 0 };
      day[t.type] += t.amount;
      byDate.set(t.date, day);
      if (t.type === 'income') income += t.amount;
      else expense += t.amount;
    }

    return { income, expense, net: income - expense, completedCount, pendingCount, byDate };
  }, [filtered]);

  const typeCounts = useMemo(() => {
    const counts = { all: matchingTransactions.length, expense: 0, income: 0, transfer: 0 };
    for (const transaction of matchingTransactions) counts[transaction.type]++;
    return counts;
  }, [matchingTransactions]);

  const visiblePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / rowsPerPage) - 1));
  const paginatedList = useMemo(
    () => filtered.slice(visiblePage * rowsPerPage, (visiblePage + 1) * rowsPerPage),
    [filtered, visiblePage, rowsPerPage]
  );

  // Group paginated transactions by Date for Timeline view
  const groupedByDate = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const t of paginatedList) {
      const list = map.get(t.date) || [];
      list.push(t);
      map.set(t.date, list);
    }
    return Array.from(map.entries());
  }, [paginatedList]);

  const save = handleSubmit(async values => {
    if (!editing) return;
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Dữ liệu chưa hợp lệ');
      return;
    }
    if (values.type === 'transfer' && (!values.toAccountId || values.toAccountId === values.accountId)) {
      setFormError('Chọn tài khoản nhận khác tài khoản gửi');
      return;
    }

    const selectedCategory =
      data.categories.find(c => c.id === values.categoryId && c.type === values.type && (!c.hidden || c.id === editing.categoryId))?.id ||
      data.categories.find(c => c.type === values.type && !c.hidden)?.id;

    if (values.type !== 'transfer' && !selectedCategory) {
      setFormError('Vui lòng chọn danh mục hợp lệ');
      return;
    }

    const savedReceipt = receiptUrl ? await saveReceiptLocally(receiptUrl, editing.id) : undefined;
    const tx: Transaction = {
      ...editing,
      name: values.name.trim(),
      amount: parsed.data.amount,
      type: values.type,
      categoryId: values.type === 'transfer' ? undefined : selectedCategory,
      accountId: values.accountId,
      toAccountId: values.type === 'transfer' ? values.toAccountId : undefined,
      date: values.date,
      method: values.method,
      note: values.note || '',
      status: values.status,
      receiptUrl: savedReceipt
    };

    await update(
      d => {
        // Sync Debts payments if this transaction was linked to a debt payment
        const updatedDebts = (d.debts || []).map(debt => {
          if (editing.name.includes(debt.name) || debt.payments.some(p => p.date === editing.date && p.amount === editing.amount)) {
            return {
              ...debt,
              payments: debt.payments.map(p => {
                if (p.date === editing.date && p.amount === editing.amount) {
                  return { ...p, amount: tx.amount, date: tx.date };
                }
                return p;
              })
            };
          }
          return debt;
        });

        // Sync Savings Goal contributions if this transaction was linked to a goal
        const updatedGoals = (d.goals || []).map(goal => {
          if (editing.name.includes(goal.name) || goal.contributions.some(c => c.date === editing.date && c.amount === editing.amount)) {
            return {
              ...goal,
              contributions: goal.contributions.map(c => {
                if (c.date === editing.date && c.amount === editing.amount) {
                  return { ...c, amount: tx.amount, date: tx.date, accountId: tx.accountId };
                }
                return c;
              })
            };
          }
          return goal;
        });

        // Sync Unrecovered Assets / Investment Notes if linked
        const updatedNotes = (d.smartInvestmentNotes || []).map(note => {
          if (editing.name.includes(note.title) || (note.symbol && editing.name.includes(note.symbol))) {
            const diff = tx.amount - editing.amount;
            return {
              ...note,
              initialCapital: Math.max(0, (note.initialCapital || 0) + diff),
              currentEstimatedValue: Math.max(0, (note.currentEstimatedValue || 0) + diff)
            };
          }
          return note;
        });

        return {
          ...d,
          debts: updatedDebts,
          goals: updatedGoals,
          smartInvestmentNotes: updatedNotes,
          transactions: d.transactions.map(t => (t.id === editing.id ? tx : t))
        };
      },
      'Đã cập nhật giao dịch & tính toán lại số liệu'
    );

    window.dispatchEvent(new CustomEvent('finora-transactions-updated', { detail: { id: tx.id } }));

    if (tx.note) {
      saveQuickNote(tx.note);
    } else if (tx.name) {
      saveQuickNote(tx.name);
    }

    close();
    reset(defaults);
  });

  const statusFilter = (
    <MuiSelect
      label="Trạng thái"
      value={status}
      onChange={value => {
        setStatus(value);
        setPage(0);
      }}
      options={[
        { value: 'all', label: 'Mọi trạng thái' },
        { value: 'completed', label: 'Hoàn tất' },
        { value: 'pending', label: 'Chờ xử lý' }
      ]}
    />
  );

  const exportRows = [
    ['ID', 'Tên', 'Số tiền', 'Loại', 'Danh mục', 'Tài khoản', 'Ngày', 'Phương thức', 'Ghi chú', 'Trạng thái'],
    ...filtered.map(t => [
      t.id,
      t.name,
      t.amount,
      t.type,
      data.categories.find(c => c.id === t.categoryId)?.name || '',
      data.accounts.find(a => a.id === t.accountId)?.name || '',
      t.date,
      t.method,
      t.note,
      t.status
    ])
  ];

  return (
    <>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2 }}>
        <Typography component="h1" variant="h5" sx={{ display: { xs: 'none', md: 'block' }, fontWeight: 600, fontSize: { xs: 18, sm: 24 } }}>
          Giao dịch
        </Typography>
        <Box id="tour-tx-quick-bar" sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
          <Tooltip title="Làm mới & gọi lại API đồng bộ giao dịch mới nhất">
            <IconButton
              onClick={handleRefresh}
              disabled={refreshing}
              sx={{ width: 44, height: 44 }}
              aria-label="Làm mới giao dịch"
            >
              <RotateCw size={18} className={refreshing ? 'animate-spin' : ''} />
            </IconButton>
          </Tooltip>
          {!isMobile && <HelpButton pageKey="transactions" />}
          <IconButton
            aria-label="Tùy chọn giao dịch"
            aria-haspopup="menu"
            aria-expanded={Boolean(optionsAnchor)}
            onClick={event => setOptionsAnchor(event.currentTarget)}
            sx={{ width: 44, height: 44 }}
          >
            <Ellipsis size={20} />
          </IconButton>
          <Menu anchorEl={optionsAnchor} open={Boolean(optionsAnchor)} onClose={() => setOptionsAnchor(null)}>
            <MenuItem onClick={() => {
              setOptionsAnchor(null);
              setQuickEntry({ mode: 'camera' });
            }} sx={{ gap: 1.25, minHeight: 44 }}>
              <Camera size={17} /> Quét QR / hóa đơn
            </MenuItem>
            <MenuItem onClick={() => {
              setOptionsAnchor(null);
              setImportWizardOpen(true);
            }} sx={{ gap: 1.25, minHeight: 44 }}>
              <UploadCloud size={17} /> Nhập sao kê
            </MenuItem>
            <MenuItem
              disabled={viewMode === 'calendar' || viewMode === 'recurring' || !filtered.length}
              onClick={() => {
                setOptionsAnchor(null);
                downloadCsv('finora-giao-dich.csv', exportRows);
              }}
              sx={{ gap: 1.25, minHeight: 44 }}
            >
              <Download size={17} /> Xuất kết quả lọc (CSV)
            </MenuItem>
            <MenuItem component={Link} to="/categories" onClick={() => setOptionsAnchor(null)} sx={{ gap: 1.25, minHeight: 44 }}>
              <Tags size={17} /> Danh mục thu chi
            </MenuItem>
          </Menu>
          <Button
            id="tour-tx-add-btn"
            variant="contained"
            startIcon={<Plus size={16} />}
            onClick={() => setQuickEntry({ mode: 'daily' })}
            sx={{ minHeight: 44, whiteSpace: 'nowrap' }}
          >
            Thêm giao dịch
          </Button>
        </Box>
      </Box>

      <BankNotificationSuggestions />

      <ToggleButtonGroup
        id="tour-tx-subtabs"
        aria-label="Chế độ xem giao dịch"
        value={viewMode}
        exclusive
        onChange={(_, view: TransactionView | null) => {
          if (view) changeView(view);
        }}
        size="small"
        sx={{
          display: { xs: 'flex', sm: 'inline-flex' },
          mb: 1.25,
          '& .MuiToggleButton-root': {
            flex: { xs: 1, sm: 'initial' },
            px: { xs: 0.5, sm: 1.5 },
            gap: 0.5,
            minHeight: 44,
            textTransform: 'none',
            whiteSpace: 'nowrap'
          }
        }}
      >
        {transactionViews.map(({ value, label, icon: Icon }) => (
          <ToggleButton key={value} value={value}>
            <Box component="span" aria-hidden="true" sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>
              <Icon size={15} />
            </Box>
            {label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>

      {viewMode === 'recurring' ? (
        <Recurring />
      ) : viewMode === 'calendar' ? (
        <SmartCalendarView
          onAddTransaction={openCalendarEntry}
          onEditTransaction={startEdit}
          onDeleteTransaction={setDeleting}
          onViewTransaction={setDetail}
        />
      ) : (
        <Box id="tour-tx-table">
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              mb: 2.5,
              borderRadius: '8px',
              bgcolor: 'background.paper',
              borderColor: 'var(--border-subtle)'
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1.5 }}>
              <Typography color="text.secondary" variant="subtitle2" sx={{ fontWeight: 600 }}>
                Tổng quan Thu & Chi đã hoàn tất
              </Typography>
              <Typography color="text.secondary" variant="caption" sx={{ fontWeight: 600 }}>
                {summary.completedCount} hoàn tất{summary.pendingCount > 0 ? ` · ${summary.pendingCount} chờ xử lý` : ''}
              </Typography>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' }, gap: { xs: 0.75, sm: 1.5 }, pt: 0.5 }}>
              <Box sx={{ p: { xs: 1, sm: 1.5 }, minWidth: 0, borderRadius: '7px', bgcolor: isDark ? 'rgba(52,211,153,0.14)' : '#E4EBD9', boxShadow: isDark ? 'inset 0 1px 0 rgba(255,255,255,0.04)' : '0 1px 0 rgba(255,255,255,0.78) inset, 0 1px 2px rgba(47,48,42,0.10)' }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: { xs: 11, sm: 12 }, textTransform: 'none', letterSpacing: 0 }}>
                  Tổng thu
                </Typography>
                <Typography variant="subtitle1" sx={{ fontWeight: 600, color: 'var(--accent-income)', fontSize: { xs: 14, sm: 16 }, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere', mt: 0.25 }}>
                  +{<PrivateAmount>{money(summary.income)}</PrivateAmount>}
                </Typography>
              </Box>

              <Box sx={{ p: { xs: 1, sm: 1.5 }, minWidth: 0, borderRadius: '7px', bgcolor: isDark ? 'rgba(248,113,113,0.14)' : '#F1DFD8', boxShadow: isDark ? 'inset 0 1px 0 rgba(255,255,255,0.04)' : '0 1px 0 rgba(255,255,255,0.78) inset, 0 1px 2px rgba(47,48,42,0.10)' }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: { xs: 11, sm: 12 }, textTransform: 'none', letterSpacing: 0 }}>
                  Tổng chi
                </Typography>
                <Typography variant="subtitle1" sx={{ fontWeight: 600, color: 'var(--accent-expense)', fontSize: { xs: 14, sm: 16 }, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere', mt: 0.25 }}>
                  -{<PrivateAmount>{money(summary.expense)}</PrivateAmount>}
                </Typography>
              </Box>

              <Box sx={{ p: { xs: 1, sm: 1.5 }, minWidth: 0, gridColumn: { xs: '1 / -1', sm: 'auto' }, borderRadius: '7px', bgcolor: isDark ? 'rgba(148,163,184,0.14)' : (summary.net >= 0 ? '#E4EBD9' : '#F1DFD8'), boxShadow: isDark ? 'inset 0 1px 0 rgba(255,255,255,0.04)' : '0 1px 0 rgba(255,255,255,0.78) inset, 0 1px 2px rgba(47,48,42,0.10)' }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: { xs: 11, sm: 12 }, textTransform: 'none', letterSpacing: 0 }}>
                  Thu trừ chi (Chênh lệch)
                </Typography>
                <Typography variant="subtitle1" sx={{ fontWeight: 600, color: summary.net >= 0 ? 'var(--accent-income)' : 'var(--accent-expense)', fontSize: { xs: 14, sm: 16 }, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere', mt: 0.25 }}>
                  {summary.net >= 0 ? '+' : ''}{<PrivateAmount>{money(summary.net)}</PrivateAmount>}
                </Typography>
              </Box>
            </Box>
          </Paper>

      {/* Filters show once the ledger has transactions. */}
      {data.transactions.length > 0 && (isMobile ? (
        <Paper
          variant="outlined"
          sx={{
            p: 1.75,
            mb: 2.5,
            borderRadius: '8px',
            bgcolor: 'background.paper',
            borderColor: 'var(--border-subtle)',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5
          }}
        >
          {/* Row 1: Search Box */}
          <MuiTextField
            placeholder="Tìm tên, ghi chú hoặc số tiền"
            value={search}
            onChange={e => {
              setSearch(e.target.value);
              setPage(0);
            }}
            slotProps={{
              input: {
                startAdornment: <Search size={16} style={{ marginRight: 8, color: 'var(--text-muted)' }} />,
                endAdornment: search ? (
                  <IconButton
                    size="small"
                    onClick={() => {
                      setSearch('');
                      setPage(0);
                    }}
                    sx={{ p: 0.5, color: 'text.secondary' }}
                  >
                    <X size={14} />
                  </IconButton>
                ) : null
              }
            }}
          />

          {/* Row 2: Type Filter Pills */}
          <Box role="region" aria-label="Lọc giao dịch theo loại" tabIndex={0} sx={{ display: 'flex', alignItems: 'center', gap: 0.75, overflowX: 'auto', pb: 0.25, WebkitOverflowScrolling: 'touch', scrollPaddingInline: 12, '&:focus-visible': { outline: 'none', outlineOffset: 0 } }} className="no-scrollbar">
            {[
              { val: 'all', label: 'Tất cả', count: typeCounts.all },
              { val: 'expense', label: 'Khoản chi', count: typeCounts.expense, color: '#E5484D', bg: 'rgba(229, 72, 77, 0.12)' },
              { val: 'income', label: 'Thu nhập', count: typeCounts.income, color: '#16A34A', bg: 'rgba(22, 163, 74, 0.12)' },
              { val: 'transfer', label: 'Chuyển khoản', count: typeCounts.transfer, color: 'var(--accent-transfer)', bg: 'rgba(181, 138, 42, 0.14)' }
            ].map(t => {
              const active = type === t.val;
              return (
                <Chip
                  key={t.val}
                  className="finora-selection-control"
                  aria-pressed={type === t.val}
                  label={`${t.label} (${t.count})`}
                  size="small"
                  onClick={() => {
                    setType(t.val);
                    setPage(0);
                  }}
                  sx={{
                    borderRadius: '8px',
                    height: 30,
                    fontSize: '0.75rem',
                    fontWeight: active ? 750 : 550,
                    bgcolor: active ? (t.bg || 'action.selected') : 'transparent',
                    color: active ? (t.color || 'text.primary') : 'text.secondary',
                    border: '1px solid',
                    borderColor: active ? (t.color || 'var(--border-strong)') : 'var(--border-subtle)',
                    cursor: 'pointer',
                    flexShrink: 0
                  }}
                />
              );
            })}
          </Box>

          {/* Row 3: Quick Date Chips + Advanced Filter Button */}
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
            <Box role="region" aria-label="Lọc giao dịch theo thời gian" tabIndex={0} sx={{ display: 'flex', alignItems: 'center', gap: 0.75, overflowX: 'auto', flex: 1, minWidth: 0, WebkitOverflowScrolling: 'touch', scrollPaddingInline: 12, '&:focus-visible': { outline: 'none', outlineOffset: 0 } }} className="no-scrollbar">
              {[
                { val: 'all', label: 'Tất cả' },
                { val: 'today', label: 'Hôm nay' },
                { val: '7days', label: '7 ngày' },
                { val: 'thisMonth', label: 'Tháng này' }
              ].map(p => {
                const active = datePreset === p.val;
                return (
                  <Chip
                    key={p.val}
                    className="finora-selection-control"
                    aria-pressed={datePreset === p.val}
                    label={p.label}
                    size="small"
                    onClick={() => {
                      handleDatePresetChange(p.val);
                      setPage(0);
                    }}
                    sx={{
                      borderRadius: '8px',
                      height: 28,
                      fontSize: '0.74rem',
                      fontWeight: active ? 700 : 550,
                      bgcolor: active ? '#F2E3B4' : 'action.hover',
                      color: active ? '#4A3912' : 'text.primary',
                      border: '1px solid',
                      borderColor: active ? 'transparent' : 'var(--border-subtle)',
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  />
                );
              })}
            </Box>

            <Chip
              icon={<Filter size={13} />}
              label={activeDetailedFiltersCount > 0 ? `Bộ lọc (${activeDetailedFiltersCount})` : 'Bộ lọc'}
              size="small"
              onClick={() => setMobileFilterOpen(true)}
              sx={{
                borderRadius: '8px',
                height: 28,
                fontSize: '0.74rem',
                fontWeight: 600,
                bgcolor: activeDetailedFiltersCount > 0 ? 'rgba(181, 138, 42, 0.14)' : 'action.hover',
                color: activeDetailedFiltersCount > 0 ? '#785811' : 'text.primary',
                border: '1px solid',
                borderColor: activeDetailedFiltersCount > 0 ? '#B58A2A' : 'var(--border-subtle)',
                cursor: 'pointer',
                flexShrink: 0
              }}
            />
          </Box>

          {/* Active Filter Indicators on Mobile */}
          {(search || type !== 'all' || status !== 'all' || category !== 'all' || account !== 'all' || (datePreset !== 'all' && datePreset !== 'today') || from || to || sort !== 'new') && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap', pt: 0.75, borderTop: '1px dashed var(--border-subtle)' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11, fontWeight: 600 }}>
                Đang lọc:
              </Typography>
              {search && (
                <Chip
                  size="small"
                  label={`"${search}"`}
                  onDelete={() => setSearch('')}
                  sx={{ height: 22, fontSize: 11 }}
                />
              )}
              {type !== 'all' && (
                <Chip
                  size="small"
                  label={type === 'expense' ? 'Khoản chi' : type === 'income' ? 'Thu nhập' : 'Chuyển khoản'}
                  onDelete={() => setType('all')}
                  sx={{ height: 22, fontSize: 11 }}
                />
              )}
              {status !== 'all' && (
                <Chip
                  size="small"
                  label={status === 'completed' ? 'Hoàn tất' : 'Chờ xử lý'}
                  onDelete={() => setStatus('all')}
                />
              )}
              {category !== 'all' && (
                <Chip
                  size="small"
                  label={data.categories.find(c => c.id === category)?.name || category}
                  onDelete={() => setCategory('all')}
                  sx={{ height: 22, fontSize: 11 }}
                />
              )}
              {account !== 'all' && (
                <Chip
                  size="small"
                  label={data.accounts.find(a => a.id === account)?.name || account}
                  onDelete={() => setAccount('all')}
                  sx={{ height: 22, fontSize: 11 }}
                />
              )}
              {(from || to || (datePreset !== 'all' && datePreset !== 'today')) && (
                <Chip
                  size="small"
                  label={datePreset !== 'custom' ? (datePreset === '7days' ? '7 ngày qua' : datePreset === '30days' ? '30 ngày qua' : datePreset === 'thisMonth' ? 'Tháng này' : datePreset === 'lastMonth' ? 'Tháng trước' : datePreset === 'thisYear' ? 'Năm nay' : datePreset) : `${from || '...'} → ${to || '...'}`}
                  onDelete={() => {
                    setDatePreset('all');
                    setFrom('');
                    setTo('');
                  }}
                  sx={{ height: 22, fontSize: 11 }}
                />
              )}
              <Button
                size="small"
                onClick={() => {
                  setSearch('');
                  setType('all');
                  setCategory('all');
                  setAccount('all');
                  setDatePreset('all');
                  setFrom('');
                  setTo('');
                  setSort('new');
                  setPage(0);
                }}
                sx={{ fontSize: 11, py: 0.25, px: 0.75, minWidth: 0, textTransform: 'none', color: 'error.main' }}
              >
                Xóa tất cả
              </Button>
            </Box>
          )}
        </Paper>
      ) : (
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 2, sm: 2.25 },
          mb: 3,
          borderRadius: '8px',
          bgcolor: 'background.paper',
          borderColor: 'var(--border-subtle)',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
        }}
      >
        {/* Top Control Bar: Search Input + View Mode Switcher + Detailed Filter Toggle + Fullscreen */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
            flexWrap: { xs: 'wrap', md: 'nowrap' }
          }}
        >
          {/* Search Box */}
          <Box sx={{ flex: 1, minWidth: 260, maxWidth: { md: 460 } }}>
            <MuiTextField
              placeholder="Tìm tên, ghi chú hoặc số tiền"
              value={search}
              onChange={e => {
                setSearch(e.target.value);
                setPage(0);
              }}
              slotProps={{
                input: {
                  startAdornment: <Search size={16} style={{ marginRight: 8, color: 'var(--text-muted)' }} />,
                  endAdornment: search ? (
                    <IconButton
                      size="small"
                      onClick={() => {
                        setSearch('');
                        setPage(0);
                      }}
                      sx={{ p: 0.5, color: 'text.secondary' }}
                    >
                      <X size={14} />
                    </IconButton>
                  ) : null
                }
              }}
            />
          </Box>

          {/* Right Action Group: View Mode Switcher + Detailed Filter Toggle */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexShrink: 0 }}>
            {viewMode === 'table' && (
              <FullscreenButton
                onClick={() => setFullscreenTxTableOpen(true)}
                title="Xem bảng giao dịch toàn màn hình (Khung nhìn ngang)"
              />
            )}

            {/* Toggle Detailed Filters Button */}
            <Button
              variant={detailedFiltersOpen || activeDetailedFiltersCount > 0 ? 'contained' : 'outlined'}
              color={detailedFiltersOpen || activeDetailedFiltersCount > 0 ? 'primary' : 'inherit'}
              size="small"
              startIcon={<Filter size={14} />}
              endIcon={detailedFiltersOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              onClick={() => setDetailedFiltersOpen(prev => !prev)}
              sx={{
                height: 34,
                borderRadius: '8px',
                fontWeight: 600,
                fontSize: '0.8rem',
                textTransform: 'none',
                px: 1.5,
                borderColor: 'var(--border-subtle)',
                bgcolor: detailedFiltersOpen || activeDetailedFiltersCount > 0 ? undefined : 'background.paper'
              }}
            >
              Bộ lọc {activeDetailedFiltersCount > 0 && `(${activeDetailedFiltersCount})`}
            </Button>
          </Box>
        </Box>

        {/* Row 2: Quick Filter Bar - Transaction Type Tabs + Quick Date Chips */}
        <Box
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', md: 'row' },
            justifyContent: 'space-between',
            alignItems: { xs: 'stretch', md: 'center' },
            gap: 1.5,
            mt: 2,
            pt: 1.75,
            borderTop: '1px solid var(--border-subtle)'
          }}
        >
          {/* Quick Transaction Type Pills */}
          <ToggleButtonGroup
            value={type}
            exclusive
            onChange={(_, next) => {
              if (next) {
                setType(next);
                setPage(0);
              }
            }}
            size="small"
            sx={{
              bgcolor: 'action.hover',
              p: 0.4,
              borderRadius: '8px',
              border: '1px solid var(--border-subtle)',
              '& .MuiToggleButtonGroup-grouped': {
                border: 'none',
                borderRadius: '6px !important',
                px: 1.5,
                py: 0.45,
                fontSize: 12.5,
                fontWeight: 600,
                textTransform: 'none',
                color: 'text.secondary',
                transition: 'color 120ms ease, background-color 120ms ease, border-color 120ms ease, box-shadow 120ms ease',
                '&:hover': {
                  bgcolor: 'action.selected',
                  color: 'text.primary'
                },
                '&.Mui-selected': {
                  bgcolor: 'background.paper',
                  color: 'text.primary',
                  fontWeight: 600,
                  boxShadow: '0 1px 3px rgba(0,0,0,0.08)'
                }
              }
            }}
          >
            <ToggleButton value="all">
              Tất cả
              <Box component="span" sx={{ ml: 0.75, px: 0.75, py: 0.1, borderRadius: 1, fontSize: 11, fontWeight: 600, bgcolor: type === 'all' ? 'action.hover' : 'transparent', color: type === 'all' ? 'text.primary' : 'text.secondary' }}>
                {typeCounts.all}
              </Box>
            </ToggleButton>
            <ToggleButton value="expense">
              <Box component="span" sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'var(--accent-expense)', mr: 0.75 }} />
              Chi tiêu
              <Box component="span" sx={{ ml: 0.75, px: 0.75, py: 0.1, borderRadius: 1, fontSize: 11, fontWeight: 600, bgcolor: type === 'expense' ? 'rgba(214, 91, 88, 0.12)' : 'transparent', color: type === 'expense' ? 'var(--accent-expense)' : 'text.secondary' }}>
                {typeCounts.expense}
              </Box>
            </ToggleButton>
            <ToggleButton value="income">
              <Box component="span" sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'var(--accent-income)', mr: 0.75 }} />
              Thu nhập
              <Box component="span" sx={{ ml: 0.75, px: 0.75, py: 0.1, borderRadius: 1, fontSize: 11, fontWeight: 600, bgcolor: type === 'income' ? 'rgba(21, 150, 107, 0.12)' : 'transparent', color: type === 'income' ? 'var(--accent-income)' : 'text.secondary' }}>
                {typeCounts.income}
              </Box>
            </ToggleButton>
            <ToggleButton value="transfer">
              <Box component="span" sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'var(--accent-transfer)', mr: 0.75 }} />
              Chuyển khoản
              <Box component="span" sx={{ ml: 0.75, px: 0.75, py: 0.1, borderRadius: 1, fontSize: 11, fontWeight: 600, bgcolor: type === 'transfer' ? 'rgba(78, 123, 197, 0.12)' : 'transparent', color: type === 'transfer' ? 'var(--accent-transfer)' : 'text.secondary' }}>
                {typeCounts.transfer}
              </Box>
            </ToggleButton>
          </ToggleButtonGroup>

          {/* Quick Date Presets */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
            {[
              { val: 'all', label: 'Tất cả' },
              { val: 'today', label: 'Hôm nay' },
              { val: '7days', label: '7 ngày qua' },
              { val: 'thisMonth', label: 'Tháng này' },
              { val: 'lastMonth', label: 'Tháng trước' },
              { val: 'thisYear', label: 'Năm nay' }
            ].map(p => {
              const active = datePreset === p.val;
              return (
                <Chip
                  key={p.val}
                  className="finora-selection-control"
                  aria-pressed={datePreset === p.val}
                  label={p.label}
                  size="small"
                  onClick={() => {
                    handleDatePresetChange(p.val);
                    setPage(0);
                  }}
                  sx={{
                    borderRadius: '8px',
                    height: 28,
                    fontSize: '0.76rem',
                    fontWeight: active ? 750 : 550,
                    bgcolor: active ? '#F2E3B4' : 'action.hover',
                    color: active ? '#4A3912' : 'text.secondary',
                    border: '1px solid',
                    borderColor: active ? 'transparent' : 'var(--border-subtle)',
                    cursor: 'pointer',
                    transition: 'color 120ms ease, background-color 120ms ease, border-color 120ms ease, box-shadow 120ms ease',
                    '&:hover': {
                      borderColor: 'var(--brand-primary, #B58A2A)',
                      color: active ? '#4A3912' : 'text.primary'
                    }
                  }}
                />
              );
            })}
          </Box>
        </Box>

        {/* Row 3: Expandable Detailed Filters (Category, Account, Sort, Custom Date Range) */}
        {detailedFiltersOpen && (
          <Box
            sx={{
              mt: 2,
              p: 2,
              borderRadius: '8px',
              bgcolor: 'action.hover',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 2
            }}
          >
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: '1fr',
                  sm: 'repeat(2, 1fr)',
                  md: 'repeat(3, minmax(0, 1fr))'
                },
                gap: 2,
                alignItems: 'center'
              }}
            >
              <MuiSelect
                label="Danh mục"
                value={category}
                onChange={val => {
                  setCategory(val);
                  setPage(0);
                }}
                options={[
                  { value: 'all', label: 'Tất cả danh mục' },
                  ...data.categories.map(c => ({ value: c.id, label: c.name }))
                ]}
              />

              <MuiSelect
                label="Tài khoản"
                value={account}
                onChange={val => {
                  setAccount(val);
                  setPage(0);
                }}
                options={[
                  { value: 'all', label: 'Tất cả tài khoản' },
                  ...data.accounts.map(a => ({
                    value: a.id,
                    label: a.name,
                    subtitle: balanceVisible ? `${money(balance(a, data.transactions))}` : '••••••'
                  }))
                ]}
              />

              {statusFilter}
              <MuiSelect
                label="Chọn thời gian"
                value={datePreset}
                onChange={val => {
                  handleDatePresetChange(val);
                  setPage(0);
                }}
                options={[
                  { value: 'all', label: 'Tất cả thời gian' },
                  { value: 'today', label: 'Hôm nay' },
                  { value: '7days', label: '7 ngày qua' },
                  { value: '30days', label: '30 ngày qua' },
                  { value: 'thisMonth', label: 'Tháng này' },
                  { value: 'lastMonth', label: 'Tháng trước' },
                  { value: 'thisYear', label: 'Năm nay' },
                  { value: 'custom', label: 'Tùy chỉnh khoảng ngày...' }
                ]}
              />

              <MuiSelect
                label="Sắp xếp"
                value={sort}
                onChange={val => setSort(val)}
                options={[
                  { value: 'new', label: 'Mới nhất trước' },
                  { value: 'old', label: 'Cũ nhất trước' },
                  { value: 'high', label: 'Số tiền giảm dần' },
                  { value: 'low', label: 'Số tiền tăng dần' }
                ]}
              />
            </Box>

            {/* Custom Date Range Row */}
            {datePreset === 'custom' && (
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 2,
                  p: 1.5,
                  borderRadius: '6px',
                  bgcolor: 'background.paper',
                  border: '1px solid var(--border-subtle)',
                  flexWrap: 'wrap'
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}>
                  <Calendar size={16} />
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>Khoảng ngày tùy chọn:</Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: 1, minWidth: 280 }}>
                  <MuiDatePicker
                    label="Từ ngày"
                    value={from}
                    onChange={val => {
                      setFrom(val);
                      setPage(0);
                    }}
                  />
                  <ArrowRight size={16} style={{ color: 'var(--text-muted)' }} />
                  <MuiDatePicker
                    label="Đến ngày"
                    value={to}
                    onChange={val => {
                      setTo(val);
                      setPage(0);
                    }}
                  />
                </Box>
              </Box>
            )}
          </Box>
        )}

        {/* Row 4: Active Filters Strip & Reset */}
        {(from || to || search || type !== 'all' || status !== 'all' || category !== 'all' || account !== 'all' || (datePreset !== 'all' && datePreset !== 'today') || sort !== 'new') && (
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 1.5,
              mt: 2,
              pt: 1.75,
              borderTop: '1px dashed var(--border-subtle)'
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11.5 }}>
                Đang lọc theo:
              </Typography>
              {search && (
                <Chip
                  size="small"
                  label={`Tìm kiếm: "${search}"`}
                  onDelete={() => setSearch('')}
                  sx={{ fontSize: 11.5, height: 26, bgcolor: 'action.hover' }}
                />
              )}
              {type !== 'all' && (
                <Chip
                  size="small"
                  label={`Loại: ${type === 'expense' ? 'Khoản chi' : type === 'income' ? 'Thu nhập' : 'Chuyển khoản'}`}
                  onDelete={() => setType('all')}
                  sx={{ fontSize: 11.5, height: 26, bgcolor: 'action.hover' }}
                />
              )}
              {status !== 'all' && (
                <Chip
                  size="small"
                  label={status === 'completed' ? 'Hoàn tất' : 'Chờ xử lý'}
                  onDelete={() => setStatus('all')}
                />
              )}
              {category !== 'all' && (
                <Chip
                  size="small"
                  label={`Danh mục: ${data.categories.find(c => c.id === category)?.name || category}`}
                  onDelete={() => setCategory('all')}
                  sx={{ fontSize: 11.5, height: 26, bgcolor: 'action.hover' }}
                />
              )}
              {account !== 'all' && (
                <Chip
                  size="small"
                  label={`Tài khoản: ${data.accounts.find(a => a.id === account)?.name || account}`}
                  onDelete={() => setAccount('all')}
                  sx={{ fontSize: 11.5, height: 26, bgcolor: 'action.hover' }}
                />
              )}
              {(from || to || (datePreset !== 'all' && datePreset !== 'today')) && (
                <Chip
                  size="small"
                  label={datePreset !== 'custom' ? `Thời gian: ${datePreset === '7days' ? '7 ngày qua' : datePreset === '30days' ? '30 ngày qua' : datePreset === 'thisMonth' ? 'Tháng này' : datePreset === 'lastMonth' ? 'Tháng trước' : datePreset === 'thisYear' ? 'Năm nay' : datePreset}` : `Thời gian: ${from || '...'} → ${to || '...'}`}
                  onDelete={() => {
                    setFrom('');
                    setTo('');
                    setDatePreset('all');
                  }}
                  sx={{ fontSize: 11.5, height: 26, bgcolor: 'action.hover' }}
                />
              )}
              {sort !== 'new' && (
                <Chip
                  size="small"
                  label={`Sắp xếp: ${sort === 'old' ? 'Cũ nhất' : sort === 'high' ? 'Số tiền giảm dần' : 'Số tiền tăng dần'}`}
                  onDelete={() => setSort('new')}
                  sx={{ fontSize: 11.5, height: 26, bgcolor: 'action.hover' }}
                />
              )}
            </Box>

            <Button
              size="small"
              color="inherit"
              startIcon={<RotateCcw size={13} />}
              onClick={clearFilters}
              sx={{
                fontSize: 12,
                textTransform: 'none',
                color: 'text.secondary',
                fontWeight: 600,
                borderRadius: '6px',
                '&:hover': { color: 'text.primary', bgcolor: 'action.hover' }
              }}
            >
              Đặt lại tất cả
            </Button>
          </Box>
        )}
      </Paper>
      ))}

      {/* Main Content Area */}
      {paginatedList.length === 0 ? (
        <Paper variant="outlined" sx={{ px: 2, pb: data.transactions.length ? 1.5 : 0, textAlign: 'center' }}>
          <Empty text={data.transactions.length ? 'Không có giao dịch phù hợp với bộ lọc.' : 'Chưa có giao dịch nào trong sổ.'} />
          {data.transactions.length > 0 && (
            <Button onClick={clearFilters} startIcon={<RotateCcw size={15} />} sx={{ minHeight: 44 }}>
              Xóa bộ lọc
            </Button>
          )}
        </Paper>
      ) : viewMode === 'timeline' ? (
        /* REVOLUTIONARY TIMELINE FEED VIEW */
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {groupedByDate.map(([dateStr, txList]) => {
            const { income: dayIncome, expense: dayExpense } = summary.byDate.get(dateStr) ?? { income: 0, expense: 0 };
            const dayNet = dayIncome - dayExpense;

            return (
              <Box key={dateStr} sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                {/* Date Group Header Banner */}
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 0.5,
                    px: 1,
                    py: 0.5
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Calendar size={15} style={{ color: 'var(--brand-primary)' }} />
                    <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: 13.5, color: 'text.primary' }}>
                      {dateLabel(dateStr)}
                    </Typography>
                    <Chip
                      label={`${txList.length} giao dịch`}
                      size="small"
                      sx={{
                        height: 20,
                        fontSize: 10,
                        fontWeight: 600,
                        bgcolor: 'action.hover',
                        color: 'text.secondary'
                      }}
                    />
                  </Box>

                  <Box sx={{ flexShrink: 0 }}>
                    {(dayIncome > 0 || dayExpense > 0) && (
                      <Chip
                        label={balanceVisible ? `Thu trừ chi: ${dayNet >= 0 ? '+' : ''}${money(dayNet)}` : 'Thu trừ chi: ••••••'}
                        size="small"
                        sx={{
                          height: 20,
                          fontSize: 10,
                          fontWeight: 600,
                          bgcolor: dayNet >= 0 ? 'rgba(21, 150, 107, 0.1)' : 'rgba(214, 91, 88, 0.1)',
                          color: dayNet >= 0 ? 'var(--accent-income)' : 'var(--accent-expense)'
                        }}
                      />
                    )}
                  </Box>
                </Box>

                {/* Day's Transaction Items */}
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {txList.map(t => {
                    const cat = data.categories.find(c => c.id === t.categoryId);
                    const acc = data.accounts.find(a => a.id === t.accountId);
                    const toAcc = t.toAccountId ? data.accounts.find(a => a.id === t.toAccountId) : null;
                    const isInstallment =
                      t.name.toLowerCase().includes('trả góp') || (t.note && t.note.toLowerCase().includes('trả góp'));

                    return (
                      <Paper
                        key={t.id}
                        variant="outlined"
                        onClick={() => {
                          if (isMobile) setDetail(t);
                        }}
                        sx={{
                          p: { xs: 1.5, sm: 2 },
                          borderRadius: { xs: '8px', sm: '6px' },
                          background: 'var(--card-inset-bg)',
                          boxShadow: 'var(--card-inset-shadow)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: { xs: 1.25, sm: 2 },
                          cursor: isMobile ? 'pointer' : 'default',
                          transition: 'color 120ms ease, background-color 120ms ease, border-color 120ms ease, box-shadow 120ms ease',
                          border: '1px solid var(--border-subtle, #E6E8ED)',
                          '&:hover': {
                            borderColor: 'var(--border-strong)',
                            transform: isMobile ? 'none' : 'translateX(2px)'
                          },
                          '&:active': {
                            transform: isMobile ? 'scale(0.99)' : undefined
                          }
                        }}
                      >
                        {/* Left: Category Avatar & Details */}
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75, minWidth: 0, flex: 1 }}>
                          <CategoryAvatarBadge categoryId={t.categoryId} categoryName={cat?.name} txType={t.type} />
                          <Box sx={{ minWidth: 0 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                              <Typography
                                variant="body2"
                                sx={{
                                  fontWeight: 600,
                                  fontSize: { xs: 13.5, sm: 14.5 },
                                  color: 'text.primary',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis'
                                }}
                              >
                                {t.name}
                              </Typography>
                              {isInstallment && (
                                <Chip
                                  label="Trả góp"
                                  size="small"
                                  sx={{
                                    height: 18,
                                    fontSize: 9.5,
                                    fontWeight: 600,
                                    bgcolor: 'rgba(180, 83, 9, 0.12)',
                                    color: '#b45309'
                                  }}
                                />
                              )}
                              <Chip
                                label={cat?.name || 'Chuyển khoản'}
                                size="small"
                                variant="outlined"
                                sx={{
                                  height: 20,
                                  fontSize: 10.5,
                                  fontWeight: 600,
                                  display: { xs: 'none', sm: 'inline-flex' }
                                }}
                              />
                            </Box>

                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.5, flexWrap: 'wrap' }}>
                              <BankLogoBadge accountName={acc?.name} accountType={acc?.type} size="small" />
                              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11.5 }}>
                                {acc?.name}
                              </Typography>
                              {toAcc && (
                                <>
                                  <ArrowRight size={11} style={{ color: 'var(--text-muted)' }} />
                                  <BankLogoBadge accountName={toAcc.name} accountType={toAcc.type} size="small" />
                                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11.5 }}>
                                    {toAcc.name}
                                  </Typography>
                                </>
                              )}
                              <span style={{ color: 'var(--border-strong)', fontSize: 11 }}>•</span>
                              <Typography variant="caption" sx={{ color: 'var(--text-muted)', fontSize: 11 }}>
                                {t.method}
                              </Typography>
                            </Box>

                            {t.note && (
                              <Typography
                                variant="caption"
                                sx={{
                                  color: 'var(--text-muted)',
                                  fontSize: 11.5,
                                  display: 'block',
                                  mt: 0.25,
                                  fontStyle: 'italic'
                                }}
                              >
                                {t.note}
                              </Typography>
                            )}
                          </Box>
                        </Box>

                        {/* Right: Amount, Status, Receipt Pill, Actions */}
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 2 }, flexShrink: 0 }}>
                          <Box sx={{ textAlign: 'right' }}>
                            <Typography
                              variant="body1"
                              sx={{
                                fontWeight: 600,
                                fontSize: { xs: 14.5, sm: 16.5 },
                                letterSpacing: '-0.02em',
                                fontFeatureSettings: '"tnum"',
                                fontVariantNumeric: 'tabular-nums',
                                color:
                                  t.type === 'income'
                                    ? 'var(--accent-income)'
                                    : t.type === 'expense'
                                    ? 'var(--accent-expense)'
                                    : 'var(--accent-info)'
                              }}
                            >
                              {t.type === 'income' ? '+' : t.type === 'expense' ? '-' : ''}
                              {t.currencyCode && t.originalAmount !== undefined ? <>
                                <PrivateAmount>{formatCurrencyAmount(t.originalAmount, t.currencyCode)}</PrivateAmount>
                                <Box component="span" sx={{ display: 'block', fontSize: 11, color: 'text.secondary' }}><PrivateAmount>{money(t.amount)}</PrivateAmount></Box>
                              </> : <PrivateAmount>{money(t.amount)}</PrivateAmount>}
                            </Typography>
                            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5, mt: 0.25 }}>
                              <Chip
                                label={t.status === 'completed' ? 'Hoàn tất' : 'Chờ'}
                                size="small"
                                color={t.status === 'completed' ? 'success' : 'warning'}
                                variant="outlined"
                                sx={{ height: 18, fontSize: 9.5, fontWeight: 600 }}
                              />
                              {t.reconciledAt && <Chip label="Đã đối soát" size="small" color="info" variant="outlined" sx={{ height: 18, fontSize: 9.5 }} />}
                            </Box>
                          </Box>

                          {/* Receipt button if present */}
                          {t.receiptUrl && (
                            <Tooltip title="Xem hóa đơn / chứng từ">
                              <IconButton
                                size="small"
                                color="primary"
                                onClick={() => setViewingReceipt(t.receiptUrl || null)}
                                sx={{
                                  bgcolor: 'rgba(5, 150, 105, 0.1)',
                                  border: '1px solid rgba(5, 150, 105, 0.25)',
                                  width: 32,
                                  height: 32
                                }}
                              >
                                <LocalReceiptImage src={t.receiptUrl} style={{ width: 24, height: 24, objectFit: 'cover', borderRadius: 4 }} />
                              </IconButton>
                            </Tooltip>
                          )}

                          {/* Quick Action Menu */}
                          <ItemActionMenu
                            ariaLabel={`Thao tác giao dịch ${t.name}`}
                            items={[
                              {
                                label: 'Xem chi tiết',
                                icon: <Eye size={15} />,
                                onClick: () => setDetail(t)
                              },
                              {
                                label: 'Chỉnh sửa giao dịch',
                                icon: <Pencil size={15} />,
                                onClick: () => startEdit(t)
                              },
                              {
                                label: 'Xóa giao dịch',
                                icon: <Trash2 size={15} />,
                                color: 'error' as const,
                                onClick: () => setDeleting(t)
                              }
                            ]}
                          />
                        </Box>
                      </Paper>
                    );
                  })}
                </Box>
              </Box>
            );
          })}
        </Box>
      ) : (
        /* DATA GRID / TABLE VIEW */
        <TableContainer
          component={Paper}
          variant="outlined"
          sx={{
            borderRadius: '6px',
            overflow: 'hidden',
            background: 'var(--card-inset-bg)',
            boxShadow: 'var(--card-inset-shadow)'
          }}
        >
          {/* Desktop Table */}
          <Table size="small" sx={{ display: { xs: 'none', md: 'table' } }}>
            <TableHead sx={{ bgcolor: 'action.hover' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 600 }}>Giao dịch</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Danh mục</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Tài khoản</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Ngày</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Trạng thái</TableCell>
                <TableCell align="right" sx={{ fontWeight: 600 }}>
                  Số tiền
                </TableCell>
                <TableCell align="center" sx={{ fontWeight: 600 }}>
                  Thao tác
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {paginatedList.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 6, color: 'text.secondary' }}>
                    <Typography variant="body2" sx={{ color: 'text.secondary', fontStyle: 'italic', py: 2 }}>
                      Không có số liệu / dữ liệu
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                paginatedList.map(t => {
                const cat = data.categories.find(c => c.id === t.categoryId);
                const acc = data.accounts.find(a => a.id === t.accountId);
                const toAcc = t.toAccountId ? data.accounts.find(a => a.id === t.toAccountId) : null;
                const isInstallment =
                  t.name.toLowerCase().includes('trả góp') || (t.note && t.note.toLowerCase().includes('trả góp'));

                return (
                  <TableRow key={t.id} hover>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <CategoryAvatarBadge categoryId={t.categoryId} categoryName={cat?.name} txType={t.type} />
                        <Box>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>
                              {t.name}
                            </Typography>
                            {t.is_synced === false && (
                              <Chip
                                label="Chưa đồng bộ"
                                size="small"
                                sx={{
                                  height: 18,
                                  fontSize: 9.5,
                                  fontWeight: 600,
                                  bgcolor: 'rgba(234, 179, 8, 0.12)',
                                  color: '#B45309',
                                  border: '1px solid rgba(234, 179, 8, 0.3)'
                                }}
                              />
                            )}
                            {isInstallment && (
                              <Chip
                                label="Trả góp"
                                size="small"
                                sx={{
                                  height: 18,
                                  fontSize: 9.5,
                                  fontWeight: 600,
                                  bgcolor: 'rgba(180, 83, 9, 0.1)',
                                  color: '#b45309'
                                }}
                              />
                            )}
                          </Box>
                          {t.note && (
                            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: 11.5 }}>
                              {t.note}
                            </Typography>
                          )}
                        </Box>
                      </Box>
                    </TableCell>

                    <TableCell sx={{ fontSize: 13 }}>
                      <Chip
                        label={cat?.name || 'Chuyển khoản'}
                        size="small"
                        variant="outlined"
                        sx={{ fontSize: 11, height: 22 }}
                      />
                    </TableCell>

                    <TableCell sx={{ fontSize: 13 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        <BankLogoBadge accountName={acc?.name} accountType={acc?.type} size="small" />
                        <Typography variant="body2" sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                          {acc?.name}
                        </Typography>
                        {toAcc && (
                          <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
                            <ArrowRight size={11} style={{ color: 'var(--text-muted)' }} />
                            <BankLogoBadge accountName={toAcc.name} accountType={toAcc.type} size="small" />
                            <Typography variant="body2" sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                              {toAcc.name}
                            </Typography>
                          </Box>
                        )}
                      </Box>
                    </TableCell>

                    <TableCell sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                      {dateLabel(t.date)}
                    </TableCell>

                    <TableCell>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                        <Chip
                          label={t.status === 'completed' ? 'Hoàn tất' : 'Chờ xử lý'}
                          size="small"
                          color={t.status === 'completed' ? 'success' : 'warning'}
                          variant="outlined"
                          sx={{ fontSize: 10.5, height: 20, fontWeight: 600 }}
                        />
                        {t.reconciledAt && <Chip label="Đã đối soát" size="small" color="info" variant="outlined" sx={{ fontSize: 10, height: 20 }} />}
                      </Box>
                    </TableCell>

                    <TableCell align="right">
                      <Typography
                        variant="body2"
                        sx={{
                          fontWeight: 600,
                          fontFeatureSettings: '"tnum"',
                          fontVariantNumeric: 'tabular-nums',
                          color:
                            t.type === 'income'
                              ? 'var(--accent-income)'
                              : t.type === 'expense'
                              ? 'var(--accent-expense)'
                              : 'inherit'
                        }}
                      >
                        {t.type === 'income' ? '+' : t.type === 'expense' ? '-' : ''}
                        {t.currencyCode && t.originalAmount !== undefined ? <>
                          <PrivateAmount>{formatCurrencyAmount(t.originalAmount, t.currencyCode)}</PrivateAmount>
                          <Box component="span" sx={{ display: 'block', fontSize: 11, color: 'text.secondary' }}><PrivateAmount>{money(t.amount)}</PrivateAmount></Box>
                        </> : <PrivateAmount>{money(t.amount)}</PrivateAmount>}
                      </Typography>
                    </TableCell>

                    <TableCell align="center">
                      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 0.5 }}>
                        {t.receiptUrl && (
                          <IconButton
                            size="small"
                            color="primary"
                            onClick={() => setViewingReceipt(t.receiptUrl || null)}
                            title="Xem hóa đơn / biên lai"
                          >
                            <LocalReceiptImage src={t.receiptUrl} style={{ width: 24, height: 24, objectFit: 'cover', borderRadius: 4 }} />
                          </IconButton>
                        )}
                        <ItemActionMenu
                          ariaLabel={`Thao tác giao dịch ${t.name}`}
                          items={[
                            {
                              label: 'Xem chi tiết',
                              icon: <Eye size={15} />,
                              onClick: () => setDetail(t)
                            },
                            {
                              label: 'Chỉnh sửa giao dịch',
                              icon: <Pencil size={15} />,
                              onClick: () => startEdit(t)
                            },
                            {
                              label: 'Xóa giao dịch',
                              icon: <Trash2 size={15} />,
                              color: 'error' as const,
                              onClick: () => setDeleting(t)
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

          {/* Mobile Table Card Fallback */}
          <Box sx={{ display: { xs: 'flex', md: 'none' }, flexDirection: 'column', gap: 1.5, p: 1.5 }}>
            {paginatedList.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary', fontStyle: 'italic' }}>
                Không có số liệu / dữ liệu
              </Box>
            ) : (
              paginatedList.map(t => {
              const cat = data.categories.find(c => c.id === t.categoryId);
              const acc = data.accounts.find(a => a.id === t.accountId);
              const isInstallment =
                t.name.toLowerCase().includes('trả góp') || (t.note && t.note.toLowerCase().includes('trả góp'));

              return (
                <Box
                  key={t.id}
                  sx={{
                    p: 1.5,
                    borderRadius: '4px',
                    bgcolor: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 1
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                      <CategoryAvatarBadge categoryId={t.categoryId} categoryName={cat?.name} txType={t.type} />
                      <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>
                            {t.name}
                          </Typography>
                          {t.is_synced === false && (
                            <Chip
                              label="Chưa đồng bộ"
                              size="small"
                              sx={{
                                height: 17,
                                fontSize: 9,
                                fontWeight: 600,
                                bgcolor: 'rgba(234, 179, 8, 0.12)',
                                color: '#B45309',
                                border: '1px solid rgba(234, 179, 8, 0.3)'
                              }}
                            />
                          )}
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.25 }}>
                          <BankLogoBadge accountName={acc?.name} accountType={acc?.type} size="small" />
                          <Typography variant="caption" sx={{ color: 'var(--text-muted)', fontSize: 11 }}>
                            {acc?.name} · {dateLabel(t.date)}
                          </Typography>
                        </Box>
                      </Box>
                    </Box>

                    <Typography
                      variant="body2"
                      sx={{
                        fontWeight: 600,
                        fontSize: 14,
                        fontFeatureSettings: '"tnum"',
                        fontVariantNumeric: 'tabular-nums',
                        color:
                          t.type === 'income'
                            ? 'var(--accent-income)'
                            : t.type === 'expense'
                            ? 'var(--accent-expense)'
                            : 'inherit'
                      }}
                    >
                      {t.type === 'income' ? '+' : t.type === 'expense' ? '-' : ''}
                      {t.currencyCode && t.originalAmount !== undefined ? <>
                        <PrivateAmount>{formatCurrencyAmount(t.originalAmount, t.currencyCode)}</PrivateAmount>
                        <Box component="span" sx={{ display: 'block', fontSize: 11, color: 'text.secondary' }}><PrivateAmount>{money(t.amount)}</PrivateAmount></Box>
                      </> : <PrivateAmount>{money(t.amount)}</PrivateAmount>}
                    </Typography>
                  </Box>

                  {isInstallment && (
                    <Chip
                      label="Giao dịch trả góp thẻ"
                      size="small"
                      sx={{
                        alignSelf: 'flex-start',
                        height: 20,
                        fontSize: 10,
                        fontWeight: 600,
                        bgcolor: 'rgba(180, 83, 9, 0.1)',
                        color: '#b45309'
                      }}
                    />
                  )}

                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      pt: 0.75,
                      borderTop: '1px solid var(--border-subtle)'
                    }}
                  >
                    {t.receiptUrl ? (
                      <Button
                        size="small"
                        variant="text"
                        color="primary"
                        startIcon={<LocalReceiptImage src={t.receiptUrl} style={{ width: 22, height: 22, objectFit: 'cover', borderRadius: 3 }} />}
                        onClick={() => setViewingReceipt(t.receiptUrl || null)}
                        sx={{ fontSize: 11, minWidth: 0, px: 1, py: 0.25 }}
                      >
                        Biên lai
                      </Button>
                    ) : (
                      <span />
                    )}

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Button
                        size="small"
                        variant="text"
                        onClick={() => setDetail(t)}
                        sx={{ fontSize: 11.5, minWidth: 0, px: 1, py: 0.25, color: 'text.secondary' }}
                      >
                        Chi tiết
                      </Button>
                      <ItemActionMenu
                        ariaLabel={`Thao tác giao dịch ${t.name}`}
                        items={[
                          {
                            label: 'Xem chi tiết',
                            icon: <Eye size={15} />,
                            onClick: () => setDetail(t)
                          },
                          {
                            label: 'Chỉnh sửa giao dịch',
                            icon: <Pencil size={15} />,
                            onClick: () => startEdit(t)
                          },
                          {
                            label: 'Xóa giao dịch',
                            icon: <Trash2 size={15} />,
                            color: 'error' as const,
                            onClick: () => setDeleting(t)
                          }
                        ]}
                      />
                    </Box>
                  </Box>
                </Box>
              );
            })
            )}
          </Box>
        </TableContainer>
      )}

      {filtered.length > 0 && (
      <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
        <TablePagination
          component="div"
          count={filtered.length}
          page={visiblePage}
          onPageChange={(_, newPage) => setPage(newPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={e => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={[10, 15, 25, 50]}
          labelRowsPerPage="Hiển thị:"
          labelDisplayedRows={({ from, to, count }) => `${from}-${to} trên tổng ${count}`}
          sx={{
            '& .MuiTablePagination-toolbar': {
              flexWrap: 'wrap',
              justifyContent: { xs: 'center', sm: 'flex-end' },
              px: { xs: 1, sm: 2 },
              minHeight: 52
            },
            '& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows': {
              fontSize: { xs: 11, sm: 12.5 }
            }
          }}
        />
      </Box>
      )}
        </Box>
      )}

      {/* MUI Modal: Edit Transaction (Compact, Focused, Bottom-Sheet Styled on Mobile) */}
      <Dialog
        open={Boolean(editing)}
        onClose={close}
        maxWidth="sm"
        fullWidth
        slotProps={{
          container: {
            sx: {
              p: 0,
              alignItems: { xs: 'flex-end', sm: 'center' },
              justifyContent: 'center'
            }
          },
          paper: {
            className: isMobile ? 'mobile-bottom-sheet' : undefined,
            sx: {
              m: { xs: '0 !important', sm: 2 },
              width: '100% !important',
              maxWidth: { xs: '100% !important', sm: 540 },
              borderTopLeftRadius: { xs: '20px !important', sm: '12px' },
              borderTopRightRadius: { xs: '20px !important', sm: '12px' },
              borderBottomLeftRadius: { xs: '0 !important', sm: '12px' },
              borderBottomRightRadius: { xs: '0 !important', sm: '12px' },
              maxHeight: { xs: 'calc(100% - max(12px, env(safe-area-inset-top, 0px)))', sm: '88dvh' },
              pb: { xs: 'calc(env(safe-area-inset-bottom, 12px) + 6px)', sm: 0 },
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: isMobile
                ? '0 -10px 40px rgba(0, 0, 0, 0.28)'
                : 'var(--card-box-shadow)',
              bgcolor: 'background.paper'
            }
          }
        }}
      >
        {/* Mobile top pull handle indicator */}
        {isMobile && (
          <Box
            sx={{
              width: 38,
              height: 4,
              borderRadius: '2px',
              bgcolor: 'text.disabled',
              mx: 'auto',
              mt: 1.25,
              mb: 0.25,
              opacity: 0.5
            }}
          />
        )}

        <DialogTitle
          sx={{
            py: { xs: 1.5, sm: 1.75 },
            px: { xs: 2, sm: 2.5 },
            borderBottom: '1px solid var(--border-subtle)',
            bgcolor: 'background.paper',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 600, fontSize: { xs: '0.96rem', sm: '1.15rem' }, color: 'text.primary', lineHeight: 1.3 }}>
              Chỉnh sửa giao dịch
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: { xs: '0.7rem', sm: '0.76rem' }, display: 'block' }}>
              Cập nhật lại thông tin thu chi hoặc chuyển khoản
            </Typography>
          </Box>
          <IconButton onClick={close} size="small" sx={{ color: 'text.secondary', '&:hover': { color: 'text.primary', bgcolor: 'action.hover' } }}>
            <X size={18} />
          </IconButton>
        </DialogTitle>

        <DialogContent
          dividers
          sx={{
            p: { xs: 1.75, sm: 3 },
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: { xs: 1.75, sm: 2.5 }
          }}
        >
          {formError && (
            <Alert severity="error" sx={{ borderRadius: '6px' }}>
              {formError}
            </Alert>
          )}

          {/* Toggle Type */}
          <Box sx={{ width: '100%' }}>
            <Controller
              name="type"
              control={control}
              render={({ field }) => (
                <MuiTransactionTypeToggle
                  value={field.value}
                  onChange={val => field.onChange(val)}
                />
              )}
            />
          </Box>

          {/* Form Layout: Clean, compact and zero horizontal stretch */}
          <Box className="transaction-editor-grid" sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1.5, alignItems: 'start' }}>
            {/* Transaction Name */}
            <Controller
              name="name"
              control={control}
              rules={{ required: 'Vui lòng nhập tên giao dịch' }}
              render={({ field }) => (
                <MuiTextField
                  label="Tên giao dịch"
                  placeholder="VD: Mua thực phẩm, Ăn trưa..."
                  value={field.value}
                  onChange={field.onChange}
                  slotProps={{ input: { endAdornment: <VoiceInputButton value={field.value} onChange={field.onChange} label="Nói tên giao dịch" /> } }}
                  error={!!errors.name}
                  helperText={errors.name?.message}
                  sx={{ gridColumn: { sm: '1 / -1' } }}
                  autoFocus
                />
              )}
            />

            {/* Amount with Smart VND Denominations */}
            <Controller
              name="amount"
              control={control}
              rules={{ required: 'Vui lòng nhập số tiền' }}
              render={({ field }) => (
                <MuiCurrencyInput
                  fitContent
                  sx={{ width: { xs: '100%', sm: 260 }, maxWidth: '100%' }}
                  label="Số tiền (₫)"
                  value={field.value}
                  onChange={val => field.onChange(val)}
                  error={!!errors.amount}
                  helperText={errors.amount?.message}
                />
              )}
            />

            {/* Category & Account Row */}
            <Box sx={{ display: 'contents' }}>
              {formType !== 'transfer' ? (
                <Controller
                  name="categoryId"
                  control={control}
                  render={({ field }) => (
                    <MuiSelect
                      label="Danh mục"
                      value={field.value}
                      onChange={field.onChange}
                      options={data.categories
                        .filter(c => c.type === formType && (!c.hidden || c.id === editing?.categoryId))
                        .map(c => ({
                          value: c.id,
                          label: c.name,
                          icon: (
                            <Box
                              sx={{
                                width: 10,
                                height: 10,
                                borderRadius: '50%',
                                bgcolor: c.color,
                                flexShrink: 0
                              }}
                            />
                          )
                        }))}
                    />
                  )}
                />
              ) : (
                <Controller
                  name="toAccountId"
                  control={control}
                  render={({ field }) => (
                    <MuiSelect
                      label="Tài khoản nhận"
                      value={field.value}
                      onChange={field.onChange}
                      options={data.accounts
                        .filter(a => a.active)
                        .map(a => ({
                          value: a.id,
                          label: a.name,
                          subtitle: balanceVisible ? `Số dư: ${money(balance(a, data.transactions))}` : 'Số dư: ••••••'
                        }))}
                    />
                  )}
                />
              )}

              {/* Source Account (with balance) */}
              <Controller
                name="accountId"
                control={control}
                render={({ field }) => (
                  <MuiSelect
                    label={formType === 'transfer' ? 'Tài khoản gửi' : 'Tài khoản thanh toán'}
                    value={field.value}
                    onChange={field.onChange}
                    options={data.accounts
                      .filter(a => a.active)
                      .map(a => ({
                        value: a.id,
                        label: a.name,
                        subtitle: balanceVisible ? `Số dư: ${money(balance(a, data.transactions))}` : 'Số dư: ••••••'
                      }))}
                  />
                )}
              />
            </Box>

            {/* Date Picker & Method Row */}
            <Box sx={{ display: 'contents' }}>
              <Controller
                name="date"
                control={control}
                render={({ field }) => (
                  <MuiDatePicker
                    label="Ngày giao dịch"
                    value={field.value}
                    onChange={field.onChange}
                  />
                )}
              />

              <Controller
                name="method"
                control={control}
                render={({ field }) => (
                  <MuiSelect
                    label="Phương thức"
                    value={field.value}
                    onChange={field.onChange}
                    options={[
                      { value: 'Chuyển khoản', label: 'Chuyển khoản' },
                      { value: 'Tiền mặt', label: 'Tiền mặt' },
                      { value: 'Ví điện tử', label: 'Ví điện tử' },
                      { value: 'Thẻ', label: 'Thẻ tín dụng / ghi nợ' }
                    ]}
                  />
                )}
              />
            </Box>

            {/* Status & Note Row */}
            <Box sx={{ display: 'contents' }}>
              <Controller
                name="status"
                control={control}
                render={({ field }) => (
                  <MuiSelect
                    label="Trạng thái"
                    value={field.value}
                    onChange={val => field.onChange(val as 'completed' | 'pending')}
                    options={[
                      { value: 'completed', label: 'Hoàn tất' },
                      { value: 'pending', label: 'Chờ xử lý' }
                    ]}
                  />
                )}
              />

              <Controller
                name="note"
                control={control}
                render={({ field }) => (
                  <MuiTextField
                    label="Ghi chú (Tùy chọn)"
                    placeholder="Ghi chú chi tiết về giao dịch..."
                    value={field.value}
                    onChange={field.onChange}
                    slotProps={{ input: { endAdornment: <VoiceInputButton value={field.value} onChange={field.onChange} label="Đọc ghi chú giao dịch" /> } }}
                    multiline
                    minRows={3}
                    sx={{ gridColumn: { sm: '1 / -1' }, '& .MuiInputBase-root': { alignItems: 'flex-start' } }}
                  />
                )}
              />
            </Box>

            {/* Ghi chú đã dùng gần đây */}
            {savedModalNotes.length > 0 && (
              <Box sx={{ mt: -0.5 }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11, fontWeight: 600, mb: 0.5, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <HistoryRounded sx={{ fontSize: 14 }} />
                  Ghi chú hay dùng:
                </Typography>
                <HorizontalScrollBox gap="6px" buttonSize={22} scrollStep={160}>
                  {savedModalNotes.slice(0, 8).map(n => (
                    <Chip
                      key={n}
                      label={n}
                      size="small"
                      variant="outlined"
                      onClick={() => setValue('note', n)}
                      sx={{
                        fontSize: 11,
                        cursor: 'pointer',
                        flexShrink: 0,
                        borderRadius: '4px',
                        '&:hover': { bgcolor: 'action.hover', borderColor: 'primary.main' }
                      }}
                    />
                  ))}
                </HorizontalScrollBox>
              </Box>
            )}
          </Box>

          {/* Receipt / Bill Attachment (Collapsible & Compact) */}
          <Box
            sx={{
              border: '1px solid',
              borderColor: receiptUrl ? 'primary.main' : 'divider',
              borderRadius: '8px',
              p: 1.5,
              bgcolor: receiptUrl ? 'rgba(16, 185, 129, 0.03)' : 'action.hover'
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ReceiptText size={16} color="var(--accent-income)" />
                <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.85rem' }}>
                  Hóa đơn / Biên lai đính kèm
                </Typography>
                {receiptUrl && (
                  <Chip label="Đã đính kèm ảnh" size="small" color="success" sx={{ height: 20, fontSize: 10, fontWeight: 600 }} />
                )}
              </Box>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                {receiptUrl ? (
                  <Button
                    size="small"
                    color="error"
                    startIcon={<X size={13} />}
                    onClick={() => setReceiptUrl('')}
                    sx={{ fontSize: '0.75rem', py: 0.25 }}
                  >
                    Gỡ ảnh
                  </Button>
                ) : (
                  <Button
                    size="small"
                    variant="text"
                    startIcon={receiptExpanded ? <ChevronUp size={14} /> : <Paperclip size={14} />}
                    onClick={() => setReceiptExpanded(v => !v)}
                    sx={{ fontSize: '0.75rem', py: 0.25, color: 'primary.main', fontWeight: 600 }}
                  >
                    {receiptExpanded ? 'Thu gọn biên lai' : 'Đính kèm biên lai'}
                  </Button>
                )}
              </Box>
            </Box>

            {(receiptExpanded || receiptUrl) && (
              <Box sx={{ mt: 1.5, pt: 1.25, borderTop: '1px solid var(--border-subtle)' }}>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1.25, alignItems: 'center' }}>
                  <Button
                    variant="outlined"
                    component="label"
                    size="small"
                    startIcon={<UploadCloud size={14} />}
                    sx={{ fontSize: '0.75rem', borderRadius: '4px' }}
                  >
                    Tải ảnh từ máy
                    <input
                      type="file"
                      hidden
                      accept="image/*"
                      onChange={e => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = ev => {
                            if (ev.target?.result) setReceiptUrl(ev.target.result as string);
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                  </Button>
                </Box>

                {receiptUrl && (
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.5,
                      p: 1,
                      borderRadius: '6px',
                      bgcolor: 'background.paper',
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <LocalReceiptImage
                      src={receiptUrl}
                      alt="Biên lai đính kèm"
                      style={{ width: 50, height: 50, objectFit: 'contain', borderRadius: 4, background: '#fff' }}
                    />
                    <Box sx={{ flex: 1 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem' }}>
                        Ảnh biên lai đã được liên kết
                      </Typography>
                      <Button
                        size="small"
                        variant="text"
                        onClick={() => setViewingReceipt(receiptUrl)}
                        sx={{ p: 0, fontSize: 11, minWidth: 'auto', textTransform: 'none', color: 'primary.main' }}
                      >
                        Xem phóng to
                      </Button>
                    </Box>
                  </Box>
                )}
              </Box>
            )}
          </Box>
        </DialogContent>

        <DialogActions
          sx={{
            px: { xs: 2, sm: 3 },
            py: 1.75,
            borderTop: '1px solid var(--border-subtle)',
            bgcolor: 'background.paper',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {watch('amount') && Number(watch('amount')) > 0 ? (
              <Chip
                label={`${formType === 'income' ? '+' : formType === 'expense' ? '-' : '⇄'} ${balanceVisible ? money(Number(watch('amount')) || 0) : '••••••'}`}
                size="small"
                sx={{
                  fontWeight: 600,
                  fontSize: '0.8rem',
                  bgcolor: formType === 'income' ? 'rgba(16, 185, 129, 0.12)' : formType === 'expense' ? 'rgba(239, 68, 68, 0.12)' : 'rgba(37, 99, 235, 0.12)',
                  color: formType === 'income' ? 'var(--accent-income)' : formType === 'expense' ? 'var(--accent-expense)' : 'var(--accent-transfer)',
                  borderRadius: '4px'
                }}
              />
            ) : (
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>
                Nhập đầy đủ thông tin để lưu
              </Typography>
            )}
          </Box>

          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button onClick={close} color="inherit" sx={{ fontWeight: 600, borderRadius: '6px' }}>
              Hủy
            </Button>
            <Button
              variant="contained"
              color="primary"
              onClick={save}
              disabled={isSubmitting}
              sx={{
                fontWeight: 600,
                borderRadius: '6px',
                px: 2.5,
                bgcolor: 'var(--accent-income-fill)',
                '&:hover': { bgcolor: 'var(--accent-income-fill)' }
              }}
            >
              {isSubmitting ? 'Đang lưu...' : 'Cập nhật'}
            </Button>
          </Box>
        </DialogActions>
      </Dialog>

      {/* Smart Quick Entry Modal */}
      <SmartQuickEntryModal
        open={Boolean(activeEntry)}
        onClose={handleCloseQuickAdd}
        defaultMode={activeEntry?.mode}
        initialDate={activeEntry?.date}
        initialType={activeEntry?.type}
        onOpenPricing={openPricing}
      />

      {/* Detail Modal / Mobile Bottom Sheet */}
      {isMobile ? (
        <MobileBottomSheet
          open={!!detail}
          onClose={() => setDetail(null)}
          title="Chi tiết giao dịch"
          subtitle={detail ? dateLabel(detail.date) : undefined}
          actions={
            detail && (
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, width: '100%' }}>
                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<Pencil size={15} />}
                  onClick={() => {
                    const target = detail;
                    setDetail(null);
                    startEdit(target);
                  }}
                  sx={{
                    borderRadius: '8px',
                    height: 44,
                    textTransform: 'none',
                    fontWeight: 600,
                    fontSize: '0.85rem'
                  }}
                >
                  Sửa
                </Button>
                <Button
                  fullWidth
                  variant="contained"
                  startIcon={<Trash2 size={15} />}
                  onClick={() => {
                    const target = detail;
                    setDetail(null);
                    setDeleting(target);
                  }}
                  sx={{
                    borderRadius: '8px',
                    height: 44,
                    textTransform: 'none',
                    fontWeight: 600,
                    fontSize: '0.85rem',
                    bgcolor: '#E5484D',
                    color: '#FFFFFF',
                    boxShadow: '0 2px 6px rgba(229, 72, 77, 0.3)',
                    '&:hover': { bgcolor: '#DC2626' }
                  }}
                >
                  Xóa
                </Button>
              </Box>
            )
          }
        >
          {detail && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {/* Hero Amount & Category Badge */}
              <Box
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  py: 1.5,
                  borderRadius: '8px',
                  bgcolor:
                    detail.type === 'income'
                      ? 'rgba(22, 163, 74, 0.08)'
                      : detail.type === 'expense'
                      ? 'rgba(229, 72, 77, 0.08)'
                      : 'rgba(181, 138, 42, 0.10)',
                  border: '1px solid',
                  borderColor:
                    detail.type === 'income'
                      ? 'rgba(22, 163, 74, 0.2)'
                      : detail.type === 'expense'
                      ? 'rgba(229, 72, 77, 0.2)'
                      : 'rgba(181, 138, 42, 0.26)'
                }}
              >
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11, textTransform: 'uppercase', mb: 0.25 }}>
                  {detail.type === 'income' ? 'Khoản thu' : detail.type === 'expense' ? 'Khoản chi' : 'Chuyển khoản'}
                </Typography>
                <Typography
                  variant="h4"
                  sx={{
                    fontWeight: 600,
                    fontSize: '1.75rem',
                    fontVariantNumeric: 'tabular-nums',
                    color:
                      detail.type === 'income'
                        ? '#16A34A'
                        : detail.type === 'expense'
                        ? '#E5484D'
                        : 'var(--accent-transfer)',
                    letterSpacing: '-0.02em',
                    lineHeight: 1.2
                  }}
                >
                  {detail.type === 'income' ? '+' : detail.type === 'expense' ? '-' : ''}
                  {detail.currencyCode && detail.originalAmount !== undefined
                    ? <PrivateAmount>{`${formatCurrencyAmount(detail.originalAmount, detail.currencyCode)} · ${money(detail.amount)}`}</PrivateAmount>
                    : <PrivateAmount>{money(detail.amount)}</PrivateAmount>}
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600, mt: 0.5, color: 'text.primary', textAlign: 'center', px: 2 }}>
                  {detail.name}
                </Typography>
                <Box sx={{ mt: 0.75 }}>
                  <Chip
                    label={detail.status === 'completed' ? 'Đã hoàn tất' : 'Chờ xử lý'}
                    size="small"
                    color={detail.status === 'completed' ? 'success' : 'warning'}
                    sx={{ height: 22, fontSize: '0.72rem', fontWeight: 600 }}
                  />
                </Box>
              </Box>

              {/* Details Key-Value List */}
              <Box
                sx={{
                  p: 1.5,
                  borderRadius: '8px',
                  bgcolor: theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.03)' : '#F8FAFC',
                  border: '1px solid',
                  borderColor: theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.08)' : '#E6E8ED',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1.25
                }}
              >
                {[
                  ['Danh mục', data.categories.find(c => c.id === detail.categoryId)?.name || 'Chung'],
                  ['Tài khoản nguồn', data.accounts.find(a => a.id === detail.accountId)?.name || ''],
                  ...(detail.toAccountId ? [['Tài khoản đích', data.accounts.find(a => a.id === detail.toAccountId)?.name || '']] : []),
                  ['Ngày giao dịch', dateLabel(detail.date)],
                  ['Phương thức', detail.method],
                  ['Ghi chú', detail.note || '—']
                ].map(([k, v]) => (
                  <Box key={k} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 0.25 }}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.78rem' }}>
                      {k}
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem', textAlign: 'right' }}>
                      {v}
                    </Typography>
                  </Box>
                ))}
              </Box>

              {/* Receipt Preview if present */}
              {detail.receiptUrl && (
                <Box
                  sx={{
                    p: 1.5,
                    borderRadius: '8px',
                    bgcolor: 'action.hover',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <ReceiptText size={18} color="var(--accent-brand)" />
                    <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem' }}>
                      Có hóa đơn đính kèm
                    </Typography>
                  </Box>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => setViewingReceipt(detail.receiptUrl || null)}
                    sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '8px', fontSize: '0.78rem' }}
                  >
                    Xem ảnh
                  </Button>
                </Box>
              )}
            </Box>
          )}
        </MobileBottomSheet>
      ) : (
        <Dialog
          open={!!detail}
          onClose={() => setDetail(null)}
          maxWidth="xs"
          fullWidth
          slotProps={{
            paper: {
              sx: {
                m: { xs: 1, sm: 2 },
                width: { xs: 'calc(100% - 16px)', sm: 'auto' },
                borderRadius: '8px'
              }
            }
          }}
        >
          <DialogTitle sx={{ fontWeight: 600 }}>Chi tiết giao dịch</DialogTitle>
          <DialogContent dividers>
            {detail && (
              <Box sx={{ display: 'grid', gap: 1.5, fontSize: 13 }}>
                {[
                  ['Tên giao dịch', detail.name],
                  ['Số tiền', balanceVisible ? money(detail.amount) : '••••••'],
                  ['Loại', detail.type === 'income' ? 'Thu nhập' : detail.type === 'expense' ? 'Chi tiêu' : 'Chuyển khoản'],
                  ['Danh mục', data.categories.find(c => c.id === detail.categoryId)?.name || 'Chuyển khoản'],
                  ['Tài khoản', data.accounts.find(a => a.id === detail.accountId)?.name || ''],
                  ['Ngày', dateLabel(detail.date)],
                  ['Phương thức', detail.method],
                  ['Trạng thái', detail.status === 'completed' ? 'Hoàn tất' : 'Chờ xử lý'],
                  ['Ghi chú', detail.note || '—']
                ].map(([k, v]) => (
                  <Box key={k} sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      {k}
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {v}
                    </Typography>
                  </Box>
                ))}
              </Box>
            )}
          </DialogContent>
          <DialogActions sx={{ p: 2, display: 'flex', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', gap: 1 }}>
              {detail && (
                <>
                  <Button
                    size="small"
                    color="primary"
                    startIcon={<Pencil size={14} />}
                    onClick={() => {
                      const target = detail;
                      setDetail(null);
                      startEdit(target);
                    }}
                  >
                    Sửa
                  </Button>
                  <Button
                    size="small"
                    color="error"
                    startIcon={<Trash2 size={14} />}
                    onClick={() => {
                      const target = detail;
                      setDetail(null);
                      setDeleting(target);
                    }}
                  >
                    Xóa
                  </Button>
                </>
              )}
            </Box>
            <Button onClick={() => setDetail(null)}>Đóng</Button>
          </DialogActions>
        </Dialog>
      )}

      {/* Mobile Filter Sheet */}
      <MobileBottomSheet
        open={mobileFilterOpen}
        onClose={() => setMobileFilterOpen(false)}
        title="Lọc giao dịch nâng cao"
        actions={
          <Button
            fullWidth
            variant="contained"
            onClick={() => setMobileFilterOpen(false)}
            sx={{
              height: 44,
              borderRadius: '8px',
              fontWeight: 600,
              textTransform: 'none',
              bgcolor: 'var(--brand-primary, #B58A2A)',
              color: '#30250D'
            }}
          >
            Áp dụng
          </Button>
        }
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <MuiSelect
            label="Tài khoản / Ví"
            value={account}
            onChange={val => {
              setAccount(val);
              setPage(0);
            }}
            options={[
              { value: 'all', label: 'Tất cả tài khoản' },
              ...data.accounts.map(a => ({
                value: a.id,
                label: a.name,
                subtitle: balanceVisible ? `${money(balance(a, data.transactions))}` : '••••••'
              }))
            ]}
          />
          <MuiSelect
            label="Danh mục thu chi"
            value={category}
            onChange={val => {
              setCategory(val);
              setPage(0);
            }}
            options={[
              { value: 'all', label: 'Tất cả danh mục' },
              ...data.categories.map(c => ({
                value: c.id,
                label: c.name
              }))
            ]}
          />
          {statusFilter}
          <MuiSelect
            label="Sắp xếp"
            value={sort}
            onChange={val => setSort(val)}
            options={[
              { value: 'new', label: 'Mới nhất trước' },
              { value: 'old', label: 'Cũ nhất trước' },
              { value: 'high', label: 'Số tiền giảm dần' },
              { value: 'low', label: 'Số tiền tăng dần' }
            ]}
          />
          <MuiSelect
            label="Khoảng thời gian"
            value={datePreset}
            onChange={val => {
              handleDatePresetChange(val);
              setPage(0);
            }}
            options={[
              { value: 'all', label: 'Tất cả thời gian' },
              { value: 'today', label: 'Hôm nay' },
              { value: '7days', label: '7 ngày qua' },
              { value: '30days', label: '30 ngày qua' },
              { value: 'thisMonth', label: 'Tháng này' },
              { value: 'lastMonth', label: 'Tháng trước' },
              { value: 'thisYear', label: 'Năm nay' },
              { value: 'custom', label: 'Tùy chỉnh khoảng ngày...' }
            ]}
          />
          {datePreset === 'custom' && (
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
              <MuiDatePicker
                label="Từ ngày"
                value={from}
                onChange={val => {
                  setFrom(val);
                  setPage(0);
                }}
              />
              <MuiDatePicker
                label="Đến ngày"
                value={to}
                onChange={val => {
                  setTo(val);
                  setPage(0);
                }}
              />
            </Box>
          )}
          <Button
            variant="outlined"
            color="inherit"
            startIcon={<RotateCcw size={14} />}
            onClick={() => {
              setAccount('all');
              setCategory('all');
              setStatus('all');
              setDatePreset('all');
              setFrom('');
              setTo('');
              setSort('new');
              setPage(0);
            }}
            sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '8px', mt: 0.5 }}
          >
            Đặt lại bộ lọc
          </Button>
        </Box>
      </MobileBottomSheet>

      {/* Delete Confirmation */}
      <Confirm
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) {
            await update(
              d => ({
                ...d,
                transactions: d.transactions.filter(t => t.id !== deleting.id)
              }),
              `Đã xóa giao dịch "${deleting.name}"`
            );
          }
        }}
        title="Xác nhận xóa giao dịch"
        message={`Xóa giao dịch “${deleting?.name || ''}”? Các chỉ số và số dư tài khoản sẽ được tính toán lại ngay lập tức.`}
      />

      {/* Receipt Preview Dialog */}
      <Dialog
        open={!!viewingReceipt}
        onClose={() => setViewingReceipt(null)}
        maxWidth="sm"
        fullWidth
        slotProps={{
          paper: {
            sx: {
              m: { xs: 1, sm: 2 },
              width: { xs: 'calc(100% - 16px)', sm: 'auto' },
              borderRadius: '4px'
            }
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Hóa đơn / Biên lai đối soát</span>
          <IconButton size="small" onClick={() => setViewingReceipt(null)}>
            <X size={18} />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ display: 'flex', justifyContent: 'center', p: 3, bgcolor: '#111317' }}>
          {viewingReceipt && (
            <LocalReceiptImage
              src={viewingReceipt}
              alt="Hóa đơn phóng to"
              missingLabel="Ảnh biên lai được lưu trên thiết bị đã thêm giao dịch. Hãy mở Finora trên thiết bị đó để xem ảnh."
              style={{ maxWidth: '100%', maxHeight: '65vh', borderRadius: '4px', background: '#fff' }}
            />
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          {viewingReceipt && (
            <Button
              variant="outlined"
              color="primary"
              startIcon={<Download size={14} />}
              component="a"
              href={viewingReceipt}
              download="finora-receipt.svg"
              disabled={isLocalReceiptReference(viewingReceipt || undefined)}
              title={isLocalReceiptReference(viewingReceipt || undefined) ? 'Ảnh có thể tải về từ thiết bị lưu ảnh gốc' : undefined}
            >
              Tải hóa đơn về máy
            </Button>
          )}
          <Button onClick={() => setViewingReceipt(null)}>Đóng</Button>
        </DialogActions>
      </Dialog>

      {/* Fullscreen Table Modal */}
      <FullscreenModal
        open={fullscreenTxTableOpen}
        onClose={() => setFullscreenTxTableOpen(false)}
        title="Bảng Đối Soát Giao Dịch Chi Tiết"
        subtitle="Khung nhìn toàn cảnh: Sổ cái giao dịch đa cột đầy đủ thông tin"
      >
        <FullscreenChartContent>
          {({ height }) => (
            <TableContainer role="region" aria-label="Bảng đối soát giao dịch" tabIndex={0} sx={{ width: '100%', height, maxHeight: height, overflow: 'auto' }}>
              <Table size="small" sx={{ minWidth: 700 }}>
                <TableHead sx={{ bgcolor: 'action.hover' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Giao dịch</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Danh mục</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Tài khoản</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Ngày</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Trạng thái</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>Số tiền</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 600 }}>Thao tác</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {paginatedList.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} align="center" sx={{ py: 6, color: 'text.secondary' }}>
                        <Typography variant="body2" sx={{ color: 'text.secondary', fontStyle: 'italic', py: 2 }}>
                          Không có số liệu / dữ liệu
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedList.map(t => {
                    const cat = data.categories.find(c => c.id === t.categoryId);
                    const acc = data.accounts.find(a => a.id === t.accountId);
                    return (
                      <TableRow key={`fs-${t.id}`} hover>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>{t.name}</Typography>
                          {t.note && <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>{t.note}</Typography>}
                        </TableCell>
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <CategoryAvatarBadge categoryId={t.categoryId} categoryName={cat?.name} txType={t.type} />
                            <Typography variant="body2">{cat?.name || 'Chung'}</Typography>
                          </Box>
                        </TableCell>
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <BankLogoBadge accountName={acc?.name} accountType={acc?.type} size="small" />
                            <Typography variant="body2">{acc?.name || 'Ví chính'}</Typography>
                          </Box>
                        </TableCell>
                        <TableCell sx={{ whiteSpace: 'nowrap', color: 'text.secondary', fontSize: 12 }}>
                          {dateLabel(t.date)}
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={t.status === 'completed' ? 'Hoàn tất' : 'Chờ'}
                            size="small"
                            color={t.status === 'completed' ? 'success' : 'warning'}
                            variant="outlined"
                            sx={{ height: 20, fontSize: 10, fontWeight: 600 }}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Typography
                            variant="body2"
                            sx={{
                              fontWeight: 600,
                              fontSize: 13.5,
                              fontFeatureSettings: '"tnum"',
                              fontVariantNumeric: 'tabular-nums',
                              color:
                                t.type === 'income'
                                  ? 'var(--accent-income)'
                                  : t.type === 'expense'
                                  ? 'var(--accent-expense)'
                                  : 'inherit'
                            }}
                          >
                            {t.type === 'income' ? '+' : t.type === 'expense' ? '-' : ''}
                            {<PrivateAmount>{money(t.amount)}</PrivateAmount>}
                          </Typography>
                        </TableCell>
                        <TableCell align="center">
                          <Box sx={{ display: 'flex', justifyContent: 'center', gap: 0.5 }}>
                            <IconButton size="small" onClick={() => startEdit(t)} title="Sửa">
                              <Pencil size={15} />
                            </IconButton>
                            <IconButton size="small" color="error" onClick={() => setDeleting(t)} title="Xóa">
                              <Trash2 size={15} />
                            </IconButton>
                          </Box>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </FullscreenChartContent>
      </FullscreenModal>

      {/* 8-STEP DATA IMPORT & MIGRATION WIZARD */}
      <DataImportWizard
        open={importWizardOpen}
        onClose={() => setImportWizardOpen(false)}
      />

    </>
  );
}
