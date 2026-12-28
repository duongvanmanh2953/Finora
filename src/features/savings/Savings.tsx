import React, { useMemo, useState } from 'react';
import { PrivateAmount } from '../../components/common/PrivateAmount';
import { addMonths, differenceInCalendarMonths, format, parseISO } from 'date-fns';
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
  Checkbox,
  FormControlLabel,
  Tooltip,
  TextField
} from '@mui/material';
import { CartesianGrid, Line, LineChart, Bar, BarChart, Legend, ResponsiveContainer, Tooltip as ChartTooltip, XAxis, YAxis } from 'recharts';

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
import { calculateDepositLotInterest } from '../../lib/investmentCalculator';
import { FullscreenChartToggle } from '../../components/ui/FullscreenModal';

export default function Savings() {
  const data = useFinance(s => s.data)!;
  const balanceVisible = useFinance(s => s.balanceVisible);
  const update = useFinance(s => s.update);
  const notify = useFinance(s => s.notify);
  const syncNow = useFinance(s => s.syncNow);
  const load = useFinance(s => s.load);
  const openPricing = useFinance(s => s.openPricing);
  const [refreshing, setRefreshing] = useState(false);
  const [savingsInsight, setSavingsInsight] = useState<'saved' | 'target' | null>(null);
  const [insightPeriod, setInsightPeriod] = useState<'week' | 'month' | 'year'>('month');
  const [hiddenGoalProgressSeries, setHiddenGoalProgressSeries] = useState<string[]>([]);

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
  const [interestEntry, setInterestEntry] = useState<{ goalId: string; contributionId: string } | null>(null);
  const [interestAmount, setInterestAmount] = useState('');
  const [interestDate, setInterestDate] = useState(todayKey());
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
    icon: 'Target',
    planType: 'lump_sum' as 'lump_sum' | 'monthly',
    monthlyContribution: '',
    sourceAccountId: data.accounts[0]?.id || '',
    contributionDay: '1',
    annualInterestRate: '0',
    depositTermMonths: '0',
    isShared: false
  };
  const [form, setForm] = useState(blank);

  const contributionSeries = useMemo(() => {
    const contributions = data.goals.flatMap(goal => goal.contributions.map(item => ({ ...item, goalName: goal.name })));
    const now = new Date();
    const start = new Date(now);
    if (insightPeriod === 'week') start.setDate(start.getDate() - 84);
    else if (insightPeriod === 'month') start.setMonth(start.getMonth() - 11, 1);
    else start.setFullYear(start.getFullYear() - 5, 0, 1);
    const groups = new Map<string, { label: string; contributed: number }>();
    contributions.filter(item => new Date(`${item.date}T00:00:00`).getTime() >= start.getTime()).forEach(item => {
      const date = new Date(`${item.date}T00:00:00`);
      let key: string;
      let label: string;
      if (insightPeriod === 'week') {
        const monday = new Date(date);
        monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
        key = monday.toISOString().slice(0, 10);
        label = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' }).format(monday);
      } else if (insightPeriod === 'month') {
        key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        label = new Intl.DateTimeFormat('vi-VN', { month: 'short', year: '2-digit' }).format(date);
      } else {
        key = String(date.getFullYear());
        label = key;
      }
      const row = groups.get(key) || { label, contributed: 0 };
      row.contributed += item.amount;
      groups.set(key, row);
    });
    let cumulative = contributions.filter(item => new Date(`${item.date}T00:00:00`).getTime() < start.getTime()).reduce((sum, item) => sum + item.amount, 0);
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, row]) => {
      cumulative += row.contributed;
      return { key, ...row, cumulative };
    });
  }, [data.goals, insightPeriod]);
  const maturitySeries = useMemo(() => {
    const grouped = new Map<string, { label: string; interest: number }>();
    data.goals.flatMap(goal => goal.contributions || []).forEach(contribution => {
      if (!contribution.maturityDate || !contribution.annualInterestRate || !contribution.termMonths || contribution.creditedInterest !== undefined) return;
      const date = new Date(`${contribution.maturityDate}T00:00:00`);
      const key = insightPeriod === 'year' ? String(date.getFullYear())
        : insightPeriod === 'month' ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
          : (() => { const monday = new Date(date); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7)); return monday.toISOString().slice(0, 10); })();
      const label = insightPeriod === 'year' ? key : insightPeriod === 'month'
        ? new Intl.DateTimeFormat('vi-VN', { month: 'short', year: '2-digit' }).format(date)
        : new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' }).format(date);
      const amount = calculateDepositLotInterest(contribution.amount, contribution.annualInterestRate, contribution.date, contribution.maturityDate).interest;
      const row = grouped.get(key) || { label, interest: 0 };
      row.interest += amount;
      grouped.set(key, row);
    });
    return [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => ({ key, ...value }));
  }, [data.goals, insightPeriod]);
  const savingsProjection = useMemo(() => {
    const today = new Date(`${todayKey()}T00:00:00`);
    const lots: Array<{ principal: number; annualRate: number; startDate: string; maturityDate: string }> = [];
    const allContributions = data.goals.flatMap(goal => goal.contributions || []);
    let principal = allContributions.reduce((sum, contribution) => sum + contribution.amount, 0);
    const creditedInterest = allContributions.reduce((sum, contribution) => sum + (contribution.creditedInterest || 0), 0);
    allContributions.forEach(contribution => {
      if (contribution.maturityDate && contribution.annualInterestRate && contribution.termMonths && contribution.creditedInterest === undefined) {
        lots.push({ principal: contribution.amount, annualRate: contribution.annualInterestRate, startDate: contribution.date, maturityDate: contribution.maturityDate });
      }
    });
    const rows = [{ month: 0, label: 'Hiện tại', principal, maturedValue: principal + creditedInterest }];
    let maturedInterest = lots.filter(lot => lot.maturityDate <= todayKey()).reduce((sum, lot) => sum + calculateDepositLotInterest(lot.principal, lot.annualRate, lot.startDate, lot.maturityDate).interest, 0);
    for (let month = 1; month <= 60; month++) {
      const monthDate = addMonths(new Date(today.getFullYear(), today.getMonth(), 1), month);
      const key = format(monthDate, 'yyyy-MM');
      data.goals.filter(goal => goal.planType === 'monthly' && (goal.monthlyContribution || 0) > 0).forEach(goal => {
        const amount = goal.monthlyContribution || 0;
        const scheduled = new Date(monthDate.getFullYear(), monthDate.getMonth(), Math.min(28, Math.max(1, goal.contributionDay || 1)));
        principal += amount;
        if (goal.depositTermMonths && goal.annualInterestRate) {
          const maturity = addMonths(scheduled, goal.depositTermMonths);
          lots.push({ principal: amount, annualRate: goal.annualInterestRate, startDate: format(scheduled, 'yyyy-MM-dd'), maturityDate: format(maturity, 'yyyy-MM-dd') });
        }
      });
      lots.filter(lot => lot.maturityDate.slice(0, 7) === key).forEach(lot => {
        maturedInterest += calculateDepositLotInterest(lot.principal, lot.annualRate, lot.startDate, lot.maturityDate).interest;
      });
      rows.push({ month, label: format(monthDate, 'MM/yy'), principal, maturedValue: principal + creditedInterest + maturedInterest });
    }
    return rows;
  }, [data.goals]);
  const expectedMaturityInterest = data.goals.flatMap(goal => goal.contributions || []).reduce((sum, contribution) => {
    if (!contribution.maturityDate || !contribution.annualInterestRate || contribution.creditedInterest !== undefined) return sum;
    return sum + calculateDepositLotInterest(contribution.amount, contribution.annualInterestRate, contribution.date, contribution.maturityDate).interest;
  }, 0);
  const recordedInterestByGoal = useMemo(() => data.goals.flatMap(goal => {
    const recordedLots = (goal.contributions || []).filter(item => item.creditedInterest !== undefined && item.maturityDate && item.annualInterestRate !== undefined);
    if (!recordedLots.length) return [];
    return [{
      name: goal.name,
      actual: recordedLots.reduce((sum, item) => sum + (item.creditedInterest || 0), 0),
      expected: recordedLots.reduce((sum, item) => sum + calculateDepositLotInterest(item.amount, item.annualInterestRate || 0, item.date, item.maturityDate!).interest, 0)
    }];
  }), [data.goals]);
  const monthlyPlanGoals = data.goals.filter(goal => goal.planType === 'monthly' && (goal.monthlyContribution || 0) > 0);
  const goalHealth = useMemo(() => data.goals.map(goal => {
    const saved = goalSaved(goal);
    const remaining = Math.max(0, goal.target - saved);
    const today = todayKey();
    const daysLeft = Math.max(0, (Date.parse(`${goal.dueDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
    const monthsLeft = Math.max(1, Math.ceil(daysLeft / 30.4375));
    const requiredMonthly = remaining > 0 ? Math.ceil(remaining / monthsLeft) : 0;
    const recentStart = format(addMonths(new Date(`${today}T00:00:00`), -3), 'yyyy-MM-dd');
    const recentMonthly = (goal.contributions || []).filter(item => item.date >= recentStart && item.date <= today).reduce((sum, item) => sum + item.amount, 0) / 3;
    const currentMonthly = recentMonthly > 0 ? recentMonthly : goal.monthlyContribution || 0;
    const forecastMonths = currentMonthly > 0 ? Math.ceil(remaining / currentMonthly) : null;
    const forecastDate = forecastMonths !== null ? format(addMonths(new Date(`${today}T00:00:00`), forecastMonths), 'yyyy-MM-dd') : null;
    const elapsed = Math.max(0, Math.min(1, (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${goal.startDate}T00:00:00Z`)) / Math.max(1, Date.parse(`${goal.dueDate}T00:00:00Z`) - Date.parse(`${goal.startDate}T00:00:00Z`))));
    const expectedProgress = goal.target * elapsed;
    const paceScore = expectedProgress > 0 ? Math.min(100, Math.round(saved / expectedProgress * 100)) : saved > 0 ? 100 : 0;
    const status: 'completed' | 'overdue' | 'on_track' | 'at_risk' | 'behind' = remaining <= 0 ? 'completed' : goal.dueDate < today ? 'overdue' : currentMonthly >= requiredMonthly ? 'on_track' : currentMonthly >= requiredMonthly * .8 ? 'at_risk' : 'behind';
    return { goal, saved, remaining, requiredMonthly, currentMonthly, forecastDate, paceScore, status };
  }), [data.goals]);
  const healthChartData = goalHealth.map(item => ({
    name: item.goal.name.length > 18 ? `${item.goal.name.slice(0, 17)}…` : item.goal.name,
    canReach: item.currentMonthly,
    need: item.requiredMonthly
  }));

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
            icon: g.icon,
            planType: g.planType || 'lump_sum',
            monthlyContribution: g.monthlyContribution ? String(g.monthlyContribution) : '',
            sourceAccountId: g.sourceAccountId || data.accounts[0]?.id || '',
            contributionDay: String(g.contributionDay || 1),
            annualInterestRate: String(g.annualInterestRate || 0),
            depositTermMonths: String(g.depositTermMonths || 0),
            isShared: Boolean(g.isShared)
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

    const planType = form.planType;
    const monthlyContribution = Number(form.monthlyContribution) || 0;
    const annualInterestRate = Number(form.annualInterestRate) || 0;
    const depositTermMonths = Number(form.depositTermMonths) || 0;
    const contributionDay = Math.min(28, Math.max(1, Number(form.contributionDay) || 1));
    if (planType === 'monthly' && (monthlyContribution <= 0 || !form.sourceAccountId)) {
      setError('Chọn tài khoản trích tiền và nhập số tiền góp định kỳ hợp lệ.');
      return;
    }
    if (annualInterestRate < 0 || annualInterestRate > 100 || depositTermMonths < 0 || depositTermMonths > 120) {
      setError('Kiểm tra lãi suất (0–100%/năm) và kỳ hạn (0–120 tháng).');
      return;
    }
    update(d => ({
      ...d,
      goals: edit
        ? d.goals.map(g => (g.id === edit.id ? { ...g, ...form, target: n, planType, monthlyContribution, annualInterestRate, depositTermMonths, contributionDay } : g))
        : [...d.goals, { ...form, id: uid(), target: n, contributions: [], planType, monthlyContribution, annualInterestRate, depositTermMonths, contributionDay }]
    }));
    setOpen(false);
  };

  const recordMonthlyContribution = (goal: SavingsGoal) => {
    const dueDay = Math.min(28, Math.max(1, goal.contributionDay || 1));
    const today = todayKey();
    const scheduledDate = `${today.slice(0, 8)}${String(dueDay).padStart(2, '0')}`;
    if (today < scheduledDate) {
      notify({ message: `Kỳ góp tiếp theo đến ngày ${dateLabel(scheduledDate)}.`, severity: 'info' });
      return;
    }
    if ((goal.contributions || []).some(item => item.date.slice(0, 7) === today.slice(0, 7))) {
      notify({ message: 'Kỳ góp tháng này đã được ghi nhận.', severity: 'info' });
      return;
    }
    const sourceId = goal.sourceAccountId || goal.accountId;
    const sourceAccount = data.accounts.find(account => account.id === sourceId);
    const installment = goal.monthlyContribution || 0;
    if (!sourceAccount || installment <= 0 || (sourceId !== goal.accountId && balance(sourceAccount, data.transactions) < installment)) {
      notify({ message: 'Tài khoản trích tiền không đủ số dư hoặc kế hoạch góp chưa hợp lệ.', severity: 'warning' });
      return;
    }
    const maturityDate = goal.depositTermMonths ? format(addMonths(new Date(`${today}T00:00:00`), goal.depositTermMonths), 'yyyy-MM-dd') : undefined;
    const transfer: Transaction | null = sourceId === goal.accountId ? null : {
      id: uid(), name: `Góp định kỳ: ${goal.name}`, amount: installment, type: 'transfer',
      accountId: sourceId, toAccountId: goal.accountId, date: today, method: 'Chuyển khoản',
      note: `Kỳ góp tháng ${today.slice(0, 7)}`, status: 'completed'
    };
    update(current => ({
      ...current,
      goals: current.goals.map(item => item.id === goal.id ? {
        ...item,
        contributions: [...(item.contributions || []), {
          id: uid(), amount: installment, date: today, accountId: sourceId,
          annualInterestRate: goal.annualInterestRate, termMonths: goal.depositTermMonths, maturityDate, scheduled: true
        }]
      } : item),
      transactions: transfer ? [transfer, ...current.transactions] : current.transactions
    }), `Đã ghi nhận kỳ góp ${money(installment)} từ ${sourceAccount.name} vào ${goal.name}.`);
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

    const maturityDate = contribute.depositTermMonths ? format(addMonths(new Date(`${tx.date}T00:00:00`), contribute.depositTermMonths), 'yyyy-MM-dd') : undefined;
    update(d => ({
      ...d,
      goals: d.goals.map(g =>
        g.id === contribute.id
          ? {
              ...g,
              contributions: [...g.contributions, { id: uid(), amount: n, date: tx.date, accountId: source, annualInterestRate: g.annualInterestRate, termMonths: g.depositTermMonths, maturityDate }]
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
    const linkedTransactionId = data.goals.find(goal => goal.id === goalId)?.contributions.find(item => item.id === contribId)?.interestTransactionId;
    update(d => ({
      ...d,
      goals: d.goals.map(g =>
        g.id === goalId
          ? { ...g, contributions: g.contributions.filter(c => c.id !== contribId) }
          : g
      ),
      transactions: linkedTransactionId ? d.transactions.filter(transaction => transaction.id !== linkedTransactionId) : d.transactions
    }), 'Đã xóa bản ghi đóng góp tiết kiệm!');
    setHistory(prev => (prev ? { ...prev, contributions: prev.contributions.filter(c => c.id !== contribId) } : null));
  };

  const saveActualInterest = () => {
    if (!interestEntry) return;
    const value = Number(interestAmount);
    if (!interestAmount.trim() || !Number.isInteger(value) || value < 0 || !interestDate || interestDate > todayKey()) {
      setError('Nhập tiền lãi thực nhận không âm và ngày nhận hợp lệ trong quá khứ.');
      return;
    }
    const existingContribution = data.goals.find(goal => goal.id === interestEntry.goalId)?.contributions.find(item => item.id === interestEntry.contributionId);
    if (!existingContribution) return;
    const transactionId = existingContribution.interestTransactionId || uid();
    const goalAccountId = data.goals.find(goal => goal.id === interestEntry.goalId)?.accountId || existingContribution.accountId;
    const interestTransaction: Transaction = {
      id: transactionId,
      name: 'Lãi tiết kiệm thực nhận',
      amount: value,
      type: 'income',
      accountId: goalAccountId,
      date: interestDate,
      method: 'Lãi tiền gửi',
      note: `Lãi thực nhận cho khoản góp ${dateLabel(existingContribution.date)}`,
      status: 'completed',
      incomeSourceType: 'investment_yield'
    };
    update(current => ({
      ...current,
      goals: current.goals.map(goal => goal.id !== interestEntry.goalId ? goal : {
        ...goal,
        contributions: goal.contributions.map(item => item.id !== interestEntry.contributionId ? item : {
          ...item,
          creditedInterest: value,
          interestReceivedDate: interestDate,
          interestTransactionId: value > 0 ? transactionId : undefined
        })
      }),
      transactions: value > 0
        ? current.transactions.some(transaction => transaction.id === transactionId)
          ? current.transactions.map(transaction => transaction.id === transactionId ? interestTransaction : transaction)
          : [interestTransaction, ...current.transactions]
        : current.transactions.filter(transaction => transaction.id !== existingContribution.interestTransactionId)
    }), 'Đã lưu lãi tiết kiệm thực nhận.');
    setHistory(current => current ? {
      ...current,
      contributions: current.contributions.map(item => item.id !== interestEntry.contributionId ? item : {
        ...item,
        creditedInterest: value,
        interestReceivedDate: interestDate,
        interestTransactionId: value > 0 ? transactionId : undefined
      })
    } : current);
    setInterestEntry(null);
    setInterestAmount('');
    setError('');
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
        <button type="button" className="card stat finance-tone-purple" onClick={() => setSavingsInsight('saved')} aria-label="Mở biểu đồ số tiền đã góp cho mục tiêu" style={{ textAlign: 'left', cursor: 'pointer' }}>
          <span className="stat-label">Đã dành cho mục tiêu</span>
          <div className="stat-value">{<PrivateAmount>{money(data.goals.reduce((n, g) => n + goalSaved(g), 0))}</PrivateAmount>}</div>
        </button>
        <button type="button" className="card stat finance-tone-purple" onClick={() => setSavingsInsight('target')} aria-label="Mở phân tích tiến độ mục tiêu tiết kiệm" style={{ textAlign: 'left', cursor: 'pointer' }}>
          <span className="stat-label">Tổng số tiền mục tiêu</span>
          <div className="stat-value">{<PrivateAmount>{money(data.goals.reduce((n, g) => n + g.target, 0))}</PrivateAmount>}</div>
        </button>
        <div className="card stat">
          <span className="stat-label">Mục tiêu đang thực hiện</span>
          <div className="stat-value">{data.goals.filter(g => goalSaved(g) < g.target).length}</div>
        </div>
        <div className="card stat finance-tone-green">
          <span className="stat-label">Lãi dự kiến đến hạn</span>
          <div className="stat-value">{<PrivateAmount>{money(expectedMaturityInterest)}</PrivateAmount>}</div>
        </div>
      </div>

      {monthlyPlanGoals.length > 0 && <Card variant="outlined" sx={{ p: 1.75, mb: 2, borderRadius: '10px' }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Kế hoạch góp định kỳ</Typography>
        <Box sx={{ display: 'grid', gap: 1 }}>
          {monthlyPlanGoals.map(goal => {
            const sourceAccount = data.accounts.find(account => account.id === (goal.sourceAccountId || goal.accountId));
            const isRecorded = (goal.contributions || []).some(item => item.scheduled && item.date.slice(0, 7) === todayKey().slice(0, 7));
            const dueDay = goal.contributionDay || 1;
            const due = todayKey().slice(8, 10) >= String(dueDay).padStart(2, '0');
            return <Box key={goal.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, flexWrap: 'wrap', p: 1.25, borderRadius: '8px', bgcolor: 'action.hover' }}>
              <Box><Typography variant="body2" sx={{ fontWeight: 600 }}>{goal.name} · {money(goal.monthlyContribution || 0)}/tháng</Typography><Typography variant="caption" color="text.secondary">Trích {sourceAccount?.name || 'tài khoản nguồn'} → {data.accounts.find(account => account.id === goal.accountId)?.name || 'tài khoản tích lũy'} · ngày {dueDay}{goal.annualInterestRate ? ` · ${goal.annualInterestRate}%/năm · mỗi khoản ${goal.depositTermMonths || 0} tháng` : ''}</Typography></Box>
              <Button size="small" variant="contained" disabled={!due || isRecorded} onClick={() => recordMonthlyContribution(goal)}>{isRecorded ? 'Đã ghi nhận tháng này' : due ? 'Xác nhận kỳ góp' : `Góp ngày ${dueDay}`}</Button>
            </Box>;
          })}
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>Finora chỉ trừ tiền sau khi bạn bấm xác nhận; không kết nối ngân hàng để tự động chuyển tiền.</Typography>
      </Card>}

      {goalHealth.length > 0 && <Card variant="outlined" sx={{ p: { xs: 1.5, md: 2.25 }, mb: 2.5, borderRadius: '10px' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1, flexWrap: 'wrap', mb: 1.5 }}>
          <Box><Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Sức khỏe mục tiêu</Typography><Typography variant="caption" color="text.secondary">Đánh giá theo tiến độ đã tích lũy, nhịp góp gần đây và thời gian còn lại.</Typography></Box>
          <Box sx={{ display: 'flex', gap: .75, flexWrap: 'wrap' }}>
            <Chip size="small" color="success" variant="outlined" label={`${goalHealth.filter(item => item.status === 'on_track' || item.status === 'completed').length} đúng nhịp`} />
            <Chip size="small" color="warning" variant="outlined" label={`${goalHealth.filter(item => item.status === 'at_risk' || item.status === 'behind' || item.status === 'overdue').length} cần chú ý`} />
          </Box>
        </Box>
        <Typography variant="caption" color="text.secondary">Biểu đồ so sánh mức góp mỗi tháng hiện tại (thực tế 3 tháng gần nhất, hoặc kế hoạch tháng đã cài) với mức cần góp để kịp hạn.</Typography>
        <Box className="mobile-chart-stage" role="img" aria-label="Biểu đồ sức khỏe mục tiêu: nhịp góp hiện tại so với mức cần góp mỗi tháng" sx={{ width: '100%', height: Math.max(190, goalHealth.length * 46), mt: 1 }}>
          <ResponsiveContainer width="100%" height="100%"><BarChart data={healthChartData} layout="vertical" margin={{ top: 4, right: 20, bottom: 4, left: 4 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" tickFormatter={value => new Intl.NumberFormat('vi-VN', { notation: 'compact' }).format(Number(value))} />
            <YAxis type="category" dataKey="name" width={112} tick={{ fontSize: 11 }} />
            <ChartTooltip cursor={false} formatter={value => money(Number(value))} />
            <Legend />
            <Bar dataKey="canReach" name="Nhịp góp hiện tại / kế hoạch" fill="var(--chart-series-1)" radius={[0, 4, 4, 0]} maxBarSize={18} />
            <Bar dataKey="need" name="Cần góp để kịp hạn" fill="var(--chart-income)" radius={[0, 4, 4, 0]} maxBarSize={18} />
          </BarChart></ResponsiveContainer>
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 1, mt: 1 }}>
          {goalHealth.map(item => {
            const labels = { completed: 'Đã hoàn thành', on_track: 'Đúng nhịp', at_risk: 'Sát tiến độ', behind: 'Chậm tiến độ', overdue: 'Quá hạn' } as const;
            const colors = { completed: 'success', on_track: 'success', at_risk: 'warning', behind: 'error', overdue: 'error' } as const;
            return <Box key={item.goal.id} sx={{ p: 1.25, bgcolor: 'action.hover', borderRadius: '8px', minWidth: 0 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, alignItems: 'center' }}><Typography variant="body2" sx={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.goal.name}</Typography><Chip size="small" color={colors[item.status]} label={labels[item.status]} sx={{ height: 22, flexShrink: 0 }} /></Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: .5 }}>
                {item.remaining > 0 ? <>Cần <strong>{balanceVisible ? money(item.requiredMonthly) : '••••••'} / tháng</strong> · hiện tại {balanceVisible ? money(item.currentMonthly) : '••••••'} / tháng</> : 'Đã đạt đủ số tiền mục tiêu'}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                Tiến độ theo thời gian: {item.paceScore}%{item.forecastDate ? ` · Dự kiến đạt ${dateLabel(item.forecastDate)}` : item.remaining > 0 ? ' · Chưa đủ dữ liệu để dự báo ngày đạt' : ''}
              </Typography>
            </Box>;
          })}
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.25 }}>“Đúng nhịp” dựa trên số tiền góp gần đây hoặc kế hoạch góp đã cài; dự báo là phép tính tuyến tính, không tính lãi dự kiến và không đảm bảo kết quả.</Typography>
      </Card>}

      <Dialog open={Boolean(savingsInsight)} onClose={() => setSavingsInsight(null)} fullWidth maxWidth="md">
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
          <Box><Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{savingsInsight === 'saved' ? 'Tiền đã góp theo thời gian' : 'Tiến độ các mục tiêu tiết kiệm'}</Typography><Typography variant="caption" color="text.secondary">{savingsInsight === 'saved' ? 'Tổng hợp từ các lần góp đã ghi nhận' : 'So sánh số đã tích lũy với mục tiêu từng khoản'}</Typography></Box>
          {savingsInsight === 'saved' && <Box sx={{ width: 160 }}><MuiSelect label="Gộp dữ liệu" value={insightPeriod} onChange={value => setInsightPeriod(value as 'week' | 'month' | 'year')} options={[
            { value: 'week', label: 'Theo tuần' }, { value: 'month', label: 'Theo tháng' }, { value: 'year', label: 'Theo năm' }
          ]} /></Box>}
        </DialogTitle>
        <DialogContent dividers>
          {savingsInsight === 'target' ? (data.goals.length ? <Box>
            <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>Tỷ lệ hoàn thành từng mục tiêu</Typography>
            <Typography variant="caption" color="text.secondary">Thanh thể hiện phần trăm mục tiêu đã tích lũy; mục tiêu vượt đích được giới hạn ở 100%.</Typography>
            <Box role="img" aria-label="Biểu đồ thanh ngang tiến độ hoàn thành từng mục tiêu tiết kiệm" sx={{ width: '100%', height: Math.max(220, data.goals.length * 48), mt: 1 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.goals.map(goal => { const progress = goal.target > 0 ? Math.min(100, goalSaved(goal) / goal.target * 100) : 0; return { name: goal.name, completed: progress, remaining: 100 - progress }; })} layout="vertical" margin={{ top: 4, right: 20, bottom: 4, left: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tickFormatter={value => `${value}%`} />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11 }} />
                  <ChartTooltip cursor={false} formatter={(value, name) => [`${Number(value).toFixed(1)}%`, name === 'completed' ? 'Đã hoàn thành' : 'Còn thiếu']} />
                  <Legend formatter={value => value === 'completed' ? 'Đã hoàn thành' : 'Còn thiếu'} onClick={entry => { const key = String(entry.dataKey || ''); if (key) setHiddenGoalProgressSeries(current => current.includes(key) ? current.filter(item => item !== key) : [...current, key]); }} wrapperStyle={{ cursor: 'pointer', fontSize: 12 }} />
                  {!hiddenGoalProgressSeries.includes('completed') && <Bar dataKey="completed" name="completed" stackId="progress" fill="var(--chart-income)" radius={[5, 5, 2, 2]} maxBarSize={20} />}
                  {!hiddenGoalProgressSeries.includes('remaining') && <Bar dataKey="remaining" name="remaining" stackId="progress" fill="#DCE5E1" radius={[5, 5, 2, 2]} maxBarSize={20} />}
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </Box> : <Alert severity="info">Tạo mục tiêu tiết kiệm để xem tiến độ tại đây.</Alert>) : contributionSeries.length === 0 && maturitySeries.length === 0 ? <Alert severity="info">Chưa có lần góp hoặc kỳ đáo hạn nào trong khoảng này. Khi ghi nhận đóng góp, biểu đồ sẽ theo dõi số tiền từng kỳ và tổng tích lũy.</Alert> : <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
            <Box className="mobile-chart-stage" id="savings-contribution-chart" sx={{ minWidth: 0, height: 280 }}><Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>Số tiền góp mỗi kỳ</Typography><FullscreenChartToggle targetId="savings-contribution-chart" /></Box><ResponsiveContainer width="100%" height="100%"><BarChart data={contributionSeries} margin={{ top: 8, right: 12, bottom: 4, left: 8 }}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="label" minTickGap={20} /><YAxis width={70} tickFormatter={value => new Intl.NumberFormat('vi-VN', { notation: 'compact' }).format(value)} /><ChartTooltip cursor={false} formatter={value => money(Number(value))} /><Bar dataKey="contributed" name="Đã góp" fill="var(--chart-income)" radius={[5, 5, 2, 2]} maxBarSize={20} /></BarChart></ResponsiveContainer></Box>
            <Box className="mobile-chart-stage" id="savings-cumulative-chart" sx={{ minWidth: 0, height: 280 }}><Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>Tổng tiền tích lũy từ các lần góp</Typography><FullscreenChartToggle targetId="savings-cumulative-chart" /></Box><ResponsiveContainer width="100%" height="100%"><LineChart data={contributionSeries} margin={{ top: 8, right: 12, bottom: 4, left: 8 }}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="label" minTickGap={20} /><YAxis width={70} tickFormatter={value => new Intl.NumberFormat('vi-VN', { notation: 'compact' }).format(value)} /><ChartTooltip cursor={false} formatter={value => money(Number(value))} /><Line type="monotone" dataKey="cumulative" name="Tổng đã góp" stroke="#355E52" strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 2 }} /></LineChart></ResponsiveContainer></Box>
            <Box className="mobile-chart-stage" id="savings-maturity-chart" sx={{ minWidth: 0, height: 280 }}><Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>Lãi dự kiến theo tháng đáo hạn của từng khoản gửi</Typography><FullscreenChartToggle targetId="savings-maturity-chart" /></Box>{maturitySeries.length ? <ResponsiveContainer width="100%" height="100%"><BarChart data={maturitySeries} margin={{ top: 8, right: 12, bottom: 4, left: 8 }}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="label" minTickGap={20} /><YAxis width={70} tickFormatter={value => new Intl.NumberFormat('vi-VN', { notation: 'compact' }).format(value)} /><ChartTooltip cursor={false} formatter={value => money(Number(value))} /><Bar dataKey="interest" name="Lãi ước tính khi đáo hạn" fill="var(--chart-series-4)" radius={[5, 5, 2, 2]} maxBarSize={20} /></BarChart></ResponsiveContainer> : <Alert severity="info">Chưa khai báo lãi suất và kỳ hạn cho các khoản góp.</Alert>}</Box>
          </Box>}
          {savingsInsight === 'saved' && <Box sx={{ mt: 2.5, pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}><Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Tăng trưởng dự kiến của kế hoạch góp</Typography><FullscreenChartToggle targetId="savings-projection-chart" /></Box>
            <Typography variant="caption" color="text.secondary">Bao gồm khoản góp hàng tháng đã cài và phần lãi dự kiến khi từng khoản tiền gửi đến hạn.</Typography>
            <Box className="mobile-chart-stage" id="savings-projection-chart" sx={{ width: '100%', height: 280, mt: 1 }}><ResponsiveContainer width="100%" height="100%"><LineChart data={savingsProjection} margin={{ top: 8, right: 12, bottom: 4, left: 8 }}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="label" interval={5} /><YAxis width={76} tickFormatter={value => new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(value)} /><ChartTooltip cursor={false} formatter={value => money(Number(value))} /><Line type="monotone" dataKey="principal" name="Vốn đã góp + kế hoạch góp" stroke="var(--chart-series-1)" strokeWidth={2} dot={false} /><Line type="stepAfter" dataKey="maturedValue" name="Vốn + lãi thực nhận và ước tính" stroke="var(--chart-series-4)" strokeWidth={2} dot={false} /></LineChart></ResponsiveContainer></Box>
          </Box>}
          {savingsInsight === 'saved' && <Box sx={{ mt: 2.5, pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Lãi thực nhận so với ước tính</Typography>
            <Typography variant="caption" color="text.secondary">Chỉ gồm các khoản đã nhập lãi ngân hàng thực trả; ước tính được tính lại cho đúng các khoản đó.</Typography>
            {recordedInterestByGoal.length ? (
              <Box sx={{ width: '100%', height: Math.max(220, recordedInterestByGoal.length * 48), mt: 1 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={recordedInterestByGoal} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" tickFormatter={value => new Intl.NumberFormat('vi-VN', { notation: 'compact' }).format(Number(value))} />
                    <YAxis type="category" dataKey="name" width={112} tick={{ fontSize: 10 }} />
                    <ChartTooltip cursor={false} formatter={value => money(Number(value))} />
                    <Legend />
                    <Bar dataKey="expected" name="Ước tính" fill="var(--chart-series-1)" radius={[5, 5, 2, 2]} maxBarSize={20} />
                    <Bar dataKey="actual" name="Thực nhận" fill="var(--chart-income)" radius={[5, 5, 2, 2]} maxBarSize={20} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            ) : <Alert severity="info" sx={{ mt: 1.5 }}>Khi khoản gửi đến hạn, mở lịch sử đóng góp để nhập lãi ngân hàng thực trả. Finora không suy ra lãi đã nhận từ lãi suất dự kiến.</Alert>}
          </Box>}
          {savingsInsight === 'saved' && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>Lãi là ước tính lãi đơn theo số ngày giữ từng khoản tới ngày đáo hạn; chưa gồm thuế/phí và cách tính riêng của ngân hàng. Đây không phải lãi đã nhận, và lịch góp tương lai chỉ là kế hoạch.</Typography>}
        </DialogContent>
      </Dialog>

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
                  months = Math.max(1, differenceInCalendarMonths(parseISO(g.dueDate), new Date())),
                  health = goalHealth.find(item => item.goal.id === g.id);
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
                    {g.isShared && <Chip size="small" color="primary" variant="outlined" label="Chung · cùng theo dõi" sx={{ mb: 1 }} />}
                    {health && <Box sx={{ display: 'flex', alignItems: 'center', gap: .75, mb: 1, flexWrap: 'wrap' }}>
                      <Chip size="small" color={health.status === 'completed' || health.status === 'on_track' ? 'success' : health.status === 'at_risk' ? 'warning' : 'error'} label={{ completed: 'Đã hoàn thành', on_track: 'Đúng nhịp', at_risk: 'Sát tiến độ', behind: 'Chậm tiến độ', overdue: 'Quá hạn' }[health.status]} sx={{ height: 22 }} />
                      <Typography variant="caption" color="text.secondary">{health.forecastDate ? `Dự kiến đạt ${dateLabel(health.forecastDate)}` : 'Chưa đủ dữ liệu dự báo'}</Typography>
                    </Box>}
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
                                Bắt đầu: {dateLabel(g.startDate)}
                              </Typography>
                              {g.isShared && <Chip size="small" color="primary" variant="outlined" label="Chung" sx={{ ml: 1, height: 20 }} />}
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
          <Box>
            <FormControlLabel control={<Checkbox checked={Boolean(form.isShared)} onChange={event => setForm({ ...form, isShared: event.target.checked })} />} label="Mục tiêu chung" />
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 4.5 }}>Đánh dấu để phân biệt mục tiêu cùng gia đình hoặc bạn bè.</Typography>
          </Box>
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
          <MuiSelect
            label="Cách tích lũy"
            value={form.planType}
            onChange={val => setForm({ ...form, planType: val as 'lump_sum' | 'monthly' })}
            options={[
              { value: 'lump_sum', label: 'Gửi một lần / góp linh hoạt' },
              { value: 'monthly', label: 'Tích lũy định kỳ hàng tháng' }
            ]}
          />
          {form.planType === 'monthly' && <>
            <MuiCurrencyInput label="Số tiền dự kiến góp mỗi tháng" value={form.monthlyContribution} onChange={val => setForm({ ...form, monthlyContribution: val })} />
            <MuiSelect label="Trích tiền từ tài khoản" value={form.sourceAccountId} onChange={val => setForm({ ...form, sourceAccountId: val })} options={data.accounts.map(account => ({ value: account.id, label: account.name, subtitle: balanceVisible ? `Khả dụng: ${money(balance(account, data.transactions))}` : 'Số dư: ••••••' }))} />
            <MuiTextField label="Ngày góp mỗi tháng (1–28)" type="number" value={form.contributionDay} onChange={event => setForm({ ...form, contributionDay: event.target.value })} slotProps={{ htmlInput: { min: 1, max: 28 } }} />
            <Alert severity="info">Khi mở trang này từ ngày góp, bạn có thể xác nhận ghi nhận khoản chuyển. Finora không tự trích tiền ngân hàng hoặc gửi thông báo nền.</Alert>
          </>}
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25 }}>
            <MuiTextField label="Lãi suất dự kiến (%/năm)" type="number" value={form.annualInterestRate} onChange={event => setForm({ ...form, annualInterestRate: event.target.value })} slotProps={{ htmlInput: { min: 0, max: 100, step: 0.1 } }} />
            <MuiTextField label="Kỳ hạn mỗi khoản góp (tháng)" type="number" value={form.depositTermMonths} onChange={event => setForm({ ...form, depositTermMonths: event.target.value })} slotProps={{ htmlInput: { min: 0, max: 120 } }} />
          </Box>
          <Typography variant="caption" color="text.secondary">Mỗi lần góp được xem như một khoản tiền gửi riêng, có ngày bắt đầu và ngày đáo hạn riêng. Kỳ hạn 0 nghĩa là linh hoạt, không tính lãi tiền gửi.</Typography>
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
              <div className="mini-row" key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <Box sx={{ display: 'grid' }}>
                  <span>{dateLabel(c.date)} · {data.accounts.find(account => account.id === c.accountId)?.name || 'Tài khoản nguồn'}</span>
                  {c.maturityDate && <Typography variant="caption" color="text.secondary">Đáo hạn {dateLabel(c.maturityDate)} · lãi dự kiến {money(calculateDepositLotInterest(c.amount, c.annualInterestRate || 0, c.date, c.maturityDate).interest)}</Typography>}
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  <strong style={{ color: 'var(--accent-income)' }}>+{<PrivateAmount>{money(c.amount)}</PrivateAmount>}</strong>
                  {c.maturityDate && c.maturityDate <= todayKey() && <Button size="small" variant="outlined" onClick={() => {
                    setInterestEntry({ goalId: history!.id, contributionId: c.id });
                    setInterestAmount(c.creditedInterest === undefined ? '' : String(c.creditedInterest));
                    setInterestDate(c.interestReceivedDate || todayKey());
                    setError('');
                  }}>{c.creditedInterest === undefined ? 'Ghi lãi nhận' : 'Sửa lãi nhận'}</Button>}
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

      <Dialog open={Boolean(interestEntry)} onClose={() => setInterestEntry(null)} fullWidth maxWidth="xs">
        <DialogTitle>Ghi nhận lãi tiết kiệm thực nhận</DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 1.5 }}>
          <Typography variant="body2" color="text.secondary">Nhập số lãi ngân hàng thực trả. Số tiền sẽ được cộng vào tài khoản của mục tiêu và lưu riêng với lãi ước tính.</Typography>
          <MuiCurrencyInput label="Lãi thực nhận" value={interestAmount} onChange={setInterestAmount} showCalculator={false} autoFocus />
          <TextField label="Ngày nhận lãi" type="date" value={interestDate} onChange={event => setInterestDate(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          {error && <Alert severity="error">{error}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setInterestEntry(null)}>Hủy</Button>
          <Button variant="contained" onClick={saveActualInterest}>Lưu lãi nhận</Button>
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
