import React, { useState } from 'react';
import { PrivateAmount } from '../../components/common/PrivateAmount';
import {
  Plus,
  Pencil,
  EyeOff,
  Eye,
  Utensils,
  Car,
  House,
  ShoppingBag,
  Clapperboard,
  HeartPulse,
  BookOpen,
  Receipt,
  Plane,
  Shapes,
  CircleDollarSign
} from 'lucide-react';
import {
  Box,
  Button,
  Card,
  Typography,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  ToggleButtonGroup,
  ToggleButton,
  useTheme
} from '@mui/material';

import { useFinance } from '../../store';
import { uid, money } from '../../lib/finance';
import { PageHead } from '../../components/ui';
import { MuiTextField, MuiSelect } from '../../components/mui/MuiInputs';
import type { Category } from '../../types';

const icons = {
  Utensils,
  Car,
  House,
  ShoppingBag,
  Clapperboard,
  HeartPulse,
  BookOpen,
  Receipt,
  Plane,
  Shapes,
  CircleDollarSign
};

const iconLabels = {
  Utensils: 'Ăn uống',
  Car: 'Di chuyển',
  House: 'Nhà ở',
  ShoppingBag: 'Mua sắm',
  Clapperboard: 'Giải trí',
  HeartPulse: 'Sức khỏe',
  BookOpen: 'Học tập',
  Receipt: 'Hóa đơn',
  Plane: 'Du lịch',
  Shapes: 'Khác',
  CircleDollarSign: 'Thu nhập'
};

const blank = {
  name: '',
  type: 'expense' as Category['type'],
  icon: 'Shapes',
  color: '#10b981'
};

export default function Categories() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const data = useFinance(s => s.data)!;
  const update = useFinance(s => s.update);

  const [edit, setEdit] = useState<Category | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(blank);
  const [tab, setTab] = useState<'expense' | 'income'>('expense');
  const [search, setSearch] = useState('');

  const visibleCategories = data.categories.filter(c =>
    c.type === tab && c.name.toLocaleLowerCase('vi').includes(search.trim().toLocaleLowerCase('vi'))
  );

  const start = (c?: Category) => {
    setEdit(c || null);
    setForm(c ? { name: c.name, type: c.type, icon: c.icon, color: c.color } : { ...blank, type: tab });
    setOpen(true);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    update(d => ({
      ...d,
      categories: edit
        ? d.categories.map(c => (c.id === edit.id ? { ...c, ...form } : c))
        : [...d.categories, { ...form, id: uid(), hidden: false }]
    }));
    setOpen(false);
  };

  return (
    <>
      <PageHead
        eyebrow="PHÂN LOẠI DÒNG TIỀN"
        title="Danh mục"
        subtitle="Danh mục đã sử dụng được lưu trữ đầy đủ để lịch sử tài chính luôn chính xác."
        actions={
          <Button
            variant="contained"
            color="primary"
            startIcon={<Plus size={14} />}
            onClick={() => start()}
          >
            Thêm danh mục
          </Button>
        }
      />

      {/* Tabs */}
      <Box sx={{ mb: 2.5, display: 'flex', alignItems: 'center' }}>
        <ToggleButtonGroup
          exclusive
          value={tab}
          onChange={(_, next) => {
            if (next) setTab(next);
          }}
          size="small"
          sx={{
            bgcolor: 'action.hover',
            p: 0.5,
            borderRadius: '8px',
            border: '1px solid',
            borderColor: 'divider',
            width: { xs: '100%', sm: 'auto' },
            '& .MuiToggleButtonGroup-grouped': {
              border: 'none',
              borderRadius: '6px !important',
              flex: { xs: 1, sm: 'none' },
              px: { xs: 1.5, sm: 2.5 },
              py: 0.75,
              fontSize: { xs: '0.82rem', sm: '0.86rem' },
              fontWeight: 600,
              textTransform: 'none',
              whiteSpace: 'nowrap',
              color: 'text.secondary',
              '&.Mui-selected': {
                bgcolor: 'var(--brand-primary-soft)',
                color: 'var(--text-primary)',
                fontWeight: 600,
                boxShadow: '0 1px 0 rgba(255,255,255,.82) inset, 0 2px 0 #D4BE76'
              }
            }
          }}
        >
          <ToggleButton value="expense">
            Chi tiêu ({data.categories.filter(c => c.type === 'expense').length})
          </ToggleButton>
          <ToggleButton value="income">
            Thu nhập ({data.categories.filter(c => c.type === 'income').length})
          </ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {/* Categories Tiles */}
      <Box sx={{ mb: 2, maxWidth: { xs: '100%', sm: 360 } }}>
        <MuiTextField
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Tìm danh mục"
          aria-label="Tìm danh mục"
        />
      </Box>
      <div className="tiles">
        {visibleCategories.length === 0 ? (
          <Card sx={{ gridColumn: '1 / -1', p: 2.5, borderRadius: '8px' }}>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {search.trim() ? `Không tìm thấy danh mục “${search.trim()}”.` : 'Chưa có danh mục ở nhóm này.'}
            </Typography>
            {search.trim() && (
              <Button size="small" onClick={() => setSearch('')} sx={{ mt: 1, px: 0, minWidth: 0 }}>
                Xóa tìm kiếm
              </Button>
            )}
          </Card>
        ) : visibleCategories
          .map(c => {
            const used = data.transactions.filter(t => t.categoryId === c.id);
            const totalSpent = used.reduce((n, t) => n + t.amount, 0);
            const isIncome = tab === 'income';
            const Icon = icons[c.icon as keyof typeof icons] || Shapes;
            return (
              <Card
                variant="outlined"
                className="card tile"
                key={c.id}
                sx={{
                  borderRadius: '8px',
                  p: 2.5,
                  opacity: c.hidden ? 0.6 : 1,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  transition: 'border-color 120ms ease, box-shadow 120ms ease',
                  border: '1px solid',
                  borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : '#E2E8F0',
                  '&:hover': {
                    borderColor: isIncome
                      ? (isDark ? '#34D399' : '#059669')
                      : (isDark ? '#F87171' : '#DC2626'),
                    boxShadow: isDark ? '0 4px 16px rgba(0, 0, 0, 0.35)' : '0 4px 12px rgba(0, 0, 0, 0.06)'
                  }
                }}
              >
                <Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Box
                      sx={{
                        width: 44,
                        height: 44,
                        borderRadius: '8px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        bgcolor: c.color ? `${c.color}1A` : (isIncome ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.14)'),
                        color: c.color || (isIncome ? '#10B981' : '#EF4444'),
                        border: 0,
                        boxShadow: '0 1px 0 rgba(255,255,255,0.76) inset, 0 1px 3px rgba(47,48,42,0.12)'
                      }}
                    >
                      <Icon size={22} />
                    </Box>
                    <Chip
                      label={c.hidden ? 'Đã ẩn' : 'Đang dùng'}
                      size="small"
                      color={c.hidden ? 'warning' : 'default'}
                      variant="outlined"
                      sx={{ height: 22, fontSize: 11, fontWeight: 600 }}
                    />
                  </Box>

                  <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 0.25, color: 'text.primary', lineHeight: 1.25 }}>
                    {c.name}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 1.75 }}>
                    {used.length} giao dịch phát sinh
                  </Typography>

                  {/* Highlighted Amount Pill with Primary Semantic Tone */}
                  <Box
                    sx={{
                      mb: 2,
                      p: 1.25,
                      borderRadius: '8px',
                      bgcolor: isDark ? (isIncome ? 'rgba(16, 185, 129, 0.16)' : 'rgba(239, 68, 68, 0.16)') : (isIncome ? '#E4EBD9' : '#F1DFD8'),
                      border: 0,
                      boxShadow: isDark ? 'inset 0 1px 0 rgba(255,255,255,0.04)' : '0 1px 0 rgba(255,255,255,0.78) inset, 0 1px 2px rgba(47,48,42,0.10)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}
                  >
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.74rem' }}>
                      {isIncome ? 'Tổng thu:' : 'Tổng chi:'}
                    </Typography>
                    <Typography
                      variant="subtitle1"
                      sx={{
                        fontWeight: 600,
                        fontSize: '0.95rem',
                        color: isIncome
                          ? (isDark ? '#34D399' : '#047857')
                          : (isDark ? '#F87171' : '#B91C1C'),
                        fontVariantNumeric: 'tabular-nums'
                      }}
                    >
                      {isIncome ? '+' : '-'}{<PrivateAmount>{money(totalSpent)}</PrivateAmount>}
                    </Typography>
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', gap: 1, mt: 'auto', pt: 1, alignItems: 'center' }}>
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    startIcon={<Pencil size={14} />}
                    onClick={() => start(c)}
                    sx={{ borderRadius: '6px', fontSize: 12, fontWeight: 600, textTransform: 'none' }}
                  >
                    Sửa
                  </Button>
                  <Button
                    size="small"
                    variant="text"
                    color="inherit"
                    startIcon={c.hidden ? <Eye size={14} /> : <EyeOff size={14} />}
                    onClick={() =>
                      update(d => ({
                        ...d,
                        categories: d.categories.map(x =>
                          x.id === c.id ? { ...x, hidden: !x.hidden } : x
                        )
                      }))
                    }
                    sx={{ borderRadius: '6px', fontSize: 12, fontWeight: 600, textTransform: 'none' }}
                  >
                    {c.hidden ? 'Hiện' : 'Ẩn'}
                  </Button>
                </Box>
              </Card>
            );
          })}
      </div>

      {/* Add / Edit Category Dialog */}
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 600 }}>
          {edit ? 'Sửa danh mục' : 'Thêm danh mục mới'}
        </DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2, pt: '16px !important' }}>
          <MuiTextField
            label="Tên danh mục"
            placeholder="VD: Tiền điện nước, Quà tặng, v.v."
            value={form.name}
            onChange={e => setForm({ ...form, name: e.target.value })}
            required
            autoFocus
          />
          <MuiSelect
            label="Loại danh mục"
            value={form.type}
            disabled={!!edit && data.transactions.some(t => t.categoryId === edit.id)}
            onChange={val => setForm({ ...form, type: val as Category['type'] })}
            options={[
              { value: 'expense', label: 'Chi tiêu' },
              { value: 'income', label: 'Thu nhập' }
            ]}
          />
          <MuiSelect
            label="Biểu tượng đại diện"
            value={form.icon}
            onChange={val => setForm({ ...form, icon: val })}
            options={Object.entries(iconLabels).map(([k, v]) => ({ value: k, label: v }))}
          />
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Typography variant="body2" sx={{ fontWeight: 600, fontSize: 13 }}>
              Màu biểu tượng:
            </Typography>
            <Box
              component="input"
              type="color"
              value={form.color}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setForm({ ...form, color: e.target.value })
              }
              sx={{
                width: 44,
                height: 36,
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                p: 0
              }}
            />
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setOpen(false)}>Hủy</Button>
          <Button variant="contained" color="primary" onClick={save}>
            Lưu danh mục
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
