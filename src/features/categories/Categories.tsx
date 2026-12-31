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
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  ToggleButtonGroup,
  ToggleButton
} from '@mui/material';

import { useFinance } from '../../store';
import { uid, money } from '../../lib/finance';
import { PageHead, StatusBadge } from '../../components/ui';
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
  const data = useFinance(s => s.data)!;
  const update = useFinance(s => s.update);

  const [edit, setEdit] = useState<Category | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(blank);
  const [tab, setTab] = useState<'expense' | 'income'>('expense');
  const [search, setSearch] = useState('');

  const isIncome = tab === 'income';
  const totals = new Map<string, { count: number; amount: number }>();
  for (const transaction of data.transactions) {
    if (!transaction.categoryId) continue;
    const total = totals.get(transaction.categoryId);
    if (total) {
      total.count += 1;
      total.amount += transaction.amount;
    } else {
      totals.set(transaction.categoryId, { count: 1, amount: transaction.amount });
    }
  }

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
          className="category-type-tabs"
          aria-label="Loại danh mục"
          exclusive
          value={tab}
          onChange={(_, next) => {
            if (next) setTab(next);
          }}
          size="small"
          sx={{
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
              color: 'text.secondary'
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
            const total = totals.get(c.id);
            const Icon = icons[c.icon as keyof typeof icons] || Shapes;
            const tone = isIncome ? 'income' : 'expense';
            const accent = c.color || `var(--money-${tone}-accent)`;
            return (
              <Card
                variant="outlined"
                className="tile category-card"
                key={c.id}
                component="article"
                sx={{ gap: 1.5, minWidth: 0 }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                  <Box
                    sx={{
                      width: 40,
                      height: 40,
                      flexShrink: 0,
                      borderRadius: 2,
                      display: 'grid',
                      placeItems: 'center',
                      bgcolor: `color-mix(in srgb, ${accent} 20%, var(--bg-surface))`,
                      color: `color-mix(in srgb, ${accent} 62%, var(--text-primary))`,
                      boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${accent} 32%, transparent)`
                    }}
                  >
                    <Icon size={21} aria-hidden="true" />
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.3, overflowWrap: 'anywhere' }}>
                      {c.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {total?.count ?? 0} giao dịch
                    </Typography>
                  </Box>
                </Box>

                <Box
                  sx={{
                    p: 1.25,
                    mt: 'auto',
                    borderRadius: 1.5,
                    bgcolor: `color-mix(in srgb, var(--money-${tone}-bg) 65%, var(--bg-surface))`,
                    color: `var(--money-${tone}-text)`,
                    border: `1px solid color-mix(in srgb, var(--money-${tone}-border) 56%, transparent)`,
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    gap: 0.5
                  }}
                >
                  <Typography variant="caption" sx={{ fontWeight: 600 }}>
                    {isIncome ? 'Tổng thu' : 'Tổng chi'}
                  </Typography>
                  <Typography component="span" variant="subtitle1" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}>
                    <PrivateAmount>{`${isIncome ? '+' : '-'}${money(total?.amount ?? 0)}`}</PrivateAmount>
                  </Typography>
                </Box>

                <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 0.5, alignItems: 'center' }}>
                  <StatusBadge label={c.hidden ? 'Đã ẩn' : 'Đang dùng'} status={c.hidden ? 'neutral' : 'active'} />
                  <Box sx={{ display: 'flex', gap: 0.5 }}>
                    <Button
                      size="small"
                      variant="outlined"
                      color="inherit"
                      startIcon={<Pencil size={14} />}
                      aria-label={`Sửa danh mục ${c.name}`}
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
                      aria-label={`${c.hidden ? 'Hiện' : 'Ẩn'} danh mục ${c.name}`}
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
