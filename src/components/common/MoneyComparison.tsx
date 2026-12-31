import type { ReactNode } from 'react';

export function MoneyComparison({ actual, reference, color }: {
  actual: ReactNode;
  reference: ReactNode;
  color: string;
}) {
  return (
    <span className="money-progress-amount">
      <strong style={{ color }}>{actual}</strong>
      {' / '}
      <span className="money-progress-reference">{reference}</span>
    </span>
  );
}
