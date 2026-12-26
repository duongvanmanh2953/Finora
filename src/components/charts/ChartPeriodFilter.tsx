import { MuiSelect } from '../mui/MuiInputs';

export const CHART_PERIOD_OPTIONS = [
  { value: '7days', label: '7 ngày' },
  { value: '30days', label: '30 ngày' },
  { value: '3months', label: '3 tháng' },
  { value: '6months', label: '6 tháng' },
  { value: '12months', label: '1 năm' },
  { value: '5years', label: '5 năm' },
  { value: '10years', label: '10 năm' }
] as const;

export type ChartPeriod = typeof CHART_PERIOD_OPTIONS[number]['value'];

export function ChartPeriodFilter({
  value,
  onChange,
  label = 'Khoảng thời gian'
}: {
  value: ChartPeriod;
  onChange: (period: ChartPeriod) => void;
  label?: string;
}) {
  return <MuiSelect
    label={label}
    value={value}
    onChange={next => onChange(next as ChartPeriod)}
    options={[...CHART_PERIOD_OPTIONS]}
    sx={{ minWidth: 132, '& .MuiSelect-select': { whiteSpace: 'nowrap' } }}
  />;
}
