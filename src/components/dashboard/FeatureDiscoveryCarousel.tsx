import { MobileDisclosure } from '../ui/MobileDisclosure';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BriefcaseBusiness, CalendarClock, ChartNoAxesCombined, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Box, Button, IconButton, Paper, Typography, useMediaQuery } from '@mui/material';

const featureSlides = [
  {
    title: 'Tự động ghi giao dịch định kỳ',
    description: 'Theo dõi tiền nhà, hóa đơn và khoản thu lặp lại trong một lịch dễ quản lý.',
    action: 'Xem lịch định kỳ',
    to: '/transactions?view=recurring',
    icon: CalendarClock
  },
  {
    title: 'Theo dõi lương và thuế',
    description: 'Lưu phiếu lương, xem lịch sử nhận tiền và ước tính thực nhận.',
    action: 'Mở quản lý lương',
    to: '/income?tab=payroll',
    icon: BriefcaseBusiness
  },
  {
    title: 'Đọc xu hướng chi tiêu',
    description: 'Xem dòng tiền theo kỳ, nhóm chi tiêu và tải báo cáo khi cần.',
    action: 'Mở báo cáo',
    to: '/reports',
    icon: ChartNoAxesCombined
  }
];

export function FeatureDiscoveryCarousel() {
  const [index, setIndex] = useState(0);
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem('finora:feature-discovery-dismissed') === 'true'; } catch { return false; }
  });
  const [touchStart, setTouchStart] = useState<number | null>(null);

  const mobile = useMediaQuery('(max-width: 900px)');
  if (dismissed || !mobile) return null;

  const slide = featureSlides[index];
  const Icon = slide.icon;
  const move = (direction: -1 | 1) => setIndex(current => (current + direction + featureSlides.length) % featureSlides.length);

  return (
    <MobileDisclosure title="Khám phá tính năng"><Paper
      component="section"
      aria-label="Khám phá tính năng Finora"
      aria-roledescription="carousel"
      variant="outlined"
      onTouchStart={event => setTouchStart(event.touches[0]?.clientX ?? null)}
      onTouchEnd={event => {
        if (touchStart === null) return;
        const delta = (event.changedTouches[0]?.clientX ?? touchStart) - touchStart;
        if (delta < -45) move(1);
        if (delta > 45) move(-1);
        setTouchStart(null);
      }}
      sx={{
        display: 'block',
        position: 'relative',
        mb: 2,
        p: 1.5,
        borderRadius: '8px',
        bgcolor: 'background.paper',
        borderColor: 'var(--border-subtle)',
        touchAction: 'pan-y'
      }}
    >
      <IconButton
        aria-label="Ẩn khám phá tính năng"
        onClick={() => {
          setDismissed(true);
          try { localStorage.setItem('finora:feature-discovery-dismissed', 'true'); } catch {}
        }}
        size="small"
        sx={{ position: 'absolute', top: 8, right: 8, minWidth: 40, minHeight: 40, color: 'text.secondary' }}
      >
        <X size={17} />
      </IconButton>

      <Box role="group" aria-roledescription="slide" aria-label={`${index + 1} trên ${featureSlides.length}`} aria-live="polite" sx={{ pr: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
          <Box sx={{ width: 36, height: 36, borderRadius: '12px', display: 'grid', placeItems: 'center', bgcolor: 'transparent', color: 'var(--brand-primary)' }}>
            <Icon size={19} aria-hidden="true" />
          </Box>
          <Typography component="h2" sx={{ color: 'text.primary', fontWeight: 600, fontSize: 14.5, lineHeight: 1.3 }}>
            {slide.title}
          </Typography>
        </Box>
        <Typography sx={{ color: 'text.secondary', fontSize: 13, lineHeight: 1.5, mb: 1.25 }}>
          {slide.description}
        </Typography>
        <Button component={Link} to={slide.to} variant="text" endIcon={<ArrowRight size={15} />} sx={{ p: 0, minHeight: 40, fontWeight: 600 }}>
          {slide.action}
        </Button>
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 1 }}>
        <Box sx={{ display: 'flex', gap: 0.75 }}>
          {featureSlides.map((item, dotIndex) => (
            <button
              key={item.title}
              type="button"
              aria-label={`Hiển thị tính năng ${dotIndex + 1}: ${item.title}`}
              aria-current={dotIndex === index ? 'true' : undefined}
              onClick={() => setIndex(dotIndex)}
              style={{ width: 20, height: 28, display: 'grid', placeItems: 'center', border: 0, background: 'transparent', cursor: 'pointer' }}
            >
              <span style={{ width: dotIndex === index ? 16 : 6, height: 6, display: 'block', borderRadius: 999, background: dotIndex === index ? 'var(--brand-primary)' : 'var(--border-strong)', transition: 'width 160ms ease' }} />
            </button>
          ))}
        </Box>
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <IconButton aria-label="Tính năng trước" onClick={() => move(-1)} size="small" sx={{ width: 40, height: 40 }}><ChevronLeft size={17} /></IconButton>
          <IconButton aria-label="Tính năng tiếp theo" onClick={() => move(1)} size="small" sx={{ width: 40, height: 40 }}><ChevronRight size={17} /></IconButton>
        </Box>
      </Box>
    </Paper></MobileDisclosure>
  );
}
