import { useEffect, useRef, useState } from 'react';
import { Box, Typography } from '@mui/material';
import ReactECharts from 'echarts-for-react';
import { money } from '../../lib/finance';
import { withFinoraChartDefaults } from '../../lib/chartUtils';

type Item = { id: string; label: string; value: number; color?: string };
const COLORS = ['#355E52', '#4F8A78', '#D89B45', '#6D83A8', '#B96F64', '#8B78A8'];

/** A shared donut with persistent selection, hover feedback and an accessible legend. */
export function InteractiveDonut({ items, totalLabel, visible = true, selectedId, onSelect, height = 280 }: {
  items: Item[]; totalLabel: string; visible?: boolean; selectedId?: string | null;
  onSelect?: (id: string | null) => void; height?: number;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const resetRef = useRef(() => {});
  const [hovered, setHovered] = useState<string | null>(null);
  const [localSelected, setLocalSelected] = useState<string | null>(null);
  const selected = selectedId === undefined ? localSelected : selectedId;
  const activeId = hovered || selected;
  const active = items.find(item => item.id === activeId);
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const format = (value: number) => visible ? money(value) : '••••••';
  resetRef.current = () => {
    setHovered(null);
    setLocalSelected(null);
    onSelect?.(null);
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
    setLocalSelected(next);
    onSelect?.(next);
  }
  return <Box ref={rootRef} onKeyDown={event => { if (event.key === 'Escape') resetRef.current(); }}>
    <Box sx={{ position: 'relative', height }}>
      <ReactECharts onChartReady={chart => {
        chart.getZr().on('click', (event: { target?: unknown }) => {
          if (!event.target) resetRef.current();
        });
      }} style={{ height: '100%', width: '100%' }} option={withFinoraChartDefaults({
        animation: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        animationDurationUpdate: 180,
        tooltip: { show: false },
        series: [{ type: 'pie', radius: ['55%', '80%'], center: ['50%', '50%'], selectedMode: 'single', selectedOffset: 7,
          label: { show: false }, labelLine: { show: false },
          emphasis: { scale: false }, select: { itemStyle: { borderWidth: 0 } },
          data: items.map((item, index) => ({ id: item.id, name: item.label, value: item.value, selected: item.id === activeId, itemStyle: { color: item.color || COLORS[index % COLORS.length], borderWidth: 0 } }))
        }]
      })} onEvents={{
        mouseover: (event: { dataIndex: number }) => setHovered(items[event.dataIndex]?.id ?? null),
        mouseout: () => setHovered(null),
        globalout: () => setHovered(null),
        click: (event: { dataIndex: number }) => { const item = items[event.dataIndex]; if (item) select(item.id); }
      }} />
      <Box role="status" sx={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)', width: '43%', textAlign: 'center', pointerEvents: 'none' }}>
        <Typography sx={{ fontSize: 11, color: 'text.secondary', overflowWrap: 'anywhere' }}>{active?.label || totalLabel}</Typography>
        <Typography sx={{ fontSize: 13, fontWeight: 700 }}>{format(active?.value ?? total)}</Typography>
        {active && <Typography variant="caption">{(active.value / Math.max(1, total) * 100).toFixed(1)}%</Typography>}
      </Box>
    </Box>
    <Box role="group" aria-label={totalLabel} sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 1, mt: 2, mb: 2 }}>
      {items.map((item, index) => <Box component="button" type="button" key={item.id} aria-pressed={selected === item.id} onClick={() => select(item.id)} onMouseEnter={() => setHovered(item.id)} onMouseLeave={() => setHovered(null)} onFocus={() => setHovered(item.id)} onBlur={() => setHovered(null)} sx={{ font: 'inherit', fontSize: 12, color: 'text.primary', bgcolor: selected === item.id ? 'action.selected' : 'transparent', border: 0, borderRadius: 1, px: 1, py: .5, minHeight: 32, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: .75, '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 } }}>
        <Box component="span" sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: item.color || COLORS[index % COLORS.length] }} />{item.label}
      </Box>)}
    </Box>
  </Box>;
}
