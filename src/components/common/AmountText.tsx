import { useLayoutEffect, useRef, useState } from 'react';

/** Keep a monetary value on one line and fit it to the metric's available width. */
export function AmountText({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [fontSize, setFontSize] = useState<number>();
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element?.parentElement) return;
    const parent = element.parentElement;
    const fit = () => {
      const style = getComputedStyle(element);
      const base = parseFloat(getComputedStyle(parent).fontSize);
      const current = parseFloat(style.fontSize);
      const parts = [...element.children].map(child => child.getBoundingClientRect().width);
      const natural = (parts.reduce((sum, width) => sum + width, 0) + 4) * base / current;
      const available = element.clientWidth;
      if (!available || !natural) return;
      const next = Math.min(base, base * available / natural);
      setFontSize(previous => previous !== undefined && Math.abs(previous - next) < .5 ? previous : next);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    observer.observe(parent);
    void document.fonts?.ready.then(() => { if (element.isConnected) fit(); });
    return () => observer.disconnect();
  }, [text]);
  return <span ref={ref} className="amount-text" style={fontSize ? { fontSize } : undefined}>
    <span className="amount-number">{text.replace(/\s*₫$/, '')}</span><span className="amount-unit">₫</span>
  </span>;
}
