import { useEffect, useId, useRef, useState } from 'react';
import { Box, IconButton, Typography, useTheme } from '@mui/material';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import ReactECharts from 'echarts-for-react';
import { money } from '../../lib/finance';
import { chartDataColor, withFinoraChartDefaults } from '../../lib/chartUtils';
import { useFullscreenModal } from '../ui/FullscreenModal';
import { AmountText } from '../common/AmountText';

type Item = { id: string; label: string; value: number; color?: string };
const COLORS = ['var(--chart-series-1)', 'var(--chart-income)', 'var(--chart-series-4)', 'var(--chart-series-5)', 'var(--chart-expense)', 'var(--chart-series-6)'];

/** Large shared pie with an anchored total and a floating, touch-friendly tooltip. */
export function InteractiveDonut({ items, totalLabel, visible = true, selectedId, onSelect, height = 280 }: {
  items: Item[]; totalLabel: string; visible?: boolean; selectedId?: string | null;
  onSelect?: (id: string | null) => void; height?: number;
}) {
  useTheme(); // Repaint canvas slices and their legend together on a theme change.
  items = items.map((item, index) => ({ ...item, color: chartDataColor(item.color || COLORS[index % COLORS.length]) }));
  const { isFullscreen, chartHeight, chartWidth } = useFullscreenModal();
  const [legendPage, setLegendPage] = useState(0);
  const horizontal = isFullscreen && chartWidth > chartHeight * 1.3;
  const pageSize = isFullscreen ? Math.max(2, Math.floor((chartHeight * (horizontal ? 1 : .45) - 52) / 48) * 2) : Math.max(1, items.length);
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.min(legendPage, pageCount - 1);
  const legendItems = items.slice(page * pageSize, (page + 1) * pageSize);
  const rootRef = useRef<HTMLDivElement>(null);
  const plotRef = useRef<HTMLDivElement>(null);
  const resetRef = useRef(() => {});
  const tooltipId = useId();
  const [plotSize, setPlotSize] = useState({ width: 320, height: 360 });
  const [hovered, setHovered] = useState<string | null>(null);
  const [localSelected, setLocalSelected] = useState<string | null>(null);
  const selected = selectedId === undefined ? localSelected : selectedId;
  const activeId = hovered ?? selected;
  const activeIndex = items.findIndex(item => item.id === activeId);
  const active = items[activeIndex];
  const total = items.reduce((sum, item) => sum + item.value, 0);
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
    const observer = new ResizeObserver(([entry]) => setPlotSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    if (plotRef.current) observer.observe(plotRef.current);
    document.addEventListener('pointerdown', resetOutside);
    return () => { observer.disconnect(); document.removeEventListener('pointerdown', resetOutside); };
  }, []);
  function select(id: string) {
    const next = selected === id ? null : id;
    setHovered(null);
    setLocalSelected(next);
    onSelect?.(next);
  }
  // Anchor to the selected slice, then flip and clamp the tooltip inside the plot.
  const before = items.slice(0, Math.max(0, activeIndex)).reduce((sum, item) => sum + item.value, 0);
  const angle = ((before + (active?.value ?? 0) / 2) / Math.max(1, total)) * Math.PI * 2 - Math.PI / 2;
  const radius = Math.min(plotSize.width, plotSize.height) * .4;
  const point = { x: plotSize.width / 2 + Math.cos(angle) * radius, y: plotSize.height / 2 + Math.sin(angle) * radius };
  const tipWidth = Math.min(220, plotSize.width - 16);
  const tipLeft = Math.max(8, Math.min(plotSize.width - tipWidth - 8, point.x + tipWidth + 12 > plotSize.width ? point.x - tipWidth - 12 : point.x + 12));
  // Keep the centre total visible even when the selected slice faces the middle.
  const tipTop = point.y < plotSize.height / 2 ? 8 : Math.max(8, plotSize.height - 116);

  return <Box ref={rootRef} className={`interactive-donut ${isFullscreen ? 'donut-fullscreen' : ''}`} sx={isFullscreen ? { height: '100%', width: '100%', minHeight: 0, display: 'grid', gridTemplateColumns: horizontal ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)', gridTemplateRows: horizontal ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) auto', gap: 1.5, alignItems: 'center' } : undefined} onKeyDown={event => { if (event.key === 'Escape') resetRef.current(); }}>
    <Box ref={plotRef} className="donut-plot" sx={{ position: 'relative', height: isFullscreen ? '100%' : { xs: Math.max(220, Math.min(height, 320)), sm: height }, minHeight: 0, minWidth: 0 }}>
      <ReactECharts role="img" onChartReady={chart => {
        chart.getZr().on('click', (event: { target?: unknown }) => { if (!event.target) resetRef.current(); });
      }} style={{ height: '100%', width: '100%' }} option={withFinoraChartDefaults({
        animation: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        animationDuration: 200,
        animationDurationUpdate: 200,
        aria: { enabled: true, description: `Biểu đồ ${totalLabel.toLocaleLowerCase()}. Chọn lát hoặc danh mục để xem giá trị và tỷ trọng.` },
        tooltip: { show: false },
        series: [{ type: 'pie', radius: ['60%', '88%'], center: ['50%', '50%'], selectedMode: 'single', selectedOffset: 10,
          selectedMap: Object.fromEntries(items.map(item => [item.id, item.id === activeId])),
          label: { show: false }, labelLine: { show: false },
          emphasis: { scale: false }, select: { itemStyle: { borderWidth: 0 } },
          data: items.map((item, index) => ({ id: item.id, name: item.id, value: item.value, itemStyle: { color: item.color || COLORS[index % COLORS.length], borderWidth: 0, opacity: active && item.id !== activeId ? .6 : 1 } }))
        }]
      })} onEvents={{
        mouseover: (event: { dataIndex: number }) => { if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) setHovered(items[event.dataIndex]?.id ?? null); },
        mouseout: () => setHovered(null), globalout: () => setHovered(null),
        click: (event: { dataIndex: number }) => { const item = items[event.dataIndex]; if (item) select(item.id); }
      }} />
      <Box className="donut-total" sx={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)', width: '44%', textAlign: 'center', pointerEvents: 'none' }}>
        <Typography sx={{ fontSize: { xs: 10, sm: 12 }, color: 'text.secondary' }}>{totalLabel}</Typography>
        <Typography sx={{ fontSize: { xs: 13, sm: 16 }, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{visible ? <AmountText text={money(total)} /> : '••••••'}</Typography>
      </Box>
      {active && <div id={tooltipId} role="tooltip" className="donut-tooltip" style={{ width: tipWidth, left: tipLeft, top: tipTop, borderInlineStartColor: active.color || COLORS[activeIndex % COLORS.length] }}>
        <span className="donut-tooltip-label" title={active.label}>{active.label}</span><strong>{visible ? <AmountText text={money(active.value)} /> : '••••••'}</strong><span className="donut-tooltip-percent">{percent(active.value)} tổng giá trị</span>
      </div>}
    </Box>
    <span className="sr-only" role="status" aria-live="polite">{active ? `${active.label}: ${visible ? money(active.value) : 'Số tiền đã ẩn'}, ${percent(active.value)}` : 'Chọn một lát biểu đồ để xem chi tiết'}</span>
    <Box sx={{ minWidth: 0 }}><Box role="group" aria-label={totalLabel} className="donut-legend">
      {legendItems.map((item, localIndex) => { const index = page * pageSize + localIndex; return <button type="button" key={item.id} aria-pressed={selected === item.id} aria-describedby={activeId === item.id ? tooltipId : undefined} onClick={() => select(item.id)} onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(item.id); }} onPointerLeave={() => setHovered(null)} onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setHovered(item.id); }} onBlur={() => setHovered(null)}>
        <span className="donut-key" style={{ backgroundColor: item.color || COLORS[index % COLORS.length] }} /><span>{item.label}</span><span className="donut-legend-value">{percent(item.value)}</span>{selected === item.id && <Check size={14} aria-hidden="true" />}
      </button>; })}
    </Box>
    {pageCount > 1 && <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 1 }}>
      <IconButton aria-label="Chú giải trang trước" disabled={page === 0} onClick={() => setLegendPage(page - 1)} sx={{ width: 44, height: 44 }}><ChevronLeft size={18} /></IconButton>
      <Typography variant="caption" role="status">Chú giải {page + 1}/{pageCount}</Typography>
      <IconButton aria-label="Chú giải trang sau" disabled={page === pageCount - 1} onClick={() => setLegendPage(page + 1)} sx={{ width: 44, height: 44 }}><ChevronRight size={18} /></IconButton>
    </Box>}</Box>
    {!items.length && <Typography sx={{ textAlign: 'center', fontSize: 12, color: 'text.secondary' }}>Chưa có dữ liệu trong kỳ này</Typography>}
  </Box>;
}
