import { moneyCardStyle, type MoneyMetric } from './common/MoneyMetrics';
import { ResponsiveTabs } from './ui/ResponsiveTabs';
import { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRightLeft,
  WalletCards,
  NotebookPen,
  CalendarRange,
  ChartColumnIncreasing,
  Goal,
  Landmark,
  SlidersHorizontal,
  FolderClock,
  Tags,
  CircleFadingPlus,
  ChartNoAxesCombined,
  Settings,
  Sun,
  Moon,
  Bell,
  Menu,
  X,
  Plus,
  Search,
  Eye,
  EyeOff,
  Crown,
  Flame,
  CheckCircle,
  TrendingUp,
  Bot,
  Cloud,
  Server,
  Star,
  LogOut,
  CheckCheck,
  Trash2,
  BellOff,
  AlertTriangle,
  Calendar,
  Sparkles,
  Users,
  ReceiptText,
  Layers3,
  PanelsTopLeft,
} from 'lucide-react';
import { BankNotificationMonitor } from './family/BankNotificationSuggestions';
import {
  Button,
  Chip,
  Tooltip,
  Box,
  IconButton,
  InputBase,
  Typography,
  Menu as MuiMenu,
  MenuItem,
  Avatar,
  Divider,
  Badge,
  Popover,
  Tab
} from '@mui/material';
import { useFinance } from '../store';
import {
  isProUser,
  isGoldUser,
  isTrialActive,
  getTrialDaysRemaining,
  GOLD_COLOR_TOKENS
} from '../lib/subscription';
import { updateStreak, autoExecuteRecurring } from '../lib/habit';
import { todayKey, uid, formatVnDate } from '../lib/finance';
import { PricingDialog } from './PricingDialog';
import { SmartQuickEntryModal } from './SmartQuickEntry';
import { TierBadgeIcon } from './subscription/TierBadgeIcon';
import { AiAssistantDrawer } from './AiAssistantDrawer';
import { CloudSyncModal } from './CloudSyncModal';
import { SyncStatusBadge } from './offline/SyncStatusBadge';
import { SwipeToRefresh } from './ui/SwipeToRefresh';
import { networkManager } from '../lib/offline/networkStatus';
import { readFavorites } from '../lib/navigationFavorites';
import { navigateToAuth } from '../lib/domainRouting';
import { LogoutConfirmDialog } from './common/LogoutConfirmDialog';

export interface NavItemConfig {
  url: string;
  label: string;
  icon: any;
  isPro?: boolean;
  subItems?: { url: string; label: string }[];
}

const navOverview: NavItemConfig[] = [
  { url: '/', label: 'Tổng quan', icon: PanelsTopLeft }
];

const navActivity: NavItemConfig[] = [
  { url: '/history', label: 'Lịch sử hoạt động', icon: FolderClock }
];

const navFinance: NavItemConfig[] = [
  { url: '/transactions', label: 'Giao dịch', icon: ArrowRightLeft },
  { url: '/recurring', label: 'Khoản cố định', icon: CalendarRange },
  { url: '/accounts', label: 'Tài khoản & Ví', icon: WalletCards },
  { url: '/family/funds', label: 'Quỹ chung', icon: Users },
  { url: '/family/bills', label: 'Chia bill', icon: ReceiptText },
  { url: '/income', label: 'Thu nhập · Hợp đồng & Lương', icon: NotebookPen },
  { url: '/budgets', label: 'Ngân sách', icon: ChartColumnIncreasing },
];

const navWealth: NavItemConfig[] = [
  { url: '/assets', label: 'Tài sản & Đầu tư', icon: TrendingUp, isPro: true },
  { url: '/savings', label: 'Mục tiêu tiết kiệm', icon: Goal },
  { url: '/debts', label: 'Vay & Nợ tài chính', icon: Landmark },
  { url: '/jars', label: 'Phân bổ 6 hũ', icon: Layers3 }
];

const navSystem: NavItemConfig[] = [
  { url: '/reports', label: 'Báo cáo & Phân tích', icon: ChartNoAxesCombined, isPro: true },
  { url: '/pricing', label: 'Bảng giá & Gói cước', icon: Crown },
  { url: '/settings', label: 'Cài đặt hệ thống', icon: SlidersHorizontal }
];

const navTones: Record<string, NonNullable<MoneyMetric['tone']>> = {
  '/': 'assets', '/transactions': 'cashflow', '/recurring': 'budget', '/accounts': 'assets',
  '/family/funds': 'savings', '/family/bills': 'expense', '/income': 'income', '/budgets': 'budget',
  '/assets': 'cashflow', '/savings': 'savings', '/debts': 'debt', '/jars': 'budget',
  '/reports': 'assets', '/pricing': 'budget', '/categories': 'cashflow'
};

const allNavItems: NavItemConfig[] = [
  ...navActivity,
  ...navOverview,
  ...navFinance,
  ...navWealth,
  ...navSystem,
  { url: '/categories', label: 'Danh mục thu chi', icon: Tags }
];

const nav = allNavItems.map(n => [n.url, n.label, n.icon] as const);

export function Layout() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [notiAnchorEl, setNotiAnchorEl] = useState<null | HTMLElement>(null);
  const [notificationTab, setNotificationTab] = useState<'actions' | 'all'>('actions');
  const notiOpen = Boolean(notiAnchorEl);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [cloudSyncOpen, setCloudSyncOpen] = useState(false);
  const {
    data,
    theme,
    setTheme,
    balanceVisible,
    setBalanceVisible,
    update,
    notify,
    pricingOpen,
    pricingFeature,
    openPricing,
    closePricing,
    logout,
    syncNow
  } = useFinance();
  const loc = useLocation();
  const navigate = useNavigate();
  const [userMenuAnchor, setUserMenuAnchor] = useState<null | HTMLElement>(null);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);

  const notifications = data?.notifications || [];
  const [pendingBankSuggestions, setPendingBankSuggestions] = useState<Array<{ id: string; title: string; date: string; read: false; isBankAction: true }>>([]);
  useEffect(() => {
    if (!data?.user.id) { setPendingBankSuggestions([]); return; }
    const refresh = () => {
      try {
        const items = JSON.parse(localStorage.getItem(`finora:bank-suggestions:${data.user.id}`) || '[]') as Array<{ id: string; fingerprint?: string; bankCode?: string; amount: number; timestamp: number; direction: 'IN' | 'OUT'; status: string }>;
        setPendingBankSuggestions(items.filter(item => item.status === 'pending').map(item => ({
          id: `bank-action:${item.id}`,
          title: `Cần xác nhận giao dịch ngân hàng · ${item.direction === 'OUT' ? 'Tiền ra' : 'Tiền vào'} ${Number(item.amount).toLocaleString('vi-VN')}₫ · ${item.bankCode && item.bankCode !== 'UNKNOWN' ? item.bankCode : 'Ngân hàng khác'}`,
          date: new Date(item.timestamp).toISOString().slice(0, 10),
          read: false as const,
          isBankAction: true as const
        })));
      } catch { setPendingBankSuggestions([]); }
    };
    refresh();
    window.addEventListener('finora-bank-suggestions-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('finora-bank-suggestions-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [data?.user.id]);
  const unreadNotiCount = notifications.filter(n => !n.read).length + pendingBankSuggestions.length;
  const allNotificationItems = [...pendingBankSuggestions, ...notifications];
  const actionNotificationItems = allNotificationItems.filter(n => 'isBankAction' in n || n.title.toLowerCase().includes('nhắc thanh toán'));
  const visibleNotificationItems = notificationTab === 'actions' ? actionNotificationItems : allNotificationItems;
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const recurringExecutionInFlight = useRef(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const justMigrated = localStorage.getItem('finora:just_migrated_guest');
      if (justMigrated === 'true') {
        localStorage.removeItem('finora:just_migrated_guest');
        notify({
          message: 'Đã bảo lưu và đồng bộ toàn bộ dữ liệu từ phiên Khách vào tài khoản mới của bạn!',
          severity: 'success'
        });
        void syncNow();
      }
    }
  }, [notify, syncNow]);

  useEffect(() => {
    if (!data) return;
    const checkDueItems = () => {
      if (document.visibilityState !== 'visible') return;
      const today = todayKey();
      const todayUtc = Date.parse(`${today}T00:00:00Z`);
      const existingIds = new Set((data.notifications || []).map(notification => notification.id));
      const remindedItems = new Set<string>();
      const dueNotifications = (data.recurring || []).flatMap(item => {
        if (!item.active || item.type !== 'expense' || (item.reminderDaysBefore ?? 3) === 0 || item.lastReminderDate === item.nextDate) return [];
        const daysUntilDue = Math.round((Date.parse(`${item.nextDate}T00:00:00Z`) - todayUtc) / 86400000);
        if (daysUntilDue > (item.reminderDaysBefore ?? 3)) return [];
        const id = `bill-reminder:${item.id}:${item.nextDate}`;
        if (existingIds.has(id)) return [];
        existingIds.add(id);
        remindedItems.add(item.id);
        const timing = daysUntilDue === 0 ? 'đến hạn hôm nay' : daysUntilDue < 0 ? `quá hạn ${Math.abs(daysUntilDue)} ngày` : `đến hạn sau ${daysUntilDue} ngày`;
        return [{ id, title: `Nhắc thanh toán: ${item.name} ${timing}`, date: today, read: false }];
      });
      if (dueNotifications.length) {
        void update(current => ({
          ...current,
          recurring: current.recurring.map(item => remindedItems.has(item.id) ? { ...item, lastReminderDate: item.nextDate } : item),
          notifications: [...dueNotifications, ...(current.notifications || [])].slice(0, 100)
        }));
      }
    };
    checkDueItems();
    window.addEventListener('focus', checkDueItems);
    document.addEventListener('visibilitychange', checkDueItems);
    return () => {
      window.removeEventListener('focus', checkDueItems);
      document.removeEventListener('visibilitychange', checkDueItems);
    };
  }, [data?.user.id, data?.recurring, data?.notifications, update]);

  const handleMarkAllNotisRead = () => {
    update(d => ({
      ...d,
      notifications: d.notifications.map(n => ({ ...n, read: true }))
    }));
  };

  const handleClearAllNotis = () => {
    update(d => ({
      ...d,
      notifications: []
    }));
    setNotiAnchorEl(null);
  };

  const handleToggleNotiRead = (id: string) => {
    update(d => ({
      ...d,
      notifications: d.notifications.map(n => n.id === id ? { ...n, read: true } : n)
    }));
  };

  const handleDeleteNoti = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    update(d => ({
      ...d,
      notifications: d.notifications.filter(n => n.id !== id)
    }));
  };

  const getNotiIconProps = (title: string) => {
    const lower = title.toLowerCase();
    if (lower.includes('chào mừng') || lower.includes('vip') || lower.includes('gold')) {
      return {
        icon: <Sparkles size={16} color="#D97706" />,
        style: { bgcolor: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245, 158, 11, 0.25)' }
      };
    }
    if (lower.includes('cảnh báo') || lower.includes('vượt') || lower.includes('ngân sách')) {
      return {
        icon: <AlertTriangle size={16} color="#EF4444" />,
        style: { bgcolor: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.25)' }
      };
    }
    if (lower.includes('hạn') || lower.includes('thuê') || lower.includes('nợ') || lower.includes('lịch')) {
      return {
        icon: <Calendar size={16} color="#3B82F6" />,
        style: { bgcolor: 'rgba(59, 130, 246, 0.12)', border: '1px solid rgba(59, 130, 246, 0.25)' }
      };
    }
    return {
      icon: <Bell size={16} color="#10B981" />,
      style: { bgcolor: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.25)' }
    };
  };

  const handleOpenLogout = () => {
    setUserMenuAnchor(null);
    setLogoutDialogOpen(true);
  };

  const handleConfirmLogout = async () => {
    await logout();
    navigateToAuth('login', navigate, { logout: 'true' });
  };

  const title = nav.find(n => n[0] === loc.pathname)?.[1] || (loc.pathname.startsWith('/family/funds/') ? 'Quỹ chung' : 'Finora');
  const isPro = data ? isProUser(data) : false;
  const isGold = data ? isGoldUser(data) : false;
  const trialActive = data ? isTrialActive(data.user) : false;
  const daysRemaining = data ? getTrialDaysRemaining(data.user) : 0;

  // Lock body and html root scroll when mobile sidebar drawer is open to prevent background bleed
  useEffect(() => {
    if (open) {
      const prevBodyOverflow = document.body.style.overflow;
      const prevHtmlOverflow = document.documentElement.style.overflow;
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevBodyOverflow;
        document.documentElement.style.overflow = prevHtmlOverflow;
      };
    }
  }, [open]);

  // Favorite / Pinned Menu Items in Sidebar
  const [favorites, setFavorites] = useState<string[]>(readFavorites);

  // Sync favorites when updated from Settings or other components
  useEffect(() => {
    const handleFavSync = () => setFavorites(readFavorites());
    window.addEventListener('finora-favorites-updated', handleFavSync);
    window.addEventListener('storage', handleFavSync);
    return () => {
      window.removeEventListener('finora-favorites-updated', handleFavSync);
      window.removeEventListener('storage', handleFavSync);
    };
  }, []);

  const toggleFavorite = (e: React.MouseEvent, url: string) => {
    e.preventDefault();
    e.stopPropagation();
    setFavorites(prev => {
      const next = prev.includes(url) ? prev.filter(u => u !== url) : [...prev, url];
      localStorage.setItem('finora_favorite_menus', JSON.stringify(next));
      window.dispatchEvent(new Event('finora-favorites-updated'));
      return next;
    });
  };

  const favoriteNavItems = allNavItems.filter(item => favorites.includes(item.url));
  const unpinnedActivity = navActivity.filter(item => !favorites.includes(item.url));
  const unpinnedOverview = navOverview.filter(item => !favorites.includes(item.url));
  const unpinnedFinance = navFinance.filter(item => !favorites.includes(item.url));
  const unpinnedWealth = navWealth.filter(item => !favorites.includes(item.url));
  const unpinnedSystem = navSystem.filter(item => !favorites.includes(item.url));

  const handleTogglePro = () => navigate('/pricing');

  // Check auto-entry when the app opens or returns to the foreground. This only records in Finora; it never moves bank funds.
  useEffect(() => {
    if (!data) return;
    const checkRecurring = () => {
      if (document.visibilityState !== 'visible' || recurringExecutionInFlight.current) return;
      const today = todayKey();
      if (!(data.recurring || []).some(item => item.active && item.autoExecute && item.nextDate <= today)) return;
      recurringExecutionInFlight.current = true;
      let executedCount = 0;
      void update(current => {
        const result = autoExecuteRecurring(current);
        executedCount = result.executedCount;
        return executedCount ? { ...current, transactions: [...result.newTransactions, ...current.transactions], recurring: result.updatedRecurring } : current;
      }).then(saved => {
        if (saved && executedCount) notify(`Đã ghi ${executedCount} khoản định kỳ vào sổ Finora. Đây không phải lệnh chuyển tiền ngân hàng.`);
      }).finally(() => { recurringExecutionInFlight.current = false; });
    };
    checkRecurring();
    window.addEventListener('focus', checkRecurring);
    document.addEventListener('visibilitychange', checkRecurring);
    return () => {
      window.removeEventListener('focus', checkRecurring);
      document.removeEventListener('visibilitychange', checkRecurring);
    };
  }, [data?.user.id, data?.recurring, data?.transactions, update, notify]);

  // Handle 0đ check-in to preserve streak
  const handleZeroSpendCheckIn = async () => {
    if (!data) return;
    const today = todayKey();
    if (data.user.lastCheckInDate === today) {
      notify('Hôm nay bạn đã duy trì chuỗi ghi chép rồi!');
      return;
    }

    const streakResult = updateStreak(data.user, today);
    const checkInTx = {
      id: uid(),
      name: 'Check-in 0đ (Không tiêu gì)',
      amount: 0,
      type: 'expense' as const,
      categoryId: 'food',
      accountId: data.user.defaultAccountId || data.accounts[0]?.id || 'wallet',
      date: today,
      method: 'Check-in 0đ',
      note: 'Giữ chuỗi ngày không phát sinh chi tiêu',
      status: 'completed' as const
    };

    await update(d => ({
      ...d,
      transactions: [checkInTx, ...d.transactions],
      user: {
        ...d.user,
        streakCount: streakResult.streakCount,
        lastCheckInDate: streakResult.lastCheckInDate
      }
    }));

    notify(`Chúc mừng! Bạn đã giữ chuỗi ngày thành công: ${streakResult.streakCount} ngày liên tiếp.`);
  };

  const streak = data?.user.streakCount || 1;
  const isCheckedInToday = data?.user.lastCheckInDate === todayKey();

    const renderNavItem = (item: NavItemConfig, isPinnedSection = false) => {
    const Icon = item.icon;
    const isLocked = item.isPro && !isPro;
    const isFav = favorites.includes(item.url);

    return (
      <Box key={`${isPinnedSection ? 'fav-' : ''}${item.url}`} sx={{ mb: 0.25 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', position: 'relative' }}>
          <NavLink
            to={item.url}
            end={item.url === '/'}
            className={({ isActive }) => `navlink ${isActive ? 'active' : ''}`}
            onClick={(e) => {
              if (isLocked) {
                e.preventDefault();
                openPricing(item.label);
                return;
              }
              setOpen(false);
            }}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              textDecoration: 'none',
              paddingRight: 6,
              minWidth: 0
            }}
          >
            <span className="nav-icon" style={moneyCardStyle(navTones[item.url] || 'assets')}><Icon size={19} strokeWidth={1.8} aria-hidden="true" /></span>
            <span
              style={{
                flex: 1,
                minWidth: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                fontSize: '13px',
                fontWeight: 600
              }}
              title={item.label}
            >
              {item.label}
            </span>

            {/* Action items: Crown Indicator & Favorite Star */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6, flexShrink: 0, ml: 'auto' }}>
              {isLocked && (
                <Tooltip title="Tính năng VIP Gold - Nhấp để xem gói cước" arrow placement="right">
                  <Box
                    component="span"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      openPricing(item.label);
                    }}
                    sx={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: 17,
                      height: 17,
                      minWidth: 17,
                      borderRadius: '50%',
                      bgcolor: 'rgba(217, 154, 54, 0.15)',
                      border: '1px solid rgba(217, 154, 54, 0.4)',
                      color: '#DFBA73',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      '&:hover': {
                        transform: 'scale(1.15)',
                        bgcolor: 'rgba(217, 154, 54, 0.3)',
                        borderColor: '#DFBA73'
                      }
                    }}
                    aria-label="Tính năng VIP Gold"
                  >
                    <Crown size={9.5} color="#DFBA73" />
                  </Box>
                </Tooltip>
              )}

              {/* Star Favorite Button: Only visible by default if pinned (isFav), on desktop hover otherwise; hidden on mobile when unpinned to avoid crowding */}
              <IconButton
                size="small"
                onClick={(e) => toggleFavorite(e, item.url)}
                title={isFav ? 'Bỏ ghim khỏi mục yêu thích' : 'Ghim vào mục yêu thích'}
                className="navlink-star-action"
                sx={{
                  p: 0.2,
                  width: 20,
                  height: 20,
                  minWidth: 20,
                  color: isFav ? '#F59E0B' : 'text.secondary',
                  display: isFav ? 'inline-flex' : { xs: 'none', md: 'inline-flex' },
                  opacity: isFav ? 1 : 0,
                  transition: 'opacity 0.15s ease, transform 0.15s ease, color 0.15s ease',
                  '.navlink:hover &': {
                    opacity: isFav ? 1 : 0.65
                  },
                  '&:hover': {
                    opacity: '1 !important',
                    color: '#F59E0B',
                    transform: 'scale(1.15)'
                  }
                }}
                aria-label={isFav ? 'Bỏ ghim yêu thích' : 'Ghim tính năng yêu thích'}
              >
                <Star size={11} fill={isFav ? '#F59E0B' : 'currentColor'} stroke="none" strokeWidth={0} />
              </IconButton>
            </Box>
          </NavLink>
        </Box>
      </Box>
    );
  };

  return (
    <div className={theme}>
      <BankNotificationMonitor />
      <div className="app">
        <div className={`mobile-overlay ${open ? 'show' : ''}`} onClick={() => setOpen(false)} />

        {/* Sidebar: Fixed Header, Scrollable Navigation, Fixed Footer */}
        <aside className={`sidebar ${open ? 'open' : ''}`}>
          {/* 1. Fixed Header (Brand & Pro Upgrade Button) */}
          <div className="sidebar-header">
            <div className="brand" style={{ alignItems: 'center' }}>
              <span className="brandmark" style={{ marginTop: 2 }}>
                <img src="/logo.png?v=20261105" alt="Finora" className="brandmark-img" />
              </span>
              <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: 0, maxWidth: { xs: 190, md: 'none' } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <span style={{ fontWeight: 600, letterSpacing: '-0.01em', fontSize: 17, color: 'var(--text-primary)', lineHeight: 1.2 }}>
                    Finora
                  </span>
                  {isPro && (
                    <Chip
                      label="VIP GOLD"
                      size="small"
                      sx={{
                        height: 17,
                        fontSize: 9,
                        fontWeight: 600,
                        bgcolor: 'rgba(217, 119, 6, 0.15)',
                        color: '#B45309',
                        border: '1px solid rgba(217, 119, 6, 0.35)'
                      }}
                    />
                  )}
                </Box>
                <Typography
                  variant="caption"
                  sx={{
                    fontSize: '10.5px',
                    color: 'text.secondary',
                    fontWeight: 600,
                    letterSpacing: '0.01em',
                    lineHeight: 1.3,
                    mt: 0.25,
                    whiteSpace: 'nowrap'
                  }}
                >
                  Tích Sản · Tài chính cá nhân
                </Typography>
              </Box>
              <button
                className="iconbtn mobile-toggle"
                style={{ marginLeft: 'auto', marginTop: 2 }}
                onClick={() => setOpen(false)}
                aria-label="Đóng menu"
              >
                <X size={16} />
              </button>
            </div>

            {!isPro && (
              <Box sx={{ mt: 0.75 }}>
                <Button
                  fullWidth
                  variant="outlined"
                  size="small"
                  startIcon={<Crown size={14} color="#D97706" />}
                  onClick={() => openPricing('Mở khóa gói cước VIP Gold')}
                  sx={{
                    color: 'text.primary',
                    borderColor: 'rgba(217, 119, 6, 0.4)',
                    fontSize: 12,
                    fontWeight: 600,
                    py: 0.7,
                    borderRadius: '6px',
                    '&:hover': {
                      borderColor: '#D99A36',
                      bgcolor: 'rgba(217, 154, 54, 0.05)'
                    }
                  }}
                >
                  Nâng cấp Pro
                </Button>
              </Box>
            )}
          </div>

          {/* 2. Scrollable Middle Navigation */}
          <nav className="sidebar-nav" aria-label="Điều hướng chính">
            {/* 0. MỤC YÊU THÍCH (PINNED FAVORITES) */}
            {favoriteNavItems.length > 0 && (
              <Box sx={{ mb: 1.5, pb: 1, borderBottom: '1px solid var(--border-subtle)' }}>
                <div className="navlabel" style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--accent-warning)', paddingBottom: 4 }}>
                  <Star size={12} fill="var(--accent-warning)" stroke="none" strokeWidth={0} />
                  <span>MỤC YÊU THÍCH</span>
                </div>
                {favoriteNavItems.map(item => renderNavItem(item, true))}
              </Box>
            )}

            {unpinnedActivity.length > 0 && (
              <>
                <div className="navlabel">HOẠT ĐỘNG</div>
                {unpinnedActivity.map(item => renderNavItem(item))}
              </>
            )}

            {/* 1. TỔNG QUAN (Chỉ hiện nếu chưa ghim vào Yêu thích) */}
            {unpinnedOverview.length > 0 && (
              <>
                <div className="navlabel">TỔNG QUAN</div>
                {unpinnedOverview.map(item => renderNavItem(item))}
              </>
            )}

            {/* 2. TÀI CHÍNH (Chỉ hiện nếu chưa ghim vào Yêu thích) */}
            {unpinnedFinance.length > 0 && (
              <>
                <div className="navlabel">TÀI CHÍNH</div>
                {unpinnedFinance.map(item => renderNavItem(item))}
              </>
            )}

            {/* 3. TÀI SẢN & ĐẦU TƯ (Chỉ hiện nếu chưa ghim vào Yêu thích) */}
            {unpinnedWealth.length > 0 && (
              <>
                <div className="navlabel">TÀI SẢN & ĐẦU TƯ</div>
                {unpinnedWealth.map(item => renderNavItem(item))}
              </>
            )}

            {/* 4. HỆ THỐNG (Chỉ hiện nếu chưa ghim vào Yêu thích) */}
            {unpinnedSystem.length > 0 && (
              <>
                <div className="navlabel">HỆ THỐNG</div>
                {unpinnedSystem.map(item => renderNavItem(item))}
              </>
            )}

            {data?.user?.role === 'admin' && (
              <>
                <div className="navlabel">QUẢN TRỊ NỀN TẢNG</div>
                <NavLink
                  to="/admin"
                  className={({ isActive }) => `navlink ${isActive ? 'active' : ''}`}
                  onClick={() => setOpen(false)}
                  style={{ display: 'flex', alignItems: 'center' }}
                >
                  <Server size={18} />
                  <span>Admin Console</span>
                  <span
                    style={{
                      marginLeft: 'auto',
                      backgroundColor: 'rgba(16, 185, 129, 0.15)',
                      color: '#10B981',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      fontSize: 10,
                      fontWeight: 600
                    }}
                  >
                    ADMIN
                  </span>
                </NavLink>
              </>
            )}
          </nav>

          {/* 3. Fixed Footer (Cloud Sync, Pro Toggle, Profile) */}
          <div className="sidebar-footer">
            {/* Tiện ích mở rộng trên Mobile (0đ check-in) */}
            <Box sx={{ display: { xs: 'flex', md: 'none' }, flexDirection: 'column', gap: 1 }}>
              <Button
                variant="outlined"
                size="small"
                fullWidth
                onClick={() => {
                  handleZeroSpendCheckIn();
                  setOpen(false);
                }}
                startIcon={<CheckCircle size={15} />}
                sx={{
                  minHeight: 38,
                  fontSize: 12,
                  fontWeight: 600,
                  borderColor: 'var(--border-subtle)',
                  color: 'text.secondary',
                  justifyContent: 'flex-start',
                  px: 1.5,
                  borderRadius: '6px'
                }}
              >
                Hôm nay 0đ (Giữ chuỗi)
              </Button>
            </Box>

            <Button
              variant="outlined"
              size="small"
              fullWidth
              onClick={() => {
                setCloudSyncOpen(true);
                setOpen(false);
              }}
              startIcon={<Cloud size={15} />}
              sx={{
                minHeight: 36,
                fontSize: 12,
                fontWeight: 600,
                borderColor: 'var(--border-subtle)',
                color: 'text.secondary',
                justifyContent: 'flex-start',
                px: 1.5,
                borderRadius: '6px'
              }}
            >
              Đồng bộ dữ liệu Cloud
            </Button>

            <Box
              onClick={handleTogglePro}
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                px: 1.25,
                py: 0.6,
                borderRadius: 1.5,
                cursor: 'pointer',
                border: isPro ? '1px solid rgba(223, 186, 115, 0.4)' : '1px solid var(--border-subtle)',
                bgcolor: isPro ? 'rgba(223, 186, 115, 0.08)' : 'var(--bg-subtle)',
                transition: 'all 0.2s ease',
                '&:hover': {
                  borderColor: isPro ? 'rgba(223, 186, 115, 0.7)' : 'text.secondary',
                  bgcolor: isPro ? 'rgba(223, 186, 115, 0.14)' : 'action.hover'
                }
              }}
              title="Mở trang quản lý gói Finora"
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Crown size={14} color={isPro ? '#DFBA73' : 'var(--text-muted)'} />
                <span style={{ fontSize: 12, fontWeight: 600, color: isPro ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                  Gói hiện tại
                </span>
              </Box>
              <Chip
                label={isPro ? 'PRO' : isGold ? 'GOLD' : 'FREE'}
                size="small"
                sx={{
                  height: 19,
                  fontSize: 9,
                  fontWeight: 600,
                  letterSpacing: 0.5,
                  bgcolor: isPro ? '#DFBA73' : 'action.disabledBackground',
                  color: isPro ? '#1E1B13' : 'text.disabled',
                  border: 'none',
                  cursor: 'pointer'
                }}
              />
            </Box>

            <Box
              className="profile"
              onClick={() => {
                navigate('/settings');
                setOpen(false);
              }}
              sx={{
                cursor: 'pointer',
                p: 1,
                borderRadius: '8px',
                border: '1px solid',
                borderColor: trialActive || isGold
                  ? 'rgba(223, 186, 115, 0.4)'
                  : isPro
                  ? 'rgba(65, 105, 96, 0.4)'
                  : 'var(--border-subtle)',
                bgcolor: trialActive || isGold
                  ? 'rgba(223, 186, 115, 0.08)'
                  : isPro
                  ? 'rgba(65, 105, 96, 0.08)'
                  : 'var(--bg-subtle)',
                transition: 'all 0.2s ease',
                display: 'flex',
                alignItems: 'center',
                gap: 1.25,
                '&:hover': {
                  borderColor: trialActive || isGold ? '#DFBA73' : isPro ? 'var(--brand-primary)' : 'text.secondary'
                }
              }}
              title="Nhấn để quản lý tài khoản & gói dịch vụ"
            >
              <TierBadgeIcon
                tier={trialActive || isGold ? 'gold' : isPro ? 'pro' : 'free'}
                isTrial={trialActive}
                size={34}
                iconSize={17}
                showTooltip={false}
              />
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Box sx={{ fontSize: 12.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 0.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  <span>{data?.user.name}</span>
                </Box>
                <Box
                  sx={{
                    fontSize: 10.5,
                    fontWeight: 600,
                    color: trialActive || isGold
                      ? '#DFBA73'
                      : isPro
                      ? 'var(--brand-primary)'
                      : 'var(--text-muted)'
                  }}
                >
                  {trialActive
                    ? `VIP Gold Trial (${daysRemaining} ngày)`
                    : isGold
                    ? 'VIP Gold Hoàng Gia'
                    : isPro
                    ? 'Finora Pro'
                    : 'Cơ Bản (Free)'}
                </Box>
              </Box>

              <Tooltip title="Đăng xuất tài khoản">
                <IconButton
                  size="small"
                  onClick={e => {
                    e.stopPropagation();
                    handleOpenLogout();
                  }}
                  sx={{
                    color: 'text.secondary',
                    p: 0.7,
                    borderRadius: '8px',
                    '&:hover': {
                      color: '#EF4444',
                      bgcolor: 'rgba(239, 68, 68, 0.1)'
                    }
                  }}
                  aria-label="Đăng xuất"
                >
                  <LogOut size={16} />
                </IconButton>
              </Tooltip>
            </Box>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="main">
          <header className="topbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <button
                className="iconbtn mobile-toggle"
                aria-label="Mở menu"
                onClick={() => setOpen(true)}
                style={{ minWidth: 44, minHeight: 44 }}
              >
                <Menu size={20} />
              </button>

              {/* Finora mark on Mobile & Tablet */}
              <Box
                sx={{
                  display: { xs: 'flex', md: 'none' },
                  alignItems: 'center',
                  gap: 0.75,
                  flexShrink: 0
                }}
              >
                <img
                  src="/logo.png?v=20261105"
                  alt="Finora"
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 6,
                    objectFit: 'contain',
                    display: 'block'
                  }}
                />
              </Box>

              <Box sx={{ minWidth: 0, overflow: 'hidden', display: { xs: 'none', sm: 'block' } }}>
                <div className="topbar-title">{title}</div>
              </Box>
            </div>

            <div className="topactions" style={{ display: 'flex', alignItems: 'center' }}>
              {/* Offline-First Sync Status Indicator (Wi-Fi & Sync on Mobile & Desktop) */}
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <SyncStatusBadge />
              </Box>

              {/* Daily Streak Badge */}
              <Tooltip title={isCheckedInToday ? `Chuỗi ghi chép: ${streak} ngày liên tiếp!` : 'Chưa ghi chép hôm nay'}>
                <Chip
                  icon={<Flame size={14} style={{ color: 'var(--accent-expense)' }} />}
                  label={`${streak}${streak > 1 ? ' ngày' : ''}`}
                  size="small"
                  sx={{
                    display: { xs: 'none', sm: 'inline-flex' },
                    fontWeight: 600,
                    fontSize: 11.5,
                    bgcolor: 'rgba(214, 91, 88, 0.08)',
                    color: 'var(--accent-expense)',
                    border: '1px solid rgba(214, 91, 88, 0.25)',
                    height: 32,
                    borderRadius: '8px',
                    cursor: 'default',
                    px: { xs: 0.5, sm: 1 }
                  }}
                />
              </Tooltip>

              {/* 0đ Check-in Button */}
              <Button
                variant="outlined"
                size="small"
                onClick={handleZeroSpendCheckIn}
                startIcon={<CheckCircle size={14} />}
                sx={{
                  display: { xs: 'none', md: 'inline-flex' },
                  fontSize: 12,
                  fontWeight: 600,
                  height: 36,
                  borderRadius: '8px',
                  borderColor: 'var(--border-subtle)',
                  color: 'text.secondary',
                  px: 1.5,
                  '&:hover': {
                    borderColor: 'primary.main',
                    color: 'primary.main'
                  }
                }}
              >
                Hôm nay 0đ
              </Button>

              {/* VIP Gold / Trial Badge (Desktop/Tablet) */}
              {trialActive ? (
                <Tooltip title={`Đang trải nghiệm VIP Gold 30 ngày (Còn ${daysRemaining} ngày). Bấm để xem bảng giá & quyền lợi.`}>
                  <Chip
                    label={`VIP Gold: ${daysRemaining}d`}
                    size="small"
                    onClick={() => navigate('/pricing')}
                    clickable
                    sx={{
                      display: { xs: 'none', sm: 'inline-flex' },
                      bgcolor: 'rgba(197, 160, 89, 0.15)',
                      color: GOLD_COLOR_TOKENS.goldMetallic,
                      border: `1px solid ${GOLD_COLOR_TOKENS.goldBorder}`,
                      fontWeight: 600,
                      fontSize: 11.5,
                      height: 36,
                      borderRadius: '8px',
                      cursor: 'pointer',
                      px: 0.8
                    }}
                  />
                </Tooltip>
              ) : isGold ? (
                <Tooltip title="Thành viên VIP Gold cao cấp. Bấm để xem gói cước.">
                  <Chip
                    label="VIP GOLD"
                    size="small"
                    onClick={() => navigate('/pricing')}
                    clickable
                    sx={{
                      display: { xs: 'none', sm: 'inline-flex' },
                      bgcolor: 'rgba(197, 160, 89, 0.15)',
                      color: GOLD_COLOR_TOKENS.goldMetallic,
                      border: `1px solid ${GOLD_COLOR_TOKENS.goldBorder}`,
                      fontWeight: 600,
                      fontSize: 11.5,
                      height: 36,
                      borderRadius: '8px',
                      cursor: 'pointer'
                    }}
                  />
                </Tooltip>
              ) : null}

              {/* Quick Pro Mode Switch */}
              <Tooltip title="Quản lý gói Finora">
                <IconButton
                  size="small"
                  onClick={handleTogglePro}
                  sx={{
                    display: { xs: 'none', sm: 'inline-flex' },
                    width: 36,
                    height: 36,
                    minWidth: 36,
                    minHeight: 36,
                    borderRadius: '8px',
                    position: 'relative',
                    bgcolor: 'transparent',
                    border: 'none',
                    color: isPro ? '#D4A63A' : 'var(--text-muted)',
                    transition: 'all 0.2s ease',
                    '&:hover': {
                      bgcolor: 'rgba(212, 166, 58, 0.10)'
                    }
                  }}
                  aria-label="Mở quản lý gói Finora"
                >
                  <Crown size={18} color={isPro ? '#D4A63A' : 'var(--text-muted)'} />
                </IconButton>
              </Tooltip>

              {/* AI Copilot (WebMCP Drawer) */}
              <Tooltip title="Mở trợ lý AI Finora (WebMCP Copilot)">
                <IconButton
                  size="small"
                  onClick={() => setAiDrawerOpen(true)}
                  sx={{
                    display: { xs: 'none', sm: 'inline-flex' },
                    color: 'primary.main',
                    bgcolor: 'var(--brand-primary-tint)',
                    border: '1px solid var(--border-subtle)',
                    width: 36,
                    height: 36,
                    minWidth: 36,
                    minHeight: 36,
                    borderRadius: '8px'
                  }}
                  aria-label="Trợ lý AI"
                >
                  <Bot size={18} />
                </IconButton>
              </Tooltip>

              {/* Admin Console (For Admins) */}
              {data?.user?.role === 'admin' && (
                <Tooltip title="Mở Bảng điều khiển Quản trị">
                  <IconButton
                    size="small"
                    onClick={() => navigate('/admin')}
                    sx={{
                      color: '#10B981',
                      bgcolor: 'rgba(16, 185, 129, 0.1)',
                      border: '1px solid rgba(16, 185, 129, 0.3)',
                      borderRadius: '8px',
                      width: 36,
                      height: 36,
                      minWidth: 36,
                      minHeight: 36
                    }}
                    aria-label="Quản trị"
                  >
                    <Server size={17} />
                  </IconButton>
                </Tooltip>
              )}

              {/* Fast search pill */}
              <Box
                component="form"
                onSubmit={e => {
                  e.preventDefault();
                  navigate('/transactions?search=' + encodeURIComponent(query));
                }}
                sx={{
                  display: { xs: 'none', lg: 'flex' },
                  alignItems: 'center',
                  gap: 1,
                  px: 1.5,
                  height: 36,
                  borderRadius: '8px',
                  bgcolor: 'action.hover',
                  border: '1px solid',
                  borderColor: 'divider'
                }}
              >
                <Search size={14} style={{ color: 'var(--text-muted)' }} />
                <InputBase
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Tìm giao dịch..."
                  sx={{
                    fontSize: 12,
                    width: 120,
                    color: 'inherit',
                    fontFamily: 'inherit'
                  }}
                />
              </Box>

              {/* Cloud Sync Icon */}
              <Tooltip title="Đồng bộ Cloud theo yêu cầu">
                <IconButton
                  size="small"
                  onClick={() => setCloudSyncOpen(true)}
                  sx={{
                    display: { xs: 'none', md: 'inline-flex' },
                    color: 'text.primary',
                    border: '1px solid var(--border-subtle)',
                    width: 36,
                    height: 36,
                    minWidth: 36,
                    minHeight: 36,
                    borderRadius: '8px'
                  }}
                  aria-label="Đồng bộ Cloud"
                >
                  <Cloud size={17} />
                </IconButton>
              </Tooltip>

              {/* Global financial amount visibility */}
              <Tooltip title={balanceVisible ? 'Ẩn số tiền trên các màn tài chính' : 'Hiện số tiền trên các màn tài chính'}>
                <IconButton
                  size="small"
                  onClick={() => setBalanceVisible(!balanceVisible)}
                  sx={{ color: 'text.primary', border: '1px solid var(--border-subtle)', width: 36, height: 36, minWidth: 36, minHeight: 36, borderRadius: '8px' }}
                  aria-label={balanceVisible ? 'Ẩn số tiền' : 'Hiện số tiền'}
                  aria-pressed={balanceVisible}
                >
                  {balanceVisible ? <Eye size={17} /> : <EyeOff size={17} />}
                </IconButton>
              </Tooltip>

              {/* Theme toggle */}
              <IconButton
                size="small"
                onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
                sx={{
                  color: 'text.primary',
                  border: '1px solid var(--border-subtle)',
                  width: 36,
                  height: 36,
                  minWidth: 36,
                  minHeight: 36,
                  borderRadius: '8px'
                }}
                aria-label="Đổi giao diện"
              >
                {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
              </IconButton>

              {/* Notifications */}
              <Box sx={{ position: 'relative' }}>
                <Tooltip title="Thông báo hệ thống">
                  <IconButton
                    size="small"
                    onClick={(e) => setNotiAnchorEl(notiOpen ? null : e.currentTarget)}
                    sx={{
                      color: 'text.primary',
                      border: '1px solid var(--border-subtle)',
                      width: 36,
                      height: 36,
                      minWidth: 36,
                      minHeight: 36,
                      borderRadius: '8px',
                      position: 'relative',
                      bgcolor: notiOpen ? 'action.selected' : 'transparent',
                      '&:hover': {
                        bgcolor: 'action.hover',
                        borderColor: 'var(--border-strong)'
                      }
                    }}
                    aria-label="Thông báo"
                  >
                    <Badge
                      badgeContent={unreadNotiCount}
                      color="error"
                      overlap="circular"
                      sx={{
                        '& .MuiBadge-badge': {
                          fontSize: '0.65rem',
                          height: 16,
                          minWidth: 16,
                          px: 0.5,
                          top: -2,
                          right: -2,
                          bgcolor: '#EF4444',
                          fontWeight: 600
                        }
                      }}
                    >
                      <Bell size={17} />
                    </Badge>
                  </IconButton>
                </Tooltip>

                <Popover
                  className="notification-popover"
                  open={notiOpen}
                  anchorEl={notiAnchorEl}
                  onClose={() => setNotiAnchorEl(null)}
                  anchorOrigin={{
                    vertical: 'bottom',
                    horizontal: 'right'
                  }}
                  transformOrigin={{
                    vertical: 'top',
                    horizontal: 'right'
                  }}
                  slotProps={{
                    backdrop: {
                      invisible: false,
                      sx: {
                        backgroundColor: (theme) =>
                          theme.palette.mode === 'dark' ? 'rgba(6, 11, 20, 0.72)' : 'rgba(15, 23, 42, 0.58)',
                        backdropFilter: 'none',
                        WebkitBackdropFilter: 'none'
                      }
                    },
                    paper: {
                      sx: {
                        width: { xs: 320, sm: 380 },
                        maxWidth: 'calc(100vw - 24px)',
                        mt: 1.2,
                        borderRadius: '8px',
                        bgcolor: 'background.paper',
                        border: '1px solid var(--border-subtle)',
                        boxShadow: '0 18px 48px rgba(0, 0, 0, 0.25)',
                        overflow: 'hidden'
                      }
                    }
                  }}
                >
                  {/* Header */}
                  <Box
                    sx={{
                      p: '12px 16px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      bgcolor: 'action.hover',
                      borderBottom: '1px solid var(--border-subtle)'
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.92rem' }}>
                        Thông báo
                      </Typography>
                      {unreadNotiCount > 0 ? (
                        <Chip
                          label={`${unreadNotiCount} mới`}
                          size="small"
                          sx={{
                            height: 20,
                            fontSize: '0.68rem',
                            fontWeight: 600,
                            bgcolor: 'rgba(16, 185, 129, 0.15)',
                            color: '#10B981',
                            border: '1px solid rgba(16, 185, 129, 0.3)'
                          }}
                        />
                      ) : (
                        <Chip
                          label="Đã xem hết"
                          size="small"
                          sx={{
                            height: 20,
                            fontSize: '0.68rem',
                            fontWeight: 600,
                            bgcolor: 'action.selected',
                            color: 'text.secondary'
                          }}
                        />
                      )}
                    </Box>

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      {unreadNotiCount > 0 && (
                        <Tooltip title="Đánh dấu tất cả đã đọc">
                          <IconButton
                            size="small"
                            onClick={handleMarkAllNotisRead}
                            sx={{
                              p: 0.6,
                              borderRadius: '8px',
                              color: 'primary.main',
                              '&:hover': { bgcolor: 'rgba(16, 185, 129, 0.12)' }
                            }}
                          >
                            <CheckCheck size={16} />
                          </IconButton>
                        </Tooltip>
                      )}
                      {notifications.length > 0 && (
                        <Tooltip title="Xóa tất cả thông báo">
                          <IconButton
                            size="small"
                            onClick={handleClearAllNotis}
                            sx={{
                              p: 0.6,
                              borderRadius: '8px',
                              color: 'text.secondary',
                              '&:hover': { color: '#EF4444', bgcolor: 'rgba(239, 68, 68, 0.1)' }
                            }}
                          >
                            <Trash2 size={15} />
                          </IconButton>
                        </Tooltip>
                      )}
                    </Box>
                  </Box>

                  <ResponsiveTabs
                    value={notificationTab}
                    onChange={(_, value: 'actions' | 'all') => setNotificationTab(value)}
                    variant="fullWidth"
                    className="notification-tabs"
                    aria-label="Lọc thông báo"
                    sx={{ minHeight: 42, borderBottom: '1px solid var(--border-subtle)', '& .MuiTab-root': { minHeight: 42, textTransform: 'none', fontSize: '0.8rem', fontWeight: 600 } }}
                  >
                    <Tab value="actions" label={`Cần hành động${actionNotificationItems.length ? ` · ${actionNotificationItems.length}` : ''}`} />
                    <Tab value="all" label="Thông báo" />
                  </ResponsiveTabs>

                  {/* Notification List */}
                  <Box sx={{ maxHeight: 380, overflowY: 'auto' }}>
                    {visibleNotificationItems.length === 0 ? (
                      <Box sx={{ p: 4, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
                        <Box sx={{ p: 1.5, borderRadius: '50%', bgcolor: 'action.hover', color: 'text.secondary', mb: 0.5 }}>
                          <BellOff size={28} />
                        </Box>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>
                          {notificationTab === 'actions' ? 'Không có việc cần hành động' : 'Không có thông báo nào'}
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'text.secondary', maxWidth: 220 }}>
                          Mọi cập nhật tài chính, nhắc nợ và cảnh báo ngân sách sẽ hiển thị tại đây.
                        </Typography>
                      </Box>
                    ) : (
                      visibleNotificationItems.map(n => {
                        const iconProps = getNotiIconProps(n.title);
                        return (
                          <Box
                            key={n.id}
                            onClick={() => {
                              setNotiAnchorEl(null);
                              if ('isBankAction' in n) {
                                navigate('/transactions?bankNotifications=1');
                                return;
                              }
                              handleToggleNotiRead(n.id);
                              const title = n.title.toLowerCase();
                              if (title.includes('nhắc thanh toán')) navigate('/transactions?view=recurring');
                            }}
                            sx={{
                              p: '12px 16px',
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: 1.5,
                              cursor: 'pointer',
                              transition: 'background-color 0.15s ease',
                              bgcolor: !n.read ? 'rgba(16, 185, 129, 0.05)' : 'transparent',
                              borderBottom: '1px solid var(--border-subtle)',
                              '&:hover': {
                                bgcolor: 'action.hover',
                                '& .noti-del-btn': { opacity: 1 }
                              }
                            }}
                          >
                            {/* Avatar Icon */}
                            <Box
                              sx={{
                                width: 32,
                                height: 32,
                                minWidth: 32,
                                borderRadius: '8px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                mt: 0.3,
                                ...iconProps.style
                              }}
                            >
                              {iconProps.icon}
                            </Box>

                            {/* Content */}
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, mb: 0.4 }}>
                                <Typography
                                  variant="body2"
                                  sx={{
                                    fontWeight: !n.read ? 700 : 500,
                                    fontSize: '0.84rem',
                                    color: !n.read ? 'text.primary' : 'text.secondary',
                                    lineHeight: 1.35
                                  }}
                                >
                                  {n.title}
                                </Typography>
                                {!n.read && (
                                  <Box
                                    sx={{
                                      width: 7,
                                      height: 7,
                                      minWidth: 7,
                                      borderRadius: '50%',
                                      bgcolor: '#10B981',
                                      boxShadow: '0 0 6px rgba(16, 185, 129, 0.6)'
                                    }}
                                  />
                                )}
                              </Box>
                              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.72rem' }}>
                                {n.date ? formatVnDate(n.date) : 'Hôm nay'}
                              </Typography>
                            </Box>

                            {/* Delete Single Button */}
                            {!('isBankAction' in n) && <IconButton
                              size="small"
                              className="noti-del-btn"
                              onClick={(e) => handleDeleteNoti(e, n.id)}
                              sx={{
                                opacity: { xs: 1, sm: 0 },
                                transition: 'opacity 0.15s ease',
                                p: 0.5,
                                borderRadius: '6px',
                                color: 'text.secondary',
                                '&:hover': { color: '#EF4444', bgcolor: 'rgba(239, 68, 68, 0.1)' }
                              }}
                              aria-label="Xóa thông báo này"
                            >
                              <Trash2 size={13} />
                            </IconButton>}
                          </Box>
                        );
                      })
                    )}
                  </Box>

                  {/* Footer */}
                  {visibleNotificationItems.length > 0 && (
                    <Box sx={{ p: '8px 16px', bgcolor: 'action.hover', display: 'flex', justifyContent: 'center' }}>
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.72rem' }}>
                        Nhấn vào mục để mở phần liên quan
                      </Typography>
                    </Box>
                  )}
                </Popover>
              </Box>



              <Button
                variant="contained"
                size="small"
                color="primary"
                startIcon={<Plus size={15} />}
                onClick={() => setQuickAddOpen(true)}
                sx={{
                  display: loc.pathname === '/' || loc.pathname === '/transactions'
                    ? 'none'
                    : { xs: 'none', sm: 'inline-flex' },
                  height: 36,
                  px: 1.8,
                  borderRadius: '8px',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  textTransform: 'none'
                }}
              >
                Thêm giao dịch
              </Button>

              {/* User Profile & Logout Menu */}
              <Box sx={{ position: 'relative' }}>
                <Tooltip title={`Tài khoản: ${data?.user.name || 'Người dùng'} (Menu & Đăng xuất)`}>
                  <IconButton
                    size="small"
                    onClick={e => setUserMenuAnchor(e.currentTarget)}
                    sx={{
                      width: 36,
                      height: 36,
                      minWidth: 36,
                      minHeight: 36,
                      borderRadius: '8px',
                      p: 0,
                      border: '1.5px solid',
                      borderColor: trialActive || isGold ? GOLD_COLOR_TOKENS.goldBorder : 'var(--border-subtle)',
                      bgcolor: trialActive || isGold ? 'rgba(197, 160, 89, 0.15)' : 'var(--bg-subtle)',
                      transition: 'all 0.2s ease',
                      '&:hover': {
                        transform: 'scale(1.05)',
                        borderColor: trialActive || isGold ? GOLD_COLOR_TOKENS.goldLight : 'primary.main'
                      }
                    }}
                    aria-label="Menu tài khoản cá nhân"
                  >
                    <Avatar
                      sx={{
                        width: 28,
                        height: 28,
                        fontSize: 12,
                        fontWeight: 600,
                        bgcolor: trialActive || isGold ? GOLD_COLOR_TOKENS.goldMetallic : 'var(--brand-primary)',
                        color: trialActive || isGold ? '#09261E' : '#FFFFFF'
                      }}
                    >
                      {data?.user.name ? data.user.name.charAt(0).toUpperCase() : 'U'}
                    </Avatar>
                  </IconButton>
                </Tooltip>

                <MuiMenu
                  anchorEl={userMenuAnchor}
                  open={Boolean(userMenuAnchor)}
                  onClose={() => setUserMenuAnchor(null)}
                  slotProps={{
                    paper: {
                      sx: {
                        mt: 1.2,
                        minWidth: 240,
                        borderRadius: '8px',
                        boxShadow: '0 12px 36px rgba(0,0,0,0.25)',
                        p: 1,
                        border: '1px solid var(--border-subtle)',
                        bgcolor: 'background.paper'
                      }
                    }
                  }}
                  transformOrigin={{ horizontal: 'right', vertical: 'top' }}
                  anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
                >
                  <Box sx={{ px: 1.5, py: 1.2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.primary', lineHeight: 1.2 }}>
                      {data?.user.name}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 0.8, fontSize: '0.75rem' }}>
                      {data?.user.email}
                    </Typography>
                    <Chip
                      size="small"
                      icon={<Crown size={12} color={trialActive || isGold ? '#B45309' : '#059669'} />}
                      label={
                        trialActive
                          ? `VIP Gold Trial (${daysRemaining} ngày)`
                          : isGold
                          ? 'VIP Gold Hoàng Gia'
                          : isPro
                          ? 'Wealth Pro'
                          : 'Gói Free Cơ Bản'
                      }
                      sx={{
                        fontWeight: 600,
                        fontSize: '0.72rem',
                        height: 22,
                        bgcolor: trialActive || isGold ? 'rgba(245, 158, 11, 0.15)' : 'rgba(16, 185, 129, 0.1)',
                        color: trialActive || isGold ? '#D97706' : '#059669',
                        border: '1px solid',
                        borderColor: trialActive || isGold ? 'rgba(245, 158, 11, 0.3)' : 'rgba(16, 185, 129, 0.3)'
                      }}
                    />
                  </Box>

                  <Divider sx={{ my: 0.8 }} />

                  <MenuItem
                    onClick={() => {
                      setUserMenuAnchor(null);
                      navigate('/pricing');
                    }}
                    sx={{ borderRadius: '8px', fontSize: 13, py: 1, gap: 1.2, fontWeight: 600 }}
                  >
                    <Crown size={16} color={GOLD_COLOR_TOKENS.goldMetallic} />
                    Bảng giá & Gói cước
                  </MenuItem>

                  <MenuItem
                    onClick={() => {
                      setUserMenuAnchor(null);
                      navigate('/settings');
                    }}
                    sx={{ borderRadius: '8px', fontSize: 13, py: 1, gap: 1.2, fontWeight: 600 }}
                  >
                    <Settings size={16} />
                    Cài đặt hệ thống
                  </MenuItem>

                  <Divider sx={{ my: 0.8 }} />

                  <MenuItem
                    onClick={handleOpenLogout}
                    sx={{
                      borderRadius: '8px',
                      fontSize: 13,
                      py: 1,
                      gap: 1.2,
                      fontWeight: 600,
                      color: '#EF4444',
                      '&:hover': { bgcolor: 'rgba(239, 68, 68, 0.08)' }
                    }}
                  >
                    <LogOut size={16} />
                    Đăng xuất tài khoản
                  </MenuItem>
                </MuiMenu>
              </Box>
            </div>
          </header>

          <main className="content">
            <SwipeToRefresh
              onRefresh={async () => {
                await networkManager.checkRealConnection();
                await syncNow();
              }}
            >
              <Outlet />
            </SwipeToRefresh>
          </main>

          {/* Mobile Bottom Navigation Bar with prominent Center Add Button */}
          <nav className="mobile-bottom-bar" aria-label="Điều hướng nhanh điện thoại">
            <NavLink
              to="/"
              end
              className={({ isActive }) => `mobile-bottom-item ${isActive ? 'active' : ''}`}
            >
              <PanelsTopLeft size={21} strokeWidth={1.8} />
              <span>Tổng quan</span>
            </NavLink>
            <NavLink
              to="/transactions"
              className={({ isActive }) => `mobile-bottom-item ${isActive ? 'active' : ''}`}
            >
              <ArrowRightLeft size={21} strokeWidth={1.8} />
              <span>Giao dịch</span>
            </NavLink>
            <button
              type="button"
              className="mobile-bottom-add-btn"
              onClick={() => {
                if (loc.pathname === '/transactions') {
                  const params = new URLSearchParams(loc.search);
                  params.set('add', '1');
                  navigate({ search: '?' + params.toString() }, { replace: true });
                } else {
                  setQuickAddOpen(true);
                }
              }}
              aria-label="Thêm giao dịch mới nhanh"
              style={{ border: 'none', cursor: 'pointer' }}
            >
              <CircleFadingPlus size={24} strokeWidth={1.8} />
            </button>
            <NavLink
              to="/accounts"
              className={({ isActive }) => `mobile-bottom-item ${isActive ? 'active' : ''}`}
            >
              <WalletCards size={21} strokeWidth={1.8} />
              <span>Tài khoản</span>
            </NavLink>
            <button
              type="button"
              className="mobile-bottom-item"
              onClick={() => setOpen(true)}
              aria-label="Mở menu tất cả tính năng"
              style={{ background: 'none', border: 'none', cursor: 'pointer' }}
            >
              <PanelsTopLeft size={20} strokeWidth={1.8} />
              <span>Tính năng</span>
            </button>
          </nav>

          {/* Dedicated Floating AI Chatbot Button (Mobile) - Fixed above bottom bar on right */}
          <Tooltip title="Mở trợ lý AI Finora (WebMCP)">
            <Box
              component="button"
              type="button"
              className="mobile-ai-float-btn"
              onClick={() => setAiDrawerOpen(true)}
              sx={{
                display: { xs: 'flex', md: 'none' },
                alignItems: 'center',
                justifyContent: 'center',
                position: 'fixed',
                bottom: 'calc(68px + env(safe-area-inset-bottom, 0px))',
                right: 'max(14px, env(safe-area-inset-right, 0px))',
                width: 44,
                height: 44,
                borderRadius: '8px',
                bgcolor: 'background.paper',
                color: 'primary.main',
                border: '1px solid var(--border-subtle)',
                cursor: 'pointer',
                zIndex: 95,
                transition: 'all 0.15s ease',
                '&:hover': {
                  bgcolor: 'var(--brand-primary-soft, #FFF3F7)',
                  borderColor: 'var(--border-strong)'
                },
                '&:active': {
                  transform: 'scale(0.92)'
                }
              }}
              aria-label="Mở trợ lý AI Finora"
            >
              <Bot size={20} />
            </Box>
          </Tooltip>
        </div>

        {/* Paywall / Pricing Dialog */}
        <PricingDialog
          open={pricingOpen}
          onClose={closePricing}
          initialFeatureHighlight={pricingFeature}
        />

        {/* Global Smart Quick Entry Modal */}
        <SmartQuickEntryModal
          open={quickAddOpen}
          onClose={() => setQuickAddOpen(false)}
          onOpenPricing={openPricing}
        />

        {/* AI Assistant Drawer */}
        <AiAssistantDrawer
          open={aiDrawerOpen}
          onClose={() => setAiDrawerOpen(false)}
        />

        {/* Offline & Cloud Sync Modal */}
        <CloudSyncModal
          open={cloudSyncOpen}
          onClose={() => setCloudSyncOpen(false)}
        />

        {/* Logout & Local Cache Clear Confirmation Dialog */}
        <LogoutConfirmDialog
          open={logoutDialogOpen}
          onClose={() => setLogoutDialogOpen(false)}
          onConfirmLogout={handleConfirmLogout}
        />
      </div>
    </div>
  );
}
