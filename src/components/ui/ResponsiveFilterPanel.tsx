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
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Typography component="span" sx={{ fontSize: 13, fontWeight: 600, color: 'text.secondary' }}>Đang hiển thị</Typography>
        <Button aria-label={`Mở ${title.toLocaleLowerCase()}`} aria-haspopup="dialog" aria-expanded={open} aria-describedby={summaryId} startIcon={<SlidersHorizontal size={16} />} variant={activeCount ? 'contained' : 'outlined'} onClick={() => setOpen(true)} sx={{ minHeight: 44, flexShrink: 0, borderRadius: 2 }}>
          Bộ lọc{activeCount > 0 ? ` · ${activeCount}` : ''}
        </Button>
      </Box>
      <Box id={summaryId} sx={{ display: 'flex', flexWrap: 'wrap', gap: .75, alignItems: 'center' }}>
        {summary.split(' · ').map((part, index) => <Box component="span" key={index} sx={{ px: 1, py: .5, borderRadius: 1, bgcolor: 'action.hover', color: 'text.primary', fontSize: 13, overflowWrap: 'anywhere', minWidth: 0 }}>{part}</Box>)}
        {activeCount > 0 && onReset && <Button onClick={onReset} size="small" sx={{ minHeight: 44, fontSize: 13 }}>Xóa bộ lọc</Button>}
      </Box>
    </Box>
    <MobileBottomSheet open={open} onClose={() => setOpen(false)} title={title} subtitle="Kết quả cập nhật ngay khi bạn thay đổi lựa chọn." autoFocusInput={false} actions={<>
      {onReset && <Button onClick={onReset} sx={{ minHeight: 44 }}>Đặt lại</Button>}
      <Button variant="contained" onClick={() => setOpen(false)} sx={{ minHeight: 48, flex: 1 }}>Xem kết quả</Button>
    </>}>
      <Box className="mobile-filter-fields">{children}</Box>
    </MobileBottomSheet>
  </>;
}
