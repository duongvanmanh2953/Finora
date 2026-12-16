import type { ReactNode } from 'react';
import { Box } from '@mui/material';
import type { SxProps, Theme } from '@mui/material/styles';

interface ModalFormGridProps {
  children: ReactNode;
  className?: string;
  sx?: SxProps<Theme>;
}

/** Shared responsive field layout for forms inside dialogs. */
export function ModalFormGrid({ children, className, sx }: ModalFormGridProps) {
  return (
    <Box
      className={className}
      sx={[{
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
        columnGap: 2,
        rowGap: 1.5,
        alignItems: 'start',
        '& > [data-modal-form-field]': { minWidth: 0, minHeight: 76 },
        '& > [data-modal-form-wide]': { minWidth: 0, gridColumn: { xs: '1', sm: '1 / -1' } },
        '& .MuiFormControl-root, & .MuiAutocomplete-root': { width: '100%', minWidth: 0 },
        '& .MuiAutocomplete-root .MuiFormControl-root': { width: '100%' },
        '& .MuiInputBase-root': { minHeight: 56, boxSizing: 'border-box' },
        '& .MuiFormHelperText-root': { minHeight: 18, lineHeight: '18px', mt: 0.5 },
      }, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}
    >
      {children}
    </Box>
  );
}

export function ModalFormField({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return <Box data-modal-form-field={wide ? undefined : ''} data-modal-form-wide={wide ? '' : undefined}>{children}</Box>;
}
