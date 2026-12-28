import type { ReactNode } from 'react';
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
  change?: number;
  info?: string;
};

/** A single label/value/detail rhythm for overview cards and embedded summaries. */
export function MoneyMetrics({ items, className = '', compact = false }: { items: MoneyMetric[]; className?: string; compact?: boolean }) {
  return <dl className={`money-metrics ${compact ? 'money-metrics-compact' : ''} ${className}`}>
    {items.map(item => <div key={item.label} className="money-metric" data-tone={item.tone}>
      <dt className="money-metric-label"><span>{item.label}</span>{item.info && <InfoButton title={item.label} content={item.info} />}</dt>
      <dd className="money-metric-value">{item.format === 'percent' ? formatPercent(item.value) : item.format === 'count' ? item.value.toLocaleString('vi-VN') : <PrivateAmount>{money(item.value)}</PrivateAmount>}</dd>
      {(item.change !== undefined || item.detail) && <dd className="money-metric-detail">{item.change !== undefined && <TrendBadge change={item.change} />}{item.detail && <span>{item.detail}</span>}</dd>}
    </div>)}
  </dl>;
}
