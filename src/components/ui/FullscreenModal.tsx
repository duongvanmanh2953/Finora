import React, { useState, useEffect, useId, useRef, createContext, useContext } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  IconButton,
  Typography,
  Box,
  Tooltip,
  Chip
} from '@mui/material';
import { Maximize2, Minimize2, RotateCw } from 'lucide-react';

export interface FullscreenContextValue {
  isLandscape90: boolean;
  chartWidth: number;
  chartHeight: number;
}

export const FullscreenContext = createContext<FullscreenContextValue>({
  isLandscape90: false,
  chartWidth: 800,
  chartHeight: 500
});

export const useFullscreenModal = () => useContext(FullscreenContext);

interface FullscreenChartContentProps {
  children: (info: {
    width: number;
    height: number;
    isLandscape90: boolean;
  }) => React.ReactNode;
}

export function FullscreenChartContent({ children }: FullscreenChartContentProps) {
  const context = useContext(FullscreenContext);
  return <>{children({ width: context.chartWidth, height: context.chartHeight, isLandscape90: context.isLandscape90 })}</>;
}

interface FullscreenModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  badge?: string;
  children: React.ReactNode;
}

export function FullscreenModal({
  open,
  onClose,
  title,
  subtitle,
  badge = 'Trình chiếu',
  children
}: FullscreenModalProps) {
  const titleId = useId();
  const [isLandscape90, setIsLandscape90] = useState(false);
  const [content, setContent] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (open && typeof window !== 'undefined') {
      // Charts read best in landscape. Desktop/landscape devices already have
      // enough width; rotate the fullscreen canvas on portrait viewports.
      setIsLandscape90(window.innerWidth < window.innerHeight);
    }
  }, [open]);

  useEffect(() => {
    if (!content) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width: Math.floor(width), height: Math.floor(height) });
    });
    observer.observe(content);
    return () => observer.disconnect();
  }, [content]);

  const rotateLabel = isLandscape90 ? 'Về hướng mặc định' : 'Xoay ngang 90°';

  return (
    <Dialog
      open={open}
      onClose={onClose}
      aria-labelledby={titleId}
      maxWidth={false}
      className="finora-fullscreen-dialog"
      slotProps={{
        paper: {
          sx: {
            m: '10px',
            width: 'calc(100% - 20px)',
            height: 'calc(100% - 20px)',
            maxWidth: 'none',
            maxHeight: 'none',
            borderRadius: '8px',
            bgcolor: 'background.default',
            '@media (max-width: 599.98px), (max-width: 900px) and (max-height: 500px)': {
              m: 0,
              width: '100%',
              height: '100%',
              border: 0,
              borderRadius: 0,
              padding: 'env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px) env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px)'
            }
          }
        }
      }}
    >
      <Box sx={{ flex: 1, minHeight: 0, position: 'relative', containerType: 'size' }}>
        <Box
          sx={{
            position: 'absolute',
            display: 'flex',
            flexDirection: 'column',
            minWidth: 0,
            ...(isLandscape90
              ? {
                  top: '50%',
                  left: '50%',
                  width: '100cqh',
                  height: '100cqw',
                  transform: 'translate(-50%, -50%) rotate(90deg)'
                }
              : { inset: 0 })
          }}
        >
          <DialogTitle
            component="div"
            sx={{
              px: { xs: 1.5, sm: 2 },
              py: 0.75,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.75 }}>
                <Typography id={titleId} component="h2" variant="h6" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                  {title}
                </Typography>
                {badge && <Chip label={badge} size="small" sx={{ display: { xs: 'none', sm: 'inline-flex' } }} />}
              </Box>
              {subtitle && (
                <Typography variant="caption" sx={{ color: 'text.secondary', display: { xs: 'none', sm: 'block' } }}>
                  {subtitle}
                </Typography>
              )}
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0 }}>
              <Tooltip title={rotateLabel}>
                <IconButton
                  aria-label={rotateLabel}
                  aria-pressed={isLandscape90}
                  onClick={() => setIsLandscape90(prev => !prev)}
                  sx={{ width: 44, height: 44 }}
                >
                  <RotateCw size={17} />
                </IconButton>
              </Tooltip>
              <Tooltip title="Đóng toàn màn hình">
                <IconButton
                  aria-label="Đóng toàn màn hình"
                  onClick={onClose}
                  sx={{ width: 44, height: 44 }}
                >
                  <Minimize2 size={17} />
                </IconButton>
              </Tooltip>
            </Box>
          </DialogTitle>

          <DialogContent ref={setContent} sx={{ p: { xs: '4px 2px', sm: 2 }, overflow: 'auto' }}>
            {size.width > 0 && size.height > 0 && (
              <FullscreenContext.Provider value={{ isLandscape90, chartWidth: size.width, chartHeight: size.height }}>
                {children}
              </FullscreenContext.Provider>
            )}
          </DialogContent>
        </Box>
      </Box>
    </Dialog>
  );
}

interface FullscreenButtonProps {
  onClick: () => void;
  title?: string;
  size?: number;
}

export function FullscreenButton({
  onClick,
  title = 'Mở rộng toàn màn hình',
  size = 15
}: FullscreenButtonProps) {
  return (
    <Tooltip title={title}>
      <IconButton
        onClick={onClick}
        size="small"
        sx={{
          p: 0.6,
          color: 'text.secondary',
          borderRadius: '6px',
          transition: 'all 0.15s ease',
          '&:hover': {
            color: 'primary.main',
            bgcolor: 'action.hover'
          }
        }}
        aria-label={title}
      >
        <Maximize2 size={size} />
      </IconButton>
    </Tooltip>
  );
}

/** Expands an existing responsive chart in place so its plot can use the full screen width. */
export function FullscreenChartToggle({ targetId, title = 'Mở rộng biểu đồ' }: { targetId: string; title?: string }) {
  const [active, setActive] = useState(false);
  const [chartTitle, setChartTitle] = useState('Biểu đồ');
  const snapshotRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!active || !snapshotRef.current) return;
    const target = document.getElementById(targetId);
    if (!target) return;
    const heading = target.querySelector<HTMLElement>('.MuiTypography-root')?.textContent?.trim();
    setChartTitle(heading || target.getAttribute('aria-label') || 'Biểu đồ');
    const clone = target.cloneNode(true) as HTMLElement;
    clone.removeAttribute('id');
    clone.classList.remove('chart-fullscreen-active');
    clone.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
    clone.querySelectorAll('.MuiIconButton-root,button,[role="button"]').forEach(element => element.remove());
    clone.style.width = '100%';
    clone.style.minWidth = '0';
    clone.style.height = 'auto';
    clone.style.minHeight = `${Math.min(720, Math.max(300, target.getBoundingClientRect().height))}px`;
    clone.style.overflow = 'auto';
    clone.querySelectorAll<HTMLElement>('.recharts-responsive-container').forEach(container => {
      container.style.width = '100%';
      container.style.height = 'min(70dvh, 680px)';
      container.style.minHeight = '300px';
    });
    clone.querySelectorAll<SVGSVGElement>('svg.recharts-surface').forEach(svg => {
      svg.setAttribute('width', '100%');
      svg.setAttribute('height', '100%');
      svg.style.width = '100%';
      svg.style.height = '100%';
    });
    snapshotRef.current.replaceChildren(clone);
    return () => snapshotRef.current?.replaceChildren();
  }, [active, targetId]);
  return (
    <>
      <Tooltip title={title}>
        <IconButton
          size="small"
          aria-label={title}
          aria-pressed={active}
          onClick={() => { if (document.getElementById(targetId)) setActive(true); }}
          sx={{ color: 'text.secondary', '&:hover': { color: 'primary.main', bgcolor: 'action.hover' } }}
        >
          <Maximize2 size={17} />
        </IconButton>
      </Tooltip>
      <Dialog open={active} onClose={() => setActive(false)} fullWidth maxWidth="lg">
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{chartTitle}</Typography>
          <IconButton aria-label="Đóng biểu đồ" onClick={() => setActive(false)}><Minimize2 size={17} /></IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ overflow: 'auto', touchAction: 'pan-x pan-y' }}>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.25 }}>
            Chú giải màu và đơn vị được hiển thị ngay trên biểu đồ. Di chuột hoặc chạm vào một mốc để xem số liệu chi tiết.
          </Typography>
          <Box ref={snapshotRef} sx={{ width: '100%', minWidth: 0 }} />
        </DialogContent>
      </Dialog>
    </>
  );
}
