import { useState, useMemo, useEffect } from 'react';
import { PrivateAmount } from '../../components/common/PrivateAmount';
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
  TablePagination,
  IconButton,
  LinearProgress,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Checkbox,
  FormControlLabel,
  Alert,
  Snackbar,
  Chip
} from '@mui/material';
import {
  Check,
  Plus,
  Crown,
  Search,
  Edit3,
  Save,
  RotateCcw,
  Sliders
} from 'lucide-react';
import { BaseCard } from '../../components/ui/CardVariants';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { FinoraButton } from '../../components/ui/FinoraButton';
import { money } from '../../lib/finance';
import { GOLD_COLOR_TOKENS } from '../../lib/subscription';
import { formatVnDate } from '../../lib/dateUtils';
import { authenticatedApi } from '../../services/authenticatedApi';
import type { SubscriptionPlan } from '../../server/db/database';
import { MuiNumberInput } from '../../components/mui/MuiInputs';

export interface PlanDefinition {
  id: string;
  name: string;
  code: 'FREE' | 'VIP_GOLD' | 'PRO';
  price: number;
  originalPrice?: number;
  period: string;
  billingCycle: 'monthly' | 'annual';
  activeSubscribers: number;
  features: string[];
  status: 'active' | 'archived';
  badge?: string;
  isGold?: boolean;
  isTrial?: boolean;
}

export interface SubscriptionRecord {
  id: string;
  email: string;
  plan: string;
  start: string;
  renewal: string;
  status: 'active' | 'trialing' | 'expired' | 'neutral' | 'suspended' | 'canceled';
  isGold?: boolean;
}

export interface ServicePermissionItem {
  id: string;
  name: string;
  description: string;
  category: string;
}

const FINORA_SERVICES: ServicePermissionItem[] = [
  {
    id: 'accounts_unlimited',
    name: 'Quản lý tài khoản ngân hàng & ví (Không giới hạn)',
    description: 'Starter Free chỉ tối đa 2 tài khoản; Gói nâng cao mở không giới hạn',
    category: 'Tài khoản'
  },
  {
    id: 'budgets_advanced',
    name: 'Ngân sách chi tiêu đa danh mục & Cảnh báo bội chi',
    description: 'Thiết lập hạn mức chi tiêu cho từng hạng mục kèm cảnh báo theo thời gian thực',
    category: 'Ngân sách'
  },
  {
    id: 'transactions_basic',
    name: 'Ghi chép & Phân loại giao dịch thông minh',
    description: 'Tự động gắn thẻ thu chi, nhận diện hóa đơn và quét mã QR',
    category: 'Giao dịch'
  },
  {
    id: 'ai_webmcp_assistant',
    name: 'Trợ lý AI Phân tích tài chính & Giao thức WebMCP',
    description: 'Hỗ trợ bởi Google Gemini, truy vấn dòng tiền bằng câu lệnh tự nhiên',
    category: 'Trí tuệ nhân tạo'
  },
  {
    id: 'smart_ledger',
    name: 'Smart Ledger: Phân tách vốn đầu tư & Lãi lỗ thực nhận',
    description: 'Bóc tách dòng tiền chi tiêu tiêu dùng với dòng tiền rót vào tài sản sinh lời',
    category: 'Đầu tư'
  },
  {
    id: 'speedometer_gauges',
    name: 'Speedometer Gauges: 4 cấp độ an toàn tài chính',
    description: 'Cụm đồng hồ công tơ mét đo lường đệm dự phòng khẩn cấp & áp lực nợ',
    category: 'Chỉ số sức khỏe'
  },
  {
    id: 'recurring_automation',
    name: 'Tự động hóa giao dịch định kỳ (Auto-recurring)',
    description: 'Tự động ghi nhận tiền lương, tiền trọ, lãi vay và các gói thuê bao định kỳ',
    category: 'Tự động hóa'
  },
  {
    id: 'stock_gold_realtime',
    name: 'Tự động cập nhật tỷ giá Vàng SJC, Cổ phiếu & Lãi kép',
    description: 'Tích hợp dữ liệu thị trường tài chính trực tiếp và tính toán lãi lũy kế',
    category: 'Thị trường'
  },
  {
    id: 'export_reports',
    name: 'Xuất báo cáo tài chính chuyên sâu (Excel / PDF / CSV)',
    description: 'Kết xuất file báo cáo dòng tiền, bảng cân đối tài sản và lịch sử thuế',
    category: 'Báo cáo'
  },
  {
    id: 'offline_cloud_sync',
    name: 'Đồng bộ đám mây đa thiết bị Offline-first & Khôi phục tự động',
    description: 'Hoạt động mượt mà khi mất mạng và đồng bộ mã hóa khi kết nối lại',
    category: 'Hạ tầng'
  },
  {
    id: 'vip_priority_support',
    name: 'Ưu tiên hỗ trợ kỹ thuật 24/7 & Cố vấn tài chính chuyên biệt',
    description: 'Kênh hỗ trợ hotline riêng và giải đáp chuyên sâu bài toán tích sản',
    category: 'Dịch vụ'
  }
];

type SubscriptionUser = {
  id: string;
  email: string;
  role?: 'admin' | 'user';
  plan: 'free' | 'pro' | 'gold';
  current_plan_id?: string;
  subscription_status?: 'active' | 'trialing' | 'expired' | 'free' | 'canceled';
  trial_started_at?: string;
  trial_ends_at?: string;
  proExpiresAt?: string;
  createdAt: string;
  isSuspended: boolean;
};

function asPlanDefinition(plan: SubscriptionPlan, users: SubscriptionUser[]): PlanDefinition {
  return {
    ...plan,
    period: plan.billingPeriod,
    activeSubscribers: users.filter(user => user.current_plan_id === plan.id && !user.isSuspended &&
      user.subscription_status !== 'expired' && (!user.proExpiresAt || Date.parse(user.proExpiresAt) > Date.now())).length,
    status: plan.isActive ? 'active' : 'archived',
    isTrial: plan.id === 'plan-trial',
    isGold: plan.tier === 'gold'
  };
}

export function AdminSubscriptionsView() {
  const [plans, setPlans] = useState<PlanDefinition[]>([]);
  const [permissions, setPermissions] = useState<Record<string, string[]>>({});
  const [savedPermissions, setSavedPermissions] = useState<Record<string, string[]>>({});
  const [users, setUsers] = useState<SubscriptionUser[]>([]);
  const [loadError, setLoadError] = useState('');
  const [operationError, setOperationError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // Edit Plan Dialog State
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PlanDefinition | null>(null);
  const [featuresText, setFeaturesText] = useState('');

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    Promise.all([
      authenticatedApi<SubscriptionPlan[]>('/api/admin/plans', options),
      authenticatedApi<Record<string, string[]>>('/api/admin/plan-permissions', options),
      authenticatedApi<SubscriptionUser[]>('/api/admin/users', options)
    ]).then(([storedPlans, storedPermissions, storedUsers]) => {
      if (controller.signal.aborted) return;
      const subscribers = storedUsers.filter(user => user.role !== 'admin');
      setUsers(subscribers);
      setPlans(storedPlans.map(plan => asPlanDefinition(plan, subscribers)));
      setPermissions(storedPermissions);
      setSavedPermissions(storedPermissions);
      setLoaded(true);
    }).catch(error => { if (!controller.signal.aborted) setLoadError(error.message); });
    return () => controller.abort();
  }, []);

  const filteredSubs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.map((user): SubscriptionRecord => {
      const plan = plans.find(item => item.id === user.current_plan_id);
      const status = user.proExpiresAt && Date.parse(user.proExpiresAt) <= Date.now()
        ? 'expired' : user.subscription_status;
      return {
        id: user.id, email: user.email, plan: plan?.name ?? user.plan.toUpperCase(),
        start: user.trial_started_at || (user.plan === 'free' ? user.createdAt : ''),
        renewal: user.trial_ends_at || user.proExpiresAt || '',
        isGold: user.plan === 'gold',
        status: user.isSuspended ? 'suspended' : status === 'free' || !status ? 'neutral' : status
      };
    }).filter(sub => sub.email.toLowerCase().includes(q) || sub.plan.toLowerCase().includes(q));
  }, [searchQuery, plans, users]);

  const paginatedSubs = useMemo(() => {
    return filteredSubs.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);
  }, [filteredSubs, page, rowsPerPage]);

  const handleOpenEditPlan = (plan: PlanDefinition) => {
    setOperationError('');
    setEditingPlan({ ...plan });
    setFeaturesText(plan.features.join('\n'));
    setEditDialogOpen(true);
  };

  const handleSavePlan = async () => {
    if (!editingPlan) return;
    const updatedFeatures = featuresText
      .split('\n')
      .map(f => f.trim())
      .filter(Boolean);

    const updated: PlanDefinition = {
      ...editingPlan,
      features: updatedFeatures
    };

    setSaving(true);
    setOperationError('');
    try {
      const saved = await authenticatedApi<SubscriptionPlan>(
        `/api/admin/plans/${encodeURIComponent(updated.id)}`, {
          method: 'POST',
          body: JSON.stringify({
            name: updated.name, price: updated.price, originalPrice: updated.originalPrice,
            billingPeriod: updated.period, billingCycle: updated.billingCycle, badge: updated.badge,
            features: updated.features, isActive: updated.status === 'active'
          })
        }
      );
      const definition = asPlanDefinition(saved, users);
      setPlans(previous => previous.some(plan => plan.id === saved.id)
        ? previous.map(plan => plan.id === saved.id ? definition : plan)
        : [...previous, definition]);
      setEditDialogOpen(false);
      setToastMessage(`Đã cập nhật gói giá "${saved.name}".`);
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : 'Không thể cập nhật gói giá.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePermission = (planId: string, serviceId: string) => {
    if (saving) return;
    setPermissions(previous => {
      const list = previous[planId] || [];
      return { ...previous, [planId]: list.includes(serviceId) ? list.filter(id => id !== serviceId) : [...list, serviceId] };
    });
  };

  const handleSavePermissionsMatrix = async () => {
    setSaving(true);
    setOperationError('');
    try {
      const saved = await authenticatedApi<Record<string, string[]>>('/api/admin/plan-permissions', {
        method: 'POST', body: JSON.stringify(permissions)
      });
      setPermissions(saved);
      setSavedPermissions(saved);
      setToastMessage('Đã lưu ma trận phân quyền.');
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : 'Không thể lưu ma trận phân quyền.');
    } finally {
      setSaving(false);
    }
  };

  if (loadError) return <Alert severity="error">{loadError}</Alert>;
  if (!loaded) return <LinearProgress aria-label="Đang tải dữ liệu thuê bao" />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {operationError && !editDialogOpen && <Alert severity="error">{operationError}</Alert>}

      {/* 1. Plans Cards with Direct Edit Action */}
      <Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1.5 }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              Quản Lý Gói Giá & Ưu Đãi SaaS ({plans.length} gói cước)
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Thiết lập giá niêm yết, chu kỳ tính phí và các quyền lợi đặc thù của từng phân tầng người dùng
            </Typography>
          </Box>

          <FinoraButton
            variant="secondary"
            size="small"
            startIcon={<Plus size={15} />}
            onClick={() => {
              const newPlan: PlanDefinition = {
                id: `plan-custom-${Date.now()}`,
                code: 'PRO',
                name: 'Gói Ưu Đãi Mới',
                price: 299000,
                period: '6 tháng',
                billingCycle: 'monthly',
                activeSubscribers: 0,
                features: ['Tính năng chuyên biệt', 'Hỗ trợ nâng cao'],
                status: 'active'
              };
              handleOpenEditPlan(newPlan);
            }}
          >
            Thêm gói giá mới
          </FinoraButton>
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' }, gap: 2.5 }}>
          {plans.map(p => (
            <BaseCard
              key={p.id}
              sx={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                border: p.isGold ? `1.5px solid ${GOLD_COLOR_TOKENS.goldBorder}` : undefined,
                bgcolor: p.isGold ? 'rgba(197, 160, 89, 0.04)' : undefined,
                position: 'relative'
              }}
            >
              <Box>
                {/* Header */}
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                    {p.isGold && <Crown size={15} color={GOLD_COLOR_TOKENS.goldMetallic} />}
                    <Typography
                      variant="subtitle2"
                      sx={{
                        fontWeight: 600,
                        color: p.isGold ? GOLD_COLOR_TOKENS.goldMetallic : 'inherit',
                        fontSize: 14.5
                      }}
                    >
                      {p.name}
                    </Typography>
                  </Box>
                  <Tooltip title="Chỉnh sửa chi tiết gói giá này">
                    <IconButton
                      size="small"
                      onClick={() => handleOpenEditPlan(p)}
                      sx={{
                        color: 'text.secondary',
                        bgcolor: 'action.hover',
                        borderRadius: '4px',
                        '&:hover': { color: 'primary.main', bgcolor: 'primary.light' }
                      }}
                    >
                      <Edit3 size={14} />
                    </IconButton>
                  </Tooltip>
                </Box>

                {/* Badge if exists */}
                {p.badge && (
                  <Chip
                    label={p.badge}
                    size="small"
                    sx={{
                      height: 19,
                      fontSize: 10,
                      fontWeight: 600,
                      borderRadius: '3px',
                      mb: 1,
                      bgcolor: p.isGold ? 'rgba(197, 160, 89, 0.18)' : 'rgba(16, 185, 129, 0.15)',
                      color: p.isGold ? GOLD_COLOR_TOKENS.goldMetallic : '#4F6D35',
                      border: '1px solid',
                      borderColor: p.isGold ? GOLD_COLOR_TOKENS.goldBorder : 'rgba(16, 185, 129, 0.3)'
                    }}
                  />
                )}

                {/* Price Display */}
                <Box sx={{ mb: 1 }}>
                  {p.originalPrice && p.originalPrice > p.price && (
                    <Typography
                      variant="caption"
                      sx={{
                        textDecoration: 'line-through',
                        color: 'text.secondary',
                        display: 'block',
                        fontSize: 12
                      }}
                    >
                      {<PrivateAmount>{money(p.originalPrice)}</PrivateAmount>}
                    </Typography>
                  )}
                  <Typography
                    variant="h5"
                    sx={{
                      fontWeight: 600,
                      color: p.isGold ? GOLD_COLOR_TOKENS.goldMetallic : 'primary.main'
                    }}
                  >
                    {p.price === 0 ? '0 ₫' : money(p.price)}
                    <Typography component="span" variant="caption" sx={{ color: 'text.secondary', ml: 0.5 }}>
                      /{p.period}
                    </Typography>
                  </Typography>
                </Box>

                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 2 }}>
                  <strong>{p.activeSubscribers}</strong> thuê bao đang sử dụng
                </Typography>

                {/* Feature bullets */}
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, borderTop: '1px solid var(--border-subtle)', pt: 1.5 }}>
                  {p.features.map(f => (
                    <Box key={f} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, fontSize: 12 }}>
                      <Check
                        size={13}
                        style={{
                          color: p.isGold ? GOLD_COLOR_TOKENS.goldMetallic : '#4F6D35',
                          flexShrink: 0,
                          marginTop: 3
                        }}
                      />
                      <span>{f}</span>
                    </Box>
                  ))}
                </Box>
              </Box>

              <Box sx={{ mt: 2, pt: 1.5, borderTop: '1px dashed var(--border-subtle)' }}>
                <FinoraButton
                  fullWidth
                  variant="secondary"
                  size="small"
                  startIcon={<Edit3 size={13} />}
                  onClick={() => handleOpenEditPlan(p)}
                >
                  Sửa giá & đặc quyền
                </FinoraButton>
              </Box>
            </BaseCard>
          ))}
        </Box>
      </Box>

      {/* 2. Interactive Service Permission Matrix by Pricing Plan */}
      <BaseCard>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Sliders size={18} color="#4F6D35" />
              <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                Ma Trận Tích Chọn Phân Quyền Các Dịch Vụ Theo Gói Giá
              </Typography>
            </Box>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Tích chọn hoặc bỏ chọn để bật/tắt quyền truy cập từng dịch vụ cho từng cấp độ gói. Hệ thống sẽ lập tức cập nhật kiểm soát truy cập (Access Control) người dùng.
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <FinoraButton
              variant="secondary"
              size="small"
              startIcon={<RotateCcw size={14} />}
              disabled={saving} onClick={() => setPermissions(savedPermissions)}
            >
              Hoàn tác thay đổi
            </FinoraButton>

            <FinoraButton
              variant="primary"
              size="small"
              startIcon={<Save size={14} />}
              disabled={saving} onClick={handleSavePermissionsMatrix}
            >
              Lưu cấu hình phân quyền
            </FinoraButton>
          </Box>
        </Box>

        <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '6px', overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: 'action.hover' }}>
                <TableCell sx={{ fontWeight: 600, minWidth: 260 }}>Tính năng / Phân hệ Dịch vụ</TableCell>
                <TableCell sx={{ fontWeight: 600, width: 110 }}>Phân loại</TableCell>
                {plans.map(p => (
                  <TableCell
                    key={p.id}
                    align="center"
                    sx={{
                      fontWeight: 600,
                      minWidth: 140,
                      color: p.isGold ? GOLD_COLOR_TOKENS.goldMetallic : 'inherit',
                      bgcolor: p.isGold ? 'rgba(197, 160, 89, 0.05)' : undefined
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
                      {p.isGold && <Crown size={12} color={GOLD_COLOR_TOKENS.goldMetallic} />}
                      <span>{p.name}</span>
                    </Box>
                    <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: 10.5 }}>
                      {p.price === 0 ? '0 ₫' : money(p.price)}
                    </Typography>
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {FINORA_SERVICES.map((srv, idx) => (
                <TableRow
                  key={srv.id}
                  hover
                  sx={{ bgcolor: idx % 2 === 0 ? 'background.paper' : 'action.hover' }}
                >
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 600, fontSize: 13 }}>
                      {srv.name}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: 11 }}>
                      {srv.description}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={srv.category}
                      size="small"
                      sx={{ height: 20, fontSize: 10, borderRadius: '3px' }}
                    />
                  </TableCell>
                  {plans.map(p => {
                    const isGranted = (permissions[p.id] || []).includes(srv.id);
                    return (
                      <TableCell
                        key={p.id}
                        align="center"
                        sx={{
                          bgcolor: p.isGold ? 'rgba(197, 160, 89, 0.03)' : undefined,
                          cursor: 'pointer'
                        }}
                        onClick={() => handleTogglePermission(p.id, srv.id)}
                      >
                        <Checkbox
                          checked={isGranted}
                          onChange={() => handleTogglePermission(p.id, srv.id)}
                          size="small"
                          sx={{
                            color: p.isGold ? GOLD_COLOR_TOKENS.goldMetallic : 'primary.main',
                            '&.Mui-checked': {
                              color: p.isGold ? GOLD_COLOR_TOKENS.goldMetallic : '#4F6D35'
                            }
                          }}
                        />
                        <Typography
                          variant="caption"
                          sx={{
                            display: 'block',
                            fontSize: 10.5,
                            fontWeight: isGranted ? 700 : 500,
                            color: isGranted ? (p.isGold ? GOLD_COLOR_TOKENS.goldMetallic : 'success.main') : 'text.disabled'
                          }}
                        >
                          {isGranted ? 'Được dùng' : 'Khóa'}
                        </Typography>
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </BaseCard>

      {/* 3. Subscriptions Lifecycle Monitor */}
      <BaseCard>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1.5 }}>
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              Thuê bao hiện có ({filteredSubs.length})
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Trạng thái gói và ngày hết hạn từ dữ liệu tài khoản
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <TextField
              size="small"
              placeholder="Tìm theo email, gói..."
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
              sx={{ minWidth: 200 }}
            />
          </Box>
        </Box>

        <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: '6px', maxHeight: 540, overflowY: 'auto' }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 600, bgcolor: 'background.paper' }}>Khách hàng</TableCell>
                <TableCell sx={{ fontWeight: 600, bgcolor: 'background.paper' }}>Gói dịch vụ</TableCell>
                <TableCell sx={{ fontWeight: 600, bgcolor: 'background.paper' }}>Ngày bắt đầu</TableCell>
                <TableCell sx={{ fontWeight: 600, bgcolor: 'background.paper' }}>Ngày gia hạn / Hết hạn</TableCell>
                <TableCell sx={{ fontWeight: 600, bgcolor: 'background.paper' }}>Trạng thái</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {paginatedSubs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                    Không tìm thấy dữ liệu thuê bao phù hợp.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedSubs.map(sub => (
                  <TableRow key={sub.id} hover>
                    <TableCell sx={{ fontWeight: 600 }}>{sub.email}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        {sub.isGold && <Crown size={12} color={GOLD_COLOR_TOKENS.goldMetallic} />}
                        <span
                          style={{
                            fontWeight: sub.isGold ? 700 : 500,
                            color: sub.isGold ? GOLD_COLOR_TOKENS.goldMetallic : 'inherit'
                          }}
                        >
                          {sub.plan}
                        </span>
                      </Box>
                    </TableCell>
                    <TableCell sx={{ fontSize: 12 }}>{sub.start ? formatVnDate(sub.start) : '—'}</TableCell>
                    <TableCell sx={{ fontSize: 12, fontWeight: 600 }}>
                      {sub.renewal ? formatVnDate(sub.renewal) : '—'}
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        label={
                          sub.status === 'canceled' ? 'Đã hủy' : sub.status === 'suspended' ? 'Đã khóa' : sub.status === 'active'
                            ? 'Đang hoạt động'
                            : sub.status === 'trialing'
                              ? 'Dùng thử Gold'
                              : sub.status === 'expired'
                                ? 'Đã hết hạn'
                                : 'Miễn phí'
                        }
                        status={
                          sub.status === 'suspended' ? 'danger' : sub.status === 'canceled' ? 'neutral' : sub.status === 'active'
                            ? 'success'
                            : sub.status === 'trialing'
                              ? 'warning'
                              : sub.status === 'expired'
                                ? 'danger'
                                : 'neutral'
                        }
                        size="small"
                      />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>

        <TablePagination
          rowsPerPageOptions={[5, 10, 25]}
          component="div"
          count={filteredSubs.length}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={(_, newPage) => setPage(newPage)}
          onRowsPerPageChange={e => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
          labelRowsPerPage="Bản ghi mỗi trang:"
          labelDisplayedRows={({ from, to, count }) => `${from}–${to} trên tổng số ${count}`}
          sx={{ borderTop: '1px solid var(--border-subtle)', mt: 1 }}
        />

      </BaseCard>

      {/* Edit Pricing Plan Dialog */}
      <Dialog
        open={editDialogOpen}
        onClose={() => setEditDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: '8px' } } }}
      >
        <DialogTitle sx={{ fontWeight: 600, pb: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Edit3 size={18} color="#4F6D35" />
            <span>Chỉnh Sửa Gói Giá & Ưu Đãi</span>
          </Box>
        </DialogTitle>
        <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: 2.5 }}>
          {operationError && <Alert severity="error">{operationError}</Alert>}
          {editingPlan && (
            <>
              <TextField
                label="Tên Gói Dịch Vụ"
                fullWidth
                size="small"
                value={editingPlan.name}
                onChange={e => setEditingPlan({ ...editingPlan, name: e.target.value })}
              />

              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                <MuiNumberInput
                  label="Giá Bán"
                  fullWidth
                  size="small"
                  showCurrencySymbol
                  value={editingPlan.price}
                  onChange={val => setEditingPlan({ ...editingPlan, price: val })}
                />

                <MuiNumberInput
                  label="Giá Gốc / Gạch Chân"
                  fullWidth
                  size="small"
                  showCurrencySymbol
                  value={editingPlan.originalPrice || 0}
                  onChange={val => setEditingPlan({ ...editingPlan, originalPrice: val > 0 ? val : undefined })}
                  helperText="Để trống nếu không áp dụng giảm giá"
                />
              </Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                <TextField
                  label="Chu kỳ hiển thị (VD: Hàng năm, Vĩnh viễn)"
                  fullWidth
                  size="small"
                  value={editingPlan.period}
                  onChange={e => setEditingPlan({ ...editingPlan, period: e.target.value })}
                />

                <TextField
                  label="Huy hiệu nổi bật (Badge)"
                  fullWidth
                  size="small"
                  value={editingPlan.badge || ''}
                  placeholder="VD: KHUYÊN DÙNG, BÁN CHẠY"
                  onChange={e => setEditingPlan({ ...editingPlan, badge: e.target.value })}
                />
              </Box>

              <TextField
                label="Danh sách quyền lợi chính (Mỗi dòng một tính năng)"
                multiline
                rows={4}
                fullWidth
                size="small"
                value={featuresText}
                onChange={e => setFeaturesText(e.target.value)}
                helperText="Mỗi gạch đầu dòng là một dòng riêng biệt hiển thị trên thẻ giá."
              />

              <FormControlLabel
                control={
                  <Checkbox
                    checked={editingPlan.status === 'active'}
                    onChange={e => setEditingPlan({ ...editingPlan, status: e.target.checked ? 'active' : 'archived' })}
                    color="primary"
                  />
                }
                label={<Typography variant="body2" sx={{ fontWeight: 600 }}>Đang mở bán công khai cho người dùng</Typography>}
              />
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <FinoraButton variant="secondary" size="small" onClick={() => setEditDialogOpen(false)}>
            Hủy bỏ
          </FinoraButton>
          <FinoraButton variant="primary" size="small" startIcon={<Save size={15} />} disabled={saving} onClick={handleSavePlan}>
            Lưu thay đổi gói giá
          </FinoraButton>
        </DialogActions>
      </Dialog>

      {/* Toast Notification */}
      <Snackbar
        open={Boolean(toastMessage)}
        autoHideDuration={3500}
        onClose={() => setToastMessage(null)}
        message={toastMessage}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </Box>
  );
}
