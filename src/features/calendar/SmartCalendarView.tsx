import { StatusBadge } from '../../components/ui/StatusBadge';
import { MuiMonthPicker, MuiSelect } from '../../components/mui/MuiInputs';
import { ResponsiveFilterPanel } from '../../components/ui/ResponsiveFilterPanel';
import { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { PrivateAmount } from '../../components/common/PrivateAmount';
import type { MouseEvent } from 'react';
import {
  Box,
  Typography,
  Paper,
  Button,
  ButtonBase,
  IconButton,
  Tooltip,
  Drawer,
  Divider,
  useTheme,
  useMediaQuery
} from '@mui/material';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  TrendingUp,
  TrendingDown,
  Scale,
  Plus,
  Filter,
  Pencil,
  Trash2,
  Eye,
  Clock,
  CalendarCheck,
  CalendarDays,
  CalendarClock,
  Play,
  ArrowDownLeft,
  ArrowUpRight
} from 'lucide-react';
import { format, addMonths, subMonths } from 'date-fns';

import { useFinance } from '../../store';
import { money, todayKey } from '../../lib/finance';
import { formatVnDate } from '../../lib/dateUtils';
import { recordRecurring } from '../recurring/recordRecurring';
import {
  generateSmartCalendar,
  formatCompactCalendarMoney,
  type CalendarDayCell,
  type CalendarFilterOptions
} from '../../lib/calendarEngine';
import { CategoryAvatarBadge } from '../../lib/brandBadges';
import { MobileBottomSheet } from '../../components/ui/MobileBottomSheet';
import type { Transaction, TxType } from '../../types';

export interface SmartCalendarViewProps {
  onAddTransaction?: (defaultDate: string, type?: TxType) => void;
  onEditTransaction?: (tx: Transaction) => void;
  onDeleteTransaction?: (tx: Transaction) => void;
  onViewTransaction?: (tx: Transaction) => void;
  onFindTransaction?: (tx: Transaction) => void;
}

const WEEKDAY_NAMES = [
  { key: 't2', label: 'T2', full: 'Thứ 2' },
  { key: 't3', label: 'T3', full: 'Thứ 3' },
  { key: 't4', label: 'T4', full: 'Thứ 4' },
  { key: 't5', label: 'T5', full: 'Thứ 5' },
  { key: 't6', label: 'T6', full: 'Thứ 6' },
  { key: 't7', label: 'T7', full: 'Thứ 7' },
  { key: 'cn', label: 'CN', full: 'Chủ nhật' }
];

export function SmartCalendarView({
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onViewTransaction,
  onFindTransaction
}: SmartCalendarViewProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const isDark = theme.palette.mode === 'dark';

  const { data, balanceVisible } = useFinance();
  const transactions = useMemo(() => data?.transactions || [], [data?.transactions]);
  const accounts = useMemo(() => data?.accounts || [], [data?.accounts]);
  const categories = useMemo(() => data?.categories || [], [data?.categories]);
  const recurring = useMemo(() => data?.recurring || [], [data?.recurring]);

  // Current selected month
  const [currentDate, setCurrentDate] = useState<Date>(() => new Date());
  const monthKey = useMemo(() => format(currentDate, 'yyyy-MM'), [currentDate]);

  // Filters
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  // Selected date cell for details drawer
  const [selectedDay, setSelectedDay] = useState<CalendarDayCell | null>(null);
  const [detailDrawerOpen, setDetailDrawerOpen] = useState(false);
  const [pendingOpenToday, setPendingOpenToday] = useState(false);

  // Generate calendar month data memoized with recurring schedule
  const calendarSummary = useMemo(() => {
    const filters: CalendarFilterOptions = {
      typeFilter,
      accountId: accountFilter,
      categoryId: categoryFilter,
      recurringTransactions: recurring
    };
    return generateSmartCalendar(monthKey, transactions, filters);
  }, [monthKey, transactions, typeFilter, accountFilter, categoryFilter, recurring]);

  // Keep selectedDay synchronized if transactions update
  const currentSelectedDayCell = useMemo(() => {
    if (!selectedDay) return null;
    return calendarSummary.days.find(d => d.date === selectedDay.date) || selectedDay;
  }, [selectedDay, calendarSummary]);

  // Month navigation handlers
  const handlePrevMonth = () => {
    setCurrentDate(prev => subMonths(prev, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(prev => addMonths(prev, 1));
  };

  const handleGoToday = () => {
    const now = new Date();
    const todayStr = format(now, 'yyyy-MM-dd');
    const currentMonthStr = format(now, 'yyyy-MM');
    setCurrentDate(now);
    if (monthKey === currentMonthStr) {
      const dayCell = calendarSummary.days.find(d => d.date === todayStr);
      if (dayCell) {
        setSelectedDay(dayCell);
        setDetailDrawerOpen(true);
        return;
      }
    }
    // If month needs switching, trigger open once calendarSummary recomputes
    setPendingOpenToday(true);
  };

  useEffect(() => {
    if (pendingOpenToday) {
      const todayStr = format(new Date(), 'yyyy-MM-dd');
      const dayCell = calendarSummary.days.find(d => d.date === todayStr);
      if (dayCell) {
        setSelectedDay(dayCell);
        setDetailDrawerOpen(true);
        setPendingOpenToday(false);
      }
    }
  }, [pendingOpenToday, calendarSummary]);

  // Day cell click handler
  const handleDayClick = (cell: CalendarDayCell) => {
    setSelectedDay(cell);
    setDetailDrawerOpen(true);
  };

  // Double click / quick add handler for a specific day
  const handleQuickAddForDay = (cell: CalendarDayCell, e: MouseEvent, type: TxType = 'expense') => {
    e.stopPropagation();
    if (onAddTransaction) {
      onAddTransaction(cell.date, type);
    }
  };

  const dayAmounts = currentSelectedDayCell && (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' }, gap: 1 }}>
      {[
        { label: 'Tổng thu', amount: currentSelectedDayCell.totalIncome, sign: '+', tone: 'income' },
        { label: 'Tổng chi', amount: currentSelectedDayCell.totalExpense, sign: '−', tone: 'expense' },
        {
          label: 'Chênh lệch',
          amount: Math.abs(currentSelectedDayCell.netDifference),
          sign: currentSelectedDayCell.netDifference < 0 ? '−' : currentSelectedDayCell.netDifference > 0 ? '+' : '',
          tone: currentSelectedDayCell.netDifference < 0 ? 'expense' : currentSelectedDayCell.netDifference > 0 ? 'income' : 'assets'
        }
      ].map(({ label, amount, sign, tone }) => (
        <Box key={label} className="money-surface finance-amount-panel" data-money-tone={tone} sx={{ p: 1.25, minWidth: 0, borderRadius: '8px' }}>
          <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary', fontWeight: 600 }}>
            {label}
          </Typography>
          <Typography className="finance-amount-value" sx={{ fontSize: { xs: '1.1rem', sm: '1rem' }, mt: 0.25 }}>
            <PrivateAmount>{`${amount ? sign : ''}${money(amount)}`}</PrivateAmount>
          </Typography>
        </Box>
      ))}
    </Box>
  );

  const dayTransactions = currentSelectedDayCell && (
    <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 1 }}>
      {currentSelectedDayCell.transactions.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 3, color: 'text.secondary' }}>
          <CalendarIcon size={32} style={{ margin: '0 auto 8px', opacity: 0.3 }} />
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            Chưa có giao dịch trong ngày này
          </Typography>
          <Typography variant="caption" sx={{ fontSize: '0.78rem' }}>
            Nhấn nút Chi tiêu hoặc Thu nhập phía trên để ghi nhận ngay
          </Typography>
        </Box>
      ) : currentSelectedDayCell.transactions.map(tx => {
        const cat = categories.find(c => c.id === tx.categoryId);
        const acc = accounts.find(a => a.id === tx.accountId);
        const tone = tx.type === 'transfer' ? 'assets' : tx.type;
        const sign = tx.type === 'income' ? '+' : tx.type === 'expense' ? '−' : '';
        const target = `/transactions?${new URLSearchParams({ view: 'timeline', search: tx.id })}`;
        const name = <Typography variant="body2" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{tx.name}</Typography>;

        return (
          <Box
            key={tx.id}
            className="money-surface finance-amount-panel"
            data-money-tone={tone}
            onClick={onViewTransaction ? () => onViewTransaction(tx) : undefined}
            sx={{ cursor: onViewTransaction ? 'pointer' : undefined, p: 1.25, borderRadius: '8px', display: 'grid', gap: 1 }}
          >
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
              <CategoryAvatarBadge categoryId={cat?.id} categoryName={cat?.name || tx.name} txType={tx.type} />
              <Box sx={{ minWidth: 0, flex: 1 }}>
                {onViewTransaction ? (
                  <ButtonBase sx={{ textAlign: 'left', borderRadius: 1, '&:focus-visible': { outline: '2px solid var(--brand-primary)' } }}>
                    {name}
                  </ButtonBase>
                ) : (
                  <ButtonBase component={Link} to={target} sx={{ textAlign: 'left', borderRadius: 1, '&:focus-visible': { outline: '2px solid var(--brand-primary)' } }}>
                    {name}
                  </ButtonBase>
                )}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
                  <Typography variant="caption" color="text.secondary">
                    {cat?.name || 'Chung'} · {acc?.name || 'Tài khoản'}
                  </Typography>
                  {tx.status === 'pending' && <StatusBadge label="Chờ xử lý" status={tx.status} />}
                </Box>
                {tx.note && (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontStyle: 'italic', overflowWrap: 'anywhere' }}>
                    {tx.note}
                  </Typography>
                )}
              </Box>
            </Box>

            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 0.5 }}>
              <Typography className="finance-amount-value finance-amount" sx={{ fontSize: '0.98rem' }}>
                <PrivateAmount>{`${sign}${money(tx.amount)}`}</PrivateAmount>
              </Typography>
              <Box onClick={event => event.stopPropagation()} sx={{ display: 'flex', gap: 0.25, ml: 'auto' }}>
                <IconButton component={Link} to={target} onClick={event => {
                  if (!event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) onFindTransaction?.(tx);
                }} size="small" aria-label="Tìm giao dịch trong danh sách" title="Tìm giao dịch trong danh sách" sx={{ color: 'primary.main' }}>
                  <Eye size={16} />
                </IconButton>
                {onEditTransaction && (
                  <IconButton size="small" aria-label="Sửa giao dịch" title="Sửa" onClick={() => onEditTransaction(tx)}>
                    <Pencil size={16} />
                  </IconButton>
                )}
                {onDeleteTransaction && (
                  <IconButton size="small" color="error" aria-label="Xóa giao dịch" title="Xóa" onClick={() => onDeleteTransaction(tx)}>
                    <Trash2 size={16} />
                  </IconButton>
                )}
              </Box>
            </Box>
            <Typography variant="caption" color="text.secondary" onClick={event => event.stopPropagation()} sx={{ overflowWrap: 'anywhere', userSelect: 'text' }}>
              Mã giao dịch <Box component="code" sx={{ fontSize: 'inherit', color: 'text.primary' }}>{tx.id}</Box>
            </Typography>
          </Box>
        );
      })}
    </Box>
  );

  return (
    <Box sx={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      {/* 1. TOP MONTH OVERVIEW HEADER */}
      <Paper
        elevation={0}
        sx={{
          p: { xs: 2, sm: 2.5 },
          borderRadius: '8px',
          bgcolor: isDark ? 'rgba(255, 255, 255, 0.03)' : '#FFFFFF',
          border: '1px solid',
          borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#E2E8F0',
          boxShadow: isDark
            ? '0 4px 20px rgba(0, 0, 0, 0.3)'
            : '0 2px 12px rgba(15, 23, 42, 0.04)'
        }}
      >
        {/* Navigation & Month Title */}
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
            mb: { xs: 1.5, sm: 2.5 }
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <Box
              sx={{
                width: { xs: 38, sm: 44 },
                height: { xs: 38, sm: 44 },
                borderRadius: '8px',
                background: 'linear-gradient(135deg, rgba(32, 65, 246, 0.15) 0%, rgba(124, 58, 237, 0.15) 100%)',
                color: 'var(--brand-primary, #2041F6)',
                border: '1px solid',
                borderColor: isDark ? 'rgba(32, 65, 246, 0.3)' : 'rgba(32, 65, 246, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <CalendarDays size={22} />
            </Box>
            <Box>
              <Typography
                variant="h6"
                sx={{
                  fontWeight: 600,
                  fontSize: { xs: '1.05rem', sm: '1.3rem' },
                  lineHeight: 1.25,
                  color: 'text.primary'
                }}
              >
                Tháng {format(currentDate, 'MM / yyyy')}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 550, fontSize: { xs: 11, sm: 12.5 } }}>
                {isMobile ? 'Lịch thu chi & Lịch biểu thông minh' : 'Lịch thu chi & Lịch biểu dòng tiền thông minh'}
              </Typography>
            </Box>
          </Box>

          {/* Action buttons: Prev, Today, Next */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <Button
              size="small"
              variant={isMobile ? 'contained' : 'outlined'}
              onClick={handleGoToday}
              startIcon={<Clock size={13} />}
              sx={{
                borderRadius: '8px',
                textTransform: 'none',
                fontWeight: 600,
                fontSize: { xs: '0.78rem', sm: '0.82rem' },
                bgcolor: isMobile ? 'var(--brand-primary, #2041F6)' : undefined,
                color: isMobile ? 'primary.contrastText' : 'text.primary',
                borderColor: isMobile ? undefined : (isDark ? 'rgba(255, 255, 255, 0.15)' : '#CBD5E1'),
                px: { xs: 1.25, sm: 1.5 },
                py: { xs: 0.5, sm: 0.6 },
                minHeight: { xs: 32, sm: 34 },
                boxShadow: isMobile ? '0 2px 6px rgba(32, 65, 246, 0.3)' : 'none',
                '&:hover': {
                  bgcolor: isMobile ? '#1734D8' : undefined
                }
              }}
            >
              Hôm nay
            </Button>
            <IconButton
              size="small"
              onClick={handlePrevMonth}
              sx={{
                border: '1px solid',
                borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : '#E2E8F0',
                borderRadius: '8px',
                p: { xs: 0.6, sm: 0.75 }
              }}
              title="Tháng trước"
            >
              <ChevronLeft size={16} />
            </IconButton>
            <IconButton
              size="small"
              onClick={handleNextMonth}
              sx={{
                border: '1px solid',
                borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : '#E2E8F0',
                borderRadius: '8px',
                p: { xs: 0.6, sm: 0.75 }
              }}
              title="Tháng sau"
            >
              <ChevronRight size={16} />
            </IconButton>
          </Box>
        </Box>

        {/* Summary totals stack on phones so full currency amounts remain readable */}
        {isMobile ? (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(3, minmax(0, 1fr))' },
              gap: 1,
              p: 1.5,
              borderRadius: '8px',
              bgcolor: isDark ? 'rgba(255, 255, 255, 0.03)' : '#F8FAFC',
              border: '1px solid',
              borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#E6E8ED',
              textAlign: 'center'
            }}
          >
            <Box className="money-surface" data-money-tone="income" sx={{ p: 1, borderRadius: '6px', minWidth: 0 }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11, display: 'block' }}>
                Tổng thu
              </Typography>
              <Typography
                variant="subtitle2"
                sx={{
                  fontWeight: 600,
                  color: 'var(--money-card-ink)',
                  fontSize: '0.88rem',
                  fontVariantNumeric: 'tabular-nums',
                  whiteSpace: 'nowrap'
                }}
              >
                +{<PrivateAmount>{money(calendarSummary.totalMonthIncome)}</PrivateAmount>}
              </Typography>
            </Box>
            <Box className="money-surface" data-money-tone="expense" sx={{ p: 1, borderRadius: '6px', minWidth: 0 }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11, display: 'block' }}>
                Tổng chi
              </Typography>
              <Typography
                variant="subtitle2"
                sx={{
                  fontWeight: 600,
                  color: 'var(--money-card-ink)',
                  fontSize: '0.88rem',
                  fontVariantNumeric: 'tabular-nums',
                  whiteSpace: 'nowrap'
                }}
              >
                -{<PrivateAmount>{money(calendarSummary.totalMonthExpense)}</PrivateAmount>}
              </Typography>
            </Box>
            <Box className="money-surface" data-money-tone={calendarSummary.netCashflow >= 0 ? 'cashflow' : 'expense'} sx={{ p: 1, borderRadius: '6px', minWidth: 0 }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11, display: 'block' }}>
                Chênh lệch
              </Typography>
              <Typography
                variant="subtitle2"
                sx={{
                  fontWeight: 600,
                  color: 'var(--money-card-ink)',
                  fontSize: '0.88rem',
                  fontVariantNumeric: 'tabular-nums',
                  whiteSpace: 'nowrap'
                }}
              >
                {calendarSummary.netCashflow >= 0 ? '+' : ''}{<PrivateAmount>{money(calendarSummary.netCashflow)}</PrivateAmount>}
              </Typography>
            </Box>
          </Box>
        ) : (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
              gap: 1.5
            }}
          >
            {/* Total Income */}
            <Box className="money-surface" data-money-tone="income"
              sx={{ p: 1.5, borderRadius: '8px', minWidth: 0, overflowWrap: 'anywhere' }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5 }}>
                <TrendingUp size={16} color={isDark ? '#34D399' : 'var(--accent-income)'} />
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                  Tổng thu tháng
                </Typography>
              </Box>
              <Typography
                variant="subtitle1"
                sx={{
                  fontWeight: 600,
                  color: 'var(--money-card-ink)',
                  fontSize: { xs: '1rem', sm: '1.18rem' },
                  fontVariantNumeric: 'tabular-nums'
                }}
              >
                +{<PrivateAmount>{money(calendarSummary.totalMonthIncome)}</PrivateAmount>}
              </Typography>
            </Box>

            {/* Total Expense */}
            <Box className="money-surface" data-money-tone="expense"
              sx={{ p: 1.5, borderRadius: '8px', minWidth: 0, overflowWrap: 'anywhere' }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5 }}>
                <TrendingDown size={16} color={isDark ? '#F87171' : '#B91C1C'} />
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                  Tổng chi tháng
                </Typography>
              </Box>
              <Typography
                variant="subtitle1"
                sx={{
                  fontWeight: 600,
                  color: 'var(--money-card-ink)',
                  fontSize: { xs: '1rem', sm: '1.18rem' },
                  fontVariantNumeric: 'tabular-nums'
                }}
              >
                -{<PrivateAmount>{money(calendarSummary.totalMonthExpense)}</PrivateAmount>}
              </Typography>
            </Box>

            {/* Net Cashflow */}
            <Box className="money-surface" data-money-tone={calendarSummary.netCashflow >= 0 ? 'cashflow' : 'expense'}
              sx={{ p: 1.5, borderRadius: '8px', minWidth: 0, overflowWrap: 'anywhere' }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5 }}>
                <Scale
                  size={16}
                  color="var(--money-card-ink)"
                />
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                  Chênh lệch thu chi
                </Typography>
              </Box>
              <Typography
                variant="subtitle1"
                sx={{
                  fontWeight: 600,
                  color: 'var(--money-card-ink)',
                  fontSize: { xs: '1rem', sm: '1.18rem' },
                  fontVariantNumeric: 'tabular-nums'
                }}
              >
                {calendarSummary.netCashflow >= 0 ? '+' : ''}
                {<PrivateAmount>{money(calendarSummary.netCashflow)}</PrivateAmount>}
              </Typography>
            </Box>

            {/* Active Transaction Days */}
            <Box
              sx={{
                p: 1.5,
                borderRadius: '8px',
                bgcolor: isDark ? 'rgba(108, 99, 181, 0.08)' : 'rgba(108, 99, 181, 0.06)',
                border: '1px solid',
                borderColor: 'rgba(108, 99, 181, 0.2)'
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5 }}>
                <CalendarCheck size={16} color={isDark ? '#C6B1F2' : '#5949A0'} />
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                  Ngày có giao dịch
                </Typography>
              </Box>
              <Typography
                variant="subtitle1"
                sx={{
                  fontWeight: 600,
                  color: isDark ? '#C6B1F2' : '#5949A0',
                  fontSize: { xs: '1rem', sm: '1.15rem' }
                }}
              >
                {calendarSummary.activeDaysCount} ngày
              </Typography>
            </Box>
          </Box>
        )}
      </Paper>

<ResponsiveFilterPanel title="Bộ lọc lịch" summary={`Tháng ${format(currentDate, 'MM/yyyy')} · ${typeFilter === 'all' ? 'Thu & chi' : typeFilter === 'income' ? 'Chỉ thu' : 'Chỉ chi'} · ${accountFilter === 'all' ? 'Tất cả tài khoản' : accounts.find(a => a.id === accountFilter)?.name || 'Tài khoản đã chọn'}${categoryFilter === 'all' ? '' : ' · ' + (categories.find(c => c.id === categoryFilter)?.name || 'Danh mục đã chọn')}`} activeCount={Number(typeFilter !== 'all') + Number(accountFilter !== 'all') + Number(categoryFilter !== 'all')} onReset={() => { setTypeFilter('all'); setAccountFilter('all'); setCategoryFilter('all'); }}>
      {/* 2. SYNCHRONIZED CALENDAR FILTER BAR */}
      <Paper
        elevation={0}
        sx={{
          p: 1.5,
          borderRadius: '8px',
          bgcolor: isDark ? 'rgba(255, 255, 255, 0.02)' : '#F8FAFC',
          border: '1px solid',
          borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : '#E2E8F0',
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' },
          alignItems: 'center',
          gap: 1.5
        }}
      >
        <Box sx={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 0.75, color: 'text.secondary' }}>
          <Filter size={16} />
          <Typography variant="caption" sx={{ fontWeight: 600, textTransform: 'uppercase' }}>
            Bộ lọc:
          </Typography>
        </Box>

        <MuiMonthPicker label="Tháng hiển thị" value={format(currentDate, 'yyyy-MM')} onChange={value => { if (value) setCurrentDate(new Date(`${value}-01T00:00:00`)); }} />

        <MuiSelect label="Loại giao dịch" value={typeFilter} onChange={value => setTypeFilter(value as 'all' | 'income' | 'expense')} options={[
          { value: 'all', label: 'Thu & chi' }, { value: 'income', label: 'Thu nhập' }, { value: 'expense', label: 'Chi tiêu' }
        ]} />
        <MuiSelect label="Tài khoản / ví" value={accountFilter} onChange={setAccountFilter} options={[
          { value: 'all', label: 'Tất cả tài khoản' }, ...accounts.map(acc => ({ value: acc.id, label: acc.name }))
        ]} />
        <MuiSelect label="Danh mục" value={categoryFilter} onChange={setCategoryFilter} options={[
          { value: 'all', label: 'Tất cả danh mục' }, ...categories.map(cat => ({ value: cat.id, label: cat.name }))
        ]} />

        {/* Reset Filter Button if active */}
        {(typeFilter !== 'all' || accountFilter !== 'all' || categoryFilter !== 'all') && (
          <Button
            size="small"
            variant="text"
            onClick={() => {
              setTypeFilter('all');
              setAccountFilter('all');
              setCategoryFilter('all');
            }}
            sx={{
              gridColumn: '1 / -1', justifySelf: 'end',
              fontSize: '0.75rem',
              fontWeight: 600,
              textTransform: 'none',
              color: 'text.secondary',
              '&:hover': { color: 'text.primary' }
            }}
          >
            Đặt lại bộ lọc
          </Button>
        )}
      </Paper>


</ResponsiveFilterPanel>
      {/* 3. COMPACT CALENDAR 7-COLUMN GRID */}
      <Paper
        elevation={0}
        sx={{
          borderRadius: '8px',
          overflow: 'hidden',
          bgcolor: isDark ? 'rgba(255, 255, 255, 0.02)' : '#FFFFFF',
          border: '1px solid',
          borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#E2E8F0',
          boxShadow: isDark
            ? '0 4px 20px rgba(0, 0, 0, 0.3)'
            : '0 2px 12px rgba(15, 23, 42, 0.04)'
        }}
      >
        {/* Days of Week Header: T2, T3, T4, T5, T6, T7, CN */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
            bgcolor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#F8FAFC',
            borderBottom: '1px solid',
            borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#E2E8F0',
            py: 0.6
          }}
        >
          {WEEKDAY_NAMES.map(w => (
            <Typography
              key={w.key}
              variant="caption"
              align="center"
              sx={{
                fontWeight: 600,
                color: w.key === 'cn' ? 'var(--accent-expense)' : 'text.secondary',
                fontSize: { xs: '0.72rem', sm: '0.8rem' }
              }}
            >
              {isMobile ? w.label : w.full}
            </Typography>
          ))}
        </Box>

        {/* Calendar Day Grid - Compact & Sleek */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
            gap: { xs: '2px', sm: '4px' },
            p: { xs: 0.5, sm: 0.85 },
            bgcolor: isDark ? 'rgba(255, 255, 255, 0.02)' : '#F1F5F9'
          }}
        >
          {calendarSummary.days.map(cell => {
            const hasIncome = cell.totalIncome > 0;
            const hasExpense = cell.totalExpense > 0;
            const hasTransactions = cell.transactionCount > 0;
            const hasPending = cell.transactions.some(tx => tx.status === 'pending');
            const isSelected = detailDrawerOpen && selectedDay?.date === cell.date;
            const hasRecurring = Boolean(cell.recurringBills?.length);
            const pendingOnly = !hasIncome && !hasExpense && hasPending;
            const displayedNet = pendingOnly
              ? cell.transactions.reduce((net, tx) => {
                if (tx.status !== 'pending' || tx.type === 'transfer') return net;
                return net + (tx.type === 'income' ? tx.amount : -tx.amount);
              }, 0)
              : cell.netDifference;
            const tone = displayedNet > 0 ? 'income' : displayedNet < 0 ? 'expense' : 'assets';
            const cellBg = hasTransactions ? 'var(--money-card-tone)' : 'var(--bg-surface)';
            const cellBorder = hasTransactions ? 'var(--money-card-border)' : 'var(--border-subtle)';

            return (
              <Tooltip
                key={cell.date}
                title={[
                  formatVnDate(cell.date),
                  hasTransactions ? `${cell.transactionCount} giao dịch` : 'Chưa có giao dịch',
                  hasPending && 'Có giao dịch chờ xử lý',
                  hasTransactions && (balanceVisible
                    ? `${pendingOnly ? 'Chênh lệch chờ xử lý' : 'Chênh lệch'}: ${displayedNet > 0 ? '+' : ''}${money(displayedNet)}`
                    : 'Chênh lệch: ••••••'),
                  hasRecurring && 'Có lịch định kỳ',
                  hasIncome && (balanceVisible ? `Thu: +${money(cell.totalIncome)}` : 'Thu: ••••••'),
                  hasExpense && (balanceVisible ? `Chi: -${money(cell.totalExpense)}` : 'Chi: ••••••')
                ].filter(Boolean).join(' · ')}
                arrow
                enterDelay={350}
              >
                <Box
                  role="button"
                  data-money-tone={tone}
                  aria-pressed={isSelected}
                  tabIndex={0}
                  onClick={() => handleDayClick(cell)}
                  onKeyDown={event => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      handleDayClick(cell);
                    }
                  }}
                  sx={{
                    bgcolor: cellBg,
                    minHeight: { xs: 46, sm: 54, md: 62 },
                    p: { xs: 0.4, sm: 0.6 },
                    cursor: 'pointer',
                    position: 'relative',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    borderRadius: { xs: '6px', sm: '8px' },
                    border: `1px solid ${cellBorder}`,
                    outline: isSelected ? '2px solid var(--brand-primary)' : undefined,
                    outlineOffset: -2,
                    transition: 'opacity 0.16s ease, box-shadow 0.16s ease',
                    opacity: hasTransactions || isSelected ? 1 : hasRecurring || cell.isToday ? 0.62 : 0.42,
                    '&:hover': {
                      boxShadow: '0 2px 10px rgba(0, 0, 0, 0.08)',
                      zIndex: 2,
                      opacity: 1
                    },
                    '&:focus-visible': { opacity: 1, outline: '2px solid var(--brand-primary)' }
                  }}
                >
                  {/* Top: Day Number + Dots indicators */}
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      width: '100%'
                    }}
                  >
                    {/* Day number */}
                    <Box
                      sx={{
                        width: { xs: 20, sm: 22 },
                        height: { xs: 20, sm: 22 },
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: { xs: '0.72rem', sm: '0.78rem' },
                        fontWeight: cell.isToday ? 850 : cell.isCurrentMonth ? 700 : 400,
                        bgcolor: cell.isToday ? 'var(--brand-primary, #2041F6)' : 'transparent',
                        color: cell.isToday
                          ? 'primary.contrastText'
                          : cell.isCurrentMonth
                          ? 'text.primary'
                          : 'text.secondary',
                        boxShadow: cell.isToday ? '0 1px 4px rgba(32, 65, 246, 0.35)' : 'none'
                      }}
                    >
                      {cell.dayNumber}
                    </Box>

                    {/* Small Dot Indicator(s) beside date */}
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.4 }}>
                      {hasIncome && (
                        <Box
                          component="span"
                          sx={{
                            width: { xs: 5, sm: 6 },
                            height: { xs: 5, sm: 6 },
                            borderRadius: '50%',
                            bgcolor: '#10B981',
                            boxShadow: '0 0 4px rgba(16, 185, 129, 0.45)',
                            flexShrink: 0
                          }}
                        />
                      )}
                      {hasExpense && (
                        <Box
                          component="span"
                          sx={{
                            width: { xs: 5, sm: 6 },
                            height: { xs: 5, sm: 6 },
                            borderRadius: '50%',
                            bgcolor: '#EF4444',
                            boxShadow: '0 0 4px rgba(239, 68, 68, 0.45)',
                            flexShrink: 0
                          }}
                        />
                      )}
                      {pendingOnly && <Clock size={10} aria-hidden="true" />}
                      {hasRecurring && (
                        <Box
                          component="span"
                          sx={{
                            width: { xs: 4.5, sm: 5 },
                            height: { xs: 4.5, sm: 5 },
                            borderRadius: '50%',
                            bgcolor: '#8B5CF6',
                            boxShadow: '0 0 3px rgba(139, 92, 246, 0.45)',
                            flexShrink: 0
                          }}
                        />
                      )}
                    </Box>
                  </Box>

                  {/* Bottom: Clean compact amount & transaction count */}
                  {hasTransactions && (
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'baseline',
                        justifyContent: 'space-between',
                        mt: 'auto',
                        pt: 0.25,
                        width: '100%'
                      }}
                    >
                      <Typography
                        variant="caption"
                        sx={{
                          fontSize: { xs: '0.65rem', sm: '0.79rem' },
                          fontWeight: 750,
                          fontVariantNumeric: 'tabular-nums',
                          color: displayedNet ? 'var(--money-card-ink)' : 'text.secondary',
                          lineHeight: 1,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }}
                      >
                        {!balanceVisible ? '••••••' : (
                          <>
                            <Box component="span" sx={{ display: { xs: 'inline', md: 'none' } }}>
                              {displayedNet
                                ? formatCompactCalendarMoney(Math.abs(displayedNet), displayedNet > 0 ? 'income' : 'expense')
                                : '0₫'}
                            </Box>
                            <Box component="span" sx={{ display: { xs: 'none', md: 'inline' } }}>
                              {displayedNet > 0 ? '+' : ''}{money(displayedNet)}
                            </Box>
                          </>
                        )}
                      </Typography>

                      {/* Desktop hover quick add */}
                      {!isMobile && (
                        <Box
                          onClick={e => handleQuickAddForDay(cell, e, displayedNet > 0 ? 'income' : 'expense')}
                          sx={{
                            opacity: 0,
                            transition: 'opacity 0.15s ease',
                            '.MuiBox-root:hover > * > &': { opacity: 1 },
                            p: 0.2,
                            borderRadius: '4px',
                            display: 'flex',
                            alignItems: 'center',
                            color: 'text.secondary',
                            '&:hover': {
                              color: 'var(--brand-primary, #2041F6)',
                              bgcolor: 'action.hover'
                            }
                          }}
                          title="Thêm giao dịch ngày này"
                        >
                          <Plus size={11} strokeWidth={2.8} />
                        </Box>
                      )}
                    </Box>
                  )}
                </Box>
              </Tooltip>
            );
          })}
        </Box>
      </Paper>

      {/* 4. DAY TRANSACTIONS DETAIL DRAWER / BOTTOM SHEET */}
      {isMobile ? (
        <MobileBottomSheet
          open={detailDrawerOpen && !!currentSelectedDayCell}
          onClose={() => setDetailDrawerOpen(false)}
          title={
            currentSelectedDayCell?.isToday
              ? `Hôm nay • ${formatVnDate(currentSelectedDayCell.date)}`
              : currentSelectedDayCell
              ? formatVnDate(currentSelectedDayCell.date)
              : 'Chi tiết ngày'
          }
          subtitle={
            currentSelectedDayCell
              ? `${currentSelectedDayCell.transactionCount} giao dịch phát sinh`
              : undefined
          }
        >
          {currentSelectedDayCell && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
              {dayAmounts}

              {/* Quick Action Buttons: + Thu, + Chi */}
              <Box
                sx={{
                  p: 0.6,
                  borderRadius: '8px',
                  bgcolor: isDark ? 'rgba(255, 255, 255, 0.03)' : '#F8FAFC',
                  border: '1px solid',
                  borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#E6E8ED',
                  display: 'flex',
                  gap: 1
                }}
              >
                <Button
                  onClick={() => {
                    if (onAddTransaction) {
                      onAddTransaction(currentSelectedDayCell.date, 'income');
                    }
                  }}
                  sx={{
                    flex: 1,
                    borderRadius: '8px',
                    textTransform: 'none',
                    fontWeight: 600,
                    fontSize: '0.85rem',
                    height: 40,
                    border: '1px solid',
                    borderColor: isDark ? 'rgba(16, 185, 129, 0.3)' : 'rgba(22, 163, 74, 0.25)',
                    color: isDark ? '#34D399' : '#15803D',
                    bgcolor: isDark ? 'rgba(16, 185, 129, 0.12)' : 'rgba(22, 163, 74, 0.08)',
                    transition: 'all 0.15s ease',
                    '&:hover': {
                      borderColor: isDark ? '#34D399' : '#15803D',
                      bgcolor: isDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(22, 163, 74, 0.15)'
                    }
                  }}
                >
                  <><ArrowDownLeft size={16} aria-hidden="true" /> Thu nhập</>
                </Button>
                <Button
                  onClick={() => {
                    if (onAddTransaction) {
                      onAddTransaction(currentSelectedDayCell.date, 'expense');
                    }
                  }}
                  sx={{
                    flex: 1,
                    borderRadius: '8px',
                    textTransform: 'none',
                    fontWeight: 600,
                    fontSize: '0.85rem',
                    height: 40,
                    border: '1px solid',
                    borderColor: isDark ? 'rgba(239, 68, 68, 0.3)' : 'rgba(239, 68, 68, 0.25)',
                    color: isDark ? '#F87171' : '#B91C1C',
                    bgcolor: isDark ? 'rgba(239, 68, 68, 0.12)' : 'rgba(239, 68, 68, 0.08)',
                    transition: 'all 0.15s ease',
                    '&:hover': {
                      borderColor: isDark ? '#F87171' : '#B91C1C',
                      bgcolor: isDark ? 'rgba(239, 68, 68, 0.2)' : 'rgba(239, 68, 68, 0.15)'
                    }
                  }}
                >
                  <><ArrowUpRight size={16} aria-hidden="true" /> Chi tiêu</>
                </Button>
              </Box>

              {/* Recurring Schedule / Bills Section */}
              {currentSelectedDayCell.recurringBills && currentSelectedDayCell.recurringBills.length > 0 && (
                <Box
                  sx={{
                    p: 1.5,
                    borderRadius: '8px',
                    bgcolor: isDark ? 'rgba(139, 92, 246, 0.1)' : 'rgba(124, 58, 237, 0.05)',
                    border: '1px solid',
                    borderColor: isDark ? 'rgba(167, 139, 250, 0.3)' : 'rgba(124, 58, 237, 0.2)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 1
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <CalendarClock size={16} color={isDark ? '#C4B5FD' : '#6D28D9'} />
                    <Typography variant="subtitle2" sx={{ fontWeight: 600, color: isDark ? '#C4B5FD' : '#6D28D9', fontSize: '0.84rem' }}>
                      Lịch biểu & Định kỳ đến hạn ({currentSelectedDayCell.recurringBills.length} khoản)
                    </Typography>
                  </Box>
                  {currentSelectedDayCell.recurringBills.map(r => (
                    <Box
                      key={r.id}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        p: 1,
                        borderRadius: '8px',
                        bgcolor: isDark ? 'rgba(255, 255, 255, 0.03)' : '#FFFFFF',
                        border: '1px solid',
                        borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : '#E2E8F0'
                      }}
                    >
                      <Box sx={{ minWidth: 0, flex: 1, pr: 1 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.84rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {r.name}
                        </Typography>
                        <Typography component="div" className="finance-amount-value finance-amount" data-money-tone={r.type} sx={{ mt: 0.5, fontSize: '0.78rem' }}>
                          <PrivateAmount>{`${r.type === 'income' ? '+' : '−'}${money(r.amount)}`}</PrivateAmount>
                        </Typography>
                      </Box>
                      <Button
                        size="small"
                        variant="contained"
                        color="secondary"
                        startIcon={<Play size={11} />}
                        onClick={e => {
                          e.stopPropagation();
                          void recordRecurring(r);
                        }}
                        sx={{
                          borderRadius: '7px',
                          textTransform: 'none',
                          fontWeight: 600,
                          fontSize: '0.74rem',
                          py: 0.3,
                          px: 1,
                          flexShrink: 0
                        }}
                      >
                        {r.nextDate <= todayKey() ? 'Ghi nhận' : 'Thêm giao dịch chờ'}
                      </Button>
                    </Box>
                  ))}
                </Box>
              )}

              <Divider sx={{ my: 0.5 }} />

              {dayTransactions}
            </Box>
          )}
        </MobileBottomSheet>
      ) : (
        <Drawer
          anchor="right"
          open={detailDrawerOpen && !!currentSelectedDayCell}
          onClose={() => setDetailDrawerOpen(false)}
          slotProps={{
            paper: {
              sx: {
                width: { xs: '100%', sm: 440, md: 480 },
                maxHeight: '100vh',
                p: 3,
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
                bgcolor: isDark ? '#161B22' : '#FFFFFF',
                backgroundImage: 'none'
              }
            }
          }}
        >
          {currentSelectedDayCell && (
            <>
              {/* Drawer Header */}
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    {formatVnDate(currentSelectedDayCell.date)}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500 }}>
                    {currentSelectedDayCell.transactionCount} giao dịch phát sinh
                  </Typography>
                </Box>
                <IconButton onClick={() => setDetailDrawerOpen(false)} size="small">
                  ✕
                </IconButton>
              </Box>

              {dayAmounts}

              {/* Quick Action Buttons: + Thu, + Chi */}
              <Box
                sx={{
                  p: 0.6,
                  borderRadius: '8px',
                  bgcolor: isDark ? 'rgba(255, 255, 255, 0.03)' : '#F8FAFC',
                  border: '1px solid',
                  borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#E2E8F0',
                  display: 'flex',
                  gap: 1
                }}
              >
                <Button
                  onClick={() => {
                    if (onAddTransaction) {
                      onAddTransaction(currentSelectedDayCell.date, 'income');
                    }
                  }}
                  sx={{
                    flex: 1,
                    borderRadius: '8px',
                    textTransform: 'none',
                    fontWeight: 600,
                    fontSize: '0.85rem',
                    height: 40,
                    border: '1px solid',
                    borderColor: isDark ? 'rgba(16, 185, 129, 0.3)' : 'rgba(22, 163, 74, 0.25)',
                    color: isDark ? '#34D399' : '#15803D',
                    bgcolor: isDark ? 'rgba(16, 185, 129, 0.12)' : 'rgba(22, 163, 74, 0.08)',
                    transition: 'all 0.15s ease',
                    '&:hover': {
                      borderColor: isDark ? '#34D399' : '#15803D',
                      bgcolor: isDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(22, 163, 74, 0.15)'
                    }
                  }}
                >
                  <><ArrowDownLeft size={16} aria-hidden="true" /> Thu nhập</>
                </Button>
                <Button
                  onClick={() => {
                    if (onAddTransaction) {
                      onAddTransaction(currentSelectedDayCell.date, 'expense');
                    }
                  }}
                  sx={{
                    flex: 1,
                    borderRadius: '8px',
                    textTransform: 'none',
                    fontWeight: 600,
                    fontSize: '0.85rem',
                    height: 40,
                    border: '1px solid',
                    borderColor: isDark ? 'rgba(239, 68, 68, 0.3)' : 'rgba(239, 68, 68, 0.25)',
                    color: isDark ? '#F87171' : '#B91C1C',
                    bgcolor: isDark ? 'rgba(239, 68, 68, 0.12)' : 'rgba(239, 68, 68, 0.08)',
                    transition: 'all 0.15s ease',
                    '&:hover': {
                      borderColor: isDark ? '#F87171' : '#B91C1C',
                      bgcolor: isDark ? 'rgba(239, 68, 68, 0.2)' : 'rgba(239, 68, 68, 0.15)'
                    }
                  }}
                >
                  <><ArrowUpRight size={16} aria-hidden="true" /> Chi tiêu</>
                </Button>
              </Box>

              {/* Recurring Schedule / Bills Section */}
              {currentSelectedDayCell.recurringBills && currentSelectedDayCell.recurringBills.length > 0 && (
                <Box
                  sx={{
                    p: 1.5,
                    borderRadius: '8px',
                    bgcolor: isDark ? 'rgba(139, 92, 246, 0.1)' : 'rgba(124, 58, 237, 0.05)',
                    border: '1px solid',
                    borderColor: isDark ? 'rgba(167, 139, 250, 0.3)' : 'rgba(124, 58, 237, 0.2)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 1
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <CalendarClock size={16} color={isDark ? '#C4B5FD' : '#6D28D9'} />
                    <Typography variant="subtitle2" sx={{ fontWeight: 600, color: isDark ? '#C4B5FD' : '#6D28D9', fontSize: '0.84rem' }}>
                      Lịch biểu & Định kỳ đến hạn ({currentSelectedDayCell.recurringBills.length} khoản)
                    </Typography>
                  </Box>
                  {currentSelectedDayCell.recurringBills.map(r => (
                    <Box
                      key={r.id}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        p: 1,
                        borderRadius: '8px',
                        bgcolor: isDark ? 'rgba(255, 255, 255, 0.03)' : '#FFFFFF',
                        border: '1px solid',
                        borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : '#E2E8F0'
                      }}
                    >
                      <Box sx={{ minWidth: 0, flex: 1, pr: 1 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.84rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {r.name}
                        </Typography>
                        <Typography component="div" className="finance-amount-value finance-amount" data-money-tone={r.type} sx={{ mt: 0.5, fontSize: '0.78rem' }}>
                          <PrivateAmount>{`${r.type === 'income' ? '+' : '−'}${money(r.amount)}`}</PrivateAmount>
                        </Typography>
                      </Box>
                      <Button
                        size="small"
                        variant="contained"
                        color="secondary"
                        startIcon={<Play size={11} />}
                        onClick={e => {
                          e.stopPropagation();
                          void recordRecurring(r);
                        }}
                        sx={{
                          borderRadius: '7px',
                          textTransform: 'none',
                          fontWeight: 600,
                          fontSize: '0.74rem',
                          py: 0.3,
                          px: 1,
                          flexShrink: 0
                        }}
                      >
                        {r.nextDate <= todayKey() ? 'Ghi nhận' : 'Thêm giao dịch chờ'}
                      </Button>
                    </Box>
                  ))}
                </Box>
              )}

              <Divider sx={{ my: 0.5 }} />

              {dayTransactions}
            </>
          )}
        </Drawer>
      )}
    </Box>
  );
}
