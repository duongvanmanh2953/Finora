import { StatusBadge } from '../../components/ui/StatusBadge';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, FormControl, InputLabel, LinearProgress, MenuItem, Select, Switch, TextField, Typography } from '@mui/material';
import { Megaphone, Pencil, Plus, Trash2 } from 'lucide-react';
import { BaseCard } from '../../components/ui/CardVariants';
import { authenticatedApi } from '../../services/authenticatedApi';

type Category = 'feature' | 'update' | 'maintenance' | 'general';
interface Announcement { id: string; title: string; message: string; category: Category; active: boolean; createdAt: string; updatedAt: string; }
const empty = { title: '', message: '', category: 'feature' as Category, active: true };
const categoryNames: Record<Category, string> = { feature: 'Tính năng mới', update: 'Cập nhật', maintenance: 'Bảo trì', general: 'Thông báo chung' };

export function AdminAnnouncementsView() {
  const [items, setItems] = useState<Announcement[] | null>(null);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const refresh = useCallback(async () => setItems(await authenticatedApi<Announcement[]>('/api/admin/announcements')), []);
  useEffect(() => { void refresh().catch(err => setError(err instanceof Error ? err.message : 'Không tải được thông báo.')); }, [refresh]);
  const reset = () => { setForm(empty); setEditing(''); };
  const save = async () => {
    setSaving(true); setError('');
    try {
      await authenticatedApi<Announcement>('/api/admin/announcements', { method: 'POST', body: JSON.stringify({ ...form, ...(editing ? { id: editing } : {}) }) });
      reset(); await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : 'Không lưu được thông báo.'); }
    finally { setSaving(false); }
  };
  const edit = (item: Announcement) => { setEditing(item.id); setForm({ title: item.title, message: item.message, category: item.category, active: item.active }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const remove = async (id: string) => { try { await authenticatedApi<boolean>(`/api/admin/announcements/${encodeURIComponent(id)}`, { method: 'DELETE' }); await refresh(); } catch (err) { setError(err instanceof Error ? err.message : 'Không xóa được thông báo.'); } };
  if (!items) return <LinearProgress aria-label="Đang tải thông báo" />;
  return <Box sx={{ display: 'grid', gap: 2.5 }}>
    <Box><Typography variant="h5" sx={{ fontWeight: 800 }}>Thông báo ứng dụng</Typography><Typography color="text.secondary">Soạn tin nổi bật sẽ tự hiện khi người dùng mở app lần đầu sau khi đăng.</Typography></Box>
    {error && <Alert severity="error">{error}</Alert>}
    <BaseCard>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}><Megaphone size={20} /><Typography variant="h6" sx={{ fontWeight: 700 }}>{editing ? 'Chỉnh sửa thông báo' : 'Soạn thông báo mới'}</Typography></Box>
      <Box sx={{ display: 'grid', gap: 1.5 }}>
        <TextField label="Tiêu đề" required value={form.title} slotProps={{ htmlInput: { maxLength: 100 } }} onChange={e => setForm({ ...form, title: e.target.value })} />
        <TextField label="Nội dung" required multiline minRows={4} value={form.message} slotProps={{ htmlInput: { maxLength: 1200 } }} onChange={e => setForm({ ...form, message: e.target.value })} helperText={`${form.message.length}/1200`} />
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
          <FormControl sx={{ minWidth: 200 }}><InputLabel>Loại thông báo</InputLabel><Select label="Loại thông báo" value={form.category} onChange={e => setForm({ ...form, category: e.target.value as Category })}>{Object.entries(categoryNames).map(([key, name]) => <MenuItem key={key} value={key}>{name}</MenuItem>)}</Select></FormControl>
          <Box sx={{ display: 'flex', alignItems: 'center' }}><Switch checked={form.active} onChange={e => setForm({ ...form, active: e.target.checked })} /><Typography variant="body2">Đang hiển thị</Typography></Box>
          <Box sx={{ flex: 1 }} />
          {editing && <Button onClick={reset}>Hủy</Button>}
          <Button variant="contained" startIcon={editing ? <Pencil size={16} /> : <Plus size={17} />} disabled={saving || !form.title.trim() || !form.message.trim()} onClick={() => void save()}>{saving ? 'Đang lưu…' : editing ? 'Lưu thay đổi' : 'Đăng thông báo'}</Button>
        </Box>
      </Box>
    </BaseCard>
    <Box sx={{ display: 'grid', gap: 1.25 }}>
      <Typography variant="h6" sx={{ fontWeight: 700 }}>Đã tạo ({items.length})</Typography>
      {items.length === 0 && <BaseCard><Typography color="text.secondary">Chưa có thông báo nào.</Typography></BaseCard>}
      {items.map(item => <BaseCard key={item.id}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}><Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', mb: .75 }}><Typography sx={{ fontWeight: 750 }}>{item.title}</Typography><Chip size="small" label={categoryNames[item.category]} /><StatusBadge status={item.active ? 'active' : 'inactive'} label={item.active ? 'Đang bật' : 'Đã tắt'} /></Box><Typography color="text.secondary" sx={{ whiteSpace: 'pre-line' }}>{item.message}</Typography><Typography variant="caption" color="text.secondary">Cập nhật {new Date(item.updatedAt).toLocaleString('vi-VN')}</Typography></Box>
          <Button size="small" aria-label="Chỉnh sửa thông báo" onClick={() => edit(item)}><Pencil size={16} /></Button><Button size="small" color="error" aria-label="Xóa thông báo" onClick={() => void remove(item.id)}><Trash2 size={16} /></Button>
        </Box>
      </BaseCard>)}
    </Box>
  </Box>;
}
