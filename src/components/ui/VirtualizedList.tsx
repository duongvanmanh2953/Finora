import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Box } from '@mui/material';

interface VirtualizedListProps<T> {
  items: T[];
  getKey: (item: T, index: number) => string;
  renderItem: (item: T, index: number) => ReactNode;
  estimateHeight?: number;
  overscan?: number;
  className?: string;
}

/** Windowed list that keeps the complete collection local/offline and mounts only visible rows. */
export function VirtualizedList<T>({ items, getKey, renderItem, estimateHeight = 88, overscan = 5, className }: VirtualizedListProps<T>) {
  const root = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState({ top: 0, height: typeof window === 'undefined' ? 800 : window.innerHeight, scrollY: typeof window === 'undefined' ? 0 : window.scrollY });
  const [measuredHeights, setMeasuredHeights] = useState<Record<string, number>>({});
  const heights = useMemo(() => items.map((item, index) => measuredHeights[getKey(item, index)] || estimateHeight), [items, measuredHeights, getKey, estimateHeight]);
  const offsets = useMemo(() => { const result = [0]; for (const height of heights) result.push(result[result.length - 1] + height); return result; }, [heights]);

  useEffect(() => {
    const update = () => setViewport({ top: (root.current?.getBoundingClientRect().top || 0) + window.scrollY, height: window.innerHeight, scrollY: window.scrollY });
    update(); window.addEventListener('scroll', update, { passive: true }); window.addEventListener('resize', update);
    return () => { window.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, [items.length]);

  const relativeTop = Math.max(0, viewport.scrollY - viewport.top);
  let start = 0;
  while (start < items.length - 1 && offsets[start + 1] < relativeTop) start++;
  start = Math.max(0, start - overscan);
  let end = start;
  const visibleBottom = relativeTop + viewport.height;
  while (end < items.length && offsets[end] < visibleBottom) end++;
  end = Math.min(items.length, end + overscan);
  const visibleRows = items.slice(start, end);

  useEffect(() => {
    const element = root.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(entries => {
      const changes: Record<string, number> = {};
      for (const entry of entries) {
        const row = entry.target as HTMLElement;
        const key = row.dataset.virtualKey;
        const height = entry.borderBoxSize?.[0]?.blockSize || row.getBoundingClientRect().height;
        if (key && height > 0 && Math.abs((measuredHeights[key] || estimateHeight) - height) > 1) changes[key] = height;
      }
      if (Object.keys(changes).length) setMeasuredHeights(current => ({ ...current, ...changes }));
    });
    element.querySelectorAll<HTMLElement>('[data-virtual-key]').forEach(row => observer.observe(row));
    return () => observer.disconnect();
  }, [start, end, items.length, estimateHeight, measuredHeights]);

  return <Box ref={root} className={className} role="list" sx={{ width: '100%' }}>
    <Box aria-hidden="true" sx={{ height: offsets[start] || 0 }} />
    {visibleRows.map((item, offset) => { const index = start + offset; const key = getKey(item, index); return <Box key={key} data-virtual-key={key} role="listitem" className="finance-list-item">{renderItem(item, index)}</Box>; })}
    <Box aria-hidden="true" sx={{ height: Math.max(0, offsets[items.length] - offsets[end]) }} />
  </Box>;
}
