import type { EChartsOption } from 'echarts';

export const FINORA_CHART_FONT = '"Plus Jakarta Sans", sans-serif';

/** Read live CSS tokens so ECharts responds immediately to theme changes. */
export function chartToken(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
    || getComputedStyle(document.body).getPropertyValue(name).trim()
    || fallback;
}

/** Common canvas typography and interaction defaults for ECharts. */
export function withFinoraChartDefaults<T extends EChartsOption>(option: T): T {
  const text = chartToken('--text-primary', '#26332F');
  const surface = chartToken('--bg-surface', '#FFFFFF');
  const border = chartToken('--border-subtle', '#D8DFDC');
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
  return normalized as T;
}

/** Build a chart tooltip row with its series color applied to both label and value. */
export function coloredChartTooltipRow(marker: string, label: string, value: string, color: string) {
  const safeColor = /^#[\da-f]{3,8}$/i.test(color) || /^rgba?\([\d\s.,%]+\)$/i.test(color)
    ? color
    : 'currentColor';
  return `${marker}<span style="color:${safeColor};font-weight:500">${label}</span>: <span style="color:${safeColor};font-weight:600;font-variant-numeric:tabular-nums">${value}</span>`;
}
