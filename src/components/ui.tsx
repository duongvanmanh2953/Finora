import type { ReactNode } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Button,
  Box,
  Typography,
  LinearProgress
} from '@mui/material';
import { X, Inbox } from 'lucide-react';

export function Modal({
  title,
  open,
  onClose,
  children,
  footer,
  maxWidth = 'sm'
}: {
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  maxWidth?: 'xs' | 'sm' | 'md' | 'lg';
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth={maxWidth}
      slotProps={{
        paper: {
          sx: {
            p: 1,
            borderRadius: '6px',
            overflow: 'hidden',
            m: { xs: 1, sm: 2 },
            width: { xs: 'calc(100% - 16px)', sm: 'auto' },
            maxHeight: { xs: 'calc(100% - 32px)', sm: 'calc(100% - 64px)' }
          }
        }
      }}
    >
      <DialogTitle
        sx={{
          m: 0,
          p: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: 18,
          fontWeight: 600
        }}
      >
        <span>{title}</span>
        <IconButton
          aria-label="Đóng"
          onClick={onClose}
          size="small"
          sx={{ color: 'text.secondary' }}
        >
          <X size={18} />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{ p: 2.5 }}>
        {children}
      </DialogContent>
      {footer && (
        <DialogActions sx={{ p: 2, gap: 1 }}>
          {footer}
        </DialogActions>
      )}
    </Dialog>
  );
}

export function Progress({
  value,
  color = 'var(--money-cashflow-accent)',
  label = 'Tiến độ'
}: {
  value: number;
  color?: string;
  label?: string;
}) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <Box sx={{ width: '100%', my: 0.5 }}>
      <LinearProgress
        aria-label={label}
        variant="determinate"
        value={clamped}
        sx={{
          height: 8,
          borderRadius: '4px',
          bgcolor: 'var(--progress-track)',
          '& .MuiLinearProgress-bar': {
            bgcolor: color,
            borderRadius: '4px'
          }
        }}
      />
    </Box>
  );
}

export function Empty({
  text = 'Chưa có dữ liệu cho lựa chọn này'
}: {
  text?: string;
}) {
  return (
    <Box
      sx={{
        py: 5,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 1.5,
        color: 'text.secondary'
      }}
    >
      <Inbox size={32} strokeWidth={1.5} />
      <Typography variant="body2" sx={{ fontWeight: 500, fontSize: 13 }}>
        {text}
      </Typography>
    </Box>
  );
}

export function PageHead({
  eyebrow,
  title,
  subtitle,
  actions
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        minWidth: 0,
        justifyContent: 'space-between',
        alignItems: { xs: 'stretch', sm: 'flex-start' },
        gap: { xs: 1.5, sm: 2 },
        mb: { xs: 1.25, sm: 1.5 }
      }}
    >
      <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
        {eyebrow && (
          <Typography
            variant="overline"
            sx={{
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: 1.2,
              color: 'primary.main',
              display: 'block',
              lineHeight: 1
            }}
          >
            {eyebrow}
          </Typography>
        )}
        <Typography
          variant="h5"
          component="h1"
          sx={{
            fontWeight: 600,
            fontSize: { xs: '1.125rem', sm: '1.5rem' },
            letterSpacing: -0.5,
            mt: 0.5,
            color: 'text.primary'
          }}
        >
          {title}
        </Typography>
        {subtitle && (
          <Typography
            variant="body2"
            sx={{ color: 'text.secondary', mt: 0.25, fontSize: { xs: 12, sm: 13 } }}
          >
            {subtitle}
          </Typography>
        )}
      </Box>
      {actions && (
        <Box className="page-head-actions" sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.75, sm: 1.5 }, flexWrap: 'wrap', minWidth: 0, maxWidth: '100%', width: { xs: '100%', sm: 'auto' } }}>
          {actions}
        </Box>
      )}
    </Box>
  );
}

export function Confirm({
  open,
  onClose,
  onConfirm,
  title = 'Xác nhận xóa',
  message
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  message: string;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            m: { xs: 1.5, sm: 2 },
            width: { xs: 'calc(100% - 24px)', sm: 'auto' },
            borderRadius: '6px'
          }
        }
      }}
    >
      <DialogTitle sx={{ fontWeight: 600, fontSize: 17 }}>{title}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ color: 'text.secondary', lineHeight: 1.6 }}>
          {message}
        </Typography>
      </DialogContent>
      <DialogActions sx={{ p: 2, gap: 1 }}>
        <Button onClick={onClose} color="inherit" variant="text">
          Hủy
        </Button>
        <Button
          onClick={() => {
            onConfirm();
            onClose();
          }}
          color="error"
          variant="contained"
        >
          Xác nhận
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export * from './ui/StatusBadge';
export * from './ui/FinoraButton';
export * from './ui/CardVariants';
