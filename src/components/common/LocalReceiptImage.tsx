import { useEffect, useState } from 'react';
import { loadReceiptLocally } from '../../lib/localReceiptStorage';

type Props = React.ImgHTMLAttributes<HTMLImageElement> & { missingLabel?: string };

export function LocalReceiptImage({ src, alt, missingLabel, ...props }: Props) {
  const [resolved, setResolved] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    let objectUrl = '';
    setResolved(null);
    if (!src) { setResolved(''); return; }
    loadReceiptLocally(src).then(value => {
      if (!active) { if (value.startsWith('blob:')) URL.revokeObjectURL(value); return; }
      objectUrl = value.startsWith('blob:') ? value : '';
      setResolved(value);
    }).catch(() => { if (active) setResolved(''); });
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [src]);
  if (resolved) return <img src={resolved} alt={alt || 'Ảnh biên lai'} {...props} />;
  if (resolved === null || !src?.startsWith('finora-local-receipt:')) return null;
  const message = missingLabel || 'Ảnh biên lai chỉ có trên thiết bị đã thêm';
  return <span
    role="img"
    aria-label={message}
    title={message}
    style={{
      ...props.style,
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      boxSizing: 'border-box',
      padding: 4,
      color: '#667085',
      background: '#f2f4f7',
      fontSize: 10,
      textAlign: 'center',
    }}
  >{message}</span>;
}
