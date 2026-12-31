import { ResponsiveFilterPanel } from '../../components/ui/ResponsiveFilterPanel';
import React, { useState } from 'react';
import { PrivateAmount } from '../../components/common/PrivateAmount';
import { Plus, Pencil, Trash2, LayoutGrid, List, RotateCw } from 'lucide-react';
import {
  Box,
  Button,
  IconButton,
  Card,
  Typography,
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
  Tooltip
} from '@mui/material';
import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, XAxis, YAxis } from 'recharts';

import { useFinance } from '../../store';
import { budgetSpent, money, monthKey, uid } from '../../lib/finance';
import { Confirm, PageHead, Progress } from '../../components/ui';
import { HelpButton } from '../../components/HelpButton';
import { AddToOverviewButton } from '../../components/common/AddToOverviewButton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { BudgetCategoryBadge } from '../../components/BudgetCategoryIcons';
import { canAddBudget } from '../../lib/subscription';
import {
  MuiTextField,
  MuiSelect,
  MuiCurrencyInput,
  MuiMonthPicker
} from '../../components/mui/MuiInputs';
import type { Budget } from '../../types';

import { FullscreenChartTooltip as ChartTooltip, FullscreenButton, FullscreenChartContent, FullscreenModal } from '../../components/ui/FullscreenModal';

function BudgetTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ dataKey?: string; value?: number; color?: string; payload?: { limit?: number; spent?: number } }>; label?: string }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  const remaining = (row.limit || 0) - (row.spent || 0);
  const used = row.limit ? (row.spent || 0) / row.limit * 100 : 0;
  return <Box sx={{ bgcolor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: '10px', boxShadow: '0 8px 24px rgba(20,24,22,.14)', px: 1.5, py: 1, minWidth: 160 }}>
    <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: .5 }}>{label}</Typography>
    <Typography variant="caption" sx={{ display: 'block', color: 'var(--chart-series-1)' }}>Hạn mức: {money(row.limit || 0)}</Typography>
    <Typography variant="caption" sx={{ display: 'block', color: (row.spent || 0) > (row.limit || 0) ? 'var(--chart-expense)' : 'var(--chart-income)' }}>Đã chi: {money(row.spent || 0)}</Typography>
    <Typography variant="caption" sx={{ display: 'block', color: remaining < 0 ? 'var(--chart-expense)' : 'text.secondary' }}>{remaining < 0 ? 'Vượt hạn mức' : 'Còn lại'}: {money(Math.abs(remaining))} · {used.toFixed(0)}%</Typography>
  </Box>;
}

export default function Budgets() {
  const data = useFinance(s => s.data)!;
  const update = useFinance(s => s.update);
  const notify = useFinance(s => s.notify);
  const syncNow = useFinance(s => s.syncNow);
  const load = useFinance(s => s.load);
  const openPricing = useFinance(s => s.openPricing);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedBudgetChart, setExpandedBudgetChart] = useState<'limit' | 'history' | null>(null);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      if (syncNow) await syncNow();
      else if (load) await load();
      notify('Đã cập nhật dữ liệu ngân sách mới nhất!');
    } catch {
      notify({ message: 'Không thể làm mới dữ liệu. Vui lòng kiểm tra kết nối!', severity: 'error' });
    } finally {
      setRefreshing(false);
    }
  };

  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(6);
  const current = monthKey(new Date());
  const [month, setMonth] = useState(current);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Budget | null>(null);
  const [deleting, setDeleting] = useState<Budget | null>(null);
  const [form, setForm] = useState({ name: '', categoryId: '', limit: '', month: current });
  const [error, setError] = useState('');

  const budgets = data.budgets.filter(b => b.month === month);
  const budgetHistory = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(`${month}-01T12:00:00`);
    date.setMonth(date.getMonth() - (5 - index));
    const monthId = monthKey(date);
    const rows = data.budgets.filter(item => item.month === monthId);
    const totalBudget = rows.find(item => !item.categoryId);
    const limit = totalBudget?.limit ?? rows.filter(item => item.categoryId).reduce((sum, item) => sum + item.limit, 0);
    const spent = totalBudget
      ? budgetSpent(totalBudget, data.transactions)
      : rows.filter(item => item.categoryId).reduce((sum, item) => sum + budgetSpent(item, data.transactions), 0);
    return {
      month: monthId,
      label: new Intl.DateTimeFormat('vi-VN', { month: 'short' }).format(date),
      limit: limit > 0 ? limit : undefined,
      spent: limit > 0 ? spent : undefined
    };
  });
  const hasBudgetHistory = budgetHistory.filter(item => item.limit !== undefined && item.limit > 0).length >= 2;
  const limitChartData = budgets.map(budget => ({ name: budget.name, limit: budget.limit, spent: budgetSpent(budget, data.transactions) }));
  const renderLimitChart = (height: number | string) => (
    <Box className="mobile-chart-stage" sx={{ width: '100%', height, minWidth: 0 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={limitChartData} layout="vertical" margin={{ top: 4, right: 20, bottom: 40, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" tickFormatter={value => new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(Number(value))} />
          <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11 }} />
          <ChartTooltip cursor={false} content={<BudgetTooltip />} />
          <Legend verticalAlign="middle" wrapperStyle={{ top: 'auto', bottom: 0, fontSize: 12 }} />
          <Bar dataKey="limit" name="Hạn mức" fill="var(--chart-series-1, #9AA8A3)" radius={[5, 5, 2, 2]} maxBarSize={18} activeBar={false} />
          <Bar dataKey="spent" name="Đã chi" radius={[5, 5, 2, 2]} maxBarSize={18} activeBar={false}>
            {limitChartData.map((item, index) => <Cell key={`${item.name}-${index}`} fill={item.spent > item.limit ? 'var(--chart-expense)' : 'var(--chart-income)'} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </Box>
  );
  const renderHistoryChart = (height: number | string) => (
    <Box className="mobile-chart-stage" sx={{ width: '100%', height, minWidth: 0 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={budgetHistory} margin={{ top: 8, right: 16, bottom: 40, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" />
          <YAxis width={66} tickFormatter={value => new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(Number(value))} />
          <ChartTooltip cursor={false} content={<BudgetTooltip />} />
          <Legend verticalAlign="middle" wrapperStyle={{ top: 'auto', bottom: 0, fontSize: 12 }} />
          <Bar dataKey="limit" name="Hạn mức" fill="var(--chart-series-1)" radius={[5, 5, 2, 2]} maxBarSize={22} activeBar={false} />
          <Bar dataKey="spent" name="Đã chi" radius={[5, 5, 2, 2]} maxBarSize={22} activeBar={false}>
            {budgetHistory.map((item, index) => <Cell key={`${item.month}-${index}`} fill={(item.spent || 0) > (item.limit || 0) ? 'var(--chart-expense)' : 'var(--chart-income)'} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </Box>
  );

  const start = (b?: Budget) => {
    if (!b && !canAddBudget(data)) {
      openPricing('Gói Free hỗ trợ tối đa 3 ngân sách. Nâng cấp Pro để thiết lập ngân sách không giới hạn!');
      return;
    }
    setEdit(b || null);
    setForm(
      b
        ? {
            name: b.name,
            categoryId: b.categoryId || '',
            limit: String(b.limit),
            month: b.month
          }
        : { name: '', categoryId: '', limit: '', month }
    );
    setError('');
    setOpen(true);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const limit = Number(form.limit);
    if (!form.name.trim() || !Number.isInteger(limit) || limit <= 0) {
      setError('Nhập tên và hạn mức hợp lệ');
      return;
    }

    update(d => ({
      ...d,
      budgets: edit
        ? d.budgets.map(b =>
            b.id === edit.id ? { ...b, ...form, categoryId: form.categoryId || undefined, limit } : b
          )
        : [
            ...d.budgets,
            {
              id: uid(),
              name: form.name.trim(),
              categoryId: form.categoryId || undefined,
              limit,
              month: form.month
            }
          ]
    }));
    setOpen(false);
  };

  const total = budgets.find(b => !b.categoryId);
  const spent = total ? budgetSpent(total, data.transactions) : 0;

  return (
    <>
      <PageHead
        eyebrow="KIỂM SOÁT CHI TIÊU"
        title="Ngân sách"
        subtitle="Theo dõi mức đã dùng từ các giao dịch chi tiêu thực tế."
        actions={
            <Box className="budget-page-actions" sx={{ display: 'flex', gap: 1.25, alignItems: 'center', flexWrap: 'wrap' }}>
              <HelpButton pageKey="budgets" />
              <Tooltip title="Làm mới & gọi lại API cập nhật dữ liệu ngân sách mới nhất">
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
              <AddToOverviewButton moduleId="budgets" moduleName="Ngân sách" />
              <ResponsiveFilterPanel title="Bộ lọc tháng ngân sách" summary={`Tháng ${month.slice(5, 7)}/${month.slice(0, 4)}`} inlineOnMobile>
                <Box id="tour-budget-month" sx={{ width: { xs: '100%', sm: 180 } }}>
                <MuiMonthPicker
                  label="Chọn tháng"
                  value={month}
                  onChange={val => { setMonth(val); setPage(0); }}
                />
                </Box>
              </ResponsiveFilterPanel>
              <Button
                id="tour-budget-add-btn"
                variant="contained"
                startIcon={<Plus size={15} />}
                onClick={() => start()}
                sx={{
                  bgcolor: 'primary.main',
                  '&:hover': { bgcolor: 'primary.dark' },
                  fontWeight: 600,
                  borderRadius: '4px',
                  boxShadow: 'none'
                }}
              >
                Tạo ngân sách
              </Button>
            </Box>
        }
      />

      {/* Stats Summary */}
      <div id="tour-budget-progress" className="grid-stats" style={{ marginBottom: 20 }}>
        <div className="card stat finance-tone-budget">
          <span className="stat-label">Tổng hạn mức</span>
          <div className="stat-value">
            {<PrivateAmount>{money(
              total?.limit ||
                budgets.filter(b => b.categoryId).reduce((n, b) => n + b.limit, 0)
            )}</PrivateAmount>}
          </div>
          <div className="stat-meta">Tháng {month}</div>
        </div>
        <div className="card stat finance-tone-expense">
          <span className="stat-label">Đã chi</span>
          <div className="stat-value">
            {<PrivateAmount>{money(
              spent ||
                data.transactions
                  .filter(
                    t =>
                      t.type === 'expense' &&
                      t.status === 'completed' &&
                      t.date.startsWith(month)
                  )
                  .reduce((n, t) => n + t.amount, 0)
            )}</PrivateAmount>}
          </div>
          <div className="stat-meta">Giao dịch hoàn tất</div>
        </div>
        <div className="card stat finance-tone-income">
          <span className="stat-label">Còn lại</span>
          <div className="stat-value">
            {<PrivateAmount>{money(Math.max(0, (total?.limit || 0) - spent))}</PrivateAmount>}
          </div>
          <div className="stat-meta">Theo ngân sách tổng</div>
        </div>
        <div className="card stat finance-tone-expense">
          <span className="stat-label">Cảnh báo</span>
          <div className="stat-value">
            {budgets.filter(b => budgetSpent(b, data.transactions) / b.limit >= 0.8).length}
          </div>
          <div className="stat-meta">Đạt từ 80% hạn mức</div>
        </div>
      </div>

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2.5 }}>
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

      {budgets.length > 0 && (
        <Card variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, mb: 2.5, borderRadius: '10px' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}><Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Hạn mức và số đã chi</Typography><FullscreenButton onClick={() => setExpandedBudgetChart('limit')} title="Mở rộng biểu đồ hạn mức và số đã chi" /></Box>
          <Typography variant="caption" color="text.secondary">So sánh số tiền thực chi với hạn mức theo từng ngân sách trong tháng đã chọn.</Typography>
          <Box role="img" aria-label="Biểu đồ cột so sánh số tiền đã chi với hạn mức từng ngân sách" sx={{ mt: 1.5 }}>{renderLimitChart(Math.max(220, budgets.length * 48))}</Box>
        </Card>
      )}

      {(
        <Card variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, mb: 2.5, borderRadius: '10px' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}><Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Ngân sách và chi tiêu qua 6 tháng</Typography>{hasBudgetHistory && <FullscreenButton onClick={() => setExpandedBudgetChart('history')} title="Mở rộng biểu đồ ngân sách 6 tháng" />}</Box>
          <Typography variant="caption" color="text.secondary">So sánh hạn mức với chi tiêu trong các ngân sách đã lập; tháng thiếu ngân sách không được ước lượng.</Typography>
          {!hasBudgetHistory ? (
            <Alert severity="info" sx={{ mt: 1.5 }}>Lưu ngân sách ở ít nhất hai tháng để xem xu hướng đối chiếu.</Alert>
          ) : <Box role="img" aria-label="Biểu đồ cột so sánh hạn mức và chi tiêu theo tháng" sx={{ mt: 1.5 }}>{renderHistoryChart(250)}</Box>}
        </Card>
      )}

      <>

          {viewMode === 'grid' ? (
            /* ========================================== */
            /* BENTO GRID VIEW OF BUDGETS                 */
            /* ========================================== */
            <Box>
              <div className="tiles">
                {budgets
                  .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                  .map(b => {
                    const n = budgetSpent(b, data.transactions);
                    const pct = (n / b.limit) * 100;
                    const usageColor = pct >= 100 ? 'var(--money-expense-accent)' : 'var(--money-budget-accent)';
                    return (
                      <Card
                        variant="outlined"
                        className="card tile"
                        key={b.id}
                        sx={{
                          borderRadius: '6px',
                          p: 2.5,
                          transition: 'all 0.2s ease',
                          '&:hover': {
                            transform: 'translateY(-2px)',
                            boxShadow: '0 4px 12px rgba(0,0,0,0.06)'
                          }
                        }}
                      >
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                          <BudgetCategoryBadge categoryKey={b.categoryId} size={36} />
                          <StatusBadge
                            label={pct >= 100 ? 'Vượt hạn mức' : pct >= 80 ? 'Sắp chạm trần' : 'Trong hạn mức'}
                            status={pct >= 100 ? 'danger' : pct >= 80 ? 'warning' : 'success'}
                            variant="soft"
                            size="small"
                          />
                        </Box>

                        <Typography variant="h6" sx={{ fontWeight: 600, mb: 0.25 }}>
                          {b.name}
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 1.5 }}>
                          {b.categoryId
                            ? data.categories.find(c => c.id === b.categoryId)?.name
                            : 'Tất cả danh mục'}{' '}
                          · Tháng {b.month}
                        </Typography>

                        <Typography variant="h5" component="div" className="money-progress-amount" sx={{ fontWeight: 700, mb: 1, color: usageColor }}>
                          <span><PrivateAmount>{money(n)}</PrivateAmount></span>
                          <Typography component="span" variant="caption" sx={{ color: 'text.secondary', fontSize: 12 }}>
                            {'/ '}<PrivateAmount>{money(b.limit)}</PrivateAmount>
                          </Typography>
                        </Typography>

                        <Progress
                          value={pct}
                          color={usageColor}
                          label={`Tiến độ sử dụng ngân sách ${b.name}`}
                        />

                        <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 0.5, mt: 1, fontSize: 11, color: 'text.secondary' }}>
                          <strong style={{ color: usageColor }}>{Math.round(pct)}% đã dùng</strong>
                          <span>Còn {<PrivateAmount>{money(Math.max(0, b.limit - n))}</PrivateAmount>}</span>
                        </Box>

                        <Box sx={{ display: 'flex', gap: 1, mt: 2, alignItems: 'center' }}>
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<Pencil size={13} />}
                            onClick={() => start(b)}
                            sx={{
                              borderRadius: '4px',
                              fontWeight: 600,
                              fontSize: '0.75rem',
                              borderColor: 'rgba(21, 150, 107, 0.4)',
                              color: 'var(--accent-income)',
                              bgcolor: 'rgba(21, 150, 107, 0.08)',
                              '&:hover': {
                                bgcolor: 'rgba(21, 150, 107, 0.18)',
                                borderColor: 'var(--accent-income)'
                              }
                            }}
                          >
                            Sửa
                          </Button>
                          <IconButton
                            size="small"
                            onClick={() => setDeleting(b)}
                            aria-label="Xóa ngân sách"
                            sx={{
                              ml: 'auto',
                              borderRadius: '4px',
                              color: '#EF4444',
                              bgcolor: 'rgba(239, 68, 68, 0.08)',
                              border: '1px solid rgba(239, 68, 68, 0.2)',
                              '&:hover': { bgcolor: 'rgba(239, 68, 68, 0.2)' }
                            }}
                          >
                            <Trash2 size={14} />
                          </IconButton>
                        </Box>
                      </Card>
                    );
                  })}
                {budgets.length === 0 && (
                  <Box sx={{ gridColumn: '1 / -1', p: { xs: 3, sm: 4 }, textAlign: 'center', color: 'text.secondary', bgcolor: 'background.paper', borderRadius: '8px', boxShadow: 'var(--card-rest-shadow)' }}>
                    <Typography variant="body2" sx={{ color: 'text.secondary', fontStyle: 'italic' }}>
                      Không có số liệu / dữ liệu (Chưa có ngân sách trong tháng này)
                    </Typography>
                  </Box>
                )}
              </div>

              {/* Grid Pagination */}
              {budgets.length > 0 && (
                <TablePagination
                  component="div"
                  count={budgets.length}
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
            /* TABLE VIEW OF BUDGETS                      */
            /* ========================================== */
            <Card sx={{ p: 0, overflow: 'hidden', borderRadius: '6px' }}>
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 600 }}>Ngân sách & Danh mục</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>Hạn mức</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>Đã chi</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>Còn lại</TableCell>
                      <TableCell sx={{ fontWeight: 600, minWidth: 160 }}>Tiến độ sử dụng</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Trạng thái</TableCell>
                      <TableCell align="center" sx={{ fontWeight: 600 }}>Thao tác</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {budgets.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} align="center" sx={{ py: 5, color: 'text.secondary' }}>
                          <Typography variant="body2" sx={{ color: 'text.secondary', fontStyle: 'italic' }}>
                            Không có số liệu / dữ liệu (Chưa có ngân sách trong tháng này)
                          </Typography>
                        </TableCell>
                      </TableRow>
                    ) : (
                      budgets
                        .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                        .map(b => {
                        const n = budgetSpent(b, data.transactions);
                        const pct = (n / b.limit) * 100;
                        const usageColor = pct >= 100 ? 'var(--money-expense-accent)' : 'var(--money-budget-accent)';
                        const cat = data.categories.find(c => c.id === b.categoryId);
                        return (
                          <TableRow key={b.id} hover>
                            <TableCell>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                <BudgetCategoryBadge categoryKey={b.categoryId} size={32} />
                                <Box>
                                  <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                                    {b.name}
                                  </Typography>
                                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                    {cat?.name || 'Tất cả danh mục'} · Tháng {b.month}
                                  </Typography>
                                </Box>
                              </Box>
                            </TableCell>

                            <TableCell align="right" sx={{ fontWeight: 600 }}>
                              {<PrivateAmount>{money(b.limit)}</PrivateAmount>}
                            </TableCell>

                            <TableCell align="right" sx={{ fontWeight: 600, color: usageColor }}>
                              {<PrivateAmount>{money(n)}</PrivateAmount>}
                            </TableCell>

                            <TableCell align="right" sx={{ fontWeight: 600, color: Math.max(0, b.limit - n) === 0 ? '#EF4444' : 'var(--accent-income)' }}>
                              {<PrivateAmount>{money(Math.max(0, b.limit - n))}</PrivateAmount>}
                            </TableCell>

                            <TableCell>
                              <Box sx={{ width: '100%' }}>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5, fontSize: '0.725rem' }}>
                                  <span style={{ fontWeight: 600, color: usageColor }}>{Math.round(pct)}%</span>
                                </Box>
                                <Progress
                                  value={pct}
                                  color={usageColor}
                                  label={`Tiến độ sử dụng ngân sách ${b.name}`}
                                />
                              </Box>
                            </TableCell>

                            <TableCell>
                              <StatusBadge
                                label={pct >= 100 ? 'Vượt hạn mức' : pct >= 80 ? 'Sắp chạm trần' : 'Trong hạn mức'}
                                status={pct >= 100 ? 'danger' : pct >= 80 ? 'warning' : 'success'}
                                variant="soft"
                                size="small"
                              />
                            </TableCell>

                            <TableCell align="center">
                              <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1 }}>
                                <Button
                                  size="small"
                                  variant="outlined"
                                  startIcon={<Pencil size={13} />}
                                  onClick={() => start(b)}
                                  sx={{
                                    borderRadius: '4px',
                                    fontWeight: 600,
                                    fontSize: '0.75rem',
                                    borderColor: 'rgba(21, 150, 107, 0.4)',
                                    color: 'var(--accent-income)',
                                    bgcolor: 'rgba(21, 150, 107, 0.08)',
                                    '&:hover': {
                                      bgcolor: 'rgba(21, 150, 107, 0.18)',
                                      borderColor: 'var(--accent-income)'
                                    }
                                  }}
                                >
                                  Sửa
                                </Button>
                                <IconButton
                                  size="small"
                                  onClick={() => setDeleting(b)}
                                  aria-label="Xóa ngân sách"
                                  sx={{
                                    borderRadius: '4px',
                                    color: '#EF4444',
                                    bgcolor: 'rgba(239, 68, 68, 0.08)',
                                    '&:hover': { bgcolor: 'rgba(239, 68, 68, 0.2)' }
                                  }}
                                >
                                  <Trash2 size={14} />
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

              <TablePagination
                component="div"
                count={budgets.length}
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
      </>

      {/* Add / Edit Budget Modal */}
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
          {edit ? 'Sửa ngân sách' : 'Tạo ngân sách mới'}
        </DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2, pt: '16px !important' }}>
          {error && <Alert severity="error">{error}</Alert>}
          <MuiTextField
            label="Tên ngân sách"
            placeholder="Ví dụ: Ăn uống, Di chuyển, Tổng chi tiêu"
            value={form.name}
            onChange={e => setForm({ ...form, name: e.target.value })}
            required
            autoFocus
          />
          <MuiSelect
            label="Danh mục áp dụng"
            value={form.categoryId}
            onChange={val => setForm({ ...form, categoryId: val })}
            options={[
              { value: '', label: 'Tất cả danh mục (Ngân sách tổng)' },
              ...data.categories
                .filter(c => c.type === 'expense' && !c.hidden)
                .map(c => ({ value: c.id, label: c.name }))
            ]}
          />
          <MuiMonthPicker
            label="Tháng áp dụng"
            value={form.month}
            onChange={val => setForm({ ...form, month: val })}
          />
          <MuiCurrencyInput
            label="Hạn mức ngân sách (₫)"
            value={form.limit}
            onChange={val => setForm({ ...form, limit: val })}
            required
          />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setOpen(false)}>Hủy</Button>
          <Button variant="contained" color="primary" onClick={save}>
            Lưu ngân sách
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation */}
      <Confirm
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            update(d => ({
              ...d,
              budgets: d.budgets.filter(b => b.id !== deleting.id)
            }));
          }
        }}
        title="Xác nhận xóa ngân sách"
        message={`Xóa ngân sách “${deleting?.name || ''}”? Các giao dịch thực tế sẽ được giữ nguyên.`}
      />

      <FullscreenModal
        open={expandedBudgetChart !== null}
        onClose={() => setExpandedBudgetChart(null)}
        title={expandedBudgetChart === 'history' ? 'Ngân sách và chi tiêu qua 6 tháng' : 'Hạn mức và số đã chi'}
        subtitle={expandedBudgetChart === 'history' ? 'Đối chiếu các tháng đã có ngân sách lưu trong sổ' : `So sánh ngân sách tháng ${month}`}
      >
        <FullscreenChartContent>
          {({ height }) => expandedBudgetChart === 'history'
            ? renderHistoryChart(height)
            : renderLimitChart(height)}
        </FullscreenChartContent>
      </FullscreenModal>
    </>
  );
}
