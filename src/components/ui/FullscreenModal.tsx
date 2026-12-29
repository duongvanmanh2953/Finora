import React, { useState, useEffect, useId, createContext, useContext } from 'react';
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
import { Tooltip as RechartsTooltip } from 'recharts';
import { Expand, X, RotateCw } from 'lucide-react';

export interface FullscreenContextValue {
  isLandscape90: boolean;
  isFullscreen: boolean;
  chartWidth: number;
  chartHeight: number;
}

export const FullscreenContext = createContext<FullscreenContextValue>({
  isLandscape90: false,
  isFullscreen: false,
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
  badge = '',
  children
}: FullscreenModalProps) {
  const titleId = useId();
  const [isLandscape90, setIsLandscape90] = useState(false);
  const [content, setContent] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!open) return;
    const orientation = window.matchMedia('(orientation: portrait)');
    const alignToViewport = () => setIsLandscape90(orientation.matches);
    alignToViewport();
    orientation.addEventListener('change', alignToViewport);
    return () => orientation.removeEventListener('change', alignToViewport);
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
            overflow: 'hidden',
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
              flexShrink: 0,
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
                  <X size={18} />
                </IconButton>
              </Tooltip>
            </Box>
          </DialogTitle>

          <DialogContent ref={setContent} className="fullscreen-chart-content" sx={{ p: { xs: 1.5, sm: 2 }, minWidth: 0, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            {size.width > 0 && size.height > 0 && (
              <FullscreenContext.Provider value={{ isLandscape90, isFullscreen: true, chartWidth: size.width, chartHeight: size.height }}>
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
        className="chart-expand-button"
        aria-haspopup="dialog"
        sx={{
          width: 32,
          height: 32,
          minWidth: 32,
          flexShrink: 0,
          p: 0.75,
          border: 0,
          bgcolor: 'action.hover',
          color: 'text.secondary',
          borderRadius: '6px',
          transition: 'background-color 150ms ease, color 150ms ease',
          '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
          '@media (pointer: coarse)': { width: 44, height: 44 },
          '&:hover': {
            color: 'primary.main',
            bgcolor: 'action.hover'
          }
        }}
        aria-label={title}
      >
        <Expand size={size} strokeWidth={1.75} aria-hidden="true" />
      </IconButton>
    </Tooltip>
  );
}

/** Render the same chart in both sizes so colours, tooltips and legends stay intact. */
export function ExpandableChart({ id, title, height = 280, children }: {
  id: string; title: string; height?: number; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const chart = <Box sx={{ width: '100%', height: '100%', minWidth: 0, minHeight: 0 }}>{children}</Box>;
  return <>
    <Box id={id} className="expandable-chart" sx={{ minWidth: 0 }}>
      <Box className="chart-header"><Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{title}</Typography><FullscreenButton title={`Mở rộng ${title.toLocaleLowerCase()}`} onClick={() => setOpen(true)} /></Box>
      <Box sx={{ height, minWidth: 0 }}>{chart}</Box>
    </Box>
    <FullscreenModal open={open} onClose={() => setOpen(false)} title={title}>
      <Box sx={{ height: '100%', minHeight: 0, minWidth: 0 }}>{chart}</Box>
    </FullscreenModal>
  </>;
}

/** Keep detail popovers inside rotated charts; screen bounds swap axes after rotation. */
export function FullscreenChartTooltip(props: React.ComponentProps<typeof RechartsTooltip>) {
  const { isFullscreen } = useFullscreenModal();
  return <RechartsTooltip {...props} position={isFullscreen ? { x: 8, y: 8 } : props.position} />;
}
