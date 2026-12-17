import React, { useState } from 'react';
import { PrivateAmount } from '../../components/common/PrivateAmount';
import { addDays, format, isMatch } from 'date-fns';
import { Plus, CalendarClock, Pencil, Trash2, Play, Sparkles, Bell, Check, History } from 'lucide-react';
import {
  Box,
  Button,
  IconButton,
  Card,
  Typography,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControlLabel,
  Switch,
  Alert
} from '@mui/material';

import { useFinance } from '../../store';
import { dateLabel, money, uid, todayKey } from '../../lib/finance';
import { Confirm, Empty } from '../../components/ui';
import { AddToOverviewButton } from '../../components/common/AddToOverviewButton';
import { canAutoExecuteRecurring } from '../../lib/subscription';
import {
  MuiTextField,
  MuiSelect,
  MuiCurrencyInput,
  MuiDatePicker,
  MuiTransactionTypeToggle
} from '../../components/mui/MuiInputs';
import type { RecurringTransaction } from '../../types';
import { recordRecurring } from './recordRecurring';
import { Capacitor } from '@capacitor/core';
import { requestLocalFinoraNotifications } from '../../components/family/BankNotificationSuggestions';

export default function Recurring() {
  const data = useFinance(s => s.data)!;
  const balanceVisible = useFinance(s => s.balanceVisible);
  const update = useFinance(s => s.update);
  const notify = useFinance(s => s.notify);
  const openPricing = useFinance(s => s.openPricing);

  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<RecurringTransaction | null>(null);
  const [deleting, setDeleting] = useState<RecurringTransaction | null>(null);
  const [error, setError] = useState('');
  const [historyItem, setHistoryItem] = useState<RecurringTransaction | null>(null);
  const currentMonth = todayKey().slice(0, 7);

  const blank = {
    name: '',
    amount: '',
    type: 'expense' as RecurringTransaction['type'],
    categoryId: 'food',
    accountId: data.accounts[0]?.id || '',
    frequency: 'monthly' as RecurringTransaction['frequency'],
    nextDate: todayKey(),
    active: true,
    autoExecute: false,
    reminderDaysBefore: 3
  };
  const [form, setForm] = useState(blank);

  const frequency = {
    daily: 'Hằng ngày',
    weekly: 'Hằng tuần',
    monthly: 'Hằng tháng',
    yearly: 'Hằng năm'
  };

  const start = (r?: RecurringTransaction) => {
    setEdit(r || null);
    setForm(
      r
        ? {
          name: r.name,
          amount: String(r.amount),
          type: r.type,
          categoryId: r.categoryId,
          accountId: r.accountId,
          frequency: r.frequency,
          nextDate: r.nextDate,
          active: r.active,
          autoExecute: r.autoExecute || false,
          reminderDaysBefore: r.reminderDaysBefore ?? 3
        }
        : blank
    );
    setError('');
    setOpen(true);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(form.amount);
    if (!form.name.trim() || !Number.isInteger(n) || n <= 0) {
      setError('Nhập tên và số tiền hợp lệ');
      return;
    }
    const category =
      data.categories.find(c => c.id === form.categoryId && c.type === form.type && (!c.hidden || c.id === edit?.categoryId))?.id ||
      data.categories.find(c => c.type === form.type && !c.hidden)?.id;
    if (!category || !data.accounts.some(account => account.id === form.accountId) || !isMatch(form.nextDate, 'yyyy-MM-dd')) {
      setError('Chọn danh mục, tài khoản và ngày hợp lệ');
      return;
    }

    update(d => ({
      ...d,
      recurring: edit
        ? d.recurring.map(r =>
          r.id === edit.id ? { ...r, ...form, dayOfMonth: Number(form.nextDate.slice(8, 10)), reminderDaysBefore: Number(form.reminderDaysBefore) as 0 | 1 | 3 | 7, categoryId: category, amount: n } : r
        )
        : [...d.recurring, { ...form, dayOfMonth: Number(form.nextDate.slice(8, 10)), reminderDaysBefore: Number(form.reminderDaysBefore) as 0 | 1 | 3 | 7, categoryId: category, id: uid(), amount: n }]
    }));
    setOpen(false);
  };

  const toggleAutoExecute = (r: RecurringTransaction) => {
    if (!canAutoExecuteRecurring(data)) {
      openPricing('Tự động ghi nhận định kỳ (Auto-Execute) là tính năng của gói Tích Sản VIP Gold');
      return;
    }
    update(d => ({
      ...d,
      recurring: d.recurring.map(x =>
        x.id === r.id ? { ...x, autoExecute: !x.autoExecute } : x
      )
    }));
    notify(
      !r.autoExecute
        ? `Đã bật tự động chạy cho "${r.name}"`
        : `Đã tắt tự động chạy cho "${r.name}"`
    );
  };

  const upcomingLimit = format(addDays(new Date(), 7), 'yyyy-MM-dd');
  const upcomingBills = data.recurring.filter(
    r =>
      r.active &&
      r.type === 'expense' &&
      r.nextDate <= upcomingLimit
  );

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 2 }}>
        <Typography component="h2" variant="h6">Khoản cố định & định kỳ</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <AddToOverviewButton moduleId="recurring" moduleName="Giao dịch định kỳ" />
          <Button variant="contained" startIcon={<Plus size={16} />} onClick={() => start()} sx={{ minHeight: 44 }}>
            Tạo lịch
          </Button>
        </Box>
      </Box>
      {data.recurring.length === 0 && (
        <Card variant="outlined">
            <Empty text="Chưa có lịch chi cố định. Tạo lịch tiền nhà, điện nước, thuê bao hoặc lương để theo dõi ngày đến hạn hàng tháng." />
        </Card>
      )}
      <Alert severity="info" sx={{ mb: 2 }} action={Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android' ? <Button color="inherit" size="small" onClick={() => void requestLocalFinoraNotifications()}>Bật thông báo thiết bị</Button> : undefined}>
        {Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android' ? 'Finora sẽ nhắc khoản đến hạn ngay cả khi ứng dụng đóng, nếu bạn cho phép thông báo Android.' : 'Nhắc hạn được thêm vào trung tâm thông báo khi mở hoặc quay lại ứng dụng. Trình duyệt và iOS chưa hỗ trợ nhắc nền của Finora.'} Tự động ghi nhận chỉ thêm giao dịch vào sổ Finora; ứng dụng không tự chuyển tiền từ ngân hàng.
      </Alert>

      {/* Upcoming Bills Radar Banner */}
      {upcomingBills.length > 0 && (
        <Card
          variant="outlined"
          sx={{
            mb: 2.5,
            p: 2,
            borderRadius: '6px',
            bgcolor: 'action.hover',
            border: '1.5px solid #059669'
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
            <Bell size={18} color="#059669" />
            <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#059669' }}>
              {upcomingBills.length} khoản chi đến hạn hoặc sắp đến hạn
            </Typography>
          </Box>
          <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 1.5 }}>
            Gồm các khoản đã quá hạn và các khoản đến hạn trong 7 ngày tới.
          </Typography>
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
            {upcomingBills.map(b => {
              const isOverdue = b.nextDate < todayKey();
              const isDueToday = b.nextDate === todayKey();
              const statusColor = isOverdue ? 'error' : 'warning';
              return <Chip
                key={b.id}
                color={statusColor}
                icon={<CalendarClock size={13} />}
                label={`${isOverdue ? 'Quá hạn' : isDueToday ? 'Đến hạn hôm nay' : 'Sắp đến hạn'} · ${balanceVisible ? `${b.name}: ${money(b.amount)}` : `${b.name}: ••••••`} · ${dateLabel(b.nextDate)}`}
                size="small"
                variant="filled"
                sx={{ fontWeight: 600 }}
              />;
            })}
          </Box>
        </Card>
      )}

      <div className="tiles">
        {[...data.recurring]
          .sort((a, b) => a.nextDate.localeCompare(b.nextDate))
          .map(r => (
            <Card
              variant="outlined"
              className="card tile"
              key={r.id}
              sx={{ borderRadius: '6px', p: 2.5 }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                <Box
                  sx={{
                    width: 36,
                    height: 36,
                    borderRadius: '4px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    bgcolor: '#e9f9f2',
                    color: '#059669'
                  }}
                >
                  <CalendarClock size={18} />
                </Box>
                <Box sx={{ display: 'flex', gap: 0.5 }}>
                  {r.autoExecute && (
                    <Chip
                      icon={<Sparkles size={11} color="#059669" />}
                      label="Auto"
                      size="small"
                      color="success"
                      sx={{ height: 22, fontSize: 10, fontWeight: 600 }}
                    />
                  )}
                  <Chip
                    label={r.active ? 'Đang chạy' : 'Tạm dừng'}
                    size="small"
                    color={r.active ? 'primary' : 'default'}
                    variant="outlined"
                    sx={{ height: 22, fontSize: 11, fontWeight: 600 }}
                  />
                </Box>
              </Box>

              <Typography variant="h6" sx={{ fontWeight: 600, mb: 0.25 }}>
                {r.name}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 1.5 }}>
                {frequency[r.frequency]} · Kỳ tiếp theo {dateLabel(r.nextDate)}
              </Typography>

              <Typography
                variant="h5"
                sx={{
                  fontWeight: 600,
                  color: r.type === 'income' ? '#059669' : '#ef4444',
                  mb: 1
                }}
              >
                {r.type === 'income' ? '+' : '-'}
                {<PrivateAmount>{money(r.amount)}</PrivateAmount>}
              </Typography>

              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 1.5 }}>
                {data.accounts.find(a => a.id === r.accountId)?.name} ·{' '}
                {data.categories.find(c => c.id === r.categoryId)?.name}
              </Typography>
              {r.type === 'expense' && r.frequency === 'monthly' && (() => {
                const paidThisMonth = data.transactions.some(tx => tx.recurringId === r.id && tx.status === 'completed' && tx.date.slice(0, 7) === currentMonth);
                return <Box sx={{ mb: 1.25 }}><Chip size="small" icon={paidThisMonth ? <Check size={14} /> : undefined} color={paidThisMonth ? 'success' : 'warning'} variant="filled" label={paidThisMonth ? 'Tháng này đã thanh toán' : 'Tháng này chưa thanh toán'} /><Button size="small" startIcon={<History size={14} />} onClick={() => setHistoryItem(r)} sx={{ ml: 0.75 }}>Lịch sử</Button></Box>;
              })()}
              {r.type === 'expense' && (
                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 1.5 }}>
                  {r.reminderDaysBefore === 0 ? 'Đã tắt nhắc hạn' : `Nhắc trước ${r.reminderDaysBefore ?? 3} ngày`}
                </Typography>
              )}

              {/* Auto Execute Switch */}
              <Box sx={{ mb: 1.5, p: 1, borderRadius: '4px', bgcolor: 'action.hover', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Typography variant="caption" sx={{ fontWeight: 600 }}>
                  Tự động ghi nhận (Auto)
                </Typography>
                <Switch
                  size="small"
                  checked={!!r.autoExecute}
                  onChange={() => toggleAutoExecute(r)}
                  color="primary"
                />
              </Box>

              <Box sx={{ display: 'flex', gap: 1, mt: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                <Button
                  size="small"
                  variant="contained"
                  color="primary"
                  disabled={!r.active}
                  startIcon={<Play size={14} />}
                  onClick={() => void recordRecurring(r)}
                >
                  {r.nextDate <= todayKey() ? 'Ghi nhận kỳ này' : 'Thêm giao dịch chờ'}
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  color="inherit"
                  onClick={() =>
                    update(d => ({
                      ...d,
                      recurring: d.recurring.map(x => (x.id === r.id ? { ...x, active: !x.active } : x))
                    }))
                  }
                >
                  {r.active ? 'Tạm dừng' : 'Kích hoạt'}
                </Button>
                <Box sx={{ ml: 'auto', display: 'flex', gap: 0.5 }}>
                  <IconButton size="small" onClick={() => start(r)} aria-label="Sửa lịch">
                    <Pencil size={14} />
                  </IconButton>
                  <IconButton
                    size="small"
                    color="error"
                    onClick={() => setDeleting(r)}
                    aria-label="Xóa lịch"
                  >
                    <Trash2 size={14} />
                  </IconButton>
                </Box>
              </Box>
            </Card>
          ))}
      </div>

      {/* Add / Edit Recurring Modal */}
      <Dialog open={!!historyItem} onClose={() => setHistoryItem(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 600 }}>Lịch sử thanh toán · {historyItem?.name}</DialogTitle>
        <DialogContent dividers>
          {historyItem && data.transactions.filter(tx => tx.recurringId === historyItem.id).sort((a, b) => b.date.localeCompare(a.date)).length === 0
            ? <Typography color="text.secondary">Chưa có kỳ thanh toán nào được ghi nhận.</Typography>
            : historyItem && data.transactions.filter(tx => tx.recurringId === historyItem.id).sort((a, b) => b.date.localeCompare(a.date)).map(tx => <Box key={tx.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 1, borderBottom: '1px solid', borderColor: 'divider' }}><Box><Typography variant="body2">{dateLabel(tx.date)}</Typography><Typography variant="caption" color="text.secondary">{money(tx.amount)}₫</Typography></Box><Chip size="small" color={tx.status === 'completed' ? 'success' : 'warning'} icon={tx.status === 'completed' ? <Check size={13} /> : undefined} label={tx.status === 'completed' ? 'Đã thanh toán' : 'Chờ xử lý'} /> </Box>)}
        </DialogContent>
        <DialogActions><Button onClick={() => setHistoryItem(null)}>Đóng</Button></DialogActions>
      </Dialog>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 600 }}>
          {edit ? 'Sửa lịch định kỳ' : 'Tạo lịch định kỳ mới'}
        </DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2, pt: '16px !important' }}>
          {error && <Alert severity="error">{error}</Alert>}
          <MuiTransactionTypeToggle
            value={form.type}
            onChange={val => {
              if (val !== 'transfer') {
                setForm({ ...form, type: val });
              }
            }}
            includeTransfer={false}
          />
          <MuiTextField
            label="Tên giao dịch"
            placeholder="VD: Tiền thuê nhà, Tiền lương, Gói Netflix..."
            value={form.name}
            onChange={e => setForm({ ...form, name: e.target.value })}
            required
            autoFocus
          />
          <MuiCurrencyInput
            label="Số tiền (₫)"
            value={form.amount}
            onChange={val => setForm({ ...form, amount: val })}
            required
          />
          <MuiSelect
            label="Danh mục"
            value={form.categoryId}
            onChange={val => setForm({ ...form, categoryId: val })}
            options={data.categories
              .filter(c => c.type === form.type && (!c.hidden || c.id === edit?.categoryId))
              .map(c => ({ value: c.id, label: c.name }))}
          />
          <MuiSelect
            label="Tài khoản liên kết"
            value={form.accountId}
            onChange={val => setForm({ ...form, accountId: val })}
            options={data.accounts.map(a => ({ value: a.id, label: a.name }))}
          />
          <MuiSelect
            label="Tần suất lặp lại"
            value={form.frequency}
            onChange={val =>
              setForm({ ...form, frequency: val as RecurringTransaction['frequency'] })
            }
            options={Object.entries(frequency).map(([k, v]) => ({ value: k, label: v }))}
          />
          <MuiDatePicker
            label="Kỳ tiếp theo"
            value={form.nextDate}
            onChange={val => setForm({ ...form, nextDate: val })}
          />
          {form.type === 'expense' && (
            <Box>
              <MuiSelect
                label="Nhắc thanh toán trước hạn"
                value={String(form.reminderDaysBefore ?? 3)}
                onChange={val => setForm({ ...form, reminderDaysBefore: Number(val) as 0 | 1 | 3 | 7 })}
                options={[
                  { value: '0', label: 'Tắt nhắc' },
                  { value: '1', label: 'Trước 1 ngày' },
                  { value: '3', label: 'Trước 3 ngày' },
                  { value: '7', label: 'Trước 7 ngày' }
                ]}
              />
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                Nhắc sẽ xuất hiện trong trung tâm thông báo khi bạn mở Finora.
              </Typography>
            </Box>
          )}
          <FormControlLabel
            control={
              <Switch
                checked={form.autoExecute}
                onChange={e => {
                  if (e.target.checked && !canAutoExecuteRecurring(data)) {
                    openPricing('Tự động ghi nhận định kỳ là tính năng Pro');
                    return;
                  }
                  setForm({ ...form, autoExecute: e.target.checked });
                }}
              />
            }
            label={
              <Box>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Tự động ghi nhận vào sổ khi đến hạn (Pro)
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  Finora kiểm tra khi mở hoặc quay lại ứng dụng. Việc này không thanh toán hóa đơn thay bạn.
                </Typography>
              </Box>
            }
          />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setOpen(false)}>Hủy</Button>
          <Button variant="contained" color="primary" onClick={save}>
            Lưu lịch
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
              recurring: d.recurring.filter(r => r.id !== deleting.id)
            }));
          }
        }}
        message={`Xóa lịch “${deleting?.name || ''}”? Các giao dịch đã được ghi nhận trước đây vẫn sẽ được giữ lại.`}
      />
    </>
  );
}
