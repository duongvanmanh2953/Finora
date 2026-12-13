import { useEffect, useMemo, useState } from 'react';
import { Box, Button, Chip, Dialog, DialogActions, DialogContent, IconButton, Typography } from '@mui/material';
import { ArrowRight, BellRing, Sparkles, X } from 'lucide-react';
import { useFinance } from '../store';
import { authenticatedApi } from '../services/authenticatedApi';

interface Announcement { id: string; title: string; message: string; category: 'feature' | 'update' | 'maintenance' | 'general'; createdAt: string; }
const seenKey = (userId: string) => `finora:announcements-seen:${userId}`;
const label: Record<Announcement['category'], string> = { feature: 'TÍNH NĂNG MỚI', update: 'CẬP NHẬT', maintenance: 'BẢO TRÌ', general: 'THÔNG BÁO' };

export function AnnouncementModal() {
  const userId = useFinance(state => state.data?.user?.id);
  const [items, setItems] = useState<Announcement[]>([]);
  const [open, setOpen] = useState(false);
  const current = useMemo(() => items[0], [items]);
  useEffect(() => {
    if (!userId) { setItems([]); setOpen(false); return; }
    let cancelled = false;
    authenticatedApi<Announcement[]>('/api/announcements').then(notices => {
      if (cancelled) return;
      let seen: string[] = [];
      try { seen = JSON.parse(localStorage.getItem(seenKey(userId)) || '[]'); } catch { /* reset malformed local state */ }
      const fresh = notices.filter(notice => !seen.includes(notice.id));
      setItems(fresh);
      setOpen(fresh.length > 0);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [userId]);
  const dismiss = () => {
    if (!userId || !current) return;
    let seen: string[] = [];
    try { seen = JSON.parse(localStorage.getItem(seenKey(userId)) || '[]'); } catch { /* reset malformed local state */ }
    localStorage.setItem(seenKey(userId), JSON.stringify([...new Set([...seen, current.id])]));
    const rest = items.slice(1);
    setItems(rest);
    setOpen(rest.length > 0);
  };
  return <Dialog open={open && Boolean(current)} onClose={dismiss} maxWidth="xs" fullWidth slotProps={{ paper: { sx: { borderRadius: '24px', overflow: 'hidden', bgcolor: 'background.paper' } } }}>
    {current && <>
      <Box sx={{ p: 2.5, pb: 2, color: 'white', position: 'relative', overflow: 'hidden', background: 'linear-gradient(135deg, #172554 0%, #2041F6 58%, #697cff 100%)' }}>
        <Box sx={{ position: 'absolute', width: 180, height: 180, borderRadius: '50%', bgcolor: 'rgba(255,255,255,.09)', right: -65, top: -85 }} />
        <IconButton onClick={dismiss} aria-label="Đóng thông báo" sx={{ position: 'absolute', right: 12, top: 12, color: 'white' }}><X size={18} /></IconButton>
        <Box sx={{ width: 48, height: 48, borderRadius: '16px', display: 'grid', placeItems: 'center', bgcolor: 'rgba(255,255,255,.16)', mb: 2, position: 'relative' }}><BellRing size={24} /></Box>
        <Chip icon={<Sparkles size={13} />} label={label[current.category]} size="small" sx={{ mb: 1, color: 'white', bgcolor: 'rgba(255,255,255,.17)', fontSize: 10, fontWeight: 800, letterSpacing: '.08em' }} />
        <Typography variant="h5" sx={{ fontWeight: 800, lineHeight: 1.2, maxWidth: '90%' }}>{current.title}</Typography>
      </Box>
      <DialogContent sx={{ px: 3, py: 2.5 }}>
        <Typography sx={{ color: 'text.secondary', whiteSpace: 'pre-line', lineHeight: 1.75 }}>{current.message}</Typography>
        {items.length > 1 && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>Còn {items.length - 1} thông báo mới</Typography>}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}><Button onClick={dismiss} variant="contained" fullWidth endIcon={<ArrowRight size={17} />} sx={{ borderRadius: '12px', py: 1.2, fontWeight: 700, textTransform: 'none' }}>Đã hiểu</Button></DialogActions>
    </>}
  </Dialog>;
}
