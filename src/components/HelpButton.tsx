import { Button, Tooltip, Box } from '@mui/material';
import { CircleHelp } from 'lucide-react';
import { startGuidedTour, type TourPageKey } from '../lib/guidedTour';

interface HelpButtonProps {
  pageKey: TourPageKey;
  label?: string;
}

export function HelpButton({ pageKey, label = 'Hướng dẫn' }: HelpButtonProps) {
  return (
    <Tooltip title={`Khám phá tính năng & cách sử dụng trang này`}>
      <Button
        variant="outlined"
        size="small"
        aria-label={label}
        startIcon={<CircleHelp size={17} style={{ color: 'var(--brand-primary)' }} />}
        onClick={() => startGuidedTour(pageKey)}
        sx={{
          minHeight: 44,
          minWidth: { xs: 44, sm: 64 },
          py: 0.5,
          px: { xs: 1, sm: 1.5 },
          borderRadius: '8px',
          borderColor: 'divider',
          color: 'text.secondary',
          fontWeight: 600,
          fontSize: '0.78rem',
          textTransform: 'none',
          bgcolor: 'background.paper',
          transition: 'all 0.15s ease',
          '@media (max-width: 599.98px)': {
            justifyContent: 'center',
            '& .MuiButton-startIcon': { mr: 0, ml: 0 }
          },
          '&:hover': {
            borderColor: 'var(--brand-primary)',
            color: 'var(--brand-primary)',
            bgcolor: 'action.hover'
          }
        }}
      >
        <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
          {label}
        </Box>
      </Button>
    </Tooltip>
  );
}

