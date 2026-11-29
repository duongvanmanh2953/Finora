import { Typography, TypographyProps } from '@mui/material';

interface ShinyTextProps extends TypographyProps {
  text: string;
  disabled?: boolean;
  speed?: number; // seconds
  color?: string;
  shineColor?: string;
}

export function ShinyText({
  text,
  disabled = false,
  speed = 4,
  color = '#E2E8F0',
  shineColor = '#FFFFFF',
  sx,
  ...rest
}: ShinyTextProps) {
  if (disabled) {
    return <Typography sx={{ color, ...sx }} {...rest}>{text}</Typography>;
  }

  return (
    <Typography
      component="span"
      sx={{
        display: 'inline-block',
        color,
        background: `linear-gradient(120deg, ${color} 0%, ${color} 40%, ${shineColor} 50%, ${color} 60%, ${color} 100%)`,
        backgroundSize: '200% 100%',
        WebkitBackgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        animation: `shineText ${speed}s infinite linear`,
        '@keyframes shineText': {
          '0%': { backgroundPosition: '100% 0' },
          '100%': { backgroundPosition: '-100% 0' }
        },
        ...sx
      }}
      {...rest}
    >
      {text}
    </Typography>
  );
}
