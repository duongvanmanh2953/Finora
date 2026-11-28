import { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm, Controller } from 'react-hook-form';
import { format, subDays, startOfMonth, endOfMonth, subMonths } from 'date-fns';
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
  X,
  TrendingUp,
  TrendingDown,
  Scale,
  Calendar,
  CalendarDays,
  List,
  LayoutGrid,
  RotateCcw,
  ArrowRight,
  ChevronUp,
  ChevronDown,
  Paperclip,
  Camera,
  Filter
} from 'lucide-react';
import {
  Box,
  Button,
  IconButton,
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
  Tabs,
  Tab,
  useTheme,
  useMediaQuery
} from '@mui/material';
import HistoryRounded from '@mui/icons-material/HistoryRounded';

import { useFinance } from '../../store';
import { balance, dateLabel, downloadCsv, money, uid, todayKey } from '../../lib/finance';
import { Confirm, Empty, PageHead } from '../../components/ui';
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
import { TransactionManagerCRUD } from '../../components/TransactionManagerCRUD';
import { SmartCalendarView } from '../calendar/SmartCalendarView';
import { SmartQuickEntryModal, type MainEntryMode } from '../../components/SmartQuickEntry';
import { DataImportWizard } from '../../components/import/DataImportWizard';
import { SmartQrTransactionModal } from '../../components/payment/SmartQrTransactionModal';
import { HorizontalScrollBox } from '../../components/common/HorizontalScrollBox';
import { getSavedQuickNotes, saveQuickNote } from '../../lib/savedNotesStorage';
import { FullscreenModal, FullscreenButton, FullscreenChartContent } from '../../components/ui/FullscreenModal';
import { MobileBottomSheet } from '../../components/ui/MobileBottomSheet';
import type { Transaction, TxType } from '../../types';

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

export const SAMPLE_RECEIPTS = [
  {
    name: 'Hóa đơn Siêu thị VinMart',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="320" height="420" viewBox="0 0 320 420" fill="%23fff"><rect width="320" height="420" fill="%23fafafa" stroke="%23e5e7eb" stroke-width="2"/><text x="160" y="40" font-family="sans-serif" font-size="16" font-weight="bold" text-anchor="middle" fill="%23111">VINMART DAILY</text><text x="160" y="60" font-family="sans-serif" font-size="11" text-anchor="middle" fill="%23666">HOA DON THANH TOAN</text><line x1="20" y1="80" x2="300" y2="80" stroke="%23ccc" stroke-dasharray="4"/><text x="20" y="110" font-family="sans-serif" font-size="12" fill="%23333">1. Sua tuoi Vinamilk</text><text x="300" y="110" font-family="sans-serif" font-size="12" text-anchor="end" fill="%23333">38,000</text><text x="20" y="140" font-family="sans-serif" font-size="12" fill="%23333">2. Banh mi sandwich</text><text x="300" y="140" font-family="sans-serif" font-size="12" text-anchor="end" fill="%23333">24,000</text><text x="20" y="170" font-family="sans-serif" font-size="12" fill="%23333">3. Tao Envy My (1kg)</text><text x="300" y="170" font-family="sans-serif" font-size="12" text-anchor="end" fill="%23333">188,000</text><line x1="20" y1="200" x2="300" y2="200" stroke="%23ccc"/><text x="20" y="230" font-family="sans-serif" font-size="14" font-weight="bold" fill="%23111">TONG CONG:</text><text x="300" y="230" font-family="sans-serif" font-size="14" font-weight="bold" text-anchor="end" fill="%23e11d48">250,000 VND</text><text x="160" y="270" font-family="sans-serif" font-size="11" text-anchor="middle" fill="%23888">Da thanh toan qua The VCB</text><rect x="110" y="300" width="100" height="80" fill="%23eee"/><text x="160" y="345" font-family="sans-serif" font-size="10" text-anchor="middle" fill="%23666">[ QR CODE ]</text></svg>'
  },
  {
    name: 'Biên lai Chuyển khoản Techcombank',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="320" height="420" viewBox="0 0 320 420" fill="%23fff"><rect width="320" height="420" fill="%23f8fafc" stroke="%23e2e8f0" stroke-width="2"/><rect width="320" height="60" fill="%23dc2626"/><text x="160" y="38" font-family="sans-serif" font-size="16" font-weight="bold" text-anchor="middle" fill="%23fff">TECHCOMBANK</text><text x="160" y="95" font-family="sans-serif" font-size="13" font-weight="bold" text-anchor="middle" fill="%23059669">CHUYEN KHOAN THANH CONG</text><text x="160" y="135" font-family="sans-serif" font-size="20" font-weight="bold" text-anchor="middle" fill="%23111">18,500,000 VND</text><line x1="20" y1="160" x2="300" y2="160" stroke="%23e2e8f0"/><text x="20" y="190" font-family="sans-serif" font-size="11" fill="%2364748b">Nguoi thu huong:</text><text x="300" y="190" font-family="sans-serif" font-size="12" font-weight="bold" text-anchor="end" fill="%231e293b">DUONG VAN MANH</text><text x="20" y="220" font-family="sans-serif" font-size="11" fill="%2364748b">Ngan hang:</text><text x="300" y="220" font-family="sans-serif" font-size="12" font-weight="bold" text-anchor="end" fill="%231e293b">Techcombank</text><text x="20" y="250" font-family="sans-serif" font-size="11" fill="%2364748b">Noi dung:</text><text x="300" y="250" font-family="sans-serif" font-size="12" text-anchor="end" fill="%231e293b">Cong ty ABC tra luong T10</text><rect x="40" y="310" width="240" height="60" rx="8" fill="%23fee2e2"/><text x="160" y="345" font-family="sans-serif" font-size="11" font-weight="bold" text-anchor="middle" fill="%23dc2626">Ma GD: FT26306899120</text></svg>'
  }
];

export interface TransactionsProps {
  defaultViewMode?: 'timeline' | 'table' | 'calendar';
}

export default function Transactions({ defaultViewMode }: TransactionsProps = {}) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const isDark = theme.palette.mode === 'dark';

  const data = useFinance(s => s.data)!;
  const update = useFinance(s => s.update);

  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [detail, setDetail] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState<Transaction | null>(null);
  const [viewingReceipt, setViewingReceipt] = useState<string | null>(null);
  const [receiptUrl, setReceiptUrl] = useState<string>('');
  const [receiptExpanded, setReceiptExpanded] = useState(false);

  // Submenu tabs: 'ledger' (Sổ giao dịch CRUD) vs 'timeline' (Dòng thời gian & Hóa đơn)
  const activeSubTab = (params.get('tab') as 'ledger' | 'timeline') || 'ledger';

  const handleSubTabChange = (newTab: 'ledger' | 'timeline') => {
    setParams(prev => {
      const next = new URLSearchParams(prev);
      next.set('tab', newTab);
      return next;
    });
  };

  // View mode: 'timeline' (feed) vs 'table' (grid) vs 'calendar' (smart calendar)
  const [viewMode, setViewMode] = useState<'timeline' | 'table' | 'calendar'>(
    (params.get('mode') as 'timeline' | 'table' | 'calendar') || defaultViewMode || 'timeline'
  );

  useEffect(() => {
    if (defaultViewMode) {
      setViewMode(defaultViewMode);
    }
  }, [defaultViewMode]);
  const [fullscreenTxTableOpen, setFullscreenTxTableOpen] = useState(false);
  const [importWizardOpen, setImportWizardOpen] = useState(false);
  const [qrScannerOpen, setQrScannerOpen] = useState(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Filters
  const [search, setSearch] = useState(params.get('search') || '');
  const [type, setType] = useState('all');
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
    if (account !== 'all') count++;
    if (datePreset !== 'all' || from || to) count++;
    if (sort !== 'new') count++;
    return count;
  }, [category, account, datePreset, from, to, sort]);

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

  // Smart Quick Entry Modal: Thay thế hoàn toàn modal cũ bằng modal thêm nhanh đa năng
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddMode, setQuickAddMode] = useState<MainEntryMode>('daily');

  useEffect(() => {
    if (params.get('add') === '1' || params.get('quick') === '1') {
      const mode = params.get('mode') as MainEntryMode;
      setQuickAddMode(mode === 'camera' ? 'camera' : 'daily');
      setQuickAddOpen(true);
    }
    if (params.has('search')) {
      setSearch(params.get('search') || '');
      setPage(0);
    }
  }, [params]);

  const handleCloseQuickAdd = () => {
    setQuickAddOpen(false);
    if (params.get('add') || params.get('quick') || params.get('mode')) {
      setParams(prev => {
        const next = new URLSearchParams(prev);
        next.delete('add');
        next.delete('quick');
        next.delete('mode');
        return next;
      });
    }
  };

  const close = () => {
    setEditing(null);
    setReceiptUrl('');
    setReceiptExpanded(false);
    setFormError('');
  };

  const handleOpenCreateWithDate = (_selectedDate?: string, _txType: TxType = 'expense') => {
    setQuickAddMode('daily');
    setQuickAddOpen(true);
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

  const filtered = useMemo(
    () =>
      data.transactions
        .filter(
          t =>
            (t.name + ' ' + t.note).toLowerCase().includes(search.toLowerCase()) &&
            (type === 'all' || t.type === type) &&
            (category === 'all' || t.categoryId === category) &&
            (account === 'all' || t.accountId === account || t.toAccountId === account) &&
            (!from || t.date >= from) &&
            (!to || t.date <= to)
        )
        .sort((a, b) =>
          sort === 'old'
            ? a.date.localeCompare(b.date)
            : sort === 'high'
            ? b.amount - a.amount
            : sort === 'low'
            ? a.amount - b.amount
            : b.date.localeCompare(a.date)
        ),
    [data.transactions, search, type, category, account, from, to, sort]
  );

  // Executive KPI summary based on filtered transactions
  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    let incomeCount = 0;
    let expenseCount = 0;

    for (const t of filtered) {
      if (t.type === 'income') {
        income += t.amount;
        incomeCount++;
      } else if (t.type === 'expense') {
        expense += t.amount;
        expenseCount++;
      }
    }

    return {
      income,
      expense,
      net: income - expense,
      incomeCount,
      expenseCount,
      totalCount: filtered.length
    };
  }, [filtered]);

  // Count transactions per type matching current query and context
  const typeCounts = useMemo(() => {
    let all = 0;
    let expense = 0;
    let income = 0;
    let transfer = 0;

    for (const t of data.transactions) {
      const matchSearch = !search || (t.name + ' ' + t.note).toLowerCase().includes(search.toLowerCase());
      const matchCat = category === 'all' || t.categoryId === category;
      const matchAcc = account === 'all' || t.accountId === account || t.toAccountId === account;
      const matchFrom = !from || t.date >= from;
      const matchTo = !to || t.date <= to;

      if (matchSearch && matchCat && matchAcc && matchFrom && matchTo) {
        all++;
        if (t.type === 'expense') expense++;
        else if (t.type === 'income') income++;
        else if (t.type === 'transfer') transfer++;
      }
    }

    return { all, expense, income, transfer };
  }, [data.transactions, search, category, account, from, to]);

  const paginatedList = useMemo(
    () => filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage),
    [filtered, page, rowsPerPage]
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
      data.categories.find(c => c.id === values.categoryId && c.type === values.type && !c.hidden)?.id ||
      data.categories.find(c => c.type === values.type && !c.hidden)?.id;

    if (values.type !== 'transfer' && !selectedCategory) {
      setFormError('Vui lòng chọn danh mục hợp lệ');
      return;
    }

    const tx: Transaction = {
      id: editing?.id || uid(),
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
      receiptUrl: receiptUrl || undefined
    };

    await update(
      d => ({
        ...d,
        transactions: editing
          ? d.transactions.map(t => (t.id === editing.id ? tx : t))
          : [tx, ...d.transactions]
      }),
      editing ? 'Đã cập nhật giao dịch' : 'Đã thêm giao dịch mới'
    );

    if (tx.note) {
      saveQuickNote(tx.note);
    } else if (tx.name) {
      saveQuickNote(tx.name);
    }

    close();
    reset(defaults);
  });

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
      {isMobile ? (
        <Box sx={{ mb: 2 }}>
          {/* Mobile Header Bar */}
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
            <Box>
              <Typography
                variant="h6"
                sx={{
                  fontWeight: 800,
                  fontSize: '1.25rem',
                  color: 'text.primary',
                  lineHeight: 1.2
                }}
              >
                Giao dịch
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.78rem' }}>
                Quản lý thu chi & dòng tiền
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <IconButton
                size="small"
                onClick={() => {
                  setQuickAddMode('camera');
                  setQuickAddOpen(true);
                }}
                sx={{
                  width: 38,
                  height: 38,
                  borderRadius: '10px',
                  bgcolor: 'rgba(59, 130, 246, 0.08)',
                  color: '#3B82F6',
                  border: '1px solid rgba(59, 130, 246, 0.2)'
                }}
                title="Quét QR / Hóa đơn"
              >
                <Camera size={18} />
              </IconButton>
              <Button
                variant="contained"
                startIcon={<Plus size={16} />}
                onClick={() => {
                  setQuickAddMode('daily');
                  setQuickAddOpen(true);
                }}
                sx={{
                  height: 38,
                  borderRadius: '10px',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                  textTransform: 'none',
                  bgcolor: 'var(--brand-primary, #2041F6)',
                  color: '#FFFFFF',
                  boxShadow: '0 2px 6px rgba(32, 65, 246, 0.25)',
                  '&:hover': { bgcolor: '#1734D8' }
                }}
              >
                Ghi chép
              </Button>
            </Box>
          </Box>

          {/* Mode Switcher: Timeline vs Calendar */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              p: 0.5,
              borderRadius: '12px',
              bgcolor: 'action.hover',
              border: '1px solid var(--border-subtle)',
              mb: 1.5
            }}
          >
            <Button
              onClick={() => {
                setViewMode('timeline');
                handleSubTabChange('timeline');
              }}
              startIcon={<List size={16} />}
              sx={{
                borderRadius: '8px',
                textTransform: 'none',
                fontWeight: 700,
                fontSize: '0.82rem',
                py: 0.6,
                bgcolor: viewMode === 'timeline' ? 'background.paper' : 'transparent',
                color: viewMode === 'timeline' ? 'text.primary' : 'text.secondary',
                boxShadow: viewMode === 'timeline' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
              }}
            >
              Danh sách
            </Button>
            <Button
              onClick={() => {
                setViewMode('calendar');
                handleSubTabChange('timeline');
              }}
              startIcon={<CalendarDays size={16} />}
              sx={{
                borderRadius: '8px',
                textTransform: 'none',
                fontWeight: 700,
                fontSize: '0.82rem',
                py: 0.6,
                bgcolor: viewMode === 'calendar' ? 'background.paper' : 'transparent',
                color: viewMode === 'calendar' ? 'var(--brand-primary, #2041F6)' : 'text.secondary',
                boxShadow: viewMode === 'calendar' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
              }}
            >
              Lịch biểu
            </Button>
          </Box>
        </Box>
      ) : (
        <>
          <PageHead
            eyebrow="DÒNG TIỀN & SỔ GIAO DỊCH"
            title="Quản lý giao dịch"
            subtitle={`Theo dõi và đối soát ${data.transactions.length} giao dịch trong sổ tài chính cá nhân`}
            actions={
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                <HelpButton pageKey="transactions" />
                <Button
                  variant="outlined"
                  color="inherit"
                  size="small"
                  startIcon={<Download size={14} />}
                  onClick={() => downloadCsv('finora-giao-dich.csv', exportRows)}
                  sx={{ fontWeight: 650, fontSize: 12.5, whiteSpace: 'nowrap', borderRadius: '6px' }}
                >
                  Xuất CSV
                </Button>
                <Button
                  variant="outlined"
                  color="inherit"
                  size="small"
                  startIcon={<UploadCloud size={14} />}
                  onClick={() => setImportWizardOpen(true)}
                  sx={{ fontWeight: 650, fontSize: 12.5, whiteSpace: 'nowrap', borderRadius: '6px' }}
                >
                  Nhập CSV
                </Button>
                <Box id="tour-tx-quick-bar" sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                  <Button
                    variant="outlined"
                    color="inherit"
                    startIcon={<Camera size={14} style={{ color: '#3B82F6' }} />}
                    onClick={() => {
                      setQuickAddMode('camera');
                      setQuickAddOpen(true);
                    }}
                    sx={{
                      fontWeight: 700,
                      fontSize: { xs: '0.8rem', sm: '0.86rem' },
                      borderColor: 'rgba(59, 130, 246, 0.4)',
                      color: '#3B82F6',
                      bgcolor: 'rgba(59, 130, 246, 0.05)',
                      '&:hover': {
                        bgcolor: 'rgba(59, 130, 246, 0.12)',
                        borderColor: '#3B82F6'
                      },
                      textTransform: 'none',
                      minHeight: { xs: 34, sm: 34 }
                    }}
                  >
                    Quét QR / Hóa đơn
                  </Button>
                  <Button
                    id="tour-tx-add-btn"
                    variant="contained"
                    startIcon={<Plus size={15} style={{ color: '#fff' }} />}
                    onClick={() => {
                      setQuickAddMode('daily');
                      setQuickAddOpen(true);
                    }}
                    sx={{
                      fontWeight: 800,
                      fontSize: { xs: '0.82rem', sm: '0.88rem' },
                      bgcolor: '#10B981',
                      '&:hover': { bgcolor: '#059669' },
                      color: '#ffffff',
                      boxShadow: '0 2px 6px rgba(16, 185, 129, 0.25)',
                      textTransform: 'none',
                      minHeight: { xs: 34, sm: 34 }
                    }}
                  >
                    Thêm giao dịch
                  </Button>
                </Box>
              </Box>
            }
          />

          {/* Submenu Navigation: Sổ giao dịch (CRUD) vs Dòng thời gian & Hóa đơn */}
          <Box id="tour-tx-subtabs" sx={{ borderBottom: 1, borderColor: 'divider', mb: 2.5, pb: 0.5 }}>
            <Tabs
              value={activeSubTab}
              onChange={(_, v) => handleSubTabChange(v)}
              variant="scrollable"
              scrollButtons={false}
              className="no-scrollbar"
              sx={{
                minHeight: 38,
                '& .MuiTabs-scroller': {
                  overflowX: 'auto !important'
                }
              }}
            >
              <Tab
                value="ledger"
                label="Sổ giao dịch (Quản lý CRUD)"
                icon={<List size={16} />}
                iconPosition="start"
              />
              <Tab
                value="timeline"
                label="Dòng thời gian & Hóa đơn"
                icon={<Calendar size={16} />}
                iconPosition="start"
              />
            </Tabs>
          </Box>
        </>
      )}

      {/* SUBMENU 1: Full CRUD Transaction Manager Table & Filters (Desktop only) */}
      {!isMobile && activeSubTab === 'ledger' && (
        <Box id="tour-tx-table" sx={{ mb: 3 }}>
          <TransactionManagerCRUD />
        </Box>
      )}

      {/* SUBMENU 2: Timeline or Calendar */}
      {(isMobile || activeSubTab === 'timeline') && (
        <>
          {viewMode === 'calendar' ? (
            /* SMART CALENDAR VIEW DIRECTLY */
            <SmartCalendarView
              onAddTransaction={(date, type) => handleOpenCreateWithDate(date, type || 'expense')}
              onEditTransaction={startEdit}
              onDeleteTransaction={setDeleting}
              onViewTransaction={setDetail}
            />
          ) : (
            <>
              {/* Period Summary Card (Mobile) */}
              {isMobile ? (
                <Paper
                  elevation={0}
                  sx={{
                    p: 2,
                    mb: 2,
                    borderRadius: '16px',
                    bgcolor: 'background.paper',
                    border: '1px solid',
                    borderColor: 'var(--border-subtle, #E6E8ED)',
                    boxShadow: '0 1px 4px rgba(0,0,0,0.04)'
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 650, fontSize: 11.5, textTransform: 'uppercase' }}>
                      Tổng quan {datePreset === 'today' ? 'Hôm nay' : datePreset === '7days' ? '7 ngày qua' : datePreset === '30days' ? '30 ngày qua' : datePreset === 'thisMonth' ? 'Tháng này' : datePreset === 'lastMonth' ? 'Tháng trước' : 'Thời gian đã chọn'}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11 }}>
                      {summary.totalCount} giao dịch
                    </Typography>
                  </Box>
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, 1fr)',
                      gap: 1,
                      pt: 1,
                      borderTop: '1px solid var(--border-subtle, #E6E8ED)',
                      textAlign: 'center'
                    }}
                  >
                    <Box>
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 650, fontSize: 11, display: 'block' }}>
                        Tổng thu
                      </Typography>
                      <Typography
                        variant="subtitle2"
                        sx={{
                          fontWeight: 850,
                          color: isDark ? '#34D399' : '#047857',
                          fontSize: '0.88rem',
                          fontVariantNumeric: 'tabular-nums',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        +{money(summary.income)}
                      </Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 650, fontSize: 11, display: 'block' }}>
                        Tổng chi
                      </Typography>
                      <Typography
                        variant="subtitle2"
                        sx={{
                          fontWeight: 850,
                          color: isDark ? '#F87171' : '#B91C1C',
                          fontSize: '0.88rem',
                          fontVariantNumeric: 'tabular-nums',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        -{money(summary.expense)}
                      </Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 650, fontSize: 11, display: 'block' }}>
                        Dòng tiền
                      </Typography>
                      <Typography
                        variant="subtitle2"
                        sx={{
                          fontWeight: 850,
                          color: summary.net >= 0
                            ? (isDark ? '#34D399' : '#047857')
                            : (isDark ? '#F87171' : '#B91C1C'),
                          fontSize: '0.88rem',
                          fontVariantNumeric: 'tabular-nums',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {summary.net >= 0 ? '+' : ''}{money(summary.net)}
                      </Typography>
                    </Box>
                  </Box>
                </Paper>
              ) : (
                /* Compact Executive Flow Summary Strip on Desktop */
                <Paper
                  variant="outlined"
                  sx={{
                    p: { xs: 1.25, sm: 1.5 },
                    mb: 2.5,
                    borderRadius: '6px',
                    bgcolor: 'background.paper',
                    borderColor: 'var(--border-subtle)',
                    display: 'grid',
                    gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(4, 1fr)' },
                    gap: { xs: 1, sm: 1.5 },
                    alignItems: 'center'
                  }}
                >
                  <Box sx={{ p: { xs: 0.85, sm: 1 }, borderRadius: '4px', bgcolor: 'action.hover', display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box sx={{ width: 28, height: 28, borderRadius: '50%', bgcolor: isDark ? 'rgba(52, 211, 153, 0.15)' : 'rgba(22, 163, 74, 0.12)', color: isDark ? '#34D399' : '#047857', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <TrendingUp size={14} />
                    </Box>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 650, fontSize: 10.5, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        Tổng thu
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 850, fontSize: { xs: 13, sm: 14.5 }, color: isDark ? '#34D399' : '#047857', letterSpacing: '-0.02em', fontFeatureSettings: '"tnum"', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        +{money(summary.income)}
                      </Typography>
                    </Box>
                  </Box>

                  <Box sx={{ p: { xs: 0.85, sm: 1 }, borderRadius: '4px', bgcolor: 'action.hover', display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box sx={{ width: 28, height: 28, borderRadius: '50%', bgcolor: isDark ? 'rgba(248, 113, 113, 0.15)' : 'rgba(229, 72, 77, 0.12)', color: isDark ? '#F87171' : '#B91C1C', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <TrendingDown size={14} />
                    </Box>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 650, fontSize: 10.5, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        Tổng chi
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 850, fontSize: { xs: 13, sm: 14.5 }, color: isDark ? '#F87171' : '#B91C1C', letterSpacing: '-0.02em', fontFeatureSettings: '"tnum"', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        -{money(summary.expense)}
                      </Typography>
                    </Box>
                  </Box>

                  <Box sx={{ p: { xs: 0.85, sm: 1 }, borderRadius: '4px', bgcolor: 'action.hover', display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box sx={{ width: 28, height: 28, borderRadius: '50%', bgcolor: summary.net >= 0 ? (isDark ? 'rgba(52, 211, 153, 0.15)' : 'rgba(22, 163, 74, 0.12)') : (isDark ? 'rgba(248, 113, 113, 0.15)' : 'rgba(229, 72, 77, 0.12)'), color: summary.net >= 0 ? (isDark ? '#34D399' : '#047857') : (isDark ? '#F87171' : '#B91C1C'), display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Scale size={14} />
                    </Box>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 650, fontSize: 10.5, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        Dòng tiền ròng
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 850, fontSize: { xs: 13, sm: 14.5 }, color: summary.net >= 0 ? (isDark ? '#34D399' : '#047857') : (isDark ? '#F87171' : '#B91C1C'), letterSpacing: '-0.02em', fontFeatureSettings: '"tnum"', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {summary.net >= 0 ? '+' : ''}{money(summary.net)}
                      </Typography>
                    </Box>
                  </Box>

                  <Box sx={{ p: { xs: 0.85, sm: 1 }, borderRadius: '4px', bgcolor: 'action.hover', display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box sx={{ width: 28, height: 28, borderRadius: '50%', bgcolor: 'rgba(59, 130, 246, 0.12)', color: '#3B82F6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <ReceiptText size={14} />
                    </Box>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 650, fontSize: 10.5, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        Khối lượng
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 800, fontSize: { xs: 13, sm: 14.5 }, color: 'text.primary', letterSpacing: '-0.02em', fontFeatureSettings: '"tnum"', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {summary.totalCount} <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)' }}>mục</span>
                      </Typography>
                    </Box>
                  </Box>
                </Paper>
              )}

      {/* Filter and View Mode Control Center: Mobile Quick Bar vs Desktop Extended Paper */}
      {isMobile ? (
        <Paper
          variant="outlined"
          sx={{
            p: 1.75,
            mb: 2.5,
            borderRadius: '12px',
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
            placeholder="Tìm theo tên, ghi chú, đối tác..."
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
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, overflowX: 'auto', pb: 0.25 }} className="no-scrollbar">
            {[
              { val: 'all', label: 'Tất cả', count: typeCounts.all },
              { val: 'expense', label: 'Khoản chi', count: typeCounts.expense, color: '#E5484D', bg: 'rgba(229, 72, 77, 0.12)' },
              { val: 'income', label: 'Thu nhập', count: typeCounts.income, color: '#16A34A', bg: 'rgba(22, 163, 74, 0.12)' },
              { val: 'transfer', label: 'Chuyển khoản', count: typeCounts.transfer, color: '#2563EB', bg: 'rgba(37, 99, 235, 0.12)' }
            ].map(t => {
              const active = type === t.val;
              return (
                <Chip
                  key={t.val}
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
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, overflowX: 'auto', flex: 1, minWidth: 0 }} className="no-scrollbar">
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
                      bgcolor: active ? 'var(--brand-primary, #2041F6)' : 'action.hover',
                      color: active ? '#FFFFFF' : 'text.primary',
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
                fontWeight: 700,
                bgcolor: activeDetailedFiltersCount > 0 ? 'rgba(32, 65, 246, 0.12)' : 'action.hover',
                color: activeDetailedFiltersCount > 0 ? '#2041F6' : 'text.primary',
                border: '1px solid',
                borderColor: activeDetailedFiltersCount > 0 ? '#2041F6' : 'var(--border-subtle)',
                cursor: 'pointer',
                flexShrink: 0
              }}
            />
          </Box>

          {/* Active Filter Indicators on Mobile */}
          {(search || type !== 'all' || category !== 'all' || account !== 'all' || (datePreset !== 'all' && datePreset !== 'today') || from || to || sort !== 'new') && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap', pt: 0.75, borderTop: '1px dashed var(--border-subtle)' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11, fontWeight: 700 }}>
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
          borderRadius: '10px',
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
              placeholder="Tìm theo tên, ghi chú, đối tác..."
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
            {/* View Mode Toggle: Timeline vs Calendar vs Table */}
            <ToggleButtonGroup
              value={viewMode}
              exclusive
              onChange={(_, next) => {
                if (next) setViewMode(next);
              }}
              size="small"
              sx={{
                bgcolor: 'action.hover',
                borderRadius: '8px',
                p: 0.35,
                border: '1px solid var(--border-subtle)',
                '& .MuiToggleButtonGroup-grouped': {
                  border: 'none',
                  borderRadius: '6px !important',
                  px: 1.25,
                  py: 0.45,
                  fontSize: 12,
                  fontWeight: 700,
                  textTransform: 'none',
                  gap: 0.5,
                  color: 'text.secondary',
                  '&.Mui-selected': {
                    bgcolor: 'background.paper',
                    color: 'var(--brand-primary, #2041F6)',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
                  }
                }
              }}
            >
              <Tooltip title="Chế độ dòng thời gian">
                <ToggleButton value="timeline">
                  <List size={14} />
                  <Box component="span">Dòng thời gian</Box>
                </ToggleButton>
              </Tooltip>
              <Tooltip title="Chế độ Lịch biểu & Lịch thu chi thông minh">
                <ToggleButton value="calendar">
                  <CalendarDays size={14} />
                  <Box component="span">Lịch biểu</Box>
                </ToggleButton>
              </Tooltip>
              <Tooltip title="Chế độ bảng dữ liệu">
                <ToggleButton value="table">
                  <LayoutGrid size={14} />
                  <Box component="span">Bảng</Box>
                </ToggleButton>
              </Tooltip>
            </ToggleButtonGroup>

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
                fontWeight: 700,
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
                fontWeight: 650,
                textTransform: 'none',
                color: 'text.secondary',
                transition: 'all 0.15s ease',
                '&:hover': {
                  bgcolor: 'action.selected',
                  color: 'text.primary'
                },
                '&.Mui-selected': {
                  bgcolor: 'background.paper',
                  color: 'text.primary',
                  fontWeight: 750,
                  boxShadow: '0 1px 3px rgba(0,0,0,0.08)'
                }
              }
            }}
          >
            <ToggleButton value="all">
              Tất cả
              <Box component="span" sx={{ ml: 0.75, px: 0.75, py: 0.1, borderRadius: 1, fontSize: 11, fontWeight: 700, bgcolor: type === 'all' ? 'action.hover' : 'transparent', color: type === 'all' ? 'text.primary' : 'text.secondary' }}>
                {typeCounts.all}
              </Box>
            </ToggleButton>
            <ToggleButton value="expense">
              <Box component="span" sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'var(--accent-expense)', mr: 0.75 }} />
              Chi tiêu
              <Box component="span" sx={{ ml: 0.75, px: 0.75, py: 0.1, borderRadius: 1, fontSize: 11, fontWeight: 700, bgcolor: type === 'expense' ? 'rgba(214, 91, 88, 0.12)' : 'transparent', color: type === 'expense' ? 'var(--accent-expense)' : 'text.secondary' }}>
                {typeCounts.expense}
              </Box>
            </ToggleButton>
            <ToggleButton value="income">
              <Box component="span" sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'var(--accent-income)', mr: 0.75 }} />
              Thu nhập
              <Box component="span" sx={{ ml: 0.75, px: 0.75, py: 0.1, borderRadius: 1, fontSize: 11, fontWeight: 700, bgcolor: type === 'income' ? 'rgba(21, 150, 107, 0.12)' : 'transparent', color: type === 'income' ? 'var(--accent-income)' : 'text.secondary' }}>
                {typeCounts.income}
              </Box>
            </ToggleButton>
            <ToggleButton value="transfer">
              <Box component="span" sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'var(--accent-transfer)', mr: 0.75 }} />
              Chuyển khoản
              <Box component="span" sx={{ ml: 0.75, px: 0.75, py: 0.1, borderRadius: 1, fontSize: 11, fontWeight: 700, bgcolor: type === 'transfer' ? 'rgba(78, 123, 197, 0.12)' : 'transparent', color: type === 'transfer' ? 'var(--accent-transfer)' : 'text.secondary' }}>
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
                    bgcolor: active ? 'var(--brand-primary, #2041F6)' : 'action.hover',
                    color: active ? '#FFFFFF' : 'text.secondary',
                    border: '1px solid',
                    borderColor: active ? 'transparent' : 'var(--border-subtle)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    '&:hover': {
                      borderColor: 'var(--brand-primary, #2041F6)',
                      color: active ? '#FFFFFF' : 'text.primary'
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
                  md: 'repeat(4, 1fr)'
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
                    subtitle: `${money(balance(a, data.transactions))}`
                  }))
                ]}
              />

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
                  <Typography variant="body2" sx={{ fontWeight: 650 }}>Khoảng ngày tùy chọn:</Typography>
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
        {(from || to || search || type !== 'all' || category !== 'all' || account !== 'all' || (datePreset !== 'all' && datePreset !== 'today') || sort !== 'new') && (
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
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, fontSize: 11.5 }}>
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
              onClick={() => {
                setSearch('');
                setType('all');
                setCategory('all');
                setAccount('all');
                setFrom('');
                setTo('');
                setDatePreset('all');
                setSort('new');
                setPage(0);
              }}
              sx={{
                fontSize: 12,
                textTransform: 'none',
                color: 'text.secondary',
                fontWeight: 650,
                borderRadius: '6px',
                '&:hover': { color: 'text.primary', bgcolor: 'action.hover' }
              }}
            >
              Đặt lại tất cả
            </Button>
          </Box>
        )}
      </Paper>
      )}

      {/* Main Content Area */}
      {paginatedList.length === 0 ? (
        <Paper
          variant="outlined"
          sx={{
            p: 5,
            borderRadius: '6px',
            textAlign: 'center',
            background: 'var(--card-inset-bg)',
            boxShadow: 'var(--card-inset-shadow)'
          }}
        >
          <Empty text="Không tìm thấy giao dịch nào phù hợp với bộ lọc. Hãy thử điều chỉnh điều kiện tìm kiếm hoặc thêm mới." />
          <Button
            variant="contained"
            color="primary"
            startIcon={<Plus size={15} />}
            onClick={() => {
              setQuickAddMode('daily');
              setQuickAddOpen(true);
            }}
            sx={{ mt: 2 }}
          >
            Thêm giao dịch mới
          </Button>
        </Paper>
      ) : viewMode === 'timeline' ? (
        /* REVOLUTIONARY TIMELINE FEED VIEW */
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {groupedByDate.map(([dateStr, txList]) => {
            // Day net flow
            let dayIncome = 0;
            let dayExpense = 0;
            for (const t of txList) {
              if (t.type === 'income') dayIncome += t.amount;
              else if (t.type === 'expense') dayExpense += t.amount;
            }
            const dayNet = dayIncome - dayExpense;

            return (
              <Box key={dateStr} sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                {/* Date Group Header Banner */}
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    px: 1,
                    py: 0.5
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Calendar size={15} style={{ color: 'var(--brand-primary)' }} />
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, fontSize: 13.5, color: 'text.primary' }}>
                      {dateLabel(dateStr)}
                    </Typography>
                    <Chip
                      label={`${txList.length} giao dịch`}
                      size="small"
                      sx={{
                        height: 20,
                        fontSize: 10,
                        fontWeight: 700,
                        bgcolor: 'action.hover',
                        color: 'text.secondary'
                      }}
                    />
                  </Box>

                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {dayIncome > 0 && (
                      <Typography variant="caption" sx={{ color: 'var(--accent-income)', fontWeight: 700 }}>
                        +{money(dayIncome)}
                      </Typography>
                    )}
                    {dayExpense > 0 && (
                      <Typography variant="caption" sx={{ color: 'var(--accent-expense)', fontWeight: 700 }}>
                        -{money(dayExpense)}
                      </Typography>
                    )}
                    {(dayIncome > 0 || dayExpense > 0) && (
                      <Chip
                        label={`Ròng: ${dayNet >= 0 ? '+' : ''}${money(dayNet)}`}
                        size="small"
                        sx={{
                          height: 20,
                          fontSize: 10,
                          fontWeight: 800,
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
                          borderRadius: { xs: '14px', sm: '6px' },
                          background: 'var(--card-inset-bg)',
                          boxShadow: 'var(--card-inset-shadow)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: { xs: 1.25, sm: 2 },
                          cursor: isMobile ? 'pointer' : 'default',
                          transition: 'all 0.15s ease',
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
                                  fontWeight: 800,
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
                                    fontWeight: 800,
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
                                  fontWeight: 650,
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
                                fontWeight: 900,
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
                              {money(t.amount)}
                            </Typography>
                            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5, mt: 0.25 }}>
                              <Chip
                                label={t.status === 'completed' ? 'Hoàn tất' : 'Chờ'}
                                size="small"
                                color={t.status === 'completed' ? 'success' : 'warning'}
                                variant="outlined"
                                sx={{ height: 18, fontSize: 9.5, fontWeight: 700 }}
                              />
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
                                <ReceiptText size={16} />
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
                <TableCell sx={{ fontWeight: 800 }}>Giao dịch</TableCell>
                <TableCell sx={{ fontWeight: 800 }}>Danh mục</TableCell>
                <TableCell sx={{ fontWeight: 800 }}>Tài khoản</TableCell>
                <TableCell sx={{ fontWeight: 800 }}>Ngày</TableCell>
                <TableCell sx={{ fontWeight: 800 }}>Trạng thái</TableCell>
                <TableCell align="right" sx={{ fontWeight: 800 }}>
                  Số tiền
                </TableCell>
                <TableCell align="center" sx={{ fontWeight: 800 }}>
                  Thao tác
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {paginatedList.map(t => {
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
                            <Typography variant="body2" sx={{ fontWeight: 700 }}>
                              {t.name}
                            </Typography>
                            {t.is_synced === false && (
                              <Chip
                                label="Chưa đồng bộ"
                                size="small"
                                sx={{
                                  height: 18,
                                  fontSize: 9.5,
                                  fontWeight: 800,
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
                                  fontWeight: 800,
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
                      <Chip
                        label={t.status === 'completed' ? 'Hoàn tất' : 'Chờ xử lý'}
                        size="small"
                        color={t.status === 'completed' ? 'success' : 'warning'}
                        variant="outlined"
                        sx={{ fontSize: 10.5, height: 20, fontWeight: 700 }}
                      />
                    </TableCell>

                    <TableCell align="right">
                      <Typography
                        variant="body2"
                        sx={{
                          fontWeight: 800,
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
                        {money(t.amount)}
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
                            <ReceiptText size={15} />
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
              })}
            </TableBody>
          </Table>

          {/* Mobile Table Card Fallback */}
          <Box sx={{ display: { xs: 'flex', md: 'none' }, flexDirection: 'column', gap: 1.5, p: 1.5 }}>
            {paginatedList.map(t => {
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
                          <Typography variant="body2" sx={{ fontWeight: 750 }}>
                            {t.name}
                          </Typography>
                          {t.is_synced === false && (
                            <Chip
                              label="Chưa đồng bộ"
                              size="small"
                              sx={{
                                height: 17,
                                fontSize: 9,
                                fontWeight: 800,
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
                        fontWeight: 850,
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
                      {money(t.amount)}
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
                        fontWeight: 750,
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
                        startIcon={<ReceiptText size={13} />}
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
            })}
          </Box>
        </TableContainer>
      )}

      {/* Pagination Bar */}
      <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
        <TablePagination
          component="div"
          count={filtered.length}
          page={page}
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
    </>
  )}
</>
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
              maxHeight: { xs: '90vh', sm: '88vh' },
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
            <Typography variant="h6" sx={{ fontWeight: 800, fontSize: { xs: '0.96rem', sm: '1.15rem' }, color: 'text.primary', lineHeight: 1.3 }}>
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
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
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
                  error={!!errors.name}
                  helperText={errors.name?.message}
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
                  label="Số tiền (₫)"
                  value={field.value}
                  onChange={val => field.onChange(val)}
                  error={!!errors.amount}
                  helperText={errors.amount?.message}
                />
              )}
            />

            {/* Category & Account Row */}
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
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
                        .filter(c => c.type === formType && !c.hidden)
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
                          subtitle: `Số dư: ${money(balance(a, data.transactions))}`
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
                        subtitle: `Số dư: ${money(balance(a, data.transactions))}`
                      }))}
                  />
                )}
              />
            </Box>

            {/* Date Picker & Method Row */}
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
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
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '150px 1fr' }, gap: 1.5 }}>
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
                  />
                )}
              />
            </Box>

            {/* Ghi chú đã dùng gần đây */}
            {savedModalNotes.length > 0 && (
              <Box sx={{ mt: -0.5 }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11, fontWeight: 700, mb: 0.5, display: 'flex', alignItems: 'center', gap: 0.5 }}>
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
                <ReceiptText size={16} color="#059669" />
                <Typography variant="subtitle2" sx={{ fontWeight: 750, fontSize: '0.85rem' }}>
                  Hóa đơn / Biên lai đính kèm
                </Typography>
                {receiptUrl && (
                  <Chip label="Đã đính kèm ảnh" size="small" color="success" sx={{ height: 20, fontSize: 10, fontWeight: 700 }} />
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
                    sx={{ fontSize: '0.75rem', py: 0.25, color: 'primary.main', fontWeight: 700 }}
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

                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.72rem', mr: 0.5 }}>
                    Hoặc chọn mẫu:
                  </Typography>

                  {SAMPLE_RECEIPTS.map((s, idx) => (
                    <Chip
                      key={idx}
                      label={s.name}
                      size="small"
                      onClick={() => setReceiptUrl(s.url)}
                      variant={receiptUrl === s.url ? 'filled' : 'outlined'}
                      color={receiptUrl === s.url ? 'primary' : 'default'}
                      sx={{ cursor: 'pointer', fontSize: 10.5, height: 22 }}
                    />
                  ))}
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
                    <img
                      src={receiptUrl}
                      alt="Biên lai đính kèm"
                      style={{ width: 50, height: 50, objectFit: 'contain', borderRadius: 4, background: '#fff' }}
                    />
                    <Box sx={{ flex: 1 }}>
                      <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.82rem' }}>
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
                label={`${formType === 'income' ? '+' : formType === 'expense' ? '-' : '⇄'} ${money(Number(watch('amount')) || 0)}`}
                size="small"
                sx={{
                  fontWeight: 800,
                  fontSize: '0.8rem',
                  bgcolor: formType === 'income' ? 'rgba(16, 185, 129, 0.12)' : formType === 'expense' ? 'rgba(239, 68, 68, 0.12)' : 'rgba(37, 99, 235, 0.12)',
                  color: formType === 'income' ? '#10B981' : formType === 'expense' ? '#EF4444' : '#2563EB',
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
            <Button onClick={close} color="inherit" sx={{ fontWeight: 650, borderRadius: '6px' }}>
              Hủy
            </Button>
            <Button
              variant="contained"
              color="primary"
              onClick={save}
              disabled={isSubmitting}
              sx={{
                fontWeight: 750,
                borderRadius: '6px',
                px: 2.5,
                bgcolor: '#10B981',
                '&:hover': { bgcolor: '#059669' }
              }}
            >
              {isSubmitting ? 'Đang lưu...' : 'Cập nhật'}
            </Button>
          </Box>
        </DialogActions>
      </Dialog>

      {/* Smart Quick Entry Modal */}
      <SmartQuickEntryModal
        open={quickAddOpen}
        onClose={handleCloseQuickAdd}
        defaultMode={quickAddMode}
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
                    borderRadius: '10px',
                    height: 44,
                    textTransform: 'none',
                    fontWeight: 700,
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
                    borderRadius: '10px',
                    height: 44,
                    textTransform: 'none',
                    fontWeight: 700,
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
                  borderRadius: '14px',
                  bgcolor:
                    detail.type === 'income'
                      ? 'rgba(22, 163, 74, 0.08)'
                      : detail.type === 'expense'
                      ? 'rgba(229, 72, 77, 0.08)'
                      : 'rgba(59, 130, 246, 0.08)',
                  border: '1px solid',
                  borderColor:
                    detail.type === 'income'
                      ? 'rgba(22, 163, 74, 0.2)'
                      : detail.type === 'expense'
                      ? 'rgba(229, 72, 77, 0.2)'
                      : 'rgba(59, 130, 246, 0.2)'
                }}
              >
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 650, fontSize: 11, textTransform: 'uppercase', mb: 0.25 }}>
                  {detail.type === 'income' ? 'Khoản thu' : detail.type === 'expense' ? 'Khoản chi' : 'Chuyển khoản'}
                </Typography>
                <Typography
                  variant="h4"
                  sx={{
                    fontWeight: 850,
                    fontSize: '1.75rem',
                    fontVariantNumeric: 'tabular-nums',
                    color:
                      detail.type === 'income'
                        ? '#16A34A'
                        : detail.type === 'expense'
                        ? '#E5484D'
                        : '#3B82F6',
                    letterSpacing: '-0.02em',
                    lineHeight: 1.2
                  }}
                >
                  {detail.type === 'income' ? '+' : detail.type === 'expense' ? '-' : ''}
                  {money(detail.amount)}
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 700, mt: 0.5, color: 'text.primary', textAlign: 'center', px: 2 }}>
                  {detail.name}
                </Typography>
                <Box sx={{ mt: 0.75 }}>
                  <Chip
                    label={detail.status === 'completed' ? 'Đã hoàn tất' : 'Chờ xử lý'}
                    size="small"
                    color={detail.status === 'completed' ? 'success' : 'warning'}
                    sx={{ height: 22, fontSize: '0.72rem', fontWeight: 700 }}
                  />
                </Box>
              </Box>

              {/* Details Key-Value List */}
              <Box
                sx={{
                  p: 1.5,
                  borderRadius: '14px',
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
                    <Typography variant="body2" sx={{ fontWeight: 650, fontSize: '0.82rem', textAlign: 'right' }}>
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
                    borderRadius: '14px',
                    bgcolor: 'action.hover',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <ReceiptText size={18} color="#3B82F6" />
                    <Typography variant="body2" sx={{ fontWeight: 650, fontSize: '0.82rem' }}>
                      Có hóa đơn đính kèm
                    </Typography>
                  </Box>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => setViewingReceipt(detail.receiptUrl || null)}
                    sx={{ textTransform: 'none', fontWeight: 650, borderRadius: '8px', fontSize: '0.78rem' }}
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
          <DialogTitle sx={{ fontWeight: 800 }}>Chi tiết giao dịch</DialogTitle>
          <DialogContent dividers>
            {detail && (
              <Box sx={{ display: 'grid', gap: 1.5, fontSize: 13 }}>
                {[
                  ['Tên giao dịch', detail.name],
                  ['Số tiền', money(detail.amount)],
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
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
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
        subtitle="Chọn tài khoản và danh mục"
        actions={
          <Button
            fullWidth
            variant="contained"
            onClick={() => setMobileFilterOpen(false)}
            sx={{
              height: 44,
              borderRadius: '10px',
              fontWeight: 700,
              textTransform: 'none',
              bgcolor: 'var(--brand-primary, #2041F6)',
              color: '#FFFFFF'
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
                subtitle: `${money(balance(a, data.transactions))}`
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
              setDatePreset('all');
              setFrom('');
              setTo('');
              setSort('new');
              setPage(0);
            }}
            sx={{ textTransform: 'none', fontWeight: 650, borderRadius: '8px', mt: 0.5 }}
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
        <DialogTitle sx={{ fontWeight: 800, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Hóa đơn / Biên lai đối soát</span>
          <IconButton size="small" onClick={() => setViewingReceipt(null)}>
            <X size={18} />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ display: 'flex', justifyContent: 'center', p: 3, bgcolor: '#111317' }}>
          {viewingReceipt && (
            <img
              src={viewingReceipt}
              alt="Hóa đơn phóng to"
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
            <TableContainer sx={{ width: '100%', height, maxHeight: height, overflow: 'auto', p: { xs: 0.5, sm: 1.5 } }}>
              <Table size="small" sx={{ minWidth: 700 }}>
                <TableHead sx={{ bgcolor: 'action.hover' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 800 }}>Giao dịch</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>Danh mục</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>Tài khoản</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>Ngày</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>Trạng thái</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 800 }}>Số tiền</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 800 }}>Thao tác</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {paginatedList.map(t => {
                    const cat = data.categories.find(c => c.id === t.categoryId);
                    const acc = data.accounts.find(a => a.id === t.accountId);
                    return (
                      <TableRow key={`fs-${t.id}`} hover>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 750 }}>{t.name}</Typography>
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
                            sx={{ height: 20, fontSize: 10, fontWeight: 700 }}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Typography
                            variant="body2"
                            sx={{
                              fontWeight: 800,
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
                            {money(t.amount)}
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
                  })}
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

      {/* SMART VIETQR PAYMENT SCANNER & AUTO CONFIRMATION MODAL */}
      <SmartQrTransactionModal
        open={qrScannerOpen}
        onClose={() => setQrScannerOpen(false)}
      />
    </>
  );
}
