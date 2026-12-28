import { Children, type ReactNode } from 'react';
import { Box, Typography, useMediaQuery } from '@mui/material';
import { ChevronDown } from 'lucide-react';

/** Secondary information stays available without pushing the main task down. */
export function MobileDisclosure({ title, summary, count, hideWhenEmpty = false, collapseOnMobile = true, children }: {
  title: string;
  summary?: string;
  count?: number;
  hideWhenEmpty?: boolean;
  collapseOnMobile?: boolean;
  children: ReactNode;
}) {
  const mobile = useMediaQuery('(max-width: 900px)');
  const items = Children.toArray(children);
  if (hideWhenEmpty && !items.length) return null;
  if (!mobile || !collapseOnMobile) return <>{children}</>;
  const total = count ?? (hideWhenEmpty ? items.length : 0);
  return <Box component="details" className="mobile-disclosure">
    <Box component="summary">
      <Typography component="span" sx={{ fontSize: 14, fontWeight: 600, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</Typography>
      {total > 0 && <Typography component="span" sx={{ fontSize: 13, fontWeight: 600, flexShrink: 0 }}>({total})</Typography>}
      {summary && <Typography component="span" sx={{ fontSize: 12, color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0, flex: 1 }}>{summary}</Typography>}
      <ChevronDown size={17} aria-hidden="true" />
    </Box>
    <Box sx={{ pt: 1 }}>{children}</Box>
  </Box>;
}
