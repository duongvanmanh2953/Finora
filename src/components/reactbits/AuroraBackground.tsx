import React from 'react';
import { Box, BoxProps } from '@mui/material';

interface AuroraBackgroundProps extends BoxProps {
  children?: React.ReactNode;
}

export function AuroraBackground({ children, sx, ...rest }: AuroraBackgroundProps) {
  return (
    <Box
      sx={{
        position: 'relative',
        overflow: 'hidden',
        '&::before': {
          content: '""',
          position: 'absolute',
          top: '-50%',
          left: '-50%',
          right: '-50%',
          bottom: '-50%',
          width: '200%',
          height: '200%',
          background: `
            radial-gradient(ellipse 45% 35% at 20% 30%, rgba(124, 58, 237, 0.18) 0%, transparent 60%),
            radial-gradient(ellipse 40% 35% at 80% 25%, rgba(16, 185, 129, 0.15) 0%, transparent 60%),
            radial-gradient(ellipse 35% 30% at 50% 75%, rgba(223, 186, 115, 0.12) 0%, transparent 55%),
            radial-gradient(ellipse 30% 25% at 70% 80%, rgba(6, 182, 212, 0.14) 0%, transparent 50%)
          `,
          filter: 'blur(70px)',
          animation: 'auroraMesh 18s ease-in-out infinite alternate',
          pointerEvents: 'none',
          zIndex: 0
        },
        '@keyframes auroraMesh': {
          '0%': { transform: 'rotate(0deg) scale(1)' },
          '50%': { transform: 'rotate(3deg) scale(1.05) translate(2%, 2%)' },
          '100%': { transform: 'rotate(-2deg) scale(0.98) translate(-2%, -1%)' }
        },
        ...sx
      }}
      {...rest}
    >
      <Box sx={{ position: 'relative', zIndex: 1, width: '100%', height: '100%' }}>
        {children}
      </Box>
    </Box>
  );
}
