import { useState, useRef, useEffect, useCallback, type ReactNode } from 'react';
import { Box, IconButton, Tooltip, type SxProps, type Theme } from '@mui/material';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface HorizontalScrollBoxProps {
  children: ReactNode;
  scrollStep?: number;
  sx?: SxProps<Theme>;
  contentSx?: SxProps<Theme>;
  gap?: number | string;
  buttonSize?: number;
  autoHideControls?: boolean;
  ariaLabel?: string;
}

export function HorizontalScrollBox({
  children,
  scrollStep = 240,
  sx,
  contentSx,
  gap = 1,
  buttonSize = 28,
  autoHideControls = true,
  ariaLabel = 'Nội dung cuộn ngang'
}: HorizontalScrollBoxProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [hasOverflow, setHasOverflow] = useState(false);

  const checkScrollState = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;

    const { scrollLeft, scrollWidth, clientWidth } = el;
    const isOverflowing = scrollWidth > clientWidth + 4;
    setHasOverflow(isOverflowing);

    setCanScrollLeft(scrollLeft > 4);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 4);
  }, []);

  const scrollActiveIntoView = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;

    // Detect active / selected child element
    const activeEl = el.querySelector<HTMLElement>(
      '.Mui-selected, [aria-selected="true"], .active, button.MuiButton-contained, [data-active="true"]'
    );
    if (!activeEl) return;

    const containerRect = el.getBoundingClientRect();
    const activeRect = activeEl.getBoundingClientRect();

    if (activeRect.left < containerRect.left + 4) {
      el.scrollBy({ left: activeRect.left - containerRect.left - 12, behavior: 'smooth' });
    } else if (activeRect.right > containerRect.right - 4) {
      el.scrollBy({ left: activeRect.right - containerRect.right + 12, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    checkScrollState();
    const timer = setTimeout(scrollActiveIntoView, 60);
    const el = containerRef.current;
    if (!el) return;

    // Listen to resize on container
    const resizeObserver = new ResizeObserver(() => {
      checkScrollState();
    });
    resizeObserver.observe(el);

    window.addEventListener('resize', checkScrollState);
    return () => {
      clearTimeout(timer);
      resizeObserver.disconnect();
      window.removeEventListener('resize', checkScrollState);
    };
  }, [checkScrollState, scrollActiveIntoView, children]);

  const handleScroll = (direction: 'left' | 'right') => {
    const el = containerRef.current;
    if (!el) return;

    const delta = direction === 'left' ? -scrollStep : scrollStep;
    el.scrollBy({ left: delta, behavior: 'smooth' });
    setTimeout(checkScrollState, 300);
  };

  const showControls = !autoHideControls || hasOverflow;

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        position: 'relative',
        width: '100%',
        maxWidth: '100%',
        minWidth: 0,
        ...sx
      }}
    >
      {/* Prev Navigation Button */}
      {showControls && canScrollLeft && (
        <Tooltip title="Cuộn về trước">
          <Box component="span" sx={{ display: 'inline-flex' }}>
            <IconButton
              size="small"
              onClick={() => handleScroll('left')}
              aria-label="Cuộn về trước"
              sx={{
                flexShrink: 0,
                width: { xs: 24, sm: buttonSize },
                height: { xs: 24, sm: buttonSize },
                minWidth: { xs: 24, sm: buttonSize },
                p: 0,
                mr: 0.5,
                borderRadius: '6px',
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: 'background.paper',
                color: 'text.primary',
                boxShadow: theme =>
                  theme.palette.mode === 'dark'
                    ? '0 2px 6px rgba(0, 0, 0, 0.4)'
                    : '0 1px 4px rgba(0, 0, 0, 0.08)',
                transition: 'all 0.15s ease',
                '&:hover': {
                  bgcolor: 'action.hover',
                  borderColor: 'primary.main',
                  transform: 'scale(1.06)'
                },
                '&:active': {
                  transform: 'scale(0.95)'
                }
              }}
            >
              <ChevronLeft size={buttonSize > 26 ? 16 : 14} />
            </IconButton>
          </Box>
        </Tooltip>
      )}

      {/* Main Scrollable Viewport */}
      <Box
        ref={containerRef}
        role="region"
        aria-label={ariaLabel}
        tabIndex={0}
        onScroll={checkScrollState}
        className="no-scrollbar"
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: gap,
          flex: 1,
          minWidth: 0,
          overflowX: 'auto',
          overflowY: 'hidden',
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
          '&::-webkit-scrollbar': { display: 'none', width: 0, height: 0 },
          WebkitOverflowScrolling: 'touch',
          scrollBehavior: 'smooth',
          scrollPaddingInline: 12,
          '&:focus-visible': {
            outline: 'none',
            outlineOffset: 0,
            borderRadius: 8
          },
          py: 0.25,
          ...contentSx
        }}
      >
        {children}
      </Box>

      {/* Next Navigation Button */}
      {showControls && canScrollRight && (
        <Tooltip title="Cuộn tiếp theo">
          <Box component="span" sx={{ display: 'inline-flex' }}>
            <IconButton
              size="small"
              onClick={() => handleScroll('right')}
              aria-label="Cuộn tiếp theo"
              sx={{
                flexShrink: 0,
                width: { xs: 24, sm: buttonSize },
                height: { xs: 24, sm: buttonSize },
                minWidth: { xs: 24, sm: buttonSize },
                p: 0,
                ml: 0.5,
                borderRadius: '6px',
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: 'background.paper',
                color: 'text.primary',
                boxShadow: theme =>
                  theme.palette.mode === 'dark'
                    ? '0 2px 6px rgba(0, 0, 0, 0.4)'
                    : '0 1px 4px rgba(0, 0, 0, 0.08)',
                transition: 'all 0.15s ease',
                '&:hover': {
                  bgcolor: 'action.hover',
                  borderColor: 'primary.main',
                  transform: 'scale(1.06)'
                },
                '&:active': {
                  transform: 'scale(0.95)'
                }
              }}
            >
              <ChevronRight size={buttonSize > 26 ? 16 : 14} />
            </IconButton>
          </Box>
        </Tooltip>
      )}
    </Box>
  );
}
