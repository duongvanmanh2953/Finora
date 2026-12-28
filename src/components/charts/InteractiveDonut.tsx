import { useEffect, useRef, useState } from 'react';
import { Box, Button, Typography, useMediaQuery } from '@mui/material';
import ReactECharts from 'echarts-for-react';
import { money } from '../../lib/finance';
import { withFinoraChartDefaults } from '../../lib/chartUtils';

type Item = { id: string; label: string; value: number; color?: string };
const COLORS = ['#355E52', '#4F8A78', '#D89B45', '#6D83A8', '#B96F64', '#8B78A8'];

/** The total stays anchored; details and selection live outside the ring. */
export function InteractiveDonut({ items, totalLabel, visible = true, selectedId, onSelect, height = 280 }: {
  items: Item[]; totalLabel: string; visible?: boolean; selectedId?: string | null;
  onSelect?: (id: string | null) => void; height?: number;
}) {
  const mobile = useMediaQuery('(max-width: 599.98px)');
  const rootRef = useRef<HTMLDivElement>(null);
  const resetRef = useRef(() => {});
  const [showAll, setShowAll] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [localSelected, setLocalSelected] = useState<string | null>(null);
  const selected = selectedId === undefined ? localSelected : selectedId;
  const activeId = hovered ?? selected;
  const activeIndex = items.findIndex(item => item.id === activeId);
  const active = items[activeIndex];
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const format = (value: number) => visible ? money(value) : '••••••';
  const percent = (value: number) => visible ? `${(value / Math.max(1, total) * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%` : '••%';
  resetRef.current = () => {
    setHovered(null);
    setLocalSelected(null);
    if (selected !== null) onSelect?.(null);
  };
  useEffect(() => {
    const resetOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) resetRef.current();
    };
    document.addEventListener('pointerdown', resetOutside);
    return () => document.removeEventListener('pointerdown', resetOutside);
  }, []);
  function select(id: string) {
    const next = selected === id ? null : id;
    setHovered(null);
    setLocalSelected(next);
    onSelect?.(next);
  }
  return <Box ref={rootRef} className="interactive-donut" onKeyDown={event => { if (event.key === 'Escape') resetRef.current(); }}>
    <Box className="donut-plot" sx={{ position: 'relative', height: { xs: 'clamp(280px, 82vw, 360px)', sm: height } }}>
      <ReactECharts role="img" onChartReady={chart => {
        chart.getZr().on('click', (event: { target?: unknown }) => {
          if (!event.target) resetRef.current();
        });
      }} style={{ height: '100%', width: '100%' }} option={withFinoraChartDefaults({
        animation: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        animationDuration: 200,
        animationDurationUpdate: 200,
        aria: { enabled: true, description: `Biểu đồ ${totalLabel.toLocaleLowerCase()}. Chọn phần biểu đồ hoặc danh mục bên dưới để đọc chi tiết.` },
        tooltip: { show: false },
        series: [{ type: 'pie', radius: mobile ? ['62%', '88%'] : ['59%', '80%'], center: ['50%', '50%'], selectedMode: 'single', selectedOffset: 10,
          selectedMap: Object.fromEntries(items.map(item => [item.id, item.id === activeId])),
          label: { show: false }, labelLine: { show: false },
          emphasis: { scale: false }, select: { itemStyle: { borderWidth: 0 } },
          data: items.map((item, index) => ({ id: item.id, name: item.id, value: item.value, selected: item.id === activeId, itemStyle: { color: item.color || COLORS[index % COLORS.length], borderWidth: 0, opacity: active && item.id !== activeId ? .55 : 1 } }))
        }]
      })} onEvents={{
        mouseover: (event: { dataIndex: number }) => { if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) setHovered(items[event.dataIndex]?.id ?? null); },
        mouseout: () => setHovered(null),
        globalout: () => setHovered(null),
        click: (event: { dataIndex: number }) => { const item = items[event.dataIndex]; if (item) select(item.id); }
      }} />
      <Box className="donut-total" sx={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)', width: '44%', textAlign: 'center', pointerEvents: 'none' }}>
        <Typography sx={{ fontSize: { xs: 10, sm: 12 }, color: 'text.secondary', overflowWrap: 'anywhere' }}>{totalLabel}</Typography>
        <Typography sx={{ fontSize: { xs: 13, sm: 'clamp(13px, 3.8vw, 18px)' }, fontWeight: 700, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}>{format(total)}</Typography>
      </Box>
    </Box>
    <Box role="status" aria-live="polite" className="donut-detail" sx={{ minHeight: 64, px: 1.5, py: 1, borderInlineStart: '3px solid', borderColor: active ? active.color || COLORS[activeIndex % COLORS.length] : 'divider', bgcolor: 'action.hover', borderRadius: 1.5, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: .25 }}>
      {active ? <><Typography sx={{ fontSize: { xs: 12, sm: 14 }, fontWeight: 600, overflowWrap: 'anywhere' }}>{active.label}</Typography><Typography sx={{ fontSize: { xs: 12, sm: 14 }, fontVariantNumeric: 'tabular-nums', color: 'text.secondary' }}>{format(active.value)} · {percent(active.value)}</Typography></> : <Typography sx={{ fontSize: { xs: 11, sm: 13 }, color: 'text.secondary' }}>{items.length ? 'Chạm vào một phần hoặc danh mục để xem chi tiết' : 'Chưa có dữ liệu trong kỳ này'}</Typography>}
    </Box>
    <Box role="group" aria-label={totalLabel} sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', mt: 1 }}>
      {(showAll ? items : items.slice(0, 5)).map((item, index) => <Box component="button" type="button" key={item.id} aria-pressed={selected === item.id} onClick={() => select(item.id)} onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(item.id); }} onPointerLeave={() => setHovered(null)} onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setHovered(item.id); }} onBlur={() => setHovered(null)} sx={{ font: 'inherit', fontSize: { xs: 12, sm: 14 }, textAlign: 'start', color: 'text.primary', bgcolor: selected === item.id ? 'action.selected' : 'transparent', border: 0, borderRadius: 1.5, px: 1, py: 1, minHeight: 48, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 1, '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 } }}>
        <Box component="span" sx={{ width: 10, height: 10, flexShrink: 0, borderRadius: '50%', bgcolor: item.color || COLORS[index % COLORS.length] }} />
        <Box component="span" sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{item.label}</Box>
        <Box component="span" sx={{ fontSize: { xs: 11, sm: 13 }, color: 'text.secondary', fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>{percent(item.value)}</Box>
      </Box>)}
    </Box>
    {items.length > 5 && <Button onClick={() => setShowAll(value => !value)} aria-expanded={showAll} sx={{ minHeight: 44, width: '100%', mt: .5, fontSize: { xs: 12, sm: 14 } }}>{showAll ? 'Thu gọn danh mục' : `Xem tất cả ${items.length} danh mục`}</Button>}
  </Box>;
}
