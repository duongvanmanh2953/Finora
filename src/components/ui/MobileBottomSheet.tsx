import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
  IconButton,
  Typography,
  Slide,
  useMediaQuery,
  useTheme
} from '@mui/material';
import type { TransitionProps } from '@mui/material/transitions';
import { X } from 'lucide-react';

const SlideTransition = React.forwardRef(function SlideTransition(
  props: TransitionProps & {
    children: React.ReactElement;
  },
  ref: React.Ref<unknown>,
) {
  return <Slide direction="up" ref={ref} {...props} />;
});

export interface MobileBottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
  maxWidth?: 'xs' | 'sm' | 'md' | 'lg';
  autoFocusInput?: boolean;
}

/**
 * Bottom-aligned on phones and centered on larger screens. The body scrolls between the title and actions.
 */
export function MobileBottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  actions,
  maxWidth = 'sm',
  autoFocusInput = true
}: MobileBottomSheetProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery('(max-width: 599.98px), (max-width: 900px) and (max-height: 500px)');
  const isDark = theme.palette.mode === 'dark';
  const titleId = React.useId();

  return (
    <Dialog
      open={open}
      onClose={onClose}
      aria-labelledby={titleId}
      className="finora-bottom-sheet"
      data-autofocus-input={autoFocusInput ? undefined : 'false'}
      fullWidth
      maxWidth={maxWidth}
      slots={{
        transition: isMobile ? SlideTransition : undefined
      }}
      slotProps={{
        container: { sx: { alignItems: isMobile ? 'flex-end' : 'center' } },
        paper: {
          sx: {
            m: isMobile ? 0 : 2,
            width: isMobile ? '100%' : undefined,
            maxWidth: isMobile ? '100%' : undefined,
            borderRadius: isMobile ? '24px 24px 0 0' : '16px',
            borderInline: isMobile ? 0 : undefined,
            borderBottom: isMobile ? 0 : undefined,
            maxHeight: isMobile
              ? 'calc(100% - max(12px, env(safe-area-inset-top, 0px)))'
              : '85dvh',
            paddingInline: isMobile ? 'env(safe-area-inset-left, 0px) env(safe-area-inset-right, 0px)' : undefined,
            paddingBottom: isMobile ? 'env(safe-area-inset-bottom, 0px)' : undefined,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            bgcolor: isDark ? '#141A23' : '#FFFFFF',
            backgroundImage: 'none',
            boxShadow: isMobile
              ? '0 -8px 32px rgba(0, 0, 0, 0.28)'
              : '0 20px 48px rgba(0, 0, 0, 0.24)',
            borderTop: isDark ? '1px solid rgba(255, 255, 255, 0.12)' : '1px solid rgba(0, 0, 0, 0.08)'
          }
        },
        backdrop: {
          sx: {
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            bgcolor: isDark ? 'rgba(6, 11, 20, 0.75)' : 'rgba(15, 23, 42, 0.65)'
          }
        }
      }}
    >
      {isMobile && <Box aria-hidden="true" sx={{ width: 36, height: 4, borderRadius: 2, bgcolor: 'divider', mx: 'auto', mt: 1.25, mb: .25, flexShrink: 0 }} />}
      {/* Header */}
      <DialogTitle
        id={`${titleId}-header`}
        component="div"
        sx={{
          py: isMobile ? 1.25 : 1.75,
          px: isMobile ? 2 : 2.5,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid',
          borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)',
          flexShrink: 0
        }}
      >
        <Box sx={{ minWidth: 0, pr: 1 }}>
          <Typography
            id={titleId}
            component="h2"
            variant="h6"
            sx={{
              fontSize: isMobile ? '1rem' : '1.15rem',
              fontWeight: 600,
              lineHeight: 1.3,
              color: 'text.primary',
              overflowWrap: 'anywhere'
            }}
          >
            {title}
          </Typography>
          {subtitle && (
            <Typography
              variant="caption"
              sx={{
                display: 'block',
                fontSize: '0.8125rem',
                color: 'text.secondary',
                mt: 0.25,
                lineHeight: 1.5
              }}
            >
              {subtitle}
            </Typography>
          )}
        </Box>
        <IconButton
          onClick={onClose}
          size="small"
          aria-label="Đóng"
          sx={{
            color: 'text.secondary',
            minWidth: isMobile ? 44 : 36,
            minHeight: isMobile ? 44 : 36,
            flexShrink: 0,
            p: 0.75,
            bgcolor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.04)',
            '&:hover': {
              bgcolor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)'
            }
          }}
        >
          <X size={18} />
        </IconButton>
      </DialogTitle>

      {/* Scrollable Content */}
      <DialogContent
        sx={{
          p: isMobile ? '14px 16px' : '20px',
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5,
          '&::-webkit-scrollbar': { width: 4 },
          '&::-webkit-scrollbar-thumb': {
            bgcolor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)',
            borderRadius: 8
          }
        }}
      >
        {children}
      </DialogContent>

      {/* Sticky Actions Footer */}
      {actions && (
        <DialogActions
          sx={{
            py: isMobile ? 1.5 : 1.75,
            px: isMobile ? 2 : 2.5,
            borderTop: '1px solid',
            borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)',
            bgcolor: isDark ? '#141A23' : '#FFFFFF',
            flexShrink: 0,
            gap: 1
          }}
        >
          {actions}
        </DialogActions>
      )}
    </Dialog>
  );
}
