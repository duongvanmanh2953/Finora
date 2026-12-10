import React, { useState } from 'react';
import { PrivateAmount } from '../../components/common/PrivateAmount';
import { differenceInCalendarMonths, parseISO } from 'date-fns';
import { Plus, Pencil, Trash2, History, LayoutGrid, List, RotateCw } from 'lucide-react';
import {
  Box,
  Button,
  Card,
  Typography,
  Chip,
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
  IconButton,
  Tooltip
} from '@mui/material';

import { useFinance } from '../../store';
import { balance, dateLabel, goalSaved, money, uid, todayKey } from '../../lib/finance';
import { Confirm, PageHead, Progress } from '../../components/ui';
import { HelpButton } from '../../components/HelpButton';
import { AddToOverviewButton } from '../../components/common/AddToOverviewButton';
import { ItemActionMenu } from '../../components/ItemActionMenu';
import { canAddGoal } from '../../lib/subscription';
import {
  MuiTextField,
  MuiSelect,
  MuiCurrencyInput,
  MuiDatePicker
} from '../../components/mui/MuiInputs';
import { FundLogoBadge } from '../../lib/brandBadges';
import type { SavingsGoal, Transaction } from '../../types';

export default function Savings() {
  const data = useFinance(s => s.data)!;
  const balanceVisible = useFinance(s => s.balanceVisible);
  const update = useFinance(s => s.update);
  const notify = useFinance(s => s.notify);
  const syncNow = useFinance(s => s.syncNow);
  const load = useFinance(s => s.load);
  const openPricing = useFinance(s => s.openPricing);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      if (syncNow) await syncNow();
      else if (load) await load();
      notify('Đã cập nhật dữ liệu mục tiêu tiết kiệm mới nhất!');
    } catch {
      notify({ message: 'Không thể làm mới dữ liệu. Vui lòng kiểm tra kết nối!', severity: 'error' });
    } finally {
      setRefreshing(false);
    }
  };

  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<SavingsGoal | null>(null);
  const [deleting, setDeleting] = useState<SavingsGoal | null>(null);
  const [contribute, setContribute] = useState<SavingsGoal | null>(null);
  const [history, setHistory] = useState<SavingsGoal | null>(null);
  const [amount, setAmount] = useState('');
  const [source, setSource] = useState(data.accounts[0]?.id || '');
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(6);

  const blank = {
    name: '',
    target: '',
    startDate: todayKey(),
    dueDate: '',
    accountId: data.accounts.find(a => a.type === 'savings')?.id || data.accounts[0]?.id || '',
    icon: 'Target'
  };
  const [form, setForm] = useState(blank);

  const start = (g?: SavingsGoal) => {
    if (!g && !canAddGoal(data)) {
      openPricing('Gói Free hỗ trợ tối đa 1 mục tiêu tiết kiệm. Nâng cấp Pro để tạo không giới hạn!');
      return;
    }
    setEdit(g || null);
    setForm(
      g
        ? {
            name: g.name,
            target: String(g.target),
            startDate: g.startDate,
            dueDate: g.dueDate,
            accountId: g.accountId,
            icon: g.icon
          }
        : blank
    );
    setError('');
    setOpen(true);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(form.target);
    if (!form.name.trim() || !Number.isInteger(n) || n <= 0 || form.dueDate <= form.startDate) {
      setError('Kiểm tra tên, số tiền mục tiêu và ngày hoàn thành');
      return;
    }

    update(d => ({
      ...d,
      goals: edit
        ? d.goals.map(g => (g.id === edit.id ? { ...g, ...form, target: n } : g))
        : [...d.goals, { ...form, id: uid(), target: n, contributions: [] }]
    }));
    setOpen(false);
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contribute) return;
    const n = Number(amount),
      a = data.accounts.find(x => x.id === source);
    if (!Number.isInteger(n) || n <= 0 || !a) {
      setError('Nhập số tiền hợp lệ');
      return;
    }
    if (source !== contribute.accountId && balance(a, data.transactions) < n) {
      setError('Số dư tài khoản nguồn không đủ');
      return;
    }

    const tx: Transaction = {
      id: uid(),
      name: `Dành cho mục tiêu: ${contribute.name}`,
      amount: n,
      type: 'transfer',
      accountId: source,
      toAccountId: contribute.accountId,
      date: todayKey(),
      method: 'Chuyển khoản',
      note: 'Đóng góp mục tiêu tiết kiệm',
      status: 'completed'
    };

    update(d => ({
      ...d,
      goals: d.goals.map(g =>
        g.id === contribute.id
          ? {
              ...g,
              contributions: [...g.contributions, { id: uid(), amount: n, date: tx.date, accountId: source }]
            }
          : g
      ),
      transactions: source === contribute.accountId ? d.transactions : [tx, ...d.transactions]
    }));

    setContribute(null);
    setAmount('');
    setError('');
  };

  const handleDeleteContribution = (goalId: string, contribId: string) => {
    update(d => ({
      ...d,
      goals: d.goals.map(g =>
        g.id === goalId
          ? { ...g, contributions: g.contributions.filter(c => c.id !== contribId) }
          : g
      )
    }), 'Đã xóa bản ghi đóng góp tiết kiệm!');
    setHistory(prev => (prev ? { ...prev, contributions: prev.contributions.filter(c => c.id !== contribId) } : null));
  };

  return (
    <>
      <PageHead
        eyebrow="KẾ HOẠCH TƯƠNG LAI"
        title="Mục tiêu tiết kiệm"
        subtitle="Theo dõi tiến độ và số tiền cần dành mỗi tháng."
        actions={
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.75, sm: 1 }, flexWrap: 'wrap' }}>
            <HelpButton pageKey="savings" />
            <Tooltip title="Làm mới & gọi lại API cập nhật dữ liệu mục tiêu tiết kiệm mới nhất">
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
            <Button
              id="tour-savings-add-btn"
              variant="contained"
              startIcon={<Plus size={15} />}
              onClick={() => start()}
              sx={{
                bgcolor: '#117554',
                '&:hover': { bgcolor: '#0D7A55' },
                fontWeight: 600,
                borderRadius: '4px'
              }}
            >
              Tạo mục tiêu
            </Button>
            <AddToOverviewButton moduleId="savings" moduleName="Mục tiêu tiết kiệm" />
          </Box>
        }
      />

      <div className="grid-stats finora-summary-grid" style={{ marginBottom: 20 }}>
        <div className="card stat finance-tone-purple">
          <span className="stat-label">Đã dành cho mục tiêu</span>
          <div className="stat-value">{<PrivateAmount>{money(data.goals.reduce((n, g) => n + goalSaved(g), 0))}</PrivateAmount>}</div>
        </div>
        <div className="card stat finance-tone-purple">
          <span className="stat-label">Tổng số tiền mục tiêu</span>
          <div className="stat-value">{<PrivateAmount>{money(data.goals.reduce((n, g) => n + g.target, 0))}</PrivateAmount>}</div>
        </div>
        <div className="card stat">
          <span className="stat-label">Mục tiêu đang thực hiện</span>
          <div className="stat-value">{data.goals.filter(g => goalSaved(g) < g.target).length}</div>
        </div>
      </div>

      {data.goals.length > 0 && (() => {
        const recentStart = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
        const behind = data.goals.filter(goal => {
          const remaining = Math.max(0, goal.target - goalSaved(goal));
          const daysLeft = Math.max(0, (Date.parse(`${goal.dueDate}T00:00:00Z`) - Date.parse(`${todayKey()}T00:00:00Z`)) / 86400000);
          const requiredMonthly = Math.ceil(remaining / Math.max(1, Math.ceil(daysLeft / 30.4375)));
          const recentMonthly = goal.contributions.filter(item => item.date >= recentStart).reduce((sum, item) => sum + item.amount, 0) / 3;
          return remaining > 0 && recentMonthly < requiredMonthly;
        }).map(goal => {
          const remaining = Math.max(0, goal.target - goalSaved(goal));
          const daysLeft = Math.max(0, (Date.parse(`${goal.dueDate}T00:00:00Z`) - Date.parse(`${todayKey()}T00:00:00Z`)) / 86400000);
          const requiredMonthly = Math.ceil(remaining / Math.max(1, Math.ceil(daysLeft / 30.4375)));
          const recentMonthly = goal.contributions.filter(item => item.date >= recentStart).reduce((sum, item) => sum + item.amount, 0) / 3;
          return { name: goal.name, gap: requiredMonthly - recentMonthly };
        });
        const totalGap = behind.reduce((sum, goal) => sum + goal.gap, 0);
        return <Alert severity={behind.length ? 'warning' : 'success'} icon={false} sx={{ mb: 2.5, py: 0.5, '& .MuiAlert-message': { width: '100%' } }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {behind.length
              ? `${behind.length} mục tiêu cần tăng nhịp góp khoảng ${balanceVisible ? money(totalGap) : '••••••'} mỗi tháng để kịp hạn${behind.length === 1 ? ` · ${behind[0].name}` : ''}.`
              : 'Nhịp góp gần đây đang đáp ứng tiến độ các mục tiêu còn hạn.'}
          </Typography>
          <Typography variant="caption" color="text.secondary">So sánh mức cần góp với trung bình 90 ngày; xem tiến độ từng mục tiêu bên dưới.</Typography>
        </Alert>;
      })()}

      {/* View Mode Toggle Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
          Danh sách mục tiêu ({data.goals.length})
        </Typography>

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
                  bgcolor: '#117554',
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

      {viewMode === 'grid' ? (
        /* ========================================== */
        /* BENTO GRID VIEW OF SAVINGS GOALS           */
        /* ========================================== */
        <Box id="tour-savings-list">
          {data.goals.length === 0 ? (
            <Card variant="outlined" sx={{ p: { xs: 2.5, sm: 3 }, textAlign: 'left', border: 0, borderRadius: '8px', bgcolor: 'background.paper', boxShadow: 'var(--card-rest-shadow)' }}>
              <Typography variant="subtitle2" sx={{ color: 'text.primary', fontWeight: 600, mb: 0.5 }}>
                Bắt đầu với mục tiêu đầu tiên
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1.5 }}>
                Đặt tên, số tiền cần dành và thời hạn để theo dõi tiến độ tiết kiệm.
              </Typography>
              <Button size="small" variant="contained" startIcon={<Plus size={14} />} onClick={() => start()}>
                Tạo mục tiêu
              </Button>
            </Card>
          ) : (
            <div className="tiles">
            {data.goals
              .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
              .map(g => {
                const saved = goalSaved(g),
                  remaining = Math.max(0, g.target - saved),
                  months = Math.max(1, differenceInCalendarMonths(parseISO(g.dueDate), new Date()));
                return (
                  <Card
                    variant="outlined"
                    className="card tile"
                    key={g.id}
                    sx={{
                      borderRadius: '6px',
                      p: { xs: 1.75, sm: 2.5 },
                      minWidth: 0,
                      overflowWrap: 'anywhere',
                      transition: 'all 0.2s ease',
                      '&:hover': {
                        transform: 'translateY(-2px)',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.06)'
                      }
                    }}
                  >
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                      <FundLogoBadge name={g.name} kind={g.icon} size="medium" />
                      <Chip
                        label={saved >= g.target ? 'Hoàn thành' : dateLabel(g.dueDate)}
                        size="small"
                        color={saved >= g.target ? 'success' : 'default'}
                        variant="outlined"
                        sx={{ height: 22, fontSize: 11, fontWeight: 600 }}
                      />
                    </Box>

                    <Typography variant="h6" sx={{ fontWeight: 600, mb: 0.25 }}>
                      {g.name}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 1.5 }}>
                      Tài khoản: {data.accounts.find(a => a.id === g.accountId)?.name}
                    </Typography>

                    <Typography variant="h5" sx={{ fontWeight: 600, mb: 1 }}>
                      {<PrivateAmount>{money(saved)}</PrivateAmount>}{' '}
                      <Typography component="span" variant="caption" sx={{ color: 'text.secondary', fontSize: 12 }}>
                        / {<PrivateAmount>{money(g.target)}</PrivateAmount>}
                      </Typography>
                    </Typography>

                    <Progress value={(saved / g.target) * 100} />

                    <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 0.5, mt: 1, fontSize: 11, color: 'text.secondary' }}>
                      <span>Còn thiếu {<PrivateAmount>{money(remaining)}</PrivateAmount>}</span>
                      <span>{Math.round((saved / g.target) * 100)}%</span>
                    </Box>

                    <Typography variant="body2" sx={{ mt: 1.5, fontSize: 12 }}>
                      Cần dành khoảng <strong>{<PrivateAmount>{money(Math.ceil(remaining / months))}</PrivateAmount>}</strong> / tháng
                    </Typography>

                    {/* Action Buttons: 1 Nút chính có màu + Nút More */}
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 'auto', pt: 1.5, borderTop: '1px solid var(--border-subtle)' }}>
                      <Button
                        size="small"
                        variant="contained"
                        startIcon={<Plus size={14} />}
                        onClick={() => {
                          setContribute(g);
                          setSource(data.accounts.find(a => a.id !== g.accountId)?.id || g.accountId);
                          setError('');
                        }}
                        sx={{
                          fontWeight: 600,
                          fontSize: '0.78rem',
                          borderRadius: '4px',
                          bgcolor: 'var(--accent-income-fill)',
                          color: '#FFFFFF',
                          boxShadow: '0 2px 6px rgba(16, 185, 129, 0.25)',
                          '&:hover': { bgcolor: 'var(--accent-income-fill)' }
                        }}
                      >
                        Thêm tiền
                      </Button>

                      <ItemActionMenu
                        ariaLabel={`Tùy chọn mục tiêu ${g.name}`}
                        items={[
                          {
                            label: 'Lịch sử tích lũy',
                            icon: <History size={15} />,
                            onClick: () => setHistory(g)
                          },
                          {
                            label: 'Chỉnh sửa mục tiêu',
                            icon: <Pencil size={15} />,
                            onClick: () => start(g)
                          },
                          {
                            label: 'Xóa mục tiêu',
                            icon: <Trash2 size={15} />,
                            color: 'error' as const,
                            onClick: () => setDeleting(g)
                          }
                        ]}
                      />
                    </Box>
                  </Card>
                );
              })}
            </div>
          )}

          {/* Grid Pagination */}
          {data.goals.length > 0 && (
            <TablePagination
              component="div"
              count={data.goals.length}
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
        /* TABLE VIEW OF SAVINGS GOALS                */
        /* ========================================== */
        <Card sx={{ p: 0, overflow: 'hidden', borderRadius: '6px' }}>
          <TableContainer role="region" aria-label="Bảng mục tiêu tiết kiệm" tabIndex={0}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>Mục tiêu tiết kiệm</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Tài khoản giữ tiền</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600 }}>Đã dành</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600 }}>Mục tiêu</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600 }}>Còn thiếu</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Hạn chót</TableCell>
                  <TableCell sx={{ fontWeight: 600, minWidth: 150 }}>Tiến độ tích lũy</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 600 }}>Thao tác</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.goals.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} align="center" sx={{ py: 5, color: 'text.secondary' }}>
                      <Typography variant="body2" sx={{ color: 'text.secondary', fontStyle: 'italic' }}>
                        Chưa có mục tiêu tiết kiệm. Dùng nút “Tạo mục tiêu” ở đầu trang để bắt đầu.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  data.goals
                    .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                    .map(g => {
                    const saved = goalSaved(g),
                      remaining = Math.max(0, g.target - saved),
                      pct = (saved / g.target) * 100;
                    return (
                      <TableRow key={g.id} hover>
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                            <FundLogoBadge name={g.name} kind={g.icon} size="small" />
                            <Box>
                              <Typography variant="subtitle2" sx={{ fontWeight: 600, minWidth: { xs: '10ch', sm: 0 }, overflowWrap: 'anywhere' }}>
                                {g.name}
                              </Typography>
                              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                Bắt đầu: {g.startDate}
                              </Typography>
                            </Box>
                          </Box>
                        </TableCell>

                        <TableCell sx={{ fontWeight: 600 }}>
                          {data.accounts.find(a => a.id === g.accountId)?.name || 'Mặc định'}
                        </TableCell>

                        <TableCell align="right" sx={{ fontWeight: 600, color: 'var(--accent-income)' }}>
                          {<PrivateAmount>{money(saved)}</PrivateAmount>}
                        </TableCell>

                        <TableCell align="right" sx={{ fontWeight: 600 }}>
                          {<PrivateAmount>{money(g.target)}</PrivateAmount>}
                        </TableCell>

                        <TableCell align="right" sx={{ fontWeight: 600, color: remaining === 0 ? 'var(--accent-income)' : 'text.secondary' }}>
                          {<PrivateAmount>{money(remaining)}</PrivateAmount>}
                        </TableCell>

                        <TableCell>
                          <Chip
                            label={saved >= g.target ? 'Hoàn thành' : dateLabel(g.dueDate)}
                            size="small"
                            color={saved >= g.target ? 'success' : 'default'}
                            variant="outlined"
                            sx={{ height: 22, fontSize: 11, fontWeight: 600 }}
                          />
                        </TableCell>

                        <TableCell>
                          <Box sx={{ width: '100%' }}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5, fontSize: '0.725rem' }}>
                              <span style={{ fontWeight: 600 }}>{Math.round(pct)}%</span>
                            </Box>
                            <Progress value={pct} />
                          </Box>
                        </TableCell>

                        <TableCell align="center">
                          <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1, alignItems: 'center' }}>
                            <Button
                              size="small"
                              variant="contained"
                              startIcon={<Plus size={13} />}
                              onClick={() => {
                                setContribute(g);
                                setSource(data.accounts.find(a => a.id !== g.accountId)?.id || g.accountId);
                                setError('');
                              }}
                              sx={{
                                fontWeight: 600,
                                fontSize: '0.75rem',
                                borderRadius: '4px',
                                bgcolor: 'var(--accent-income-fill)',
                                color: '#FFFFFF',
                                '&:hover': { bgcolor: 'var(--accent-income-fill)' }
                              }}
                            >
                              Thêm tiền
                            </Button>

                            <ItemActionMenu
                              ariaLabel={`Tùy chọn mục tiêu ${g.name}`}
                              items={[
                                {
                                  label: 'Lịch sử tích lũy',
                                  icon: <History size={15} />,
                                  onClick: () => setHistory(g)
                                },
                                {
                                  label: 'Chỉnh sửa mục tiêu',
                                  icon: <Pencil size={15} />,
                                  onClick: () => start(g)
                                },
                                {
                                  label: 'Xóa mục tiêu',
                                  icon: <Trash2 size={15} />,
                                  color: 'error' as const,
                                  onClick: () => setDeleting(g)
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
          </TableContainer>

          <TablePagination
            component="div"
            count={data.goals.length}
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

      {/* Add / Edit Goal Modal */}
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
          {edit ? 'Sửa mục tiêu tiết kiệm' : 'Tạo mục tiêu tiết kiệm mới'}
        </DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2, pt: '16px !important' }}>
          {error && <Alert severity="error">{error}</Alert>}
          <MuiTextField
            label="Tên mục tiêu"
            placeholder="VD: Mua laptop, Quỹ du lịch, Mua nhà"
            value={form.name}
            onChange={e => setForm({ ...form, name: e.target.value })}
            required
            autoFocus
          />
          <MuiCurrencyInput
            label="Số tiền mục tiêu (₫)"
            value={form.target}
            onChange={val => setForm({ ...form, target: val })}
            required
          />
          <MuiSelect
            label="Tài khoản tích lũy"
            value={form.accountId}
            onChange={val => setForm({ ...form, accountId: val })}
            options={data.accounts.map(a => ({
              value: a.id,
              label: a.name,
              subtitle: balanceVisible ? `Số dư: ${money(balance(a, data.transactions))}` : 'Số dư: ••••••'
            }))}
          />
          <MuiSelect
            label="Biểu tượng"
            value={form.icon}
            onChange={val => setForm({ ...form, icon: val })}
            options={[
              { value: 'Target', label: 'Mục tiêu chung' },
              { value: 'Laptop', label: 'Đồ công nghệ (Laptop)' },
              { value: 'ShieldCheck', label: 'Quỹ an toàn / Dự phòng' },
              { value: 'Plane', label: 'Du lịch / Kỳ nghỉ' }
            ]}
          />
          <MuiDatePicker
            label="Ngày bắt đầu"
            value={form.startDate}
            onChange={val => setForm({ ...form, startDate: val })}
          />
          <MuiDatePicker
            label="Dự kiến hoàn thành"
            value={form.dueDate}
            onChange={val => setForm({ ...form, dueDate: val })}
          />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setOpen(false)}>Hủy</Button>
          <Button variant="contained" color="primary" onClick={save}>
            Lưu mục tiêu
          </Button>
        </DialogActions>
      </Dialog>

      {/* Contribute Funds Modal */}
      <Dialog
        open={!!contribute}
        onClose={() => setContribute(null)}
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
          Thêm tiền vào · {contribute?.name || ''}
        </DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2, pt: '16px !important' }}>
          {error && <Alert severity="error">{error}</Alert>}
          <MuiSelect
            label="Trích từ tài khoản"
            value={source}
            onChange={val => setSource(val)}
            options={data.accounts.map(a => ({
              value: a.id,
              label: a.name,
              subtitle: balanceVisible ? `Khả dụng: ${money(balance(a, data.transactions))}` : 'Khả dụng: ••••••'
            }))}
          />
          <MuiCurrencyInput
            label="Số tiền thêm (₫)"
            value={amount}
            onChange={val => setAmount(val)}
            required
          />
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            Nếu chọn tài khoản khác tài khoản tích lũy, hệ thống sẽ ghi nhận một chuyển khoản nội bộ. Khoản này không tính vào chi tiêu.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setContribute(null)}>Hủy</Button>
          <Button variant="contained" color="primary" onClick={add}>
            Xác nhận thêm
          </Button>
        </DialogActions>
      </Dialog>

      {/* Contribution History Modal */}
      <Dialog
        open={!!history}
        onClose={() => setHistory(null)}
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
          Lịch sử đóng góp · {history?.name || ''}
        </DialogTitle>
        <DialogContent dividers>
          <div className="mini-list">
            {history?.contributions.map(c => (
              <div className="mini-row" key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{dateLabel(c.date)}</span>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <strong style={{ color: 'var(--accent-income)' }}>+{<PrivateAmount>{money(c.amount)}</PrivateAmount>}</strong>
                  <IconButton
                    size="small"
                    color="error"
                    onClick={() => history && handleDeleteContribution(history.id, c.id)}
                    title="Xóa lần đóng góp này"
                    sx={{ p: 0.5 }}
                  >
                    <Trash2 size={14} />
                  </IconButton>
                </Box>
              </div>
            ))}
            {history?.contributions.length === 0 && (
              <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: 'center', py: 2 }}>
                Chưa có lần đóng góp nào.
              </Typography>
            )}
          </div>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setHistory(null)}>Đóng</Button>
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
              goals: d.goals.filter(g => g.id !== deleting.id)
            }));
          }
        }}
        message={`Xóa mục tiêu “${deleting?.name || ''}”? Lịch sử giao dịch chuyển tiền trước đây vẫn sẽ được giữ lại.`}
      />
    </>
  );
}
