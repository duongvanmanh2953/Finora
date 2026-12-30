import { createContext, useContext, useEffect, useId, useState, type ReactNode } from 'react';
import { Box, Button, useMediaQuery } from '@mui/material';
import { ListFilter } from 'lucide-react';
import { MobileBottomSheet } from './MobileBottomSheet';

const FilterPanelContext = createContext(false);
export const useInsideFilterPanel = () => useContext(FilterPanelContext);

/** One compact filter summary for ledgers, reports, assets and shared funds. */
export function FilterSummaryBar({ title = 'Bộ lọc', summary, activeCount = 0, onReset, open, onOpen, showIcon = true }: {
  title?: string; summary: string; activeCount?: number; onReset?: () => void; open: boolean; onOpen: () => void; showIcon?: boolean;
}) {
  const summaryId = useId();
  return <Box className="mobile-filter-bar compact-filter-summary">
    <Box id={summaryId} className="filter-summary-context visually-hidden">
      {summary.split(' · ').map((part, index) => <span key={index}>{part}</span>)}
    </Box>
    <Button aria-label={`Mở ${title.toLocaleLowerCase()}`} aria-haspopup="dialog" aria-expanded={open} aria-describedby={summaryId} startIcon={showIcon ? <ListFilter size={17} /> : undefined} variant={activeCount ? 'contained' : 'outlined'} onClick={onOpen} sx={{ minHeight: 44, flexShrink: 0, fontSize: 12 }}>
      Lọc{activeCount > 0 ? ` · ${activeCount}` : ''}
    </Button>
    {activeCount > 0 && onReset && <Button className="filter-summary-reset" onClick={onReset} size="small">Xóa bộ lọc</Button>}
  </Box>;
}

/** Keep results on screen; reveal the existing controlled filters on demand. */
export function ResponsiveFilterPanel({ title = 'Bộ lọc', summary, activeCount = 0, onReset, children, showIcon = true, inlineOnMobile = false }: {
  title?: string;
  summary: string;
  activeCount?: number;
  onReset?: () => void;
  showIcon?: boolean;
  inlineOnMobile?: boolean;
  children: ReactNode;
}) {
  const mobile = useMediaQuery('(max-width: 900px)');
  const [open, setOpen] = useState(false);
  const nested = useInsideFilterPanel();
  useEffect(() => { if (!mobile) setOpen(false); }, [mobile]);
  if (nested) return <>{children}</>;
  if (!mobile) return <FilterPanelContext.Provider value={true}><Box className="filter-panel-fields" sx={{ display: 'contents' }}>{children}</Box></FilterPanelContext.Provider>;
  if (inlineOnMobile) return <FilterPanelContext.Provider value={true}><Box className="filter-panel-fields inline-mobile-filters">{children}</Box></FilterPanelContext.Provider>;
  return <>
    <FilterSummaryBar title={title} summary={summary} activeCount={activeCount} onReset={onReset} open={open} onOpen={() => setOpen(true)} showIcon={showIcon} />
    <MobileBottomSheet open={open} onClose={() => setOpen(false)} title={title} subtitle="Kết quả cập nhật ngay khi bạn thay đổi lựa chọn." autoFocusInput={false} actions={<>
      {onReset && <Button onClick={onReset} sx={{ minHeight: 44 }}>Đặt lại</Button>}
      <Button variant="contained" onClick={() => setOpen(false)} sx={{ minHeight: 48, flex: 1 }}>Xem kết quả</Button>
    </>}>
      <FilterPanelContext.Provider value={true}><Box className="mobile-filter-fields filter-panel-fields">{children}</Box></FilterPanelContext.Provider>
    </MobileBottomSheet>
  </>;
}
