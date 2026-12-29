import { MuiMonthPicker } from '../../components/mui/MuiInputs';
import { ResponsiveFilterPanel } from '../../components/ui/ResponsiveFilterPanel';
import { useState, useMemo, useEffect } from 'react';
import { PrivateAmount } from '../../components/common/PrivateAmount';
import type { MouseEvent } from 'react';
import {
  Box,
  Typography,
  Paper,
  Button,
  IconButton,
  Chip,
  Tooltip,
  Select,
  MenuItem,
  FormControl,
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
  onViewTransaction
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
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11, display: 'block' }}>
                Tổng thu
              </Typography>
              <Typography
                variant="subtitle2"
                sx={{
                  fontWeight: 600,
                  color: isDark ? '#34D399' : 'var(--accent-income)',
                  fontSize: '0.88rem',
                  fontVariantNumeric: 'tabular-nums',
                  whiteSpace: 'nowrap'
                }}
              >
                +{<PrivateAmount>{money(calendarSummary.totalMonthIncome)}</PrivateAmount>}
              </Typography>
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11, display: 'block' }}>
                Tổng chi
              </Typography>
              <Typography
                variant="subtitle2"
                sx={{
                  fontWeight: 600,
                  color: isDark ? '#F87171' : '#B91C1C',
                  fontSize: '0.88rem',
                  fontVariantNumeric: 'tabular-nums',
                  whiteSpace: 'nowrap'
                }}
              >
                -{<PrivateAmount>{money(calendarSummary.totalMonthExpense)}</PrivateAmount>}
              </Typography>
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11, display: 'block' }}>
                Chênh lệch
              </Typography>
              <Typography
                variant="subtitle2"
                sx={{
                  fontWeight: 600,
                  color: calendarSummary.netCashflow >= 0
                    ? (isDark ? '#34D399' : 'var(--accent-income)')
                    : (isDark ? '#F87171' : '#B91C1C'),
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
            <Box
              sx={{
                p: 1.5,
                borderRadius: '8px',
                bgcolor: isDark ? 'rgba(16, 185, 129, 0.1)' : 'rgba(22, 163, 74, 0.06)',
                border: '1px solid',
                borderColor: isDark ? 'rgba(52, 211, 153, 0.3)' : 'rgba(22, 163, 74, 0.2)'
              }}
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
                  color: isDark ? '#34D399' : 'var(--accent-income)',
                  fontSize: { xs: '1rem', sm: '1.18rem' },
                  fontVariantNumeric: 'tabular-nums'
                }}
              >
                +{<PrivateAmount>{money(calendarSummary.totalMonthIncome)}</PrivateAmount>}
              </Typography>
            </Box>

            {/* Total Expense */}
            <Box
              sx={{
                p: 1.5,
                borderRadius: '8px',
                bgcolor: isDark ? 'rgba(239, 68, 68, 0.1)' : 'rgba(229, 72, 77, 0.06)',
                border: '1px solid',
                borderColor: isDark ? 'rgba(248, 113, 113, 0.3)' : 'rgba(229, 72, 77, 0.2)'
              }}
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
                  color: isDark ? '#F87171' : '#B91C1C',
                  fontSize: { xs: '1rem', sm: '1.18rem' },
                  fontVariantNumeric: 'tabular-nums'
                }}
              >
                -{<PrivateAmount>{money(calendarSummary.totalMonthExpense)}</PrivateAmount>}
              </Typography>
            </Box>

            {/* Net Cashflow */}
            <Box
              sx={{
                p: 1.5,
                borderRadius: '8px',
                bgcolor: isDark
                  ? calendarSummary.netCashflow >= 0
                    ? 'rgba(52, 211, 153, 0.08)'
                    : 'rgba(239, 68, 68, 0.08)'
                  : calendarSummary.netCashflow >= 0
                  ? 'rgba(22, 163, 74, 0.06)'
                  : 'rgba(229, 72, 77, 0.06)',
                border: '1px solid',
                borderColor:
                  calendarSummary.netCashflow >= 0
                    ? isDark ? 'rgba(52, 211, 153, 0.3)' : 'rgba(22, 163, 74, 0.25)'
                    : isDark ? 'rgba(248, 113, 113, 0.3)' : 'rgba(229, 72, 77, 0.25)'
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5 }}>
                <Scale
                  size={16}
                  color={calendarSummary.netCashflow >= 0 ? (isDark ? '#34D399' : 'var(--accent-income)') : (isDark ? '#F87171' : 'var(--accent-expense)')}
                />
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                  Chênh lệch thu chi
                </Typography>
              </Box>
              <Typography
                variant="subtitle1"
                sx={{
                  fontWeight: 600,
                  color: calendarSummary.netCashflow >= 0 ? (isDark ? '#34D399' : 'var(--accent-income)') : (isDark ? '#F87171' : 'var(--accent-expense)'),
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
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 1.5
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: 'text.secondary' }}>
          <Filter size={16} />
          <Typography variant="caption" sx={{ fontWeight: 600, textTransform: 'uppercase' }}>
            Bộ lọc:
          </Typography>
        </Box>

        <MuiMonthPicker label="Tháng hiển thị" value={format(currentDate, 'yyyy-MM')} onChange={value => { if (value) setCurrentDate(new Date(`${value}-01T00:00:00`)); }} />

        {/* Type Filter Buttons */}
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          {(['all', 'income', 'expense'] as const).map(f => (
            <Chip
              key={f}
              label={f === 'all' ? 'Tất cả' : f === 'income' ? 'Chỉ Thu' : 'Chỉ Chi'}
              size="small"
              onClick={() => setTypeFilter(f)}
              sx={{
                fontWeight: 600,
                fontSize: '0.75rem',
                cursor: 'pointer',
                bgcolor:
                  typeFilter === f
                    ? f === 'income'
                      ? 'rgba(16, 185, 129, 0.15)'
                      : f === 'expense'
                      ? 'rgba(244, 63, 94, 0.15)'
                      : 'var(--brand-primary, #355E52)'
                    : 'transparent',
                color:
                  typeFilter === f
                    ? f === 'income'
                      ? 'var(--accent-income)'
                      : f === 'expense'
                      ? '#f43f5e'
                      : '#FFFFFF'
                    : 'text.secondary',
                border: '1px solid',
                borderColor:
                  typeFilter === f
                    ? f === 'income'
                      ? 'var(--accent-income)'
                      : f === 'expense'
                      ? '#f43f5e'
                      : 'var(--brand-primary, #355E52)'
                    : isDark
                    ? 'rgba(255, 255, 255, 0.1)'
                    : '#CBD5E1'
              }}
            />
          ))}
        </Box>

        {/* Account Filter */}
        <FormControl size="small" sx={{ minWidth: 140 }}>
          <Select
            inputProps={{ 'aria-label': 'Lọc lịch theo tài khoản hoặc ví' }}
            value={accountFilter}
            onChange={e => setAccountFilter(e.target.value)}
            displayEmpty
            sx={{
              height: 32,
              fontSize: '0.8rem',
              borderRadius: '8px',
              bgcolor: isDark ? 'rgba(255, 255, 255, 0.05)' : '#FFFFFF'
            }}
          >
            <MenuItem value="all">Tất cả tài khoản / ví</MenuItem>
            {accounts.map(acc => (
              <MenuItem key={acc.id} value={acc.id}>
                {acc.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        {/* Category Filter */}
        <FormControl size="small" sx={{ minWidth: 140 }}>
          <Select
            inputProps={{ 'aria-label': 'Lọc lịch theo danh mục' }}
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            displayEmpty
            sx={{
              height: 32,
              fontSize: '0.8rem',
              borderRadius: '8px',
              bgcolor: isDark ? 'rgba(255, 255, 255, 0.05)' : '#FFFFFF'
            }}
          >
            <MenuItem value="all">Tất cả danh mục</MenuItem>
            {categories.map(cat => (
              <MenuItem key={cat.id} value={cat.id}>
                {cat.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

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
              ml: { xs: 0, sm: 'auto' },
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
            gridTemplateColumns: 'repeat(7, 1fr)',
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
            gridTemplateColumns: 'repeat(7, 1fr)',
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
            const isSelected = selectedDay?.date === cell.date;
            const isSurplus = cell.netDifference > 0;
            const isDeficit = cell.netDifference < 0;
            const isEqual = hasTransactions && cell.netDifference === 0;
            const hasRecurring = Boolean(cell.recurringBills && cell.recurringBills.length > 0);

            // Translucent colors: "Xanh trong nếu thu nhập, đỏ trong nếu âm"
            let cellBg = cell.isCurrentMonth
              ? (isDark ? '#161B22' : '#FFFFFF')
              : (isDark ? '#0D1117' : '#F8FAFC');
            let cellBorder = `1px solid ${isDark ? 'rgba(255, 255, 255, 0.06)' : '#E2E8F0'}`;
            let cellShadow = 'none';

            if (isSelected) {
              cellBg = isDark ? 'rgba(32, 65, 246, 0.2)' : 'rgba(32, 65, 246, 0.08)';
              cellBorder = '2px solid var(--brand-primary, #2041F6)';
              cellShadow = '0 0 0 1px var(--brand-primary, #2041F6)';
            } else if (cell.isCurrentMonth && hasTransactions) {
              if (isSurplus) {
                // Xanh trong (translucent green)
                cellBg = isDark ? 'rgba(16, 185, 129, 0.14)' : 'rgba(16, 185, 129, 0.08)';
                cellBorder = `1px solid ${isDark ? 'rgba(52, 211, 153, 0.35)' : 'rgba(16, 185, 129, 0.28)'}`;
              } else if (isDeficit) {
                // Đỏ trong (translucent red)
                cellBg = isDark ? 'rgba(239, 68, 68, 0.14)' : 'rgba(239, 68, 68, 0.08)';
                cellBorder = `1px solid ${isDark ? 'rgba(248, 113, 113, 0.35)' : 'rgba(239, 68, 68, 0.28)'}`;
              } else if (isEqual) {
                cellBg = isDark ? 'rgba(59, 130, 246, 0.12)' : 'rgba(59, 130, 246, 0.06)';
                cellBorder = `1px solid ${isDark ? 'rgba(96, 165, 250, 0.3)' : 'rgba(59, 130, 246, 0.25)'}`;
              }
            }

            return (
              <Tooltip
                key={cell.date}
                title={[
                  formatVnDate(cell.date),
                  hasTransactions ? `${cell.transactionCount} giao dịch` : 'Chưa có giao dịch',
                  hasPending && 'Có giao dịch chờ xử lý',
                  hasRecurring && 'Có lịch định kỳ',
                  hasIncome && (balanceVisible ? `Thu: +${money(cell.totalIncome)}` : 'Thu: ••••••'),
                  hasExpense && (balanceVisible ? `Chi: -${money(cell.totalExpense)}` : 'Chi: ••••••')
                ].filter(Boolean).join(' · ')}
                arrow
                enterDelay={350}
              >
                <Box
                  role="button"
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
                    border: cellBorder,
                    boxShadow: cellShadow,
                    transition: 'all 0.16s ease',
                    opacity: 1,
                    '&:hover': {
                      bgcolor: isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(32, 65, 246, 0.04)',
                      boxShadow: '0 2px 10px rgba(0, 0, 0, 0.08)',
                      zIndex: 2,
                      transform: 'translateY(-1px)'
                    }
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
                          fontSize: { xs: '0.6rem', sm: '0.67rem' },
                          fontWeight: 600,
                          fontVariantNumeric: 'tabular-nums',
                          color: isSurplus
                            ? (isDark ? '#34D399' : 'var(--accent-income)')
                            : isDeficit
                            ? (isDark ? '#F87171' : '#B91C1C')
                            : 'text.secondary',
                          lineHeight: 1,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }}
                      >
                        {isSurplus
                          ? formatCompactCalendarMoney(cell.netDifference, 'income')
                          : isDeficit
                          ? formatCompactCalendarMoney(cell.netDifference, 'expense')
                          : hasPending && !hasIncome && !hasExpense ? 'Chờ' : '0₫'}
                      </Typography>

                      {/* Desktop hover quick add */}
                      {!isMobile && (
                        <Box
                          onClick={e => handleQuickAddForDay(cell, e, isSurplus ? 'income' : 'expense')}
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
              {/* Daily Net Summary */}
              <Box
                sx={{
                  p: 1.5,
                  borderRadius: '8px',
                  bgcolor: isDark ? 'rgba(255, 255, 255, 0.03)' : '#F8FAFC',
                  border: '1px solid',
                  borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#E6E8ED',
                  display: 'grid',
                  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(3, minmax(0, 1fr))' },
                  gap: 1,
                  textAlign: 'center'
                }}
              >
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11, display: 'block' }}>
                    Tổng thu
                  </Typography>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, color: isDark ? '#34D399' : '#047857', fontSize: '0.88rem', fontVariantNumeric: 'tabular-nums' }}>
                    +{<PrivateAmount>{money(currentSelectedDayCell.totalIncome)}</PrivateAmount>}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11, display: 'block' }}>
                    Tổng chi
                  </Typography>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, color: isDark ? '#F87171' : '#B91C1C', fontSize: '0.88rem', fontVariantNumeric: 'tabular-nums' }}>
                    -{<PrivateAmount>{money(currentSelectedDayCell.totalExpense)}</PrivateAmount>}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11, display: 'block' }}>
                    Chênh lệch
                  </Typography>
                  <Typography
                    variant="subtitle2"
                    sx={{
                      fontWeight: 600,
                      color: currentSelectedDayCell.netDifference >= 0
                        ? (isDark ? '#34D399' : '#047857')
                        : (isDark ? '#F87171' : '#B91C1C'),
                      fontSize: '0.88rem',
                      fontVariantNumeric: 'tabular-nums'
                    }}
                  >
                    {currentSelectedDayCell.netDifference >= 0 ? '+' : ''}
                    {<PrivateAmount>{money(currentSelectedDayCell.netDifference)}</PrivateAmount>}
                  </Typography>
                </Box>
              </Box>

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
                        <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.74rem' }}>
                          {r.type === 'income' ? 'Khoản thu' : 'Khoản chi'} · {<PrivateAmount>{money(r.amount)}</PrivateAmount>}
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

              {/* Transaction List of the Day */}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {currentSelectedDayCell.transactions.length === 0 ? (
                  <Box sx={{ textAlign: 'center', py: 3, color: 'text.secondary' }}>
                    <CalendarIcon size={32} style={{ margin: '0 auto 8px', opacity: 0.3 }} />
                    <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.9rem' }}>
                      Chưa có giao dịch trong ngày này
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.78rem' }}>
                      Nhấn nút Chi tiêu hoặc Thu nhập phía trên để ghi nhận ngay
                    </Typography>
                  </Box>
                ) : (
                  currentSelectedDayCell.transactions.map(tx => {
                    const cat = categories.find(c => c.id === tx.categoryId);
                    const acc = accounts.find(a => a.id === tx.accountId);
                    const isInc = tx.type === 'income';
                    const isExp = tx.type === 'expense';

                    return (
                      <Paper
                        key={tx.id}
                        elevation={0}
                        onClick={() => onViewTransaction && onViewTransaction(tx)}
                        sx={{
                          p: 1.5,
                          borderRadius: '8px',
                          border: '1px solid',
                          borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#E6E8ED',
                          bgcolor: isDark ? 'rgba(255, 255, 255, 0.02)' : '#FFFFFF',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 1.25,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          '&:hover': {
                            borderColor: 'var(--brand-primary, #2041F6)',
                            bgcolor: isDark ? 'rgba(255, 255, 255, 0.05)' : '#F8FAFC'
                          },
                          '&:active': {
                            transform: 'scale(0.99)'
                          }
                        }}
                      >
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0, flex: 1 }}>
                          <CategoryAvatarBadge
                            categoryId={cat?.id}
                            categoryName={cat?.name || tx.name}
                            txType={tx.type}
                          />
                          <Box sx={{ minWidth: 0, flex: 1 }}>
                            <Typography
                              variant="body2"
                              sx={{
                                fontWeight: 600,
                                fontSize: '0.88rem',
                                color: 'text.primary',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis'
                              }}
                            >
                              {tx.name}
                            </Typography>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
                              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>
                                {cat?.name || 'Chung'}
                              </Typography>
                              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>
                                •
                              </Typography>
                              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem' }}>
                                {acc?.name || 'Tài khoản'}
                              </Typography>
                              {tx.status === 'pending' && <Chip size="small" label="Chờ xử lý" variant="outlined" />}
                            </Box>
                            {tx.note && (
                              <Typography
                                variant="caption"
                                sx={{
                                  color: 'text.secondary',
                                  display: 'block',
                                  fontStyle: 'italic',
                                  fontSize: '0.72rem',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis'
                                }}
                              >
                                "{tx.note}"
                              </Typography>
                            )}
                          </Box>
                        </Box>

                        {/* Right Amount & Actions */}
                        <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
                          <Typography
                            variant="subtitle2"
                            sx={{
                              fontWeight: 600,
                              fontSize: '0.92rem',
                              fontVariantNumeric: 'tabular-nums',
                              color: isInc
                                ? (isDark ? '#34D399' : '#047857')
                                : isExp
                                ? (isDark ? '#F87171' : '#B91C1C')
                                : (isDark ? '#38BDF8' : '#0284C7'),
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {isInc ? '+' : isExp ? '-' : ''}
                            {<PrivateAmount>{money(tx.amount)}</PrivateAmount>}
                          </Typography>

                          {/* Action buttons */}
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 0.5, mt: 0.25 }}>
                            {onViewTransaction && (
                              <IconButton
                                size="small"
                                onClick={e => {
                                  e.stopPropagation();
                                  onViewTransaction(tx);
                                }}
                                sx={{ p: 0.5, color: '#3B82F6' }}
                                title="Xem chi tiết"
                              >
                                <Eye size={15} />
                              </IconButton>
                            )}
                            {onEditTransaction && (
                              <IconButton
                                size="small"
                                onClick={e => {
                                  e.stopPropagation();
                                  onEditTransaction(tx);
                                }}
                                sx={{ p: 0.5, color: 'text.secondary' }}
                                title="Sửa"
                              >
                                <Pencil size={15} />
                              </IconButton>
                            )}
                            {onDeleteTransaction && (
                              <IconButton
                                size="small"
                                onClick={e => {
                                  e.stopPropagation();
                                  onDeleteTransaction(tx);
                                }}
                                sx={{ p: 0.5, color: '#E5484D' }}
                                title="Xóa"
                              >
                                <Trash2 size={15} />
                              </IconButton>
                            )}
                          </Box>
                        </Box>
                      </Paper>
                    );
                  })
                )}
              </Box>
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

              {/* Daily Net Summary */}
              <Box
                sx={{
                  p: 2,
                  borderRadius: '8px',
                  bgcolor: isDark ? 'rgba(255, 255, 255, 0.03)' : '#F8FAFC',
                  border: '1px solid',
                  borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#E2E8F0',
                  display: 'grid',
                  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(3, minmax(0, 1fr))' },
                  gap: 1,
                  textAlign: 'center'
                }}
              >
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                    Tổng thu
                  </Typography>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, color: isDark ? '#34D399' : '#047857', fontVariantNumeric: 'tabular-nums' }}>
                    +{<PrivateAmount>{money(currentSelectedDayCell.totalIncome)}</PrivateAmount>}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                    Tổng chi
                  </Typography>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, color: isDark ? '#F87171' : '#B91C1C', fontVariantNumeric: 'tabular-nums' }}>
                    -{<PrivateAmount>{money(currentSelectedDayCell.totalExpense)}</PrivateAmount>}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                    Chênh lệch
                  </Typography>
                  <Typography
                    variant="subtitle2"
                    sx={{
                      fontWeight: 600,
                      color: currentSelectedDayCell.netDifference >= 0
                        ? (isDark ? '#34D399' : '#047857')
                        : (isDark ? '#F87171' : '#B91C1C'),
                      fontVariantNumeric: 'tabular-nums'
                    }}
                  >
                    {currentSelectedDayCell.netDifference >= 0 ? '+' : ''}
                    {<PrivateAmount>{money(currentSelectedDayCell.netDifference)}</PrivateAmount>}
                  </Typography>
                </Box>
              </Box>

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
                        <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.74rem' }}>
                          {r.type === 'income' ? 'Khoản thu' : 'Khoản chi'} · {<PrivateAmount>{money(r.amount)}</PrivateAmount>}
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

              {/* Transaction List of the Day */}
              <Box sx={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                {currentSelectedDayCell.transactions.length === 0 ? (
                  <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                    <CalendarIcon size={36} style={{ margin: '0 auto 8px', opacity: 0.3 }} />
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      Chưa có giao dịch trong ngày này
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.78rem' }}>
                      Nhấn nút Chi tiêu hoặc Thu nhập phía trên để ghi nhận ngay
                    </Typography>
                  </Box>
                ) : (
                  currentSelectedDayCell.transactions.map(tx => {
                    const cat = categories.find(c => c.id === tx.categoryId);
                    const acc = accounts.find(a => a.id === tx.accountId);
                    const isInc = tx.type === 'income';
                    const isExp = tx.type === 'expense';

                    return (
                      <Paper
                        key={tx.id}
                        elevation={0}
                        onClick={() => onViewTransaction && onViewTransaction(tx)}
                        sx={{
                          p: 1.5,
                          borderRadius: '8px',
                          border: '1px solid',
                          borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#E2E8F0',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 1.5,
                          cursor: 'pointer',
                          '&:hover': {
                            bgcolor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#F8FAFC'
                          }
                        }}
                      >
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0, flex: 1 }}>
                          <CategoryAvatarBadge
                            categoryId={cat?.id}
                            categoryName={cat?.name || tx.name}
                            txType={tx.type}
                          />
                          <Box sx={{ minWidth: 0, flex: 1 }}>
                            <Typography
                              variant="body2"
                              sx={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                            >
                              {tx.name}
                            </Typography>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                {cat?.name || 'Chung'}
                              </Typography>
                              <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                                •
                              </Typography>
                              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                                {acc?.name || 'Tài khoản'}
                              </Typography>
                              {tx.status === 'pending' && <Chip size="small" label="Chờ xử lý" variant="outlined" />}
                            </Box>
                            {tx.note && (
                              <Typography
                                variant="caption"
                                sx={{
                                  color: 'text.secondary',
                                  display: 'block',
                                  fontStyle: 'italic',
                                  fontSize: '0.72rem'
                                }}
                              >
                                "{tx.note}"
                              </Typography>
                            )}
                          </Box>
                        </Box>

                        {/* Right Amount & Actions */}
                        <Box sx={{ textAlign: 'right' }}>
                          <Typography
                            variant="subtitle2"
                            sx={{
                              fontWeight: 600,
                              color: isInc
                                ? (isDark ? '#34D399' : '#047857')
                                : isExp
                                ? (isDark ? '#F87171' : '#B91C1C')
                                : (isDark ? '#38BDF8' : '#0284C7'),
                              whiteSpace: 'nowrap',
                              fontVariantNumeric: 'tabular-nums'
                            }}
                          >
                            {isInc ? '+' : isExp ? '-' : ''}
                            {<PrivateAmount>{money(tx.amount)}</PrivateAmount>}
                          </Typography>

                          {/* Action buttons */}
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 0.25, mt: 0.5 }}>
                            {onViewTransaction && (
                              <IconButton
                                size="small"
                                onClick={e => {
                                  e.stopPropagation();
                                  onViewTransaction(tx);
                                }}
                                sx={{ p: 0.25, color: '#3B82F6' }}
                                title="Xem chi tiết"
                              >
                                <Eye size={14} />
                              </IconButton>
                            )}
                            {onEditTransaction && (
                              <IconButton
                                size="small"
                                onClick={e => {
                                  e.stopPropagation();
                                  onEditTransaction(tx);
                                }}
                                sx={{ p: 0.25, color: 'text.secondary' }}
                                title="Sửa"
                              >
                                <Pencil size={14} />
                              </IconButton>
                            )}
                            {onDeleteTransaction && (
                              <IconButton
                                size="small"
                                onClick={e => {
                                  e.stopPropagation();
                                  onDeleteTransaction(tx);
                                }}
                                sx={{ p: 0.25, color: '#E5484D' }}
                                title="Xóa"
                              >
                                <Trash2 size={14} />
                              </IconButton>
                            )}
                          </Box>
                        </Box>
                      </Paper>
                    );
                  })
                )}
              </Box>
            </>
          )}
        </Drawer>
      )}
    </Box>
  );
}
