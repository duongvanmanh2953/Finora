import type { CSSProperties, ReactNode } from 'react';
import { useMediaQuery } from '@mui/material';
import { Link } from 'react-router-dom';
import { CircleArrowDown, CircleArrowUp, ChartNoAxesCombined, ChartPie, HandCoins, Landmark, PiggyBank } from 'lucide-react';
import { money, formatPercent } from '../../lib/finance';
import { PrivateAmount } from './PrivateAmount';
import { TrendBadge } from './TrendBadge';
import { InfoButton } from './InfoButton';

export type MoneyMetric = {
  label: string;
  value: number;
  format?: 'money' | 'percent' | 'count';
  tone?: 'assets' | 'income' | 'expense' | 'cashflow' | 'savings' | 'budget' | 'debt';
  detail?: ReactNode;
  rows?: { label: string; value: ReactNode }[];
  action?: { label: string; to: string };
  valueDirection?: 'positive' | 'negative';
  change?: number;
  info?: string;
  progress?: number;
  progressLabel?: string;
};

const metricIcons = { assets: Landmark, income: CircleArrowDown, expense: CircleArrowUp, cashflow: ChartNoAxesCombined, savings: PiggyBank, budget: ChartPie, debt: HandCoins };

export function moneyCardStyle(tone: NonNullable<MoneyMetric['tone']>): CSSProperties {
  return {
    '--metric-bg': `var(--money-${tone}-bg)`,
    '--metric-border': `var(--money-${tone}-border)`,
    '--metric-text': `var(--money-${tone}-text)`,
    '--metric-accent': `var(--money-${tone}-accent)`,
    '--metric-icon-bg': `var(--money-${tone}-iconBg)`
  } as CSSProperties;
}

/** A single label/value/detail rhythm for overview cards and embedded summaries. */
export function MoneyMetrics({ items, className = '', compact = false, collapseDetailsOnMobile = false }: { items: MoneyMetric[]; className?: string; compact?: boolean; collapseDetailsOnMobile?: boolean }) {
  const mobile = useMediaQuery('(max-width: 699.98px)');
  return <dl className={`money-metrics ${compact ? 'money-metrics-compact' : ''} ${className}`}>
    {items.map(item => {
      const Icon = item.tone ? metricIcons[item.tone] : undefined;
      const progress = item.progress === undefined ? undefined : Math.max(0, Math.min(100, item.progress));
      const detailContent = <>
        {item.rows && <dd className="money-metric-rows"><dl>
          {item.rows.map(row => <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}
        </dl></dd>}
        {progress !== undefined && <dd className="money-metric-progress-block">
          <div className="money-metric-progress-label"><span>{item.progressLabel || 'Tiến độ'}</span><strong>{formatPercent(item.progress!)}</strong></div>
          <div className="money-metric-progress"><span role="progressbar" aria-label={item.progressLabel || item.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-valuetext={formatPercent(item.progress!)} style={{ width: `${progress}%` }} /></div>
        </dd>}
        {(item.change !== undefined || item.detail) && <dd className="money-metric-detail">
          {item.change !== undefined && <TrendBadge change={item.change} />}
          {item.detail && <span>{item.detail}</span>}
        </dd>}
        {item.action && <dd className="money-metric-action"><Link to={item.action.to}>{item.action.label}<span aria-hidden="true">↗</span></Link></dd>}
      </>;
      return <div key={item.label} className="money-metric" data-tone={item.tone} style={item.tone ? moneyCardStyle(item.tone) : undefined}>
        <dt className="money-metric-label">
          {Icon && <span className="money-metric-icon"><Icon size={18} strokeWidth={1.8} aria-hidden="true" /></span>}
          <span>{item.label}</span>
          {item.info && <InfoButton title={item.label} content={item.info} />}
        </dt>
        <dd className="money-metric-value" data-direction={item.valueDirection}>
          {item.format === 'percent' ? formatPercent(item.value) : item.format === 'count' ? item.value.toLocaleString('vi-VN') : <PrivateAmount>{money(item.value)}</PrivateAmount>}
        </dd>
        {mobile && collapseDetailsOnMobile ? <dd className="money-metric-disclosure"><details>
          <summary>Chi tiết<span className="sr-only"> {item.label.toLocaleLowerCase()}</span></summary>
          <dl><dt className="sr-only">Phân tích {item.label.toLocaleLowerCase()}</dt>{detailContent}</dl>
        </details></dd> : detailContent}
      </div>;
    })}
  </dl>;
}
