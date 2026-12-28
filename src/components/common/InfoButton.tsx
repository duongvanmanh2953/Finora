import { useId, useState } from 'react';
import { IconButton, Popover, Typography } from '@mui/material';
import { Info, X } from 'lucide-react';

/** Help that opens on a single tap, mouse click, Enter or Space. */
export function InfoButton({ title, content, color = 'text.secondary' }: {
  title: string;
  content: string;
  color?: string;
}) {
  const id = useId();
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  return <>
    <IconButton
      type="button"
      aria-label={`Thông tin: ${title}`}
      aria-haspopup="dialog"
      aria-expanded={Boolean(anchor)}
      aria-controls={anchor ? id : undefined}
      onClick={event => { event.stopPropagation(); setAnchor(event.currentTarget); }}
      sx={{ width: { xs: 44, sm: 32 }, height: { xs: 44, sm: 32 }, p: 1, flexShrink: 0, color }}
    >
      <Info size={16} aria-hidden="true" />
    </IconButton>
    <Popover
      open={Boolean(anchor)}
      anchorEl={anchor}
      onClose={() => setAnchor(null)}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      transformOrigin={{ vertical: 'top', horizontal: 'center' }}
      slotProps={{ paper: { id, role: 'dialog', 'aria-label': title, tabIndex: -1,
        sx: { p: 2, width: 320, maxWidth: 'calc(100vw - 32px)', overflowWrap: 'anywhere' } } }}
    >
      <IconButton aria-label="Đóng thông tin" onClick={() => setAnchor(null)} sx={{ float: 'right', width: 44, height: 44, mt: -1, mr: -1 }}>
        <X size={18} aria-hidden="true" />
      </IconButton>
      <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600, mb: 1 }}>{title}</Typography>
      <Typography sx={{ fontSize: 16, lineHeight: 1.5 }}>{content}</Typography>
    </Popover>
  </>;
}
