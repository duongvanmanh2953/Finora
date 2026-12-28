import { Box, useTheme } from '@mui/material';
import { ChevronDown, ChevronUp, ChevronsDown, ChevronsUp, Minus } from 'lucide-react';
import { formatPercent, getPercentChangeColor } from '../../lib/finance';

export function TrendBadge({ change }: { change: number }) {
  const theme = useTheme();
  const colors = getPercentChangeColor(change, theme.palette.mode === 'dark');
  const Icon = change > 6 ? ChevronsUp : change > 0 ? ChevronUp : change < -6 ? ChevronsDown : change < 0 ? ChevronDown : Minus;
  const label = change > 6 ? 'Tăng mạnh' : change > 0 ? 'Tăng' : change < -6 ? 'Giảm sâu' : change < 0 ? 'Giảm' : 'Không đổi';
  return <Box component="span" className="trend-badge" aria-label={`${label} ${formatPercent(Math.abs(change))}`} title={`${label} so với kỳ trước`} sx={{ color: colors.color, bgcolor: colors.bgColor, borderColor: colors.borderColor }}>
    <Icon size={15} strokeWidth={2.25} aria-hidden="true" /><span>{formatPercent(change, true)}</span>
  </Box>;
}
