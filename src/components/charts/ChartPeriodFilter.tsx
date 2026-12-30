import { useId } from 'react';
import { FormControl, InputLabel, Select, MenuItem } from '@mui/material';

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
  const labelId = useId();
  return <FormControl size="small" sx={{ minWidth: 0, width: '100%', maxWidth: '100%' }}>
    <InputLabel id={labelId}>{label}</InputLabel>
    <Select
      labelId={labelId}
      label={label}
      value={value}
      onChange={event => onChange(event.target.value as ChartPeriod)}
      inputProps={{ 'aria-label': label }}
      sx={{ minHeight: 44, bgcolor: 'background.paper', fontSize: 13,
        '& .MuiSelect-select': { py: 0.75, whiteSpace: 'nowrap' },
        '@media (pointer: coarse)': { minHeight: 44 } }}
    >
      {CHART_PERIOD_OPTIONS.map(option => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
    </Select>
  </FormControl>;
}
