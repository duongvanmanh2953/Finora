import { Children, isValidElement, type ReactNode } from 'react';
import { Box, FormControl, MenuItem, Select, Tab, Tabs, useMediaQuery, useTheme } from '@mui/material';
import type { SxProps, Theme } from '@mui/material/styles';

type ResponsiveTabsProps = {
  value: string | number;
  onChange: (event: any, value: any) => void;
  children: ReactNode;
  'aria-label'?: string;
  sx?: SxProps<Theme>;
  variant?: 'standard' | 'scrollable' | 'fullWidth';
  scrollButtons?: boolean | 'auto';
  allowScrollButtonsMobile?: boolean;
  className?: string;
  orientation?: 'horizontal' | 'vertical';
};

/** Keeps short tab groups visible and turns crowded mobile groups into a labeled selector. */
export function ResponsiveTabs({ value, onChange, children, sx, orientation = 'horizontal', ...props }: ResponsiveTabsProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const options = Children.toArray(children).filter(isValidElement).map((child) => {
    const tab = child as React.ReactElement<React.ComponentProps<typeof Tab>>;
    const label = typeof tab.props.label === 'string' || typeof tab.props.label === 'number'
      ? String(tab.props.label)
      : tab.props.value === undefined ? '' : String(tab.props.value);
    return { value: tab.props.value, label };
  }).filter(option => option.value !== undefined);
  // On narrow screens, a selector gives each section a full-width target and
  // avoids squeezing several labels into a tiny horizontal strip.
  const crowded = orientation === 'horizontal' && options.length >= 3;
  const longestLabel = options.some(option => option.label.length > 20);

  return (
    <Box sx={{ minWidth: 0, ...((Array.isArray(sx) ? {} : sx) as object) }}>
      {isMobile && (crowded || longestLabel) ? (
        <FormControl size="small" fullWidth sx={{ py: 0.5 }}>
          <Select
            value={value}
            onChange={event => onChange(event, event.target.value)}
            inputProps={{ 'aria-label': props['aria-label'] || 'Chọn mục' }}
            sx={{ minHeight: 44, borderRadius: 1, '& .MuiSelect-select': { py: 1, fontWeight: 600 } }}
          >
            {options.map(option => <MenuItem key={String(option.value)} value={option.value}>{option.label}</MenuItem>)}
          </Select>
        </FormControl>
      ) : (
        <Tabs value={value} onChange={onChange} orientation={orientation} sx={{ minWidth: 0, '& .MuiTab-root': { minHeight: 40, px: { xs: 1.5, sm: 2 }, py: 1, '@media (pointer: coarse)': { minHeight: 44 } }, '& .MuiTabs-scroller': { overflowX: 'auto !important' }, ...((Array.isArray(sx) ? {} : sx) as object) }} {...props}>
          {children}
        </Tabs>
      )}
    </Box>
  );
}
