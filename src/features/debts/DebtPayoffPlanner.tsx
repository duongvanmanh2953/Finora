import { useMemo, useState } from 'react';
import { Alert, Box, Card, Divider, Typography } from '@mui/material';
import { ArrowDownWideNarrow, TrendingDown } from 'lucide-react';
import type { Debt } from '../../types';
import { money } from '../../lib/finance';
import { calculateDebtPayoffPlan } from '../../lib/debtPayoffPlanner';
import { MuiCurrencyInput } from '../../components/mui/MuiInputs';

export function DebtPayoffPlanner({ debts }: { debts: Debt[] }) {
  const owed = debts.filter(debt => debt.kind === 'owed');
  const minimumRequired = owed.reduce((sum, debt) => sum + Math.max(0, debt.minimumPayment || 0), 0);
  const [budget, setBudget] = useState(String(Math.max(minimumRequired, 500000)));
  const amount = Math.floor(Number(budget)) || 0;
  const avalanche = useMemo(() => calculateDebtPayoffPlan(owed, amount, 'avalanche'), [owed, amount]);
  const snowball = useMemo(() => calculateDebtPayoffPlan(owed, amount, 'snowball'), [owed, amount]);
  const error = avalanche.error;
  const avalancheSaves = avalanche.totalInterest < snowball.totalInterest;
  const snowballSaves = snowball.totalInterest < avalanche.totalInterest;
  const avalancheFaster = avalanche.months < snowball.months;
  const snowballFaster = snowball.months < avalanche.months;
  return (
    <Card variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, mb: 2.5, borderRadius: '8px' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
        <TrendingDown size={18} />
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Kế hoạch trả nợ</Typography>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Xem khoản ngân sách cố định mỗi tháng sẽ trả hết nợ trong bao lâu và tốn khoảng bao nhiêu tiền lãi.
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(250px, 340px) 1fr' }, gap: 1.5, alignItems: 'center', mb: 2, p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: '6px' }}>
        <MuiCurrencyInput label="Ngân sách trả nợ mỗi tháng" value={budget} onChange={setBudget} showCalculator={false} showDenominations={false} />
        <Typography variant="caption" color="text.secondary">Tổng khoản trả tối thiểu đã khai báo: {money(minimumRequired)}</Typography>
      </Box>
      {error === 'no_debt' ? (
        <Alert severity="info">Thêm khoản vay vào sổ để lập kế hoạch trả nợ.</Alert>
      ) : error === 'below_minimum' ? (
        <Alert severity="warning">Ngân sách cần ít nhất {money(minimumRequired)} để đáp ứng tổng khoản trả tối thiểu đã khai báo.</Alert>
      ) : error === 'not_amortizing' ? (
        <Alert severity="error">Khoản trả hiện tại không đủ bù lãi phát sinh. Hãy tăng ngân sách trả nợ hoặc kiểm tra lãi suất và khoản trả tối thiểu.</Alert>
      ) : error ? (
        <Alert severity="warning">Thời gian trả nợ vượt quá giới hạn mô phỏng 50 năm.</Alert>
      ) : (
        <>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
            <PlanCard title="Avalanche" subtitle="Ưu tiên lãi suất cao" months={avalanche.months} interest={avalanche.totalInterest} badges={[avalancheSaves && 'Ít tiền lãi', avalancheFaster && 'Trả hết sớm hơn'].filter(Boolean) as string[]} />
            <PlanCard title="Snowball" subtitle="Ưu tiên dư nợ nhỏ" months={snowball.months} interest={snowball.totalInterest} badges={[snowballSaves && 'Ít tiền lãi', snowballFaster && 'Trả hết sớm hơn'].filter(Boolean) as string[]} />
          </Box>
          {avalanche.totalInterest === snowball.totalInterest && avalanche.months === snowball.months ? <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>Với các khoản vay hiện có, hai cách trả cho kết quả tương đương.</Typography> : null}
        </>
      )}
      {owed.some(debt => !debt.minimumPayment) && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
          <ArrowDownWideNarrow size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
          Chưa khai báo khoản trả tối thiểu cho một số khoản vay; kết quả chỉ phân bổ theo ngân sách bạn nhập.
        </Typography>
      )}
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.25 }}>
        Ước tính lãi theo lãi suất tháng đã khai báo; chưa gồm phí và cách tính lãi riêng của bên cho vay.
      </Typography>
    </Card>
  );
}

function PlanCard({ title, subtitle, months, interest, badges }: { title: string; subtitle: string; months: number; interest: number; badges: string[] }) {
  const years = Math.floor(months / 12);
  const duration = years ? `${years} năm ${months % 12} tháng` : `${months} tháng`;
  return (
    <Box sx={{ p: 1.75, borderRadius: '6px', bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, alignItems: 'flex-start' }}>
        <Box><Typography variant="body2" sx={{ fontWeight: 600 }}>{title}</Typography><Typography variant="caption" color="text.secondary">{subtitle}</Typography></Box>
        <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', justifyContent: 'flex-end' }}>{badges.map(badge => <Typography key={badge} component="span" variant="caption" sx={{ px: 0.75, py: 0.25, borderRadius: '4px', bgcolor: 'action.selected', color: 'text.primary' }}>{badge}</Typography>)}</Box>
      </Box>
      <Divider sx={{ my: 1 }} />
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
        <Box><Typography variant="caption" color="text.secondary">Trả hết sau</Typography><Typography variant="h6" sx={{ fontWeight: 600 }}>{duration}</Typography></Box>
        <Box><Typography variant="caption" color="text.secondary">Tổng lãi ước tính</Typography><Typography variant="h6" sx={{ fontWeight: 600 }}>{money(interest)}</Typography></Box>
      </Box>
    </Box>
  );
}
