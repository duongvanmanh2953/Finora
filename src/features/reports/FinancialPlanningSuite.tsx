import { MoneyComparison } from '../../components/common/MoneyComparison';
import { useEffect, useMemo, useState } from 'react';
import type { ChangeEvent, ReactNode } from 'react';
import {
  Alert, Box, Card, Chip, Slider, TextField, Typography
} from '@mui/material';
import { CalendarClock, ChartNoAxesCombined, HeartPulse, Landmark } from 'lucide-react';
import {
  Bar, CartesianGrid, ComposedChart, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis, YAxis
} from 'recharts';
import { useFinance } from '../../store';
import { balance, goalSaved, money, netWorth, todayKey } from '../../lib/finance';
import type { FinanceData } from '../../types';
import { MuiCurrencyInput } from '../../components/mui/MuiInputs';

const monthLabel = (month: string) => {
  const [year, value] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('vi-VN', { month: 'short', year: '2-digit', timeZone: 'UTC' })
    .format(new Date(Date.UTC(year, value - 1, 1)));
};

function fullNetWorth(data: FinanceData) {
  const notes = (data.smartInvestmentNotes || []).reduce((sum, note) =>
    sum + (note.include_in_net_worth === false || note.status === 'RECOVERED' ? 0 : note.currentEstimatedValue || 0), 0);
  return netWorth(data) + notes;
}

function investableAssets(data: FinanceData) {
  const listed = (data.investments || []).reduce((sum, asset) => sum + (asset.quantity || 0) * (asset.currentUnitPrice || 0), 0);
  const notes = (data.smartInvestmentNotes || []).reduce((sum, note) =>
    sum + (note.include_in_net_worth === false || note.status === 'RECOVERED' ? 0 : note.currentEstimatedValue || 0), 0);
  return Math.max(0, listed + notes);
}

export function FinancialPlanningSuite() {
  return (
    <Box sx={{ display: 'grid', gap: 2.5, mt: 1 }}>
      <NetWorthHistoryPanel />
      <CashflowForecastPanel />
      <RetirementSimulatorPanel />
      <HouseholdScenarioPanel />
    </Box>
  );
}

function NetWorthHistoryPanel() {
  const data = useFinance(state => state.data);
  const balanceVisible = useFinance(state => state.balanceVisible);
  const update = useFinance(state => state.update);
  const currentMonth = todayKey().slice(0, 7);

  useEffect(() => {
    if (!data || data.netWorthSnapshots?.some(snapshot => snapshot.month === currentMonth)) return;
    const value = fullNetWorth(data);
    void update(current => ({
      ...current,
      netWorthSnapshots: [...(current.netWorthSnapshots || []), {
        month: currentMonth,
        value,
        capturedAt: new Date().toISOString()
      }].sort((a, b) => a.month.localeCompare(b.month)).slice(-60)
    }));
  }, [data, currentMonth, update]);

  if (!data) return null;
  const snapshots = data.netWorthSnapshots || [];
  const points = snapshots.map(snapshot => ({ ...snapshot, label: monthLabel(snapshot.month) }));
  const first = snapshots[0];
  const latest = snapshots[snapshots.length - 1];
  const change = first && latest ? latest.value - first.value : 0;

  return (
    <Card variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: '10px' }}>
      <PanelHeading icon={<ChartNoAxesCombined size={18} />} title="Lịch sử tài sản ròng" subtitle="Finora lưu một ảnh chụp mỗi tháng khi bạn mở báo cáo lần đầu trong tháng." />
      {snapshots.length < 2 ? (
        <Alert severity="info" sx={{ mt: 2 }}>Đã bắt đầu lưu lịch sử từ tháng này. Mở báo cáo ở các tháng tiếp theo để hình thành chuỗi so sánh.</Alert>
      ) : (
        <>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', my: 1.5 }}>
            <Chip label={`${snapshots.length} tháng đã lưu`} size="small" />
            <Chip color={change >= 0 ? 'success' : 'error'} label={`Thay đổi từ mốc đầu: ${balanceVisible ? `${change >= 0 ? '+' : ''}${money(change)}` : '••••••'}`} size="small" />
          </Box>
          <Box sx={{ width: '100%', height: 230, minWidth: 0 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={points} margin={{ left: 4, right: 12, top: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                <YAxis tickFormatter={value => balanceVisible ? `${(Number(value) / 1e6).toFixed(0)}tr` : '••'} tick={{ fontSize: 10, fill: 'var(--text-secondary)' }} width={48} />
                <RechartsTooltip
                  formatter={(value: any) => [balanceVisible ? `${money(Number(value))}` : '••••••', 'Tài sản ròng']}
                  contentStyle={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', borderRadius: 8, color: 'var(--text-primary)', boxShadow: '0 8px 24px rgba(20, 24, 22, 0.18)' }}
                  labelStyle={{ color: 'var(--text-secondary)' }}
                />
                <Line dataKey="value" name="Tài sản ròng" type="natural" stroke="var(--brand-primary)" strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          </Box>
        </>
      )}
    </Card>
  );
}

function CashflowForecastPanel() {
  const data = useFinance(state => state.data);
  const balanceVisible = useFinance(state => state.balanceVisible);
  const [incomeChange, setIncomeChange] = useState(0);
  const [oneOffExpense, setOneOffExpense] = useState('0');
  const forecast = useMemo(() => {
    if (!data) return null;
    const now = new Date();
    const today = todayKey();
    const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2, 1)).toISOString().slice(0, 10);
    let historicIncome = 0;
    let historicExpense = 0;
    for (const tx of data.transactions) {
      if (tx.date < from || tx.date > today || tx.status !== 'completed' || tx.recurringId) continue;
      if (tx.type === 'income') historicIncome += tx.amount;
      if (tx.type === 'expense') historicExpense += tx.amount;
    }
    const recurringIncome = (data.recurring || []).filter(item => item.active && item.type === 'income').reduce((sum, item) => sum + monthlyEquivalent(item.amount, item.frequency), 0);
    const recurringExpense = (data.recurring || []).filter(item => item.active && item.type === 'expense').reduce((sum, item) => sum + monthlyEquivalent(item.amount, item.frequency), 0);
    const baseIncome = historicIncome / 3 + recurringIncome;
    const baseExpense = historicExpense / 3 + recurringExpense;
    const cash = data.accounts.filter(account => ['cash', 'bank', 'ewallet', 'savings'].includes(account.type)).reduce((sum, account) => sum + balance(account, data.transactions), 0);
    const netMonthly = baseIncome * (1 + incomeChange / 100) - baseExpense;
    return Array.from({ length: 6 }, (_, index) => {
      const monthDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + index + 1, 1));
      const month = monthDate.toISOString().slice(0, 7);
      return { month, label: monthLabel(month), balance: Math.round(cash + netMonthly * (index + 1) - (index === 0 ? Number(oneOffExpense) || 0 : 0)), income: Math.round(baseIncome * (1 + incomeChange / 100)), expense: Math.round(baseExpense + (index === 0 ? Number(oneOffExpense) || 0 : 0)), net: Math.round(netMonthly - (index === 0 ? Number(oneOffExpense) || 0 : 0)) };
    });
  }, [data, incomeChange, oneOffExpense]);
  if (!data || !forecast) return null;
  const firstNegative = forecast.find(point => point.balance < 0);

  return (
    <Card variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: '10px' }}>
      <PanelHeading icon={<CalendarClock size={18} />} title="Dự báo dòng tiền 6 tháng" subtitle="Ước tính từ trung bình giao dịch 3 tháng gần nhất và các khoản định kỳ đang bật." />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mt: 2 }}>
        <Box>
          <Typography variant="caption" color="text.secondary">Kịch bản thay đổi thu nhập: {incomeChange > 0 ? '+' : ''}{incomeChange}%</Typography>
          <Slider value={incomeChange} min={-60} max={40} step={5} onChange={(_, value) => setIncomeChange(value as number)} aria-label="Thay đổi thu nhập dự kiến" />
        </Box>
        <MuiCurrencyInput label="Chi phí phát sinh một lần (₫)" value={oneOffExpense} onChange={setOneOffExpense} showCalculator={false} conceal={!balanceVisible} />
      </Box>
      {firstNegative && <Alert severity="warning" sx={{ mt: 1 }}>Kịch bản này cho thấy số dư có thể âm từ {firstNegative.label}. Hãy điều chỉnh thu nhập, chi phí hoặc khoản dự phòng.</Alert>}
      <Box sx={{ width: '100%', height: 220, mt: 1.5, minWidth: 0 }}>
        <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={forecast} margin={{ left: 4, right: 12, top: 8, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
          <YAxis yAxisId="cash" tickFormatter={value => balanceVisible ? `${(Number(value) / 1e6).toFixed(0)}tr` : '••'} tick={{ fontSize: 10, fill: 'var(--text-secondary)' }} width={48} />
            <RechartsTooltip
            formatter={(value: any, name: string | number | undefined) => [balanceVisible ? `${money(Number(value))}` : '••••••', String(name || '')]}
              contentStyle={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', borderRadius: 8, color: 'var(--text-primary)', boxShadow: '0 8px 24px rgba(20, 24, 22, 0.18)' }}
              labelStyle={{ color: 'var(--text-secondary)' }}
            />
          <ReferenceLine yAxisId="cash" y={0} stroke="var(--text-secondary)" strokeDasharray="4 3" />
          <Bar yAxisId="cash" dataKey="income" name="Thu nhập dự kiến" fill="var(--chart-income)" radius={[5, 5, 1, 1]} maxBarSize={18} />
          <Bar yAxisId="cash" dataKey="expense" name="Chi phí dự kiến" fill="var(--chart-expense)" radius={[5, 5, 1, 1]} maxBarSize={18} />
          <Line yAxisId="cash" dataKey="net" name="Dòng tiền ròng dự kiến" type="natural" stroke="var(--chart-net)" strokeWidth={2} strokeDasharray="5 4" dot={false} activeDot={{ r: 4, strokeWidth: 2 }} />
          <Line yAxisId="cash" dataKey="balance" name="Số dư cuối tháng dự kiến" type="natural" stroke="var(--chart-series-3)" strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 2 }} />
        </ComposedChart>
        </ResponsiveContainer>
      </Box>
      <Typography variant="caption" color="text.secondary">Cột xanh là thu, cột đỏ là chi; đường tím nét đứt là dòng tiền ròng, đường xanh là số dư cuối tháng. Các chuỗi dùng chung thang tiền để dễ so sánh. Dự báo dùng số dư hiện tại, chưa tính biến động thị trường hoặc khoản chưa ghi nhận.</Typography>
    </Card>
  );
}

interface RetirementInputs {
  age: number; retireAge: number; horizonAge: number; assets: number; contribution: number; spending: number; pension: number; returnRate: number; volatility: number; inflation: number;
}

function retirementSimulation(input: RetirementInputs) {
  const yearsToRetirement = Math.max(0, input.retireAge - input.age);
  const yearsInRetirement = Math.max(1, input.horizonAge - input.retireAge);
  const finalBalances: number[] = [];
  const retirementBalances: number[] = [];
  let successes = 0;
  const random = randomGenerator(918273);
  for (let path = 0; path < 500; path++) {
    let portfolio = Math.max(0, input.assets);
    for (let year = 0; year < yearsToRetirement; year++) {
      portfolio = Math.max(0, portfolio * (1 + Math.max(-0.95, normalRandom(random, input.returnRate / 100, input.volatility / 100))) + input.contribution * 12);
    }
    retirementBalances.push(portfolio);
    let survived = true;
    for (let year = 0; year < yearsInRetirement; year++) {
      const spending = Math.max(0, input.spending - input.pension) * 12 * Math.pow(1 + input.inflation / 100, year);
      const marketReturn = Math.max(-0.95, normalRandom(random, input.returnRate / 100, input.volatility / 100));
      portfolio = Math.max(0, portfolio * (1 + marketReturn) - spending);
      if (portfolio <= 0 && year < yearsInRetirement - 1) survived = false;
    }
    if (survived && portfolio > 0) successes++;
    finalBalances.push(portfolio);
  }
  retirementBalances.sort((a, b) => a - b);
  finalBalances.sort((a, b) => a - b);
  return {
    retirementMedian: percentile(retirementBalances, 50),
    finalP10: percentile(finalBalances, 10),
    finalMedian: percentile(finalBalances, 50),
    finalP90: percentile(finalBalances, 90),
    successPct: Math.round(successes / finalBalances.length * 100)
  };
}

function RetirementSimulatorPanel() {
  const data = useFinance(state => state.data);
  const balanceVisible = useFinance(state => state.balanceVisible);
  const [input, setInput] = useState<RetirementInputs>({ age: 30, retireAge: 60, horizonAge: 90, assets: 0, contribution: 5000000, spending: 20000000, pension: 0, returnRate: 8, volatility: 15, inflation: 3.5 });
  const [initialized, setInitialized] = useState(false);
  useEffect(() => {
    if (!data || initialized) return;
    const estimate = investableAssets(data);
    setInput(current => ({ ...current, assets: estimate }));
    setInitialized(true);
  }, [data, initialized]);
  const validAges = input.age >= 16 && input.retireAge > input.age && input.horizonAge > input.retireAge;
  const result = useMemo(() => retirementSimulation(input), [input]);
  const setNumber = (key: keyof RetirementInputs) => (event: ChangeEvent<HTMLInputElement>) => setInput(current => ({ ...current, [key]: Number(event.target.value) || 0 }));
  return (
    <Card variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: '10px' }}>
      <PanelHeading icon={<Landmark size={18} />} title="Mô phỏng tích lũy và rút tiền hưu trí" subtitle="500 kịch bản minh họa, có biến động lợi nhuận và rủi ro thị trường giảm trong giai đoạn rút tiền." />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(5, 1fr)' }, gap: 1.25, mt: 2 }}>
        <NumberField label="Tuổi hiện tại" value={input.age} onChange={setNumber('age')} />
        <NumberField label="Tuổi nghỉ hưu" value={input.retireAge} onChange={setNumber('retireAge')} />
        <NumberField label="Mô phỏng đến tuổi" value={input.horizonAge} onChange={setNumber('horizonAge')} />
        <MuiCurrencyInput label="Tài sản đầu tư hiện tại (₫)" value={input.assets} onChange={value => setInput(current => ({ ...current, assets: Number(value) || 0 }))} showCalculator={false} conceal={!balanceVisible} />
        <MuiCurrencyInput label="Góp đầu tư/tháng (₫)" value={input.contribution} onChange={value => setInput(current => ({ ...current, contribution: Number(value) || 0 }))} showCalculator={false} conceal={!balanceVisible} />
        <MuiCurrencyInput label="Chi tiêu hưu trí/tháng (₫)" value={input.spending} onChange={value => setInput(current => ({ ...current, spending: Number(value) || 0 }))} showCalculator={false} conceal={!balanceVisible} />
        <MuiCurrencyInput label="Lương hưu dự kiến/tháng (₫)" value={input.pension} onChange={value => setInput(current => ({ ...current, pension: Number(value) || 0 }))} showCalculator={false} conceal={!balanceVisible} />
        <NumberField label="Lợi nhuận trung bình (%/năm)" value={input.returnRate} onChange={setNumber('returnRate')} />
        <NumberField label="Biến động (%/năm)" value={input.volatility} onChange={setNumber('volatility')} />
        <NumberField label="Lạm phát (%/năm)" value={input.inflation} onChange={setNumber('inflation')} />
      </Box>
      <Alert severity={validAges ? "info" : "warning"} sx={{ mt: 1.5 }}>{validAges ? "Giả định lợi nhuận là trung bình danh nghĩa; chi tiêu và lương hưu đều được tăng theo lạm phát. Kết quả phụ thuộc mạnh vào giả định và không phải cam kết hay tư vấn đầu tư." : "Hãy nhập tuổi hiện tại từ 16 trở lên, tuổi nghỉ hưu lớn hơn tuổi hiện tại và tuổi kết thúc lớn hơn tuổi nghỉ hưu."}</Alert>
      {validAges ? <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' }, gap: 1.25, mt: 1.5 }}>
        <Metric label="Tài sản trung vị lúc nghỉ hưu" value={`${money(result.retirementMedian)}`} />
        <Metric label="Tỷ lệ kịch bản còn tiền đến mốc tuổi" value={`${result.successPct}%`} />
        <Metric label="Tài sản cuối kỳ · P10 / trung vị" value={<MoneyComparison actual={money(result.finalP10)} reference={money(result.finalMedian)} color="var(--money-assets-accent)" />} />
        <Metric label="Tài sản cuối kỳ · P90" value={`${money(result.finalP90)}`} />
      </Box> : <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>Nhập lại độ tuổi để xem kết quả mô phỏng.</Typography>}
    </Card>
  );
}

function HouseholdScenarioPanel() {
  const data = useFinance(state => state.data);
  const balanceVisible = useFinance(state => state.balanceVisible);
  const [incomeShock, setIncomeShock] = useState(30);
  const [emergency, setEmergency] = useState('20000000');
  const household = useMemo(() => {
    if (!data) return null;
    const sharedIds = new Set(data.accounts.filter(account => account.isShared).map(account => account.id));
    const sharedTxs = data.transactions.filter(tx => sharedIds.has(tx.accountId) || tx.isSharedExpense);
    const since = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
    const recent = sharedTxs.filter(tx => tx.date >= since && tx.status === 'completed');
    const income = recent.filter(tx => tx.type === 'income').reduce((sum, tx) => sum + tx.amount, 0) / 3;
    const expense = recent.filter(tx => tx.type === 'expense').reduce((sum, tx) => sum + tx.amount, 0) / 3;
    const liquid = data.accounts.filter(account => account.isShared && ['cash', 'bank', 'ewallet', 'savings'].includes(account.type)).reduce((sum, account) => sum + balance(account, data.transactions), 0);
    const sharedGoalMonthly = data.goals.filter(goal => sharedIds.has(goal.accountId) && goalSaved(goal) < goal.target).reduce((sum, goal) => {
      const daysLeft = Math.max(0, (Date.parse(`${goal.dueDate}T00:00:00Z`) - Date.parse(`${todayKey()}T00:00:00Z`)) / 86400000);
      const monthsLeft = Math.max(1, Math.ceil(daysLeft / 30.4375));
      return sum + Math.ceil((goal.target - goalSaved(goal)) / monthsLeft);
    }, 0);
    return { income, expense, liquid, sharedGoalMonthly, members: [...new Set(data.accounts.filter(account => account.isShared).flatMap(account => account.sharedMembers || []))] };
  }, [data]);
  if (!household) return null;
  const expectedIncome = household.income * (1 - incomeShock / 100);
  const monthlyGap = Math.max(0, household.expense - expectedIncome);
  const afterGoals = expectedIncome - household.expense - household.sharedGoalMonthly;
  const remainingReserve = Math.max(0, household.liquid - (Number(emergency) || 0));
  const runway = monthlyGap > 0 ? remainingReserve / monthlyGap : Infinity;
  const missingSharedSetup = household.members.length === 0 && household.liquid === 0 && household.income === 0 && household.expense === 0;
  return (
    <Card variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: '10px' }}>
      <PanelHeading icon={<HeartPulse size={18} />} title="Kịch bản tài chính hộ gia đình" subtitle="Ước tính tác động khi thu nhập chung giảm hoặc phát sinh chi phí lớn, dựa trên tài khoản chia sẻ." />
      {missingSharedSetup && <Alert severity="info" sx={{ mt: 2 }}>Đánh dấu tài khoản là dùng chung và nhập giao dịch vào các tài khoản đó để có số liệu hộ gia đình.</Alert>}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mt: 2 }}>
        <Box>
          <Typography variant="caption" color="text.secondary">Mức giảm thu nhập hộ: {incomeShock}%</Typography>
          <Slider value={incomeShock} min={0} max={80} step={5} onChange={(_, value) => setIncomeShock(value as number)} aria-label="Mức giảm thu nhập hộ gia đình" />
        </Box>
        <MuiCurrencyInput label="Chi phí phát sinh (₫)" value={emergency} onChange={setEmergency} showCalculator={false} conceal={!balanceVisible} />
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' }, gap: 1.25, mt: 1 }}>
        <Metric tone="income" label="Thu nhập chung / tháng" value={`${money(household.income)}`} />
        <Metric tone="expense" label="Chi phí chung / tháng" value={`${money(household.expense)}`} />
        <Metric tone="savings" label="Tiền dự phòng chung" value={`${money(household.liquid)}`} />
        <Metric label="Runway sau cú sốc" value={Number.isFinite(runway) ? `${runway.toFixed(1)} tháng` : 'Chưa thâm hụt'} />
        <Metric tone={afterGoals >= 0 ? 'cashflow' : 'expense'} label="Dòng tiền sau mục tiêu chung" value={`${afterGoals >= 0 ? '+' : '-'}${money(Math.abs(afterGoals))}`} />
      </Box>
      {afterGoals < 0 && household.sharedGoalMonthly > 0 && <Alert severity="warning" sx={{ mt: 1 }}>Nếu giữ nguyên mức góp cho mục tiêu chung, kịch bản này tạo thiếu hụt khoảng {balanceVisible ? `${money(Math.abs(afterGoals))}` : '••••••'} mỗi tháng.</Alert>}
      {household.members.length > 0 && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.25 }}>Thành viên khai báo: {household.members.join(', ')}</Typography>}
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>Runway trừ chi phí phát sinh một lần khỏi quỹ chung trước khi tính số tháng duy trì chi phí. Chỉ là kịch bản tham khảo.</Typography>
    </Card>
  );
}

function monthlyEquivalent(amount: number, frequency: 'daily' | 'weekly' | 'monthly' | 'yearly') {
  if (frequency === 'daily') return amount * 30.4;
  if (frequency === 'weekly') return amount * 52 / 12;
  if (frequency === 'yearly') return amount / 12;
  return amount;
}

function randomGenerator(seed: number) {
  let state = seed;
  return () => {
    state += 0x6D2B79F5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function normalRandom(random: () => number, mean: number, standardDeviation: number) {
  const u = Math.max(random(), 0.000001);
  const v = random();
  return mean + standardDeviation * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function percentile(sorted: number[], pct: number) {
  return Math.round(sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * pct / 100))] || 0);
}

function PanelHeading({ icon, title, subtitle }: { icon: ReactNode; title: string; subtitle: string }) {
  return (
    <Box sx={{ display: 'flex', gap: 1.25, alignItems: 'flex-start' }}>
      <Box sx={{ color: 'primary.main', mt: 0.25 }}>{icon}</Box>
      <Box>
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{title}</Typography>
        <Typography variant="body2" color="text.secondary">{subtitle}</Typography>
      </Box>
    </Box>
  );
}

function NumberField({ label, value, onChange, conceal = false }: { label: string; value: number; onChange: (event: ChangeEvent<HTMLInputElement>) => void; conceal?: boolean }) {
  return <TextField label={label} type={conceal ? 'password' : 'number'} size="small" value={value} onChange={onChange} slotProps={{ htmlInput: { min: 0 } }} />;
}

function Metric({ label, value, tone = 'assets' }: { label: string; value: React.ReactNode; tone?: 'assets' | 'income' | 'expense' | 'cashflow' | 'savings' }) {
  const balanceVisible = useFinance(state => state.balanceVisible);
  return (
    <Box className="money-surface" data-money-tone={tone} sx={{ p: 1.25, borderRadius: '4px', minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{label}</Typography>
      <Typography variant="body2" sx={{ fontWeight: 600, color: 'var(--money-card-ink)', overflowWrap: 'anywhere' }}>{balanceVisible ? value : '••••••'}</Typography>
    </Box>
  );
}
