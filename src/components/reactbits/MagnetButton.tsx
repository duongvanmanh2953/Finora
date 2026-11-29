import React, { useRef, useState } from 'react';
import { Button, ButtonProps } from '@mui/material';

interface MagnetButtonProps extends ButtonProps {
  magnetDistance?: number;
}

export function MagnetButton({
  children,
  magnetDistance = 0.25,
  sx,
  ...rest
}: MagnetButtonProps) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!btnRef.current) return;
    const { left, top, width, height } = btnRef.current.getBoundingClientRect();
    const centerX = left + width / 2;
    const centerY = top + height / 2;
    const deltaX = (e.clientX - centerX) * magnetDistance;
    const deltaY = (e.clientY - centerY) * magnetDistance;
    setOffset({ x: deltaX, y: deltaY });
  };

  const handleMouseLeave = () => {
    setOffset({ x: 0, y: 0 });
  };

  return (
    <Button
      ref={btnRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      sx={{
        transform: `translate(${offset.x}px, ${offset.y}px)`,
        transition: offset.x === 0 && offset.y === 0 ? 'transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1)' : 'transform 0.08s ease-out',
        ...sx
      }}
      {...rest}
    >
      {children}
    </Button>
  );
}
