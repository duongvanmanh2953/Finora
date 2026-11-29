import React, { useRef, useState } from 'react';
import { Box, BoxProps } from '@mui/material';

interface SpotlightCardProps extends BoxProps {
  children: React.ReactNode;
  spotlightColor?: string;
  borderColor?: string;
  className?: string;
}

export function SpotlightCard({
  children,
  spotlightColor = 'rgba(124, 58, 237, 0.22)',
  borderColor = 'rgba(255, 255, 255, 0.1)',
  sx,
  ...rest
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setPosition({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    });
  };

  return (
    <Box
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      sx={{
        position: 'relative',
        borderRadius: '20px',
        overflow: 'hidden',
        border: `1px solid ${borderColor}`,
        bgcolor: 'rgba(12, 20, 16, 0.85)',
        backdropFilter: 'blur(16px)',
        transition: 'border-color 0.3s ease, box-shadow 0.3s ease',
        '&::before': {
          content: '""',
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          borderRadius: 'inherit',
          pointerEvents: 'none',
          opacity: isHovered ? 1 : 0,
          transition: 'opacity 0.4s ease',
          background: `radial-gradient(450px circle at ${position.x}px ${position.y}px, ${spotlightColor}, transparent 70%)`,
          zIndex: 0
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
