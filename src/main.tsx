import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, Navigate, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';

import { SplashScreen } from './components/ui/SplashScreen';
import { Layout } from './components/Layout';
import { GlobalNotificationToast } from './components/common/GlobalNotificationToast';
import { CookieConsentBanner } from './components/common/CookieConsentBanner';
import { GlobalModalAutoFocus } from './components/common/GlobalModalAutoFocus';
const Dashboard = lazy(() => import('./features/dashboard/Dashboard'));
const Transactions = lazy(() => import('./features/transactions/Transactions'));
const Accounts = lazy(() => import('./features/accounts/Accounts'));
const Categories = lazy(() => import('./features/categories/Categories'));
const Budgets = lazy(() => import('./features/budgets/Budgets'));
const SixJars = lazy(() => import('./features/jars/SixJarsView').then(module => ({ default: module.SixJarsView })));
const Savings = lazy(() => import('./features/savings/Savings'));
const Debts = lazy(() => import('./features/debts/Debts'));
const Reports = lazy(() => import('./features/reports/Reports'));
const ActivityHistory = lazy(() => import('./features/transactions/ActivityHistory'));
const Settings = lazy(() => import('./features/settings/Settings'));
const FamilyFinance = lazy(() => import('./features/family/FamilyFinance'));
const Assets = lazy(() => import('./features/assets/Assets'));
const IncomeManagementView = lazy(() => import('./features/income/IncomeManagementView'));
const LegalPublicView = lazy(() => import('./features/legal/LegalPublicView'));
const PricingPage = lazy(() => import('./features/subscription/PricingPage'));
const LandingPage = lazy(() => import('./features/landing/LandingPage'));
const NotFound = lazy(() => import('./features/NotFound'));
const SmartBankGatewayView = lazy(() => import('./features/payment/SmartBankGatewayView').then(module => ({ default: module.SmartBankGatewayView })));
const AdminLegalView = lazy(() => import('./features/admin/AdminLegalView').then(module => ({ default: module.AdminLegalView })));
const AdminLayout = lazy(() => import('./features/admin/AdminLayout').then(module => ({ default: module.AdminLayout })));
const AdminDashboardView = lazy(() => import('./features/admin/AdminDashboardView').then(module => ({ default: module.AdminDashboardView })));
const AdminUsersView = lazy(() => import('./features/admin/AdminUsersView').then(module => ({ default: module.AdminUsersView })));
const AdminSubscriptionsView = lazy(() => import('./features/admin/AdminSubscriptionsView').then(module => ({ default: module.AdminSubscriptionsView })));
const AdminFinanceView = lazy(() => import('./features/admin/AdminFinanceView').then(module => ({ default: module.AdminFinanceView })));
const AdminReportsView = lazy(() => import('./features/admin/AdminReportsView').then(module => ({ default: module.AdminReportsView })));
const AdminSystemHealthView = lazy(() => import('./features/admin/AdminSystemHealthView').then(module => ({ default: module.AdminSystemHealthView })));
const AdminAuditLogsView = lazy(() => import('./features/admin/AdminAuditLogsView').then(module => ({ default: module.AdminAuditLogsView })));
const AdminSettingsView = lazy(() => import('./features/admin/AdminSettingsView').then(module => ({ default: module.AdminSettingsView })));
const AdminAnnouncementsView = lazy(() => import('./features/admin/AdminAnnouncementsView').then(module => ({ default: module.AdminAnnouncementsView })));
const Auth = lazy(() => import('./features/auth/Auth'));
import { useFinance } from './store';
import { mockFinanceService, checkAndHandleFreshInstall, initializeAuthTokenStorage, exchangeNativeHandoff } from './services/financeService';
import { registerFinanceTools } from './lib/webmcp';
import { getFinoraTheme } from './theme/muiTheme';
import { fetchVietQRBanks } from './lib/bankService';
import { getAppEnvironmentMode, navigateToApp } from './lib/domainRouting';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { getNativeAuthSession } from './lib/nativeAuth';
import { AppLockGuard } from './components/AppLockGuard';
import { AnnouncementModal } from './components/AnnouncementModal';
import './styles.css';

// Listen to Capacitor Deep Links on Native Mobile
if (typeof window !== 'undefined' && Capacitor.isNativePlatform()) {
  const completeNativeAuth = async (url: string) => {
    try {
      const result = getNativeAuthSession(url);
      if (!result) return;
      localStorage.setItem('finora:auth-user', result.session);
      await exchangeNativeHandoff(result.code);
      localStorage.setItem('finora:auth-user', result.session);
      window.location.replace('/');
    } catch (err) {
      console.warn('[Capacitor] Không thể mở phiên đăng nhập:', err);
    }
  };

  void CapApp.addListener('appUrlOpen', ({ url }) => completeNativeAuth(url));
  void CapApp.getLaunchUrl().then(result => {
    if (result?.url) completeNativeAuth(result.url);
  });
}

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    const content = document.querySelector('.content');
    if (content) content.scrollTop = 0;
    const main = document.querySelector('.main');
    if (main) main.scrollTop = 0;
  }, [pathname]);

  return null;
}

function NativeNotificationNavigation() {
  const navigate = useNavigate();
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const openTarget = (url?: string | null) => {
      if (!url) return;
      try {
        if (new URL(url).host === 'bank-notifications') {
          navigate('/transactions?bankNotifications=1', { replace: false });
        }
      } catch { /* Ignore unrelated native deep links. */ }
    };
    const listener = CapApp.addListener('appUrlOpen', ({ url }) => openTarget(url));
    void CapApp.getLaunchUrl().then(result => openTarget(result?.url));
    return () => { void listener.then(handle => handle.remove()); };
  }, [navigate]);
  return null;
}

function RedirectToTransactions({ view }: { view: 'calendar' | 'recurring' }) {
  const { search, hash } = useLocation();
  const params = new URLSearchParams(search);
  params.set('view', view);
  return <Navigate to={{ pathname: '/transactions', search: '?' + params.toString(), hash }} replace />;
}

function RedirectToPayrollTab() {
  return <Navigate to="/income?tab=payroll" replace />;
}

function RedirectToLanding() {
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.location.replace('https://tichsan.site/');
    }
  }, []);
  return null;
}

function AuthRoute() {
  const [searchParams] = useSearchParams();
  const isForced = searchParams.get('logout') === 'true' || searchParams.get('force') === 'true' || searchParams.get('switch') === 'true';

  useEffect(() => {
    if (isForced) {
      void mockFinanceService.logoutUser().then(() => {
        if (typeof window !== 'undefined') {
          const url = new URL(window.location.href);
          url.searchParams.delete('logout');
          url.searchParams.delete('force');
          url.searchParams.delete('switch');
          window.history.replaceState({}, document.title, url.pathname + (url.search || '') + url.hash);
        }
      });
    }
  }, [isForced]);

  const isNativeHandoff = searchParams.get('source') === 'android_app' || searchParams.get('from_app') === '1';
  const currentUser = isForced || isNativeHandoff ? null : mockFinanceService.getCurrentUser();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isForced && currentUser && typeof window !== 'undefined') {
      navigateToApp('/', (path) => navigate(path, { replace: true }));
    }
  }, [currentUser, navigate, isForced]);

  if (currentUser && !isForced) {
    return null;
  }
  return <Auth />;
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const currentUser = mockFinanceService.getCurrentUser();

  useEffect(() => {
    if (!currentUser && typeof window !== 'undefined') {
      const { hostname, port } = window.location;
      if (hostname === 'app.tichsan.site') {
        window.location.replace('https://auth.tichsan.site/login');
      } else if (port === '7000') {
        window.location.replace(`http://${hostname}:7002/login`);
      }
    }
  }, [currentUser]);

  if (!currentUser) {
    if (typeof window !== 'undefined') {
      const { hostname, port } = window.location;
      if (hostname === 'app.tichsan.site' || port === '7000') {
        return null;
      }
    }
    return <Navigate to="/auth/login" replace />;
  }
  return <>{children}</>;
}

export function Loading() {
  return (
    <div className="app" style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-app)' }}>
      <div
        className="sidebar"
        style={{
          width: 'var(--sidebar-w)',
          borderRight: '1px solid var(--border-subtle)',
          padding: '24px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16
        }}
      >
        <div className="skeleton" style={{ height: 36, width: '70%', borderRadius: 4, marginBottom: 12 }} />
        <div className="skeleton" style={{ height: 28, width: '100%', borderRadius: 4 }} />
        <div className="skeleton" style={{ height: 28, width: '85%', borderRadius: 4 }} />
        <div className="skeleton" style={{ height: 28, width: '90%', borderRadius: 4 }} />
        <div className="skeleton" style={{ height: 28, width: '80%', borderRadius: 4 }} />
        <div className="skeleton" style={{ height: 28, width: '75%', borderRadius: 4 }} />
      </div>

      <div className="main" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div
          className="topbar"
          style={{
            height: 'var(--topbar-h)',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 24px'
          }}
        >
          <div className="skeleton" style={{ height: 24, width: 180, borderRadius: 4 }} />
          <div style={{ display: 'flex', gap: 12 }}>
            <div className="skeleton" style={{ height: 32, width: 32, borderRadius: 4 }} />
            <div className="skeleton" style={{ height: 32, width: 120, borderRadius: 4 }} />
          </div>
        </div>

        <main className="content" style={{ padding: '24px', flex: 1 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
            <div>
              <div className="skeleton" style={{ height: 16, width: 90, borderRadius: 4, marginBottom: 8 }} />
              <div className="skeleton" style={{ height: 30, width: 220, borderRadius: 4 }} />
            </div>
            <div className="skeleton" style={{ height: 36, width: 140, borderRadius: 4 }} />
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '16px',
              marginBottom: '24px'
            }}
          >
            {Array.from({ length: 4 }, (_, i) => (
              <div
                key={i}
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '6px',
                  padding: '20px'
                }}
              >
                <div className="skeleton" style={{ height: 14, width: '50%', borderRadius: 4, marginBottom: 16 }} />
                <div className="skeleton" style={{ height: 28, width: '75%', borderRadius: 4 }} />
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.45fr 1fr', gap: '20px' }}>
            <div
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '6px',
                padding: '20px'
              }}
            >
              <div className="skeleton" style={{ height: 20, width: 160, borderRadius: 4, marginBottom: 20 }} />
              <div className="skeleton" style={{ height: 240, width: '100%', borderRadius: 4 }} />
            </div>
            <div
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '6px',
                padding: '20px'
              }}
            >
              <div className="skeleton" style={{ height: 20, width: 140, borderRadius: 4, marginBottom: 20 }} />
              <div className="skeleton" style={{ height: 240, width: '100%', borderRadius: 4 }} />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

function App() {
  const { load, theme } = useFinance();
  const [initialReady, setInitialReady] = useState(false);
  const [showSplash, setShowSplash] = useState(() => {
    if (typeof window !== 'undefined') {
      const alreadyShown = sessionStorage.getItem('finora:splash_shown');
      if (!alreadyShown) {
        sessionStorage.setItem('finora:splash_shown', 'true');
        return true;
      }
    }
    return false;
  });

  useEffect(() => {
    void initializeAuthTokenStorage()
      .catch(err => console.warn('[Auth] Secure token storage unavailable:', err))
      .then(() => checkAndHandleFreshInstall())
      .then(() => load())
      .finally(() => {
        setInitialReady(true);
      });
  }, [load]);

  useEffect(() => {
    void fetchVietQRBanks();
    return registerFinanceTools();
  }, []);

  useEffect(() => {
    document.documentElement.classList.remove('light', 'dark');
    document.documentElement.classList.add(theme);
    document.body.classList.remove('light', 'dark');
    document.body.classList.add(theme);
    document.documentElement.style.colorScheme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0B0F14' : '#F3F5F7');
  }, [theme]);

  const muiTheme = useMemo(() => getFinoraTheme(theme), [theme]);

  const envMode = getAppEnvironmentMode();

  return (
    <ThemeProvider theme={muiTheme}>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <CssBaseline />
        <AppLockGuard authReady={initialReady}>
        {!initialReady || showSplash ? (
          <SplashScreen persistent={!initialReady} onFinish={() => setShowSplash(false)} minimumDurationMs={Capacitor.isNativePlatform() ? 0 : 1200} />
        ) : <BrowserRouter>
          <ScrollToTop />
          <NativeNotificationNavigation />
          <GlobalModalAutoFocus />
          <GlobalNotificationToast />
        <AnnouncementModal />

          <Suspense fallback={<SplashScreen persistent />}>
          {/* 1. CHẾ ĐỘ PHÂN HỆ LANDING (tichsan.site HOẶC CỔNG 5175 / 7001) */}
          {envMode === 'landing' && (
            <Routes>
              <Route index element={<LandingPage />} />
              <Route path="landing" element={<LandingPage />} />
              <Route path="login" element={<AuthRoute />} />
              <Route path="register" element={<AuthRoute />} />
              <Route path="forgot" element={<AuthRoute />} />
              <Route path="reset" element={<AuthRoute />} />
              <Route path="auth" element={<AuthRoute />} />
              <Route path="auth/:mode" element={<AuthRoute />} />
              <Route path="legal" element={<LegalPublicView />} />
              <Route path="open-bank" element={<SmartBankGatewayView />} />
              <Route path="pay" element={<SmartBankGatewayView />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          )}

          {/* 2. CHẾ ĐỘ PHÂN HỆ AUTH (auth.tichsan.site HOẶC CỔNG 5174 / 7002) */}
          {envMode === 'auth' && (
            <Routes>
              <Route index element={<AuthRoute />} />
              <Route path="login" element={<AuthRoute />} />
              <Route path="register" element={<AuthRoute />} />
              <Route path="forgot" element={<AuthRoute />} />
              <Route path="reset" element={<AuthRoute />} />
              <Route path="auth" element={<AuthRoute />} />
              <Route path="auth/:mode" element={<AuthRoute />} />
              <Route path="legal" element={<LegalPublicView />} />
              <Route path="open-bank" element={<SmartBankGatewayView />} />
              <Route path="pay" element={<SmartBankGatewayView />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          )}

          {/* 3. CHẾ ĐỘ PHÂN HỆ APP (app.tichsan.site) HOẶC UNIFIED LOCALHOST */}
          {envMode !== 'landing' && envMode !== 'auth' && (
            <Routes>
              {/* Nếu ở chế độ App riêng, chuyển hướng /landing sang domain landing chính */}
              <Route
                path="landing"
                element={
                  envMode === 'app' ? (
                    <RedirectToLanding />
                  ) : (
                    <LandingPage />
                  )
                }
              />
              <Route path="login" element={<AuthRoute />} />
              <Route path="register" element={<AuthRoute />} />
              <Route path="forgot" element={<AuthRoute />} />
              <Route path="reset" element={<AuthRoute />} />
              <Route path="auth" element={<AuthRoute />} />
              <Route path="auth/:mode" element={<AuthRoute />} />
              <Route path="legal" element={<LegalPublicView />} />
              <Route path="open-bank" element={<SmartBankGatewayView />} />
              <Route path="pay" element={<SmartBankGatewayView />} />

              {/* SEPARATE INDEPENDENT ADMIN CONSOLE ENVIRONMENT */}
              <Route path="admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboardView />} />
                <Route path="dashboard" element={<AdminDashboardView />} />
                <Route path="users" element={<AdminUsersView />} />
                <Route path="subscriptions" element={<AdminSubscriptionsView />} />
                <Route path="finance" element={<AdminFinanceView />} />
                <Route path="revenue" element={<AdminFinanceView />} />
                <Route path="reports" element={<AdminReportsView />} />
                <Route path="system" element={<AdminSystemHealthView />} />
                <Route path="audit-logs" element={<AdminAuditLogsView />} />
                <Route path="legal" element={<AdminLegalView />} />
                <Route path="settings" element={<AdminSettingsView />} />
                <Route path="announcements" element={<AdminAnnouncementsView />} />
              </Route>

              {/* CONSUMER PERSONAL FINANCE APPLICATION SHELL (PROTECTED) */}
              <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
                <Route index element={<Dashboard />} />
                <Route path="transactions" element={<Transactions />} />
                <Route path="history" element={<ActivityHistory />} />
                <Route path="calendar" element={<RedirectToTransactions view="calendar" />} />
                <Route path="accounts" element={<Accounts />} />
                <Route path="family" element={<FamilyFinance />} />
                <Route path="family/funds" element={<FamilyFinance />} />
                <Route path="family/funds/:fundId" element={<FamilyFinance />} />
                <Route path="family/bills" element={<FamilyFinance />} />
                <Route path="assets" element={<Assets />} />
                <Route path="payroll" element={<RedirectToPayrollTab />} />
                <Route path="income" element={<IncomeManagementView />} />
                <Route path="categories" element={<Categories />} />
                <Route path="budgets" element={<Budgets />} />
                <Route path="jars" element={<SixJars />} />
                <Route path="savings" element={<Savings />} />
                <Route path="debts" element={<Debts />} />
                <Route path="reports" element={<Reports />} />
                <Route path="recurring" element={<RedirectToTransactions view="recurring" />} />
                <Route path="pricing" element={<PricingPage />} />
                <Route path="settings" element={<Settings />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          )}
          </Suspense>
          <CookieConsentBanner />
        </BrowserRouter>}
        </AppLockGuard>
      </LocalizationProvider>
    </ThemeProvider>
  );
}

const queryClient = new QueryClient();

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>
);
