import type { ReactNode } from 'react';
import { Box, Typography, useTheme } from '@mui/material';
import { FINORA_TOKENS, resolveFinoraStatus, type SemanticStatusType } from '../../theme/designTokens';

export type StatusBadgeVariant = 'filled' | 'soft' | 'outline' | 'dot';

export interface StatusBadgeProps {
  label: string;
  status?: SemanticStatusType | string;
  variant?: StatusBadgeVariant;
  icon?: ReactNode;
  size?: 'small' | 'medium';
  className?: string;
}

export function StatusBadge({
  label,
  status = 'neutral',
  variant = 'soft',
  icon,
  size = 'small',
  className
}: StatusBadgeProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  // Automatically map string domain status if needed
  const semanticType: SemanticStatusType =
    status === 'success' || status === 'warning' || status === 'danger' || status === 'info' || status === 'neutral'
      ? status
      : resolveFinoraStatus(status);

  const token = FINORA_TOKENS.semantic[semanticType][isDark ? 'dark' : 'light'];

  const isSmall = size === 'small';
  const py = isSmall ? '3px' : '4px';
  const px = isSmall ? '8px' : '10px';
  const fontSize = isSmall ? '0.72rem' : '0.8rem';
  const dotSize = isSmall ? 6 : 7;

  let bg = token.bg;
  let text = token.text;
  let border = token.border;

  if (variant === 'filled') {
    bg = semanticType === 'success' ? (isDark ? '#166B4D' : '#168044')
      : semanticType === 'warning' ? (isDark ? '#80540A' : '#855900')
      : semanticType === 'danger' ? (isDark ? '#8F3038' : '#A32435')
      : semanticType === 'info' ? (isDark ? '#31566D' : '#355E78')
      : (isDark ? '#475569' : '#64748B');
    text = '#FFFFFF';
    border = 'transparent';
  } else if (variant === 'outline') {
    bg = 'transparent';
    text = token.text;
  } else if (variant === 'dot') {
    bg = 'transparent';
    border = 'transparent';
    text = isDark ? '#E2E8F0' : '#1E293B';
  }

  return (
    <Box
      component="span"
      className={className}
      data-status={semanticType}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        px,
        py,
        borderRadius: `${FINORA_TOKENS.radius.badge}px`,
        bgcolor: bg,
        color: text,
        border: border !== 'transparent' ? `1px solid ${border}` : variant === 'outline' ? `1px solid ${token.border}` : 'none',
        fontWeight: 500,
        fontSize,
        lineHeight: 1.2,
        letterSpacing: '0.005em',
        maxWidth: '100%',
        userSelect: 'none',
        transition: 'background-color 120ms ease, border-color 120ms ease'
      }}
    >
      {(variant === 'dot' || ((variant === 'soft' || variant === 'outline') && !icon)) && (
        <Box
          component="span"
          sx={{
            width: dotSize,
            height: dotSize,
            borderRadius: '50%',
            bgcolor: token.text,
            flexShrink: 0
          }}
        />
      )}
      {icon && (
        <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', fontSize: '1.1em' }}>
          {icon}
        </Box>
      )}
      <Typography
        component="span"
        sx={{
          fontSize: 'inherit',
          fontWeight: 'inherit',
          color: 'inherit',
          lineHeight: 'inherit',
          overflowWrap: 'anywhere'
        }}
      >
        {label}
      </Typography>
    </Box>
  );
}

