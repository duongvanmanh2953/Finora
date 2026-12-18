import { defaultFavorites, readFavorites } from '../../lib/navigationFavorites';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Download,
  RotateCcw,
  UserRound,
  Palette,
  Tags,
  Crown,
  Sparkles,
  Star,
  Smartphone,
  Info,
  Moon,
  Sun,
  Bell,
  Database,
  Fingerprint
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import {
  Box,
  Button,
  Card,
  Typography,
  Switch,
  Chip,
  Paper,
  IconButton,
  Tooltip
} from '@mui/material';

import { useFinance } from '../../store';
import { seed } from '../../mocks/data';
import { downloadCsv } from '../../lib/finance';
import { Confirm, PageHead } from '../../components/ui';
import { HelpButton } from '../../components/HelpButton';
import { MuiTextField, MuiSelect } from '../../components/mui/MuiInputs';
import { isProUser } from '../../lib/subscription';
import { APP_LOCK_CHANGED_EVENT, appLockKey, authenticateWithDevice } from '../../components/AppLockGuard';
import { CloudSyncModal } from '../../components/CloudSyncModal';

export default function Settings() {
  const data = useFinance(s => s.data)!;
  const update = useFinance(s => s.update);
  const notify = useFinance(s => s.notify);
  const { theme, setTheme, openPricing } = useFinance();

  const [name, setName] = useState(data.user.name);
  const [email, setEmail] = useState(data.user.email);
  const [day, setDay] = useState(data.user.financialMonthStart);
  const [alerts, setAlerts] = useState(localStorage.getItem('finora:alerts') !== 'off');
  const [resetOpen, setResetOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [showFavGuide, setShowFavGuide] = useState(false);
  const [appLockEnabled, setAppLockEnabled] = useState(() =>
    localStorage.getItem(appLockKey(data.user.id)) === 'true'
  );

  useEffect(() => {
    setAppLockEnabled(localStorage.getItem(appLockKey(data.user.id)) === 'true');
  }, [data.user.id]);

  const toggleAppLock = async (_event: React.ChangeEvent<HTMLInputElement>, enabled: boolean) => {
    if (!Capacitor.isNativePlatform()) {
      notify('Khóa sinh trắc học chỉ khả dụng trong ứng dụng iOS/Android.');
      return;
    }
    if (enabled) {
      try {
        await authenticateWithDevice();
        localStorage.setItem(appLockKey(data.user.id), 'true');
        setAppLockEnabled(true);
        window.dispatchEvent(new CustomEvent(APP_LOCK_CHANGED_EVENT, {
          detail: { userId: data.user.id, enabled: true }
        }));
        notify('Đã bật khóa ứng dụng bằng bảo mật của thiết bị.');
      } catch (error) {
        notify(error instanceof Error ? error.message : 'Không thể bật khóa ứng dụng trên thiết bị này.');
      }
      return;
    }
    localStorage.removeItem(appLockKey(data.user.id));
    setAppLockEnabled(false);
    window.dispatchEvent(new CustomEvent(APP_LOCK_CHANGED_EVENT, {
      detail: { userId: data.user.id, enabled: false }
    }));
    notify('Đã tắt khóa ứng dụng.');
  };

  // Favorites Navigation Customization
  const [favorites, setFavorites] = useState<string[]>(readFavorites);

  const toggleFavorite = (url: string) => {
    setFavorites(prev => {
      const next = prev.includes(url) ? prev.filter(u => u !== url) : [...prev, url];
      localStorage.setItem('finora_favorite_menus', JSON.stringify(next));
      window.dispatchEvent(new Event('finora-favorites-updated'));
      notify(next.includes(url) ? 'Đã thêm vào Mục Yêu Thích' : 'Đã bỏ ghim');
      return next;
    });
  };

  const resetFavoritesToDefault = () => {
    setFavorites(defaultFavorites);
    localStorage.setItem('finora_favorite_menus', JSON.stringify(defaultFavorites));
    window.dispatchEvent(new Event('finora-favorites-updated'));
    notify('Đã khôi phục thanh điều hướng về mặc định');
  };

  const ALL_FEATURES = [
    { url: '/', label: 'Tổng quan', category: 'Tổng quan' },
    { url: '/transactions', label: 'Giao dịch', category: 'Tài chính' },
    { url: '/accounts', label: 'Tài khoản & Ví', category: 'Tài chính' },
    { url: '/income', label: 'Thu nhập · Hợp đồng & Lương', category: 'Tài chính' },
    { url: '/budgets', label: 'Ngân sách', category: 'Tài chính' },
    { url: '/categories', label: 'Danh mục thu chi', category: 'Tài chính' },
    { url: '/assets', label: 'Tài sản & Đầu tư', category: 'Tài sản & Đầu tư' },
    { url: '/savings', label: 'Mục tiêu tiết kiệm', category: 'Tài sản & Đầu tư' },
    { url: '/debts', label: 'Vay & Nợ tài chính', category: 'Tài sản & Đầu tư' },
    { url: '/reports', label: 'Báo cáo & Phân tích', category: 'Hệ thống' },
    { url: '/pricing', label: 'Bảng giá & Gói cước', category: 'Hệ thống' },
    { url: '/settings', label: 'Cài đặt hệ thống', category: 'Hệ thống' }
  ];

  const isPro = isProUser(data);
  const isGuest = data.user.isGuest === true;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedEmail = email.trim();
    if (!name.trim() || (normalizedEmail && !/^\S+@\S+\.\S+$/.test(normalizedEmail)) || (!isGuest && !normalizedEmail)) return;
    update(
      d => ({
        ...d,
        user: { ...d.user, name: name.trim(), email: normalizedEmail, financialMonthStart: day }
      }),
      'Đã lưu thông tin cài đặt'
    );
  };

  const toggleProDevMode = async () => {
    const nextPlan = isPro ? 'free' : 'pro';
    await update(d => ({
      ...d,
      user: {
        ...d.user,
        plan: nextPlan,
        proExpiresAt: nextPlan === 'pro' ? '2099-12-31' : undefined
      }
    }));
    notify(
      nextPlan === 'pro'
        ? 'Đã bật chế độ Tích Sản Pro (Dev Mode)'
        : 'Đã chuyển về gói Cơ bản (Free)'
    );
  };

  return (
    <>
      <PageHead
        eyebrow="CÁ NHÂN HÓA"
        title="Cài đặt"
        subtitle="Tùy chỉnh trải nghiệm quản lý tài chính và chế độ đăng ký gói cước."
        actions={
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <HelpButton pageKey="settings" />
          </Box>
        }
      />

      {/* Main Settings Grid: 2 balanced columns on desktop */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, 1fr)' },
          gap: 3,
          mb: 3,
          alignItems: 'start'
        }}
      >
        {/* Left Column: Account Profile, UI Appearance & Data Backup */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Card 1: Personal Profile */}
          <Card id="tour-settings-profile" variant="outlined" className="card pad" sx={{ borderRadius: '8px', p: 2.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 2 }}>
              <Box
                sx={{
                  width: 36,
                  height: 36,
                  borderRadius: '8px',
                  bgcolor: 'rgba(32, 65, 246, 0.1)',
                  color: 'var(--brand-primary, #2041F6)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                <UserRound size={18} />
              </Box>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 600, fontSize: '1.05rem', lineHeight: 1.2 }}>
                  Thông tin cá nhân & Tài chính
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  Quản lý thông tin định danh và chu kỳ kế toán tài chính
                </Typography>
              </Box>
            </Box>

            <Box component="form" onSubmit={save} sx={{ display: 'grid', gap: 2 }}>
              <MuiTextField
                label="Họ và tên"
                value={name}
                onChange={e => setName(e.target.value)}
                required
              />
              <MuiTextField
                label="Email"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required={!isGuest}
                helperText={isGuest ? 'Không bắt buộc khi dùng ngoại tuyến.' : undefined}
              />
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                <MuiSelect
                  label="Tiền tệ mặc định"
                  value="VND"
                  disabled
                  onChange={() => {}}
                  options={[{ value: 'VND', label: 'Việt Nam đồng (₫)' }]}
                />
                <MuiSelect
                  label="Bắt đầu tháng tài chính"
                  value={String(day)}
                  onChange={val => setDay(Number(val))}
                  options={Array.from({ length: 28 }, (_, i) => ({
                    value: String(i + 1),
                    label: `Ngày ${i + 1} hàng tháng`
                  }))}
                />
              </Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', bgcolor: 'action.hover', p: 1.25, borderRadius: '6px', lineHeight: 1.4 }}>
                Ngày bắt đầu tháng tài chính được dùng để tính toán chu kỳ Ngân sách và Báo cáo dòng tiền.
              </Typography>
              <Button
                type="submit"
                variant="contained"
                color="primary"
                sx={{
                  width: 'fit-content',
                  fontWeight: 600,
                  borderRadius: '8px',
                  px: 3,
                  py: 0.8,
                  textTransform: 'none'
                }}
              >
                Lưu thay đổi
              </Button>
            </Box>
          </Card>

          <Card variant="outlined" className="card pad" sx={{ borderRadius: '8px', p: 2.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1.5 }}>
              <Box sx={{ width: 36, height: 36, borderRadius: '8px', bgcolor: 'rgba(32, 65, 246, 0.1)', color: 'var(--brand-primary, #2041F6)', display: 'grid', placeItems: 'center' }}>
                <Fingerprint size={18} />
              </Box>
              <Box sx={{ flex: 1 }}>
                <Typography variant="h6" sx={{ fontWeight: 600, fontSize: '1.05rem', lineHeight: 1.2 }}>
                  Khóa ứng dụng
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Yêu cầu Face ID, vân tay hoặc mã khóa màn hình khi mở lại ứng dụng.
                </Typography>
              </Box>
              {appLockEnabled && (
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => window.dispatchEvent(new CustomEvent(APP_LOCK_CHANGED_EVENT, {
                    detail: { userId: data.user.id, enabled: true, lockNow: true }
                  }))}
                >
                  Khóa ngay
                </Button>
              )}
              <Switch checked={appLockEnabled} onChange={toggleAppLock} slotProps={{ input: { 'aria-label': 'Bật khóa ứng dụng' } }} />
            </Box>
            <Typography variant="caption" color="text.secondary">
              Tùy chọn này dùng xác thực của iOS/Android, không lưu ảnh khuôn mặt, vân tay, PIN hay hình vẽ trong Tích Sản. Chỉ bật được trong ứng dụng di động.
            </Typography>
          </Card>

          {/* Card 2: Appearance & Preferences */}
          <Card variant="outlined" className="card pad" sx={{ borderRadius: '8px', p: 2.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 2 }}>
              <Box
                sx={{
                  width: 36,
                  height: 36,
                  borderRadius: '8px',
                  bgcolor: 'rgba(168, 85, 247, 0.1)',
                  color: '#A855F7',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                <Palette size={18} />
              </Box>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 600, fontSize: '1.05rem', lineHeight: 1.2 }}>
                  Giao diện & Trải nghiệm
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  Tùy chỉnh chế độ hiển thị màu sắc và thông báo trong ứng dụng
                </Typography>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  borderRadius: '8px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  bgcolor: 'background.paper',
                  borderColor: 'var(--border-subtle)'
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Box
                    sx={{
                      width: 34,
                      height: 34,
                      borderRadius: '8px',
                      bgcolor: theme === 'dark' ? 'rgba(250, 204, 21, 0.15)' : 'action.hover',
                      color: theme === 'dark' ? '#FACC15' : 'text.secondary',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    {theme === 'dark' ? <Moon size={17} /> : <Sun size={17} />}
                  </Box>
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      Giao diện tối (Dark Mode)
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      Tối ưu dịu mắt khi làm việc và quản lý tài chính ban đêm
                    </Typography>
                  </Box>
                </Box>
                <Switch
                  checked={theme === 'dark'}
                  onChange={e => setTheme(e.target.checked ? 'dark' : 'light')}
                />
              </Paper>

              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  borderRadius: '8px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  bgcolor: 'background.paper',
                  borderColor: 'var(--border-subtle)'
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Box
                    sx={{
                      width: 34,
                      height: 34,
                      borderRadius: '8px',
                      bgcolor: alerts ? 'rgba(59, 130, 246, 0.12)' : 'action.hover',
                      color: alerts ? '#3B82F6' : 'text.secondary',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    <Bell size={17} />
                  </Box>
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      Thông báo trong ứng dụng
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      Nhắc nhở hạn ngân sách, nợ đến hạn và thanh toán định kỳ
                    </Typography>
                  </Box>
                </Box>
                <Switch
                  checked={alerts}
                  onChange={e => {
                    setAlerts(e.target.checked);
                    localStorage.setItem('finora:alerts', e.target.checked ? 'on' : 'off');
                  }}
                />
              </Paper>
            </Box>
          </Card>

          {/* Card 3: Data Management & Backup */}
          <Card variant="outlined" className="card pad" sx={{ borderRadius: '8px', p: 2.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 2 }}>
              <Box
                sx={{
                  width: 36,
                  height: 36,
                  borderRadius: '8px',
                  bgcolor: 'rgba(14, 165, 233, 0.1)',
                  color: '#0EA5E9',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                <Database size={18} />
              </Box>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 600, fontSize: '1.05rem', lineHeight: 1.2 }}>
                  Quản lý dữ liệu & Sao lưu
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  Xuất CSV, sao lưu/khôi phục sổ JSON hoặc đặt lại dữ liệu mẫu
                </Typography>
              </Box>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: 1.5 }}>
              <Link to="/categories" style={{ textDecoration: 'none' }}>
                <Button
                  fullWidth
                  variant="outlined"
                  color="inherit"
                  startIcon={<Tags size={15} />}
                  sx={{
                    height: 44,
                    borderRadius: '8px',
                    fontWeight: 600,
                    textTransform: 'none',
                    fontSize: '0.82rem',
                    borderColor: 'var(--border-subtle)'
                  }}
                >
                  Danh mục thu chi
                </Button>
              </Link>

              <Button
                variant="outlined"
                color="inherit"
                startIcon={<Database size={15} />}
                onClick={() => setBackupOpen(true)}
                sx={{
                  height: 44,
                  borderRadius: '8px',
                  fontWeight: 600,
                  textTransform: 'none',
                  fontSize: '0.82rem',
                  borderColor: 'var(--border-subtle)'
                }}
              >
                Sao lưu / khôi phục JSON
              </Button>

              <Button
                variant="outlined"
                color="inherit"
                startIcon={<Download size={15} />}
                onClick={() =>
                  downloadCsv('finora-du-lieu.csv', [
                    ['ID', 'Tên', 'Số tiền', 'Loại', 'Ngày'],
                    ...data.transactions.map(t => [t.id, t.name, t.amount, t.type, t.date])
                  ])
                }
                sx={{
                  height: 44,
                  borderRadius: '8px',
                  fontWeight: 600,
                  textTransform: 'none',
                  fontSize: '0.82rem',
                  borderColor: 'var(--border-subtle)'
                }}
              >
                Xuất CSV dữ liệu
              </Button>

              <Button
                variant="outlined"
                color="error"
                startIcon={<RotateCcw size={15} />}
                onClick={() => setResetOpen(true)}
                sx={{
                  height: 44,
                  borderRadius: '8px',
                  fontWeight: 600,
                  textTransform: 'none',
                  fontSize: '0.82rem'
                }}
              >
                Đặt lại dữ liệu mẫu
              </Button>
            </Box>
          </Card>
        </Box>

        {/* Right Column: Plans & Subscription & Android App */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Card 4: Plan / Subscription / Dev Mode */}
          <Card id="tour-settings-pro" variant="outlined" className="card pad" sx={{ borderRadius: '8px', p: 2.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 2 }}>
              <Box
                sx={{
                  width: 36,
                  height: 36,
                  borderRadius: '8px',
                  bgcolor: 'rgba(245, 158, 11, 0.1)',
                  color: '#F59E0B',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                <Crown size={18} />
              </Box>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 600, fontSize: '1.05rem', lineHeight: 1.2 }}>
                  Gói cước & Bản quyền
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  Quản lý quyền lợi và hạn sử dụng tài khoản Finora
                </Typography>
              </Box>
            </Box>

            {/* Plan Status Banner */}
            <Paper
              variant="outlined"
              sx={{
                p: 2.5,
                borderRadius: '8px',
                bgcolor: isPro ? 'rgba(245, 158, 11, 0.08)' : 'action.hover',
                borderColor: isPro ? 'rgba(245, 158, 11, 0.35)' : 'var(--border-subtle)',
                mb: 2.5
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600, color: isPro ? '#B45309' : 'text.primary', display: 'flex', alignItems: 'center', gap: 0.75 }}>
                    <Crown size={17} color={isPro ? '#F59E0B' : 'currentColor'} />
                    {isPro ? 'Tích Sản VIP Gold' : 'Gói Cơ Bản (Free)'}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.5, lineHeight: 1.4 }}>
                    {isPro
                      ? 'Bạn đang sở hữu toàn bộ đặc quyền không giới hạn tài khoản, ngân sách và AI tài chính.'
                      : 'Tối đa 2 tài khoản, 3 ngân sách, 5 lượt phân tích AI/ngày.'}
                  </Typography>
                </Box>
                <Chip
                  label={isPro ? 'ĐANG KÍCH HOẠT' : 'MIỄN PHÍ'}
                  color={isPro ? 'warning' : 'default'}
                  size="small"
                  sx={{ fontWeight: 600, fontSize: 10.5, letterSpacing: '0.04em' }}
                />
              </Box>

              {!isPro ? (
                <Button
                  variant="contained"
                  size="small"
                  color="primary"
                  startIcon={<Sparkles size={15} />}
                  onClick={() => openPricing('Nâng cấp Tích Sản VIP Gold')}
                  sx={{
                    fontWeight: 600,
                    borderRadius: '8px',
                    textTransform: 'none',
                    py: 0.8,
                    px: 2.25,
                    mt: 0.5
                  }}
                >
                  Nâng cấp lên VIP Gold ngay
                </Button>
              ) : (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
                  <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'success.main' }} />
                  <Typography variant="caption" sx={{ color: 'success.main', fontWeight: 600 }}>
                    Hiệu lực bản quyền: {data.user.proExpiresAt || 'Vô thời hạn'}
                  </Typography>
                </Box>
              )}
            </Paper>

            {/* Dev Mode Switch */}
            <Box
              sx={{
                p: 2,
                borderRadius: '8px',
                border: '1px dashed',
                borderColor: 'divider',
                bgcolor: 'background.paper'
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    Dev Mode: Chuyển đổi nhanh Free ↔ Pro
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    Phục vụ kiểm thử giao diện và quyền lợi ngay lập tức
                  </Typography>
                </Box>
                <Switch checked={isPro} onChange={toggleProDevMode} color="warning" />
              </Box>
            </Box>
          </Card>

          {/* Card 5: Mobile App Download */}
          <Card variant="outlined" className="card pad" sx={{ borderRadius: '8px', p: 2.5 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, flexWrap: 'wrap', gap: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Box
                  sx={{
                    p: 1.25,
                    borderRadius: '8px',
                    bgcolor: 'rgba(16, 185, 129, 0.1)',
                    color: '#10B981',
                    display: 'flex',
                    flexShrink: 0
                  }}
                >
                  <Smartphone size={24} />
                </Box>
                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                    Ứng dụng Android (Finora APK)
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: 13, maxWidth: 360, lineHeight: 1.4 }}>
                    Cài đặt trực tiếp lên điện thoại, trải nghiệm mượt mà với WebView tối ưu hóa phần cứng và offline cache.
                  </Typography>
                </Box>
              </Box>
              <Button
                component="a"
                href="/downloads/finora-latest.apk"
                download="Finora.apk"
                variant="contained"
                startIcon={<Download size={16} />}
                sx={{
                  bgcolor: '#059669',
                  color: '#FFFFFF',
                  fontWeight: 600,
                  px: 2.5,
                  py: 1,
                  borderRadius: '8px',
                  textTransform: 'none',
                  '&:hover': { bgcolor: '#047857' }
                }}
              >
                Tải APK cài đặt
              </Button>
            </Box>
          </Card>
        </Box>
      </Box>

      {/* Navigation Favorites Customization Card (Full Width) */}
      <Card id="tour-settings-favs" variant="outlined" className="card pad" sx={{ borderRadius: '8px', p: 2.5, mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: { xs: 'flex-start', sm: 'center' }, justifyContent: 'space-between', flexDirection: { xs: 'column', sm: 'row' }, gap: 1.5, mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0, flexWrap: 'wrap' }}>
            <Star size={20} fill="#F59E0B" stroke="none" strokeWidth={0} style={{ flexShrink: 0 }} />
            <Typography variant="h6" sx={{ fontWeight: 600, fontSize: { xs: '0.95rem', sm: '1.1rem' }, lineHeight: 1.3 }}>
              Tùy chỉnh Thanh Điều Hướng (Mục Yêu Thích)
            </Typography>
            <Tooltip
              title="Chọn các tính năng bạn muốn ghim ở đầu menu."
              arrow
              placement="top"
            >
              <IconButton
                size="small"
                onClick={() => setShowFavGuide(prev => !prev)}
                sx={{ color: showFavGuide ? '#F59E0B' : 'text.secondary', p: 0.5 }}
                aria-label="Xem hướng dẫn tùy chỉnh"
              >
                <Info size={16} />
              </IconButton>
            </Tooltip>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
            <Button
              variant="outlined"
              size="small"
              color="inherit"
              onClick={resetFavoritesToDefault}
              sx={{
                fontSize: '0.75rem',
                textTransform: 'none',
                fontWeight: 600,
                borderRadius: '6px',
                borderColor: 'var(--border-subtle)'
              }}
            >
              Đặt lại mặc định
            </Button>
            <Chip
              label={`${favorites.length}/${ALL_FEATURES.length} mục đã ghim`}
              size="small"
              sx={{ bgcolor: 'rgba(118, 91, 39, 0.12)', color: 'var(--accent-warning)', fontWeight: 600, fontSize: '0.76rem', flexShrink: 0 }}
            />
          </Box>
        </Box>

        {showFavGuide && (
          <Box
            sx={{
              p: 1.5,
              mb: 2,
              borderRadius: '8px',
              bgcolor: 'action.hover',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'flex-start',
              gap: 1.25
            }}
          >
            <Info size={16} color="#3B82F6" style={{ flexShrink: 0, marginTop: 2 }} />
            <Typography variant="body2" sx={{ color: 'text.secondary', lineHeight: 1.5, fontSize: '0.82rem' }}>
              Các tính năng bạn chọn sẽ xuất hiện trong <strong>Mục yêu thích</strong> ở đầu menu. Bấm <em>Đặt lại mặc định</em> để khôi phục danh sách ghim ban đầu.
            </Typography>
          </Box>
        )}

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)', lg: 'repeat(4, 1fr)' },
            gap: 1.75
          }}
        >
          {ALL_FEATURES.map(feat => {
            const isFav = favorites.includes(feat.url);
            return (
              <Paper
                key={feat.url}
                variant="outlined"
                onClick={() => toggleFavorite(feat.url)}
                sx={{
                  p: 1.75,
                  borderRadius: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                  bgcolor: isFav ? 'rgba(245, 158, 11, 0.08)' : 'background.paper',
                  borderColor: isFav ? 'rgba(245, 158, 11, 0.45)' : 'divider',
                  boxShadow: isFav ? '0 1px 4px rgba(245, 158, 11, 0.1)' : 'none',
                  transition: 'all 0.15s ease',
                  '&:hover': {
                    borderColor: '#F59E0B',
                    bgcolor: 'rgba(245, 158, 11, 0.05)',
                    transform: 'translateY(-1px)'
                  }
                }}
              >
                <Box sx={{ minWidth: 0, pr: 1 }}>
                  <Typography variant="body2" sx={{ fontWeight: isFav ? 600 : 650, color: isFav ? '#B45309' : 'text.primary', fontSize: '0.88rem' }}>
                    {feat.label}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.72rem' }}>
                    {feat.category}
                  </Typography>
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <Star
                    size={18}
                    fill={isFav ? '#F59E0B' : 'var(--text-secondary)'}
                    stroke="none"
                    strokeWidth={0}
                    style={{ opacity: isFav ? 1 : 0.3 }}
                  />
                </Box>
              </Paper>
            );
          })}
        </Box>
      </Card>

      <Confirm
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => update(() => structuredClone(seed))}
        title="Khôi phục dữ liệu mẫu ban đầu"
        message="Mọi thay đổi trên thiết bị này sẽ được thay thế bằng bộ dữ liệu mẫu ban đầu của Tích Sản."
      />
      <CloudSyncModal open={backupOpen} onClose={() => setBackupOpen(false)} backupOnly />
    </>
  );
}
