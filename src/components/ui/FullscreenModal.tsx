import React, { useState, useEffect, createContext, useContext } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  IconButton,
  Typography,
  Box,
  Tooltip,
  Chip,
  Button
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
  const [isLandscape90, setIsLandscape90] = useState(false);
  const [viewport, setViewport] = useState({
    w: typeof window !== 'undefined' ? window.innerWidth : 800,
    h: typeof window !== 'undefined' ? window.innerHeight : 600
  });

  useEffect(() => {
    const updateDimensions = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setViewport({ w, h });
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    window.addEventListener('orientationchange', updateDimensions);
    return () => {
      window.removeEventListener('resize', updateDimensions);
      window.removeEventListener('orientationchange', updateDimensions);
    };
  }, []);

  // When modal opens: always reset to natural device orientation (no forced rotation)
  // Both PC and phone open naturally in their true screen orientation, fitting 10px from edges.
  useEffect(() => {
    if (open) {
      setIsLandscape90(false);
      const w = typeof window !== 'undefined' ? window.innerWidth : 800;
      const h = typeof window !== 'undefined' ? window.innerHeight : 600;
      setViewport({ w, h });
    } else {
      setIsLandscape90(false);
    }
  }, [open]);

  // Exact local pixel dimensions for Recharts & tables (10px from all screen edges)
  const headerHeight = 52;
  const paddingOffset = 32;

  const chartWidth = isLandscape90
    ? Math.max(viewport.h - 20 - paddingOffset, 360)
    : Math.max(viewport.w - 20 - paddingOffset, 320);

  const chartHeight = isLandscape90
    ? Math.max(viewport.w - 20 - headerHeight - paddingOffset, 220)
    : Math.max(viewport.h - 20 - headerHeight - paddingOffset, 220);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={false}
      fullScreen={false}
      slotProps={{
        paper: {
          sx: {
            m: '10px !important',
            p: 0,
            width: 'calc(100vw - 20px) !important',
            height: 'calc(100dvh - 20px) !important',
            maxWidth: 'calc(100vw - 20px) !important',
            maxHeight: 'calc(100dvh - 20px) !important',
            borderRadius: { xs: '12px', sm: '16px' },
            bgcolor: 'background.default',
            backgroundImage: 'none',
            border: '1px solid',
            borderColor: 'divider',
            boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.55)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            position: 'relative'
          }
        }
      }}
      sx={{
        zIndex: 1300,
        '& .MuiBackdrop-root': {
          bgcolor: 'rgba(0, 0, 0, 0.75)',
          backdropFilter: 'blur(6px)'
        },
        '& .MuiDialog-paper': {
          m: '10px !important',
          p: 0,
          width: 'calc(100vw - 20px) !important',
          height: 'calc(100dvh - 20px) !important',
          maxWidth: 'calc(100vw - 20px) !important',
          maxHeight: 'calc(100dvh - 20px) !important',
          borderRadius: { xs: '12px', sm: '16px' },
          bgcolor: 'background.default',
          backgroundImage: 'none',
          border: '1px solid',
          borderColor: 'divider',
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.55)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          position: 'relative'
        }
      }}
    >
      <Box
        sx={
          isLandscape90
            ? {
                position: 'fixed',
                top: '50%',
                left: '50%',
                width: 'calc(100dvh - 20px)',
                height: 'calc(100vw - 20px)',
                transform: 'translate(-50%, -50%) rotate(90deg)',
                transformOrigin: 'center center',
                display: 'flex',
                flexDirection: 'column',
                bgcolor: 'background.default',
                overflow: 'hidden',
                zIndex: 10
              }
            : {
                display: 'flex',
                flexDirection: 'column',
                width: '100%',
                height: '100%',
                flex: 1,
                minHeight: 0,
                overflow: 'hidden',
                bgcolor: 'background.default'
              }
        }
      >
        <DialogTitle
          sx={{
            px: { xs: 1.5, sm: 2.5 },
            py: 1,
            minHeight: headerHeight,
            maxHeight: headerHeight,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.paper',
            flexShrink: 0
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0, flex: 1, mr: 1 }}>
            <Box sx={{ minWidth: 0 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <Typography
                  variant="h6"
                  sx={{
                    fontWeight: 800,
                    fontSize: { xs: '0.88rem', sm: '1.15rem' },
                    color: 'text.primary',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}
                >
                  {title}
                </Typography>
                {badge && (
                  <Chip
                    label={badge}
                    size="small"
                    sx={{
                      fontWeight: 700,
                      fontSize: '0.68rem',
                      height: 20,
                      bgcolor: 'rgba(16, 185, 129, 0.12)',
                      color: '#10B981',
                      border: '1px solid rgba(16, 185, 129, 0.3)'
                    }}
                  />
                )}
                {isLandscape90 ? (
                  <Chip
                    label="Xoay 90°"
                    size="small"
                    color="primary"
                    sx={{ fontWeight: 700, fontSize: '0.68rem', height: 20 }}
                  />
                ) : (
                  <Chip
                    label="Tự động vừa màn hình"
                    size="small"
                    sx={{
                      fontWeight: 700,
                      fontSize: '0.68rem',
                      height: 20,
                      bgcolor: 'rgba(59, 130, 246, 0.12)',
                      color: '#3B82F6',
                      border: '1px solid rgba(59, 130, 246, 0.3)'
                    }}
                  />
                )}
              </Box>
              {subtitle && (
                <Typography
                  variant="caption"
                  sx={{
                    color: 'text.secondary',
                    display: { xs: 'none', sm: 'block' },
                    mt: 0.25,
                    fontSize: '0.76rem'
                  }}
                >
                  {subtitle}
                </Typography>
              )}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
            {/* Rotate toggle button */}
            <Tooltip title={isLandscape90 ? 'Trở về hướng mặc định của thiết bị' : 'Xoay ngang 90°'}>
              <Button
                variant={isLandscape90 ? 'contained' : 'outlined'}
                color={isLandscape90 ? 'primary' : 'inherit'}
                size="small"
                startIcon={<RotateCw size={14} />}
                onClick={() => {
                  setIsLandscape90(prev => !prev);
                }}
                sx={{
                  textTransform: 'none',
                  fontWeight: 750,
                  fontSize: '0.74rem',
                  py: 0.4,
                  px: { xs: 1, sm: 1.5 },
                  borderRadius: '6px'
                }}
              >
                {isLandscape90 ? 'Bình thường' : 'Xoay 90°'}
              </Button>
            </Tooltip>

            <Tooltip title="Thu nhỏ / Đóng trình chiếu (Esc)">
              <IconButton
                onClick={onClose}
                size="small"
                sx={{
                  bgcolor: 'action.hover',
                  borderRadius: '8px',
                  p: 0.8,
                  color: 'text.primary',
                  '&:hover': {
                    bgcolor: 'action.selected'
                  }
                }}
                aria-label="Đóng toàn màn hình"
              >
                <Minimize2 size={16} />
              </IconButton>
            </Tooltip>
          </Box>
        </DialogTitle>

        <DialogContent
          sx={{
            p: { xs: 1, sm: 2 },
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'auto',
            bgcolor: 'background.default',
            width: '100%',
            height: `calc(100% - ${headerHeight}px)`,
            maxHeight: `calc(100% - ${headerHeight}px)`,
            '&::-webkit-scrollbar': { width: 6, height: 6 },
            '&::-webkit-scrollbar-track': { bgcolor: 'transparent' },
            '&::-webkit-scrollbar-thumb': {
              bgcolor: 'var(--border-subtle)',
              borderRadius: 3,
              '&:hover': { bgcolor: 'var(--text-muted)' }
            }
          }}
        >
          <FullscreenContext.Provider value={{ isLandscape90, chartWidth, chartHeight }}>
            {children}
          </FullscreenContext.Provider>
        </DialogContent>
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
