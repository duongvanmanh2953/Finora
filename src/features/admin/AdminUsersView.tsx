import { ResponsiveFilterPanel } from '../../components/ui/ResponsiveFilterPanel';
import React, { useState, useEffect, useMemo } from 'react';
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  InputAdornment,
  Alert,
  Chip,
  IconButton,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  TablePagination,
  FormControl,
  Select,
  InputLabel,
  Tooltip,
  Snackbar,
  Avatar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  LinearProgress
} from '@mui/material';
import {
  Search,
  Lock,
  Unlock,
  EyeOff,
  Crown,
  Sparkles,
  MoreVertical,
  Copy,
  RotateCcw,
  Users,
  Download,
  Info,
  Flame,
  CheckCircle2
} from 'lucide-react';
import { BaseCard, MetricCard } from '../../components/ui/CardVariants';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { FinoraButton } from '../../components/ui/FinoraButton';
import { GOLD_COLOR_TOKENS } from '../../lib/subscription';
import { authenticatedApi } from '../../services/authenticatedApi';
import { formatVnDate } from '../../lib/dateUtils';

export interface SaasUser {
  id: string;
  email: string;
  name: string;
  plan: 'free' | 'pro' | 'gold';
  subscription_status: 'free' | 'trialing' | 'active' | 'expired';
  trialDaysRemaining?: number;
  trial_ends_at?: string;
  createdAt: string;
  lastActive: string;
  isSuspended: boolean;
  streakCount?: number;
  type_method_login?: string;
}

type StoredUser = Omit<SaasUser, 'trialDaysRemaining' | 'subscription_status'> & {
  subscription_status?: SaasUser['subscription_status'];
  proExpiresAt?: string;
};

function formatUser(user: StoredUser): SaasUser {
  return {
    ...user,
    subscription_status: user.subscription_status ?? 'free',
    trialDaysRemaining: user.trial_ends_at
      ? Math.max(0, Math.ceil((new Date(user.trial_ends_at).getTime() - Date.now()) / 86400000))
      : undefined
  };
}

export function AdminUsersView() {
  const [users, setUsers] = useState<SaasUser[]>([]);
  const [loadError, setLoadError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [planFilter, setPlanFilter] = useState<'all' | 'free' | 'pro' | 'gold'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended' | 'trialing' | 'expired'>('all');

  // Phân trang
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // More Menu Actions
  const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null);
  const [activeUser, setActiveUser] = useState<SaasUser | null>(null);

  // User Detail Inspection Modal
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<SaasUser | null>(null);

  // Toast thông báo
  const [snackMessage, setSnackMessage] = useState<string | null>(null);

  // Fetch real users from backend API
  useEffect(() => {
    let active = true;
    authenticatedApi<StoredUser[]>('/api/admin/users')
      .then(rows => {
        if (active) {
          setUsers(rows.map(formatUser));
          setLoaded(true);
        }
      })
      .catch(error => { if (active) setLoadError(error.message); });
    return () => {
      active = false;
    };
  }, []);

  // Compute Analytics Metrics
  const userMetrics = useMemo(() => {
    const total = users.length;
    const goldCount = users.filter(u => u.plan === 'gold').length;
    const proCount = users.filter(u => u.plan === 'pro').length;
    const freeCount = users.filter(u => u.plan === 'free').length;
    const trialingCount = users.filter(u => u.subscription_status === 'trialing').length;
    const suspendedCount = users.filter(u => u.isSuspended).length;
    const activeCount = users.filter(u => !u.isSuspended).length;

    // Conversion rate: (paid / total)
    const paidCount = users.filter(u => (u.plan === 'gold' || u.plan === 'pro') && u.subscription_status === 'active').length;
    const conversionRate = total > 0 ? ((paidCount / total) * 100).toFixed(1) : '0';

    return {
      total,
      goldCount,
      proCount,
      freeCount,
      trialingCount,
      suspendedCount,
      activeCount,
      paidCount,
      conversionRate
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      // 1. Tìm kiếm theo tên, email, ID
      const query = searchQuery.trim().toLowerCase();
      const matchQuery =
        !query ||
        u.name?.toLowerCase().includes(query) ||
        u.email?.toLowerCase().includes(query) ||
        u.id?.toLowerCase().includes(query);

      // 2. Lọc theo gói cước
      const matchPlan = planFilter === 'all' || u.plan === planFilter;

      // 3. Lọc theo trạng thái
      let matchStatus = true;
      if (statusFilter === 'suspended') matchStatus = u.isSuspended;
      else if (statusFilter === 'active') matchStatus = !u.isSuspended && u.subscription_status !== 'trialing' && u.subscription_status !== 'expired';
      else if (statusFilter === 'trialing') matchStatus = u.subscription_status === 'trialing';
      else if (statusFilter === 'expired') matchStatus = u.subscription_status === 'expired';

      return matchQuery && matchPlan && matchStatus;
    });
  }, [users, searchQuery, planFilter, statusFilter]);

  const paginatedUsers = useMemo(() => {
    return filteredUsers.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);
  }, [filteredUsers, page, rowsPerPage]);

  const handleOpenMenu = (event: React.MouseEvent<HTMLElement>, user: SaasUser) => {
    setMenuAnchorEl(event.currentTarget);
    setActiveUser(user);
  };

  const handleCloseMenu = () => {
    setMenuAnchorEl(null);
    setActiveUser(null);
  };

  const handleInspectUser = (user: SaasUser) => {
    setSelectedUser(user);
    setDetailModalOpen(true);
    handleCloseMenu();
  };

  const updateUser = async (user: SaasUser, action: 'toggle-suspend' | 'grant-trial') => {
    handleCloseMenu();
    try {
      const record = await authenticatedApi<StoredUser>(
        `/api/admin/users/${encodeURIComponent(user.id)}/${action}`, { method: 'POST' }
      );
      const updated = formatUser(record);
      setUsers(previous => previous.map(item => item.id === updated.id ? updated : item));
      setSelectedUser(previous => previous?.id === updated.id ? updated : previous);
      setSnackMessage(action === 'grant-trial' ? `Đã cấp 30 ngày dùng thử cho ${user.email}`
        : updated.isSuspended ? `Đã khóa ${user.email}` : `Đã mở khóa ${user.email}`);
    } catch (error) {
      setSnackMessage(error instanceof Error ? error.message : 'Không thể cập nhật tài khoản.');
    }
  };

  const handleExportCsv = () => {
    const headers = 'ID,Họ tên,Email,Gói cước,Trạng thái thuê bao,Ngày đăng ký,Hoạt động cuối,Chuỗi streak,Khóa tài khoản\n';
    const rows = filteredUsers
      .map(
        u =>
          `"${u.id}","${u.name}","${u.email}","${u.plan.toUpperCase()}","${u.subscription_status}","${u.createdAt}","${u.lastActive}","${u.streakCount || 0}","${u.isSuspended ? 'Bị khóa' : 'Bình thường'}"`
      )
      .join('\n');

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + headers + rows;
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Finora_Users_List_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setSnackMessage(`Đã xuất danh sách ${filteredUsers.length} người dùng ra file CSV!`);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setPlanFilter('all');
    setStatusFilter('all');
    setPage(0);
  };

  if (loadError) return <Alert severity="error">{loadError}</Alert>;
  if (!loaded) return <LinearProgress aria-label="Đang tải tài khoản" />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Alert severity="success" icon={<EyeOff size={18} />} sx={{ borderRadius: '6px' }}>
        Trang này hiển thị hồ sơ tài khoản, gói cước và trạng thái đăng nhập.
      </Alert>

      {/* 1. Executive User Analytics KPI Grid */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' },
          gap: 2.5
        }}
      >
        <MetricCard
          title="Tổng Tài Khoản Người Dùng"
          value={`${userMetrics.total} người`}
          secondary={`${userMetrics.activeCount} tài khoản không bị khóa`}
          icon={<Users size={18} />}
          module="accounts"
          status="info"
        />

        <MetricCard
          title="VIP Gold (Bản quyền & Thử nghiệm)"
          value={`${userMetrics.goldCount} tài khoản`}
          secondary={`${userMetrics.trialingCount} đang trải nghiệm 30 ngày VIP`}
          icon={<Crown size={18} color={GOLD_COLOR_TOKENS.goldMetallic} />}
          module="investments"
          status="success"
        />

        <MetricCard
          title="Finora Pro (Bản quyền Năm)"
          value={`${userMetrics.proCount} tài khoản`}
          secondary="Không giới hạn ví & báo cáo"
          icon={<Sparkles size={18} />}
          module="income"
          status="success"
        />

        <MetricCard
          title="Tỷ lệ tài khoản có gói trả phí"
          value={`${userMetrics.conversionRate}%`}
          secondary={`${userMetrics.paidCount} khách hàng trả phí thực tế`}
          icon={<CheckCircle2 size={18} />}
          module="budgets"
          status="success"
        />
      </Box>

      {/* 2. User Management BaseCard with Filters and Actions */}
      <BaseCard>
        {/* Toolbar Header */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2.5, flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              Danh Sách Người Dùng & Phân Tầng Khách Hàng ({filteredUsers.length}/{users.length})
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Quản lý siêu dữ liệu thuê bao, chu kỳ dùng thử 30 ngày VIP Gold và bảo mật truy cập
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
            <FinoraButton
              variant="secondary"
              size="small"
              startIcon={<Download size={14} />}
              onClick={handleExportCsv}
            >
              Xuất danh sách CSV
            </FinoraButton>
          </Box>
        </Box>

<ResponsiveFilterPanel title="Bộ lọc tài khoản quản trị" summary={`${filteredUsers.length} tài khoản · ${planFilter === 'all' ? 'Tất cả gói' : planFilter}${searchQuery ? ' · ' + searchQuery : ''}`} activeCount={Number(Boolean(searchQuery)) + Number(planFilter !== 'all') + Number(statusFilter !== 'all')} onReset={handleResetFilters}>
        {/* Multi-Filters Bar */}
        <Box
          sx={{
            display: 'flex',
            gap: 1.5,
            mb: 2.5,
            flexWrap: 'wrap',
            alignItems: 'center',
            p: 1.5,
            borderRadius: '6px',
            bgcolor: 'action.hover'
          }}
        >
          <TextField
            size="small"
            placeholder="Tìm theo tên, email, ID người dùng..."
            value={searchQuery}
            onChange={e => {
              setSearchQuery(e.target.value);
              setPage(0);
            }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Search size={16} />
                  </InputAdornment>
                )
              }
            }}
            sx={{ flex: 1, minWidth: 240 }}
          />

          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel>Gói cước</InputLabel>
            <Select
              value={planFilter}
              label="Gói cước"
              onChange={e => {
                setPlanFilter(e.target.value as any);
                setPage(0);
              }}
            >
              <MenuItem value="all">Tất cả gói</MenuItem>
              <MenuItem value="gold">VIP Gold</MenuItem>
              <MenuItem value="pro">Finora Pro</MenuItem>
              <MenuItem value="free">Starter Free</MenuItem>
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: 170 }}>
            <InputLabel>Trạng thái</InputLabel>
            <Select
              value={statusFilter}
              label="Trạng thái"
              onChange={e => {
                setStatusFilter(e.target.value as any);
                setPage(0);
              }}
            >
              <MenuItem value="all">Tất cả trạng thái</MenuItem>
              <MenuItem value="trialing">Đang dùng thử Gold</MenuItem>
              <MenuItem value="active">Đang hoạt động</MenuItem>
              <MenuItem value="expired">Đã hết hạn dùng thử</MenuItem>
              <MenuItem value="suspended">Đã tạm khóa</MenuItem>
            </Select>
          </FormControl>

          {(searchQuery || planFilter !== 'all' || statusFilter !== 'all') && (
            <FinoraButton
              variant="secondary"
              size="small"
              startIcon={<RotateCcw size={13} />}
              onClick={handleResetFilters}
            >
              Xóa bộ lọc
            </FinoraButton>
          )}
        </Box>


</ResponsiveFilterPanel>
        {/* User Table */}
        <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '6px', maxHeight: 580, overflowY: 'auto' }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 600, bgcolor: 'background.paper' }}>Khách hàng</TableCell>
                <TableCell sx={{ fontWeight: 600, bgcolor: 'background.paper' }}>Đăng nhập</TableCell>
                <TableCell sx={{ fontWeight: 600, bgcolor: 'background.paper' }}>Gói dịch vụ</TableCell>
                <TableCell sx={{ fontWeight: 600, bgcolor: 'background.paper' }}>Thời hạn dùng thử</TableCell>
                <TableCell sx={{ fontWeight: 600, bgcolor: 'background.paper' }}>Ngày đăng ký</TableCell>
                <TableCell sx={{ fontWeight: 600, bgcolor: 'background.paper' }}>Hoạt động cuối</TableCell>
                <TableCell sx={{ fontWeight: 600, bgcolor: 'background.paper' }}>Trạng thái</TableCell>
                <TableCell align="right" sx={{ fontWeight: 600, bgcolor: 'background.paper' }}>Thao tác</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {paginatedUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                    Không tìm thấy tài khoản nào khớp với điều kiện lọc.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedUsers.map(user => {
                  const isGold = user.plan === 'gold';
                  const isPro = user.plan === 'pro';
                  const isTrialing = user.subscription_status === 'trialing';

                  return (
                    <TableRow
                      key={user.id}
                      hover
                      sx={{
                        bgcolor: user.isSuspended ? 'rgba(239, 68, 68, 0.04)' : undefined,
                        cursor: 'pointer'
                      }}
                      onClick={() => handleInspectUser(user)}
                    >
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                          <Avatar
                            sx={{
                              width: 32,
                              height: 32,
                              fontSize: 12,
                              fontWeight: 600,
                              bgcolor: isGold ? GOLD_COLOR_TOKENS.goldMetallic : isPro ? '#0284C7' : '#64748B',
                              color: '#FFFFFF'
                            }}
                          >
                            {user.name ? user.name.slice(0, 2).toUpperCase() : 'US'}
                          </Avatar>
                          <Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                {user.name}
                              </Typography>
                              {user.streakCount && user.streakCount > 5 ? (
                                <Tooltip title={`Chuỗi tích sản: ${user.streakCount} ngày liên tiếp`}>
                                  <Box sx={{ display: 'flex', alignItems: 'center', color: '#F59E0B' }}>
                                    <Flame size={13} />
                                    <span style={{ fontSize: 10.5, fontWeight: 600 }}>{user.streakCount}</span>
                                  </Box>
                                </Tooltip>
                              ) : null}
                            </Box>
                            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: 11 }}>
                              {user.email}
                            </Typography>
                          </Box>
                        </Box>
                      </TableCell>

                      <TableCell sx={{ fontSize: 12 }}>
                        <Chip
                          label={user.type_method_login === 'google' ? 'Google OAuth' : 'Email/Pass'}
                          size="small"
                          sx={{ height: 19, fontSize: 10, borderRadius: '3px' }}
                        />
                      </TableCell>

                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          {isGold && <Crown size={13} color={GOLD_COLOR_TOKENS.goldMetallic} />}
                          <Typography
                            variant="body2"
                            sx={{
                              fontWeight: isGold || isPro ? 600 : 600,
                              color: isGold ? GOLD_COLOR_TOKENS.goldMetallic : isPro ? '#0284C7' : 'text.primary',
                              fontSize: 12.5
                            }}
                          >
                            {isGold ? 'Finora Gold VIP' : isPro ? 'Finora Pro' : 'Starter Free'}
                          </Typography>
                        </Box>
                      </TableCell>

                      <TableCell>
                        {isTrialing ? (
                          <Box sx={{ minWidth: 100 }}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                              <Typography variant="caption" sx={{ fontWeight: 600, color: 'warning.main', fontSize: 11 }}>
                                {user.trialDaysRemaining == null ? 'Chưa có ngày hết hạn' : `Còn ${user.trialDaysRemaining} ngày`}
                              </Typography>
                            </Box>
                            <LinearProgress
                              variant="determinate"
                              value={Math.min(100, ((user.trialDaysRemaining ?? 0) / 30) * 100)}
                              sx={{
                                height: 5,
                                borderRadius: 3,
                                bgcolor: 'rgba(245, 158, 11, 0.15)',
                                '& .MuiLinearProgress-bar': { bgcolor: '#F59E0B' }
                              }}
                            />
                          </Box>
                        ) : (
                          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                            {user.subscription_status === 'active' ? 'Đã kích hoạt bản quyền' : 'Không áp dụng'}
                          </Typography>
                        )}
                      </TableCell>

                      <TableCell sx={{ fontSize: 12 }}>
                        {formatVnDate(user.createdAt)}
                      </TableCell>

                      <TableCell sx={{ fontSize: 12 }}>
                        {formatVnDate(user.lastActive)}
                      </TableCell>

                      <TableCell>
                        {user.isSuspended ? (
                          <StatusBadge label="Đã tạm khóa" status="danger" size="small" />
                        ) : isTrialing ? (
                          <StatusBadge label="Dùng thử Gold" status="warning" size="small" />
                        ) : user.subscription_status === 'expired' ? (
                          <StatusBadge label="Hết hạn thử" status="neutral" size="small" />
                        ) : (
                          <StatusBadge label="Hoạt động" status="success" size="small" />
                        )}
                      </TableCell>

                      <TableCell align="right" onClick={e => e.stopPropagation()}>
                        <Tooltip title="Thao tác">
                          <IconButton
                            size="small"
                            onClick={e => handleOpenMenu(e, user)}
                            sx={{ color: 'text.secondary', '&:hover': { color: 'text.primary' } }}
                          >
                            <MoreVertical size={16} />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>

        {/* Phân trang */}
        <TablePagination
          rowsPerPageOptions={[5, 10, 25, 50]}
          component="div"
          count={filteredUsers.length}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={(_, newPage) => setPage(newPage)}
          onRowsPerPageChange={e => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
          labelRowsPerPage="Người dùng mỗi trang:"
          labelDisplayedRows={({ from, to, count }) => `${from}–${to} trên tổng số ${count}`}
          sx={{ borderTop: '1px solid var(--border-subtle)', mt: 1 }}
        />

        {/* Action Menu Dropdown */}
        <Menu
          anchorEl={menuAnchorEl}
          open={Boolean(menuAnchorEl)}
          onClose={handleCloseMenu}
          transformOrigin={{ horizontal: 'right', vertical: 'top' }}
          anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        >
          {activeUser && (
            <MenuItem onClick={() => handleInspectUser(activeUser)}>
              <ListItemIcon sx={{ minWidth: 28 }}><Info size={15} color="#0284C7" /></ListItemIcon>
              <ListItemText primary="Xem hồ sơ chi tiết" />
            </MenuItem>
          )}

          {activeUser && (
            <MenuItem onClick={() => updateUser(activeUser, 'grant-trial')}>
              <ListItemIcon sx={{ minWidth: 28 }}><Crown size={15} color={GOLD_COLOR_TOKENS.goldMetallic} /></ListItemIcon>
              <ListItemText primary="Cấp thêm 30 ngày VIP Gold" />
            </MenuItem>
          )}

          {activeUser && (
            <MenuItem onClick={() => {
              handleCloseMenu();
              try {
                navigator.clipboard.writeText(activeUser.email);
                setSnackMessage(`Đã sao chép email: ${activeUser.email}`);
              } catch {}
            }}>
              <ListItemIcon sx={{ minWidth: 28 }}><Copy size={15} /></ListItemIcon>
              <ListItemText primary="Sao chép địa chỉ email" />
            </MenuItem>
          )}

          <Divider />

          {activeUser && (
            <MenuItem
              onClick={() => updateUser(activeUser, 'toggle-suspend')}
              sx={{ color: activeUser.isSuspended ? 'success.main' : 'error.main' }}
            >
              <ListItemIcon sx={{ minWidth: 28 }}>
                {activeUser.isSuspended ? <Unlock size={15} color="#4F6D35" /> : <Lock size={15} color="#EF4444" />}
              </ListItemIcon>
              <ListItemText primary={activeUser.isSuspended ? 'Kích hoạt lại tài khoản' : 'Tạm khóa tài khoản này'} />
            </MenuItem>
          )}
        </Menu>
      </BaseCard>

      {/* User Detail Inspection Modal */}
      <Dialog
        open={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        maxWidth="sm"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: '8px' } } }}
      >
        <DialogTitle sx={{ fontWeight: 600, pb: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Info size={18} color="#4F6D35" />
            <span>Hồ Sơ & Thống Kê Người Dùng</span>
          </Box>
        </DialogTitle>
        <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {selectedUser && (
            <>
              {/* Header profile summary */}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2, borderRadius: '6px', bgcolor: 'action.hover' }}>
                <Avatar
                  sx={{
                    width: 52,
                    height: 52,
                    fontSize: 20,
                    fontWeight: 600,
                    bgcolor: selectedUser.plan === 'gold' ? GOLD_COLOR_TOKENS.goldMetallic : '#0284C7',
                    color: '#fff'
                  }}
                >
                  {selectedUser.name.slice(0, 2).toUpperCase()}
                </Avatar>
                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
                    {selectedUser.name}
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: 13 }}>
                    {selectedUser.email}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11, display: 'block', mt: 0.5 }}>
                    Mã định danh: <code>{selectedUser.id}</code>
                  </Typography>
                </Box>
              </Box>

              {/* Status details grid */}
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: '6px' }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                    Gói dịch vụ hiện tại
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5 }}>
                    {selectedUser.plan === 'gold' && <Crown size={14} color={GOLD_COLOR_TOKENS.goldMetallic} />}
                    <Typography variant="subtitle2" sx={{ fontWeight: 600, color: selectedUser.plan === 'gold' ? GOLD_COLOR_TOKENS.goldMetallic : 'inherit' }}>
                      {selectedUser.plan === 'gold' ? 'Finora Gold VIP' : selectedUser.plan === 'pro' ? 'Finora Pro' : 'Starter Free'}
                    </Typography>
                  </Box>
                </Paper>

                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: '6px' }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                    Trạng thái tài khoản
                  </Typography>
                  <Box sx={{ mt: 0.5 }}>
                    <StatusBadge
                      label={selectedUser.isSuspended ? 'Tạm khóa' : selectedUser.subscription_status === 'trialing' ? 'Đang dùng thử' : 'Hoạt động tốt'}
                      status={selectedUser.isSuspended ? 'danger' : selectedUser.subscription_status === 'trialing' ? 'warning' : 'success'}
                      size="small"
                    />
                  </Box>
                </Paper>

                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: '6px' }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                    Ngày đăng ký
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600, mt: 0.5 }}>
                    {formatVnDate(selectedUser.createdAt)}
                  </Typography>
                </Paper>

                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: '6px' }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                    Hoạt động gần nhất
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600, mt: 0.5 }}>
                    {formatVnDate(selectedUser.lastActive)}
                  </Typography>
                </Paper>
              </Box>

              {/* Administrative actions */}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                  Thao tác Quản trị Trực tiếp:
                </Typography>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  <FinoraButton
                    variant="secondary"
                    size="small"
                    startIcon={<Crown size={14} color={GOLD_COLOR_TOKENS.goldMetallic} />}
                    onClick={() => updateUser(selectedUser, 'grant-trial')}
                  >
                    Tặng 30 ngày VIP Gold
                  </FinoraButton>

                  <FinoraButton
                    variant={selectedUser.isSuspended ? 'primary' : 'danger'}
                    size="small"
                    startIcon={selectedUser.isSuspended ? <Unlock size={14} /> : <Lock size={14} />}
                    onClick={() => {
                      updateUser(selectedUser, 'toggle-suspend');
                      setDetailModalOpen(false);
                    }}
                  >
                    {selectedUser.isSuspended ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}
                  </FinoraButton>
                </Box>
              </Box>
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 1.5 }}>
          <FinoraButton variant="secondary" size="small" onClick={() => setDetailModalOpen(false)}>
            Đóng
          </FinoraButton>
        </DialogActions>
      </Dialog>

      {/* Toast Notification */}
      <Snackbar
        open={Boolean(snackMessage)}
        autoHideDuration={3500}
        onClose={() => setSnackMessage(null)}
        message={snackMessage}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </Box>
  );
}
