import { useMemo, useState } from 'react';
import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Card, Chip, Divider, Typography, useTheme } from '@mui/material';
import { Info, CalendarClock, CircleDollarSign, TrendingDown } from 'lucide-react';
import type { Debt } from '../../types';
import { debtRemaining, money } from '../../lib/finance';
import { calculateDebtPayoffPlan } from '../../lib/debtPayoffPlanner';
import { MuiCurrencyInput, MuiSelect } from '../../components/mui/MuiInputs';
import ReactECharts from 'echarts-for-react';
import { coloredChartTooltipRow, withFinoraChartDefaults } from '../../lib/chartUtils';
import type { EChartsOption } from 'echarts';
import { ChevronDown } from 'lucide-react';

type Period = 'month' | 'year';

export function DebtPayoffPlanner({ debts }: { debts: Debt[] }) {
  const theme = useTheme();
  const owed = debts.filter(debt => debt.kind === 'owed');
  const outstanding = owed.reduce((sum, debt) => sum + debtRemaining(debt), 0);
  const minimumRequired = owed.reduce((sum, debt) => sum + Math.max(0, debt.minimumPayment || 0), 0);
  const [budget, setBudget] = useState(String(Math.max(minimumRequired, 500000)));
  const [period, setPeriod] = useState<Period>('month');
  const amount = Math.floor(Number(budget)) || 0;
  const avalanche = useMemo(() => calculateDebtPayoffPlan(owed, amount, 'avalanche'), [owed, amount]);
  const snowball = useMemo(() => calculateDebtPayoffPlan(owed, amount, 'snowball'), [owed, amount]);
  const error = avalanche.error;
  const avalancheSaves = avalanche.totalInterest < snowball.totalInterest;
  const snowballSaves = snowball.totalInterest < avalanche.totalInterest;
  const chartData = useMemo(() => {
    if (period === 'month') return avalanche.schedule.map(point => ({
      month: point.month,
      label: `Tháng ${point.month}`,
      avalanche: point.totalBalance,
      payment: point.payment,
      interest: point.interest,
      monthsRemaining: Math.max(0, avalanche.months - point.month)
    }));
    const grouped = new Map<number, { month: number; label: string; avalanche: number; payment: number; interest: number; monthsRemaining: number }>();
    avalanche.schedule.forEach(point => {
      const year = Math.ceil(point.month / 12);
      const row = grouped.get(year) || { month: point.month, label: `Năm ${year}`, avalanche: point.totalBalance, payment: 0, interest: 0, monthsRemaining: Math.max(0, avalanche.months - point.month) };
      row.month = point.month;
      row.avalanche = point.totalBalance;
      row.payment += point.payment;
      row.interest += point.interest;
      row.monthsRemaining = Math.max(0, avalanche.months - point.month);
      grouped.set(year, row);
    });
    return [...grouped.values()];
  }, [avalanche.schedule, avalanche.months, period]);

  return (
    <Card variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, mb: 2.5, borderRadius: '12px', boxShadow: 'none', backgroundImage: 'none' }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, mb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.25 }}>
          <Box sx={{ width: 38, height: 38, borderRadius: '10px', display: 'grid', placeItems: 'center', color: '#174C3B', bgcolor: '#DBEFE7' }}><TrendingDown size={19} /></Box>
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Kế hoạch trả nợ</Typography>
            <Typography variant="body2" color="text.secondary">So sánh cách phân bổ khoản trả hàng tháng và xem dư nợ dự kiến giảm theo thời gian.</Typography>
          </Box>
        </Box>
        <Chip size="small" variant="outlined" label={`${owed.length} khoản vay`} sx={{ display: { xs: 'none', sm: 'flex' } }} />
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(3, 1fr)' }, border: '1px solid', borderColor: 'divider', borderRadius: '10px', mb: 2, overflow: 'hidden' }}>
        <Metric icon={<CircleDollarSign size={16} />} label="Dư nợ còn lại" value={money(outstanding)} />
        <Metric icon={<CalendarClock size={16} />} label="Khoản tối thiểu đã khai báo" value={money(minimumRequired)} />
        <Box sx={{ gridColumn: { xs: 'span 2', md: 'auto' }, p: 1.5, bgcolor: 'action.hover' }}>
          <MuiCurrencyInput label="Ngân sách trả mỗi tháng" value={budget} onChange={setBudget} showCalculator={false} />
        </Box>
      </Box>

      {error === 'no_debt' ? <Alert severity="info">Thêm khoản vay vào sổ để lập kế hoạch trả nợ.</Alert>
        : error === 'below_minimum' ? <Alert severity="warning">Ngân sách cần ít nhất {money(minimumRequired)} để đáp ứng tổng khoản trả tối thiểu đã khai báo.</Alert>
          : error === 'not_amortizing' ? <Alert severity="error">Khoản trả hiện tại không đủ bù lãi phát sinh. Hãy tăng ngân sách hoặc kiểm tra lãi suất và khoản trả tối thiểu.</Alert>
            : error ? <Alert severity="warning">Thời gian trả nợ vượt quá giới hạn mô phỏng 50 năm.</Alert> : (
              <>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.25, mb: 2 }}>
                  <PlanCard title="Avalanche" subtitle="Dồn thêm tiền vào khoản lãi cao trước" months={avalanche.months} interest={avalanche.totalInterest} totalPaid={avalanche.totalPaid} active={avalancheSaves} />
                  <PlanCard title="Snowball" subtitle="Dồn thêm tiền vào dư nợ nhỏ trước" months={snowball.months} interest={snowball.totalInterest} totalPaid={snowball.totalPaid} active={snowballSaves} />
                </Box>
                <Accordion disableGutters elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: '10px !important', '&:before': { display: 'none' } }}>
                  <AccordionSummary expandIcon={<ChevronDown size={18} />}><Box><Typography variant="body2" sx={{ fontWeight: 700 }}>Biểu đồ mô phỏng trả nợ</Typography><Typography variant="caption" color="text.secondary">Mở để xem khoản trả, lãi và dư nợ theo thời gian</Typography></Box></AccordionSummary>
                  <AccordionDetails>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, mb: 1 }}>
                    <Box><Typography variant="body2" sx={{ fontWeight: 700 }}>Khoản trả & dư nợ dự kiến</Typography><Typography variant="caption" color="text.secondary">Cột thể hiện tiền trả, lãi và dư nợ; đường thể hiện thời gian còn lại</Typography></Box>
                    <Box sx={{ width: 150 }}><MuiSelect label="Gộp dữ liệu" value={period} onChange={value => setPeriod(value as Period)} options={[
                      { value: 'month', label: 'Theo tháng' }, { value: 'year', label: 'Theo năm' }
                    ]} /></Box>
                  </Box>
                  <Box sx={{ height: 240, width: '100%' }}>
                    <ReactECharts style={{ height: '100%', width: '100%' }} notMerge lazyUpdate option={withFinoraChartDefaults({
                      aria: { enabled: true, description: 'Dự báo dư nợ, khoản trả, lãi phát sinh và thời gian còn lại.' },
                      // Keep the x-axis labels and legend in separate bands. The previous
                      // 38px bottom grid let the legend sit on top of the axis (Ox).
                      grid: { top: 24, right: 52, bottom: chartData.length > 12 ? 82 : 64, left: 64, containLabel: true },
                      dataZoom: chartData.length > 12 ? [
                        { type: 'inside', xAxisIndex: 0, zoomOnMouseWheel: true, moveOnMouseMove: true, moveOnMouseWheel: true, filterMode: 'filter', startValue: Math.max(0, chartData.length - 12), endValue: chartData.length - 1 },
                        { type: 'inside', yAxisIndex: [0, 1], zoomOnMouseWheel: true, moveOnMouseMove: true, moveOnMouseWheel: true, filterMode: 'filter' },

                      ] : [],
                      tooltip: { trigger: 'axis', triggerOn: 'click', axisPointer: { type: 'shadow' }, formatter: (items: any) => {
                        const rows = Array.isArray(items) ? items : [items];
                        const point = chartData[rows[0]?.dataIndex];
                        return `<strong style="color:${theme.palette.text.secondary}">${point?.label ?? ''}</strong><br/>${rows.map(row => coloredChartTooltipRow(row.marker, row.seriesName, row.seriesName === 'Thời gian còn lại' ? `${row.value} tháng` : money(Number(row.value)), row.color || theme.palette.text.primary)).join('<br/>')}`;
                      } },
                      legend: { bottom: 0, height: 18, textStyle: { color: theme.palette.text.secondary, fontSize: 10 }, itemGap: 10 },
                      xAxis: { type: 'category', data: chartData.map(point => point.label), axisLabel: { color: theme.palette.text.secondary, hideOverlap: true, margin: 10 }, axisLine: { lineStyle: { color: theme.palette.divider } } },
                      yAxis: [{ type: 'value', axisLabel: { color: theme.palette.text.secondary, formatter: (value: number) => value >= 1_000_000 ? `${Math.round(value / 1_000_000)}tr` : `${Math.round(value / 1000)}k` }, axisLine: { show: true, lineStyle: { color: theme.palette.divider } }, splitLine: { lineStyle: { color: theme.palette.divider, opacity: 0.55, type: 'dashed' } } }, { type: 'value', min: 0, axisLabel: { color: theme.palette.text.secondary, formatter: '{value}th' }, axisLine: { show: true, lineStyle: { color: theme.palette.divider } }, splitLine: { show: false } }],
                      series: [
                        { name: 'Dư nợ còn lại', type: 'line', smooth: true, data: chartData.map(point => point.avalanche), itemStyle: { color: '#D49A45' }, lineStyle: { width: 3 } },
                        { name: 'Khoản trả', type: 'bar', data: chartData.map(point => point.payment), itemStyle: { color: '#397866', borderRadius: [3, 3, 3, 3] } },
                        { name: 'Lãi phát sinh', type: 'bar', data: chartData.map(point => point.interest), itemStyle: { color: '#C94C4C', borderRadius: [3, 3, 3, 3] } },
                        { name: 'Thời gian còn lại', type: 'line', yAxisIndex: 1, data: chartData.map(point => point.monthsRemaining), itemStyle: { color: '#6D83A8' }, lineStyle: { width: 2, type: 'dashed' } }
                      ]
                    } as EChartsOption)} />
                  </Box>
                  {avalanche.totalInterest === snowball.totalInterest && avalanche.months === snowball.months && <Typography variant="caption" color="text.secondary">Với các khoản vay hiện có, hai cách trả cho kết quả tương đương.</Typography>}
                  </AccordionDetails>
                </Accordion>
              </>
            )}
      {owed.some(debt => !debt.minimumPayment) && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}><Info size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />Một số khoản vay chưa có khoản trả tối thiểu; mô phỏng phân bổ phần ngân sách còn lại theo phương pháp đã chọn.</Typography>}
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.25 }}>Ước tính dùng lãi suất tháng đã khai báo; chưa gồm phí và cách tính lãi riêng của bên cho vay. Số dư thực tế chỉ đổi khi bạn ghi nhận thanh toán.</Typography>
    </Card>
  );
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return <Box sx={{ p: 1.5, minWidth: 0, borderRight: { xs: 'none', md: '1px solid' }, borderBottom: { xs: '1px solid', md: 'none' }, borderColor: 'divider' }}>
    <Box sx={{ display: 'flex', gap: 0.75, alignItems: 'center', color: 'text.secondary', mb: 0.5 }}>{icon}<Typography variant="caption">{label}</Typography></Box>
    <Typography variant="body1" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{value}</Typography>
  </Box>;
}

function PlanCard({ title, subtitle, months, interest, totalPaid, active }: { title: string; subtitle: string; months: number; interest: number; totalPaid: number; active: boolean }) {
  const years = Math.floor(months / 12);
  const duration = years ? `${years} năm ${months % 12} tháng` : `${months} tháng`;
  return <Box sx={{ p: 1.75, borderRadius: '10px', border: '1px solid', borderColor: active ? 'success.main' : 'divider', bgcolor: active ? 'success.light' : 'background.paper' }}>
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, alignItems: 'flex-start' }}>
      <Box><Typography variant="body2" sx={{ fontWeight: 700 }}>{title}</Typography><Typography variant="caption" color="text.secondary">{subtitle}</Typography></Box>
      {active && <Chip size="small" color="success" label="Ít lãi hơn" />}
    </Box>
    <Divider sx={{ my: 1.25 }} />
    <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
      <Box><Typography variant="caption" color="text.secondary">Dự kiến tất toán</Typography><Typography variant="h6" sx={{ fontWeight: 700 }}>{duration}</Typography></Box>
      <Box><Typography variant="caption" color="text.secondary">Tổng lãi ước tính</Typography><Typography variant="h6" sx={{ fontWeight: 700, color: 'warning.dark' }}>{money(interest)}</Typography></Box>
    </Box>
    <Typography variant="caption" color="text.secondary">Tổng tiền dự kiến thanh toán: {money(totalPaid)}</Typography>
  </Box>;
}
