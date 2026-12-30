import type { EChartsOption } from 'echarts';

export const FINORA_CHART_FONT = '"Plus Jakarta Sans", sans-serif';

/** Read live CSS tokens so ECharts responds immediately to theme changes. */
export function chartToken(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
    || getComputedStyle(document.body).getPropertyValue(name).trim()
    || fallback;
}

/** Keep category identity while lifting dark swatches above a dark chart surface. */
export function chartDataColor(color: string): string {
  const resolved = color.startsWith('var(')
    ? chartToken(color.slice(4, -1), '#438FD1') : color;
  if (typeof document === 'undefined' || !document.documentElement.classList.contains('dark')) return resolved;
  const match = resolved.match(/^#([\da-f]{6})$/i);
  if (!match) return resolved;
  const channels = [0, 2, 4].map(offset => parseInt(match[1].slice(offset, offset + 2), 16));
  const luminance = (rgb: number[]) => rgb.reduce((sum, channel, index) => {
    const value = channel / 255;
    return sum + (value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4) * [.2126, .7152, .0722][index];
  }, 0);
  let lifted = channels;
  for (let step = 1; luminance(lifted) < .3 && step <= 10; step++) {
    lifted = channels.map(channel => Math.round(channel + (255 - channel) * step / 10));
  }
  return `#${lifted.map(channel => channel.toString(16).padStart(2, '0')).join('')}`;
}

/** Common canvas typography and interaction defaults for ECharts. */
export function withFinoraChartDefaults<T extends EChartsOption>(option: T): T {
  const text = chartToken('--text-primary', '#26332F');
  const surface = chartToken('--bg-surface', '#FFFFFF');
  const border = chartToken('--border-subtle', '#D8DFDC');
  const axisText = chartToken('--chart-axis', '#737B78');
  const normalized = { ...option } as EChartsOption;
  normalized.textStyle = { fontFamily: FINORA_CHART_FONT, color: text, fontSize: 11, fontWeight: 400, ...option.textStyle };
  if (!Array.isArray(option.grid)) normalized.grid = { containLabel: true, left: 12, right: 16, top: 24, bottom: 20, ...option.grid };
  if (!Array.isArray(option.tooltip)) {
    const tooltip = option.tooltip || {};
    normalized.tooltip = {
    confine: true,
    backgroundColor: surface,
    borderColor: border,
    borderWidth: 1,
    padding: [9, 11],
    extraCssText: 'border-radius:10px;box-shadow:0 8px 24px rgba(20,24,22,.14);max-width:min(320px,calc(100vw - 24px));white-space:normal;',
      ...tooltip,
      textStyle: { fontFamily: FINORA_CHART_FONT, color: text, fontSize: 12, fontWeight: 400, ...tooltip.textStyle },
    };
  }
  if (option.xAxis) {
    const axes = Array.isArray(option.xAxis) ? option.xAxis : [option.xAxis];
    normalized.xAxis = axes.map(axis => ({ ...axis, axisLabel: { color: axisText, ...axis.axisLabel } } as typeof axis));
  }
  if (option.yAxis) {
    const axes = Array.isArray(option.yAxis) ? option.yAxis : [option.yAxis];
    normalized.yAxis = axes.map(axis => ({ ...axis, axisLabel: { color: axisText, ...axis.axisLabel } } as typeof axis));
  }
  // Keep more of the phone viewport for the plotted data.
  if (typeof window !== 'undefined' && window.matchMedia('(max-width: 599.98px)').matches) {
    normalized.textStyle = { ...normalized.textStyle, fontSize: 10 };
    if (option.xAxis) {
      const axes = Array.isArray(normalized.xAxis) ? normalized.xAxis : [normalized.xAxis!];
      normalized.xAxis = axes.map(axis => ({ ...axis, axisLabel: { ...axis.axisLabel, fontSize: 9 } } as typeof axis));
    }
    if (option.yAxis) {
      const axes = Array.isArray(normalized.yAxis) ? normalized.yAxis : [normalized.yAxis!];
      normalized.yAxis = axes.map(axis => ({ ...axis, axisLabel: { ...axis.axisLabel, fontSize: 9 } } as typeof axis));
    }
    if (option.legend) {
      const legends = Array.isArray(option.legend) ? option.legend : [option.legend];
      normalized.legend = legends.map(legend => ({ ...legend, textStyle: { ...legend.textStyle, fontSize: 10 } }));
    }
  }
  // Canvas cannot resolve CSS custom properties. Resolve nested axis, series,
  // and legend colours before passing options to either ECharts renderer.
  const resolve = (value: unknown): unknown => {
    if (typeof value === 'string' && value.startsWith('var(')) {
      const match = value.match(/^var\((--[\w-]+)(?:,\s*(.+))?\)$/);
      return match ? chartToken(match[1], match[2] || text) : value;
    }
    if (Array.isArray(value)) return value.map(resolve);
    if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
      return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, resolve(entry)]));
    }
    return value;
  };
  if (option.legend) {
    const legends = Array.isArray(normalized.legend) ? normalized.legend : [normalized.legend!];
    normalized.legend = legends.map(legend => ({
      type: 'scroll', pageTextStyle: { color: text }, pageIconColor: text,
      ...legend, textStyle: { ...legend.textStyle, color: text, fontSize: Math.max(11, Number(legend.textStyle?.fontSize) || 12) }
    }));
  }
  if (option.series) {
    const series = Array.isArray(option.series) ? option.series : [option.series];
    normalized.series = series.map(series => {
      // A line's legend marker and tooltip must match the plotted line.
      if (series.type === 'line' && series.lineStyle?.color && !series.itemStyle?.color) {
        return { ...series, itemStyle: { ...series.itemStyle, color: series.lineStyle.color } };
      }
      return series;
    });
  }
  return resolve(normalized) as T;
}

/** Build a chart tooltip row with its series color applied to both label and value. */
export function coloredChartTooltipRow(marker: string, label: string, value: string, color: string) {
  const safeColor = /^#[\da-f]{3,8}$/i.test(color) || /^rgba?\([\d\s.,%]+\)$/i.test(color)
    ? color
    : 'currentColor';
  return `${marker}<span style="color:${safeColor};font-weight:500">${label}</span>: <span style="color:${safeColor};font-weight:600;font-variant-numeric:tabular-nums">${value}</span>`;
}
