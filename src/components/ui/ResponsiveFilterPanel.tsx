import { useEffect, useId, useState, type ReactNode } from 'react';
import { Box, Button, Typography, useMediaQuery } from '@mui/material';
import { SlidersHorizontal } from 'lucide-react';
import { MobileBottomSheet } from './MobileBottomSheet';

/** Keep results on screen; reveal the existing controlled filters on demand. */
export function ResponsiveFilterPanel({ title = 'Bộ lọc', summary, activeCount = 0, onReset, children }: {
  title?: string;
  summary: string;
  activeCount?: number;
  onReset?: () => void;
  children: ReactNode;
}) {
  const summaryId = useId();
  const mobile = useMediaQuery('(max-width: 900px)');
  const [open, setOpen] = useState(false);
  useEffect(() => { if (!mobile) setOpen(false); }, [mobile]);
  if (!mobile) return <>{children}</>;
  return <>
    <Box className="mobile-filter-bar">
      <Typography id={summaryId} component="span" title={summary} sx={{ minWidth: 0, flex: 1, fontSize: 13, color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {summary}
      </Typography>
      <Button aria-label={`Mở ${title.toLocaleLowerCase()}`} aria-haspopup="dialog" aria-expanded={open} aria-describedby={summaryId} startIcon={<SlidersHorizontal size={16} />} variant="outlined" onClick={() => setOpen(true)} sx={{ minHeight: 44, flexShrink: 0 }}>
        Lọc{activeCount > 0 ? ` (${activeCount})` : ''}
      </Button>
    </Box>
    <MobileBottomSheet open={open} onClose={() => setOpen(false)} title={title} autoFocusInput={false} actions={<>
      {onReset && <Button onClick={onReset} sx={{ minHeight: 44 }}>Đặt lại</Button>}
      <Button variant="contained" onClick={() => setOpen(false)} sx={{ minHeight: 44 }}>Xem kết quả</Button>
    </>}>
      <Box className="mobile-filter-fields">{children}</Box>
    </MobileBottomSheet>
  </>;
}
