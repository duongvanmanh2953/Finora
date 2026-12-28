import { AmountText } from './AmountText';
import type { ReactNode } from 'react';
import { useFinance } from '../../store';

/** Masks a formatted financial value while the shared privacy switch is off. */
export function PrivateAmount({ children }: { children: ReactNode }) {
  const visible = useFinance(state => state.balanceVisible);

  if (visible) return typeof children === 'string' && children.trim().endsWith('₫') ? <AmountText text={children} /> : <>{children}</>;
  return <span aria-label="Số tiền đã được ẩn" title="Số tiền đã được ẩn">••••••</span>;
}
