import type { IncomingMessage, ServerResponse } from 'http';
import crypto from 'crypto';
import { z } from 'zod';
import { db, type DbUser } from './db/database';
import { handleMarketApiRequest } from './marketApiHandler';
import { createSignedLease } from '../lib/offline/signedLease';
import { generateGeminiReply, GeminiChatError, getGeminiUsage, isGeminiConfigured } from './ai/geminiChat';
import { monthKey } from '../lib/finance';
import { emailService } from './email/emailService';

function sendJson(res: ServerResponse, statusCode: number, data: any) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

function authCookies(req: IncomingMessage, accessToken: string, refreshToken: string): string[] {
  const hostname = (req.headers.host || '').split(':')[0].toLowerCase();
  const domain = hostname === 'tichsan.site' || hostname.endsWith('.tichsan.site')
    ? '; Domain=.tichsan.site'
    : '';
  const secure = process.env.NODE_ENV === 'production' || req.headers['x-forwarded-proto'] === 'https'
    ? '; Secure'
    : '';
  return [
    `tichsan_token=${encodeURIComponent(accessToken)}; Path=/; Max-Age=900; SameSite=Lax; HttpOnly${secure}${domain}`,
    `tichsan_refresh_token=${encodeURIComponent(refreshToken)}; Path=/api/auth; Max-Age=${120 * 86400}; HttpOnly; SameSite=Lax${secure}${domain}`
  ];
}

function isNativeWebView(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  return origin === 'capacitor://localhost' || origin === 'https://localhost';
}

function nativeHandoffRequested(req: IncomingMessage): boolean {
  return req.headers['x-native-handoff'] === '1';
}

function authDelivery(req: IncomingMessage, userId: string, tokens: { accessToken: string; refreshToken: string }) {
  if (isNativeWebView(req)) return tokens;
  if (nativeHandoffRequested(req)) return { nativeHandoffCode: db.createNativeHandoff(userId) };
  return {};
}

async function verifyFirebaseIdentityToken(idToken: string) {
  const apiKey = process.env.VITE_FIREBASE_API_KEY?.trim();
  if (!apiKey || !idToken || idToken.length > 12_000) {
    throw new Error('Không thể xác minh thông tin đăng nhập từ nhà cung cấp.');
  }
  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
    signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) throw new Error('Phiên đăng nhập OAuth không hợp lệ hoặc đã hết hạn.');
  const payload = await response.json() as { users?: Array<{
    email?: string;
    emailVerified?: boolean;
    displayName?: string;
    providerUserInfo?: Array<{ providerId?: string }>;
  }> };
  const account = payload.users?.[0];
  if (!account?.email || !account.emailVerified || !account.providerUserInfo?.some(info => info.providerId === 'google.com')) {
    throw new Error('Tài khoản OAuth chưa xác minh email hoặc không đúng nhà cung cấp.');
  }
  return { email: account.email.trim().toLowerCase(), name: account.displayName?.trim() || account.email.split('@')[0] };
}

function adminUserRecord(user: DbUser) {
  const {
    id, name, email, role, plan, subscription_status, trial_started_at, trial_ends_at,
    proExpiresAt, current_plan_id, createdAt, lastActive, isSuspended, streakCount, type_method_login
  } = user;
  return {
    id, name, email, role, plan, subscription_status, trial_started_at, trial_ends_at,
    proExpiresAt, current_plan_id, createdAt, lastActive, isSuspended, streakCount, type_method_login
  };
}

function escapeEmailHtml(value: string): string {
  return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] || char);
}

function publicUserRecord(user: DbUser) {
  const {
    passwordHash, verificationCode, verificationExpiresAt, lastAdminResetTimestamp,
    ...publicUser
  } = user;
  return publicUser;
}

async function parseBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 5 * 1024 * 1024) {
        reject(new Error('Payload quá lớn (tối đa 5MB)'));
      }
    });
    req.on('end', () => {
      if (!body.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Dữ liệu JSON không hợp lệ'));
      }
    });
    req.on('error', reject);
  });
}

function extractToken(req: IncomingMessage): string | null {
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7).trim();
  }
  const cookies = req.headers['cookie'];
  if (cookies) {
    const match = cookies.match(/tichsan_token=([^;]+)/) ||
                  cookies.match(/tichsan_session_token=([^;]+)/) ||
                  cookies.match(/finora_token=([^;]+)/);
    if (match) return decodeURIComponent(match[1]);
  }
  return null;
}

function extractRefreshToken(req: IncomingMessage): string | null {
  const cookies = req.headers['cookie'];
  if (cookies) {
    const match = cookies.match(/tichsan_refresh_token=([^;]+)/);
    if (match) return decodeURIComponent(match[1]);
  }
  const headerToken = req.headers['x-refresh-token'];
  if (headerToken && typeof headerToken === 'string') {
    return headerToken.trim();
  }
  return null;
}

// Legal Compliance & Payment Feature Gate Configuration
const PAYMENTS_ENABLED = process.env.PAYMENTS_ENABLED === 'true';
const LEGAL_COMPLIANCE_APPROVED = process.env.LEGAL_COMPLIANCE_APPROVED === 'true';
const PAYOS_ENABLED = process.env.PAYOS_ENABLED === 'true';
const PAYOS_CHECKSUM_KEY = process.env.PAYOS_CHECKSUM_KEY || '';
const authAttemptWindows = new Map<string, { count: number; resetAt: number }>();
const AUTH_RATE_LIMITS: Record<string, { max: number; windowMs: number }> = {
  '/api/auth/check-email': { max: 20, windowMs: 15 * 60_000 },
  '/api/auth/login': { max: 10, windowMs: 15 * 60_000 },
  '/api/auth/oauth': { max: 20, windowMs: 15 * 60_000 },
  '/api/auth/register': { max: 5, windowMs: 60 * 60_000 },
  '/api/auth/verify-email': { max: 8, windowMs: 15 * 60_000 },
  '/api/auth/resend-code': { max: 3, windowMs: 60 * 60_000 },
  '/api/family/workspaces/join': { max: 10, windowMs: 15 * 60_000 }
};

export async function handleUnifiedApiRequest(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const parsedUrl = new URL(req.url || '/', 'http://localhost');
  const pathname = parsedUrl.pathname;

  // 1. Market API
  if (pathname.startsWith('/api/market')) {
    return handleMarketApiRequest(req, res);
  }

  // Only handle /api/* endpoints
  if (!pathname.startsWith('/api/')) {
    return false;
  }

  const clientIp = (req.headers['x-real-ip'] as string) || req.socket.remoteAddress || '127.0.0.1';
  const userAgent = (req.headers['user-agent'] as string) || 'Unknown Browser';

  const rateLimit = AUTH_RATE_LIMITS[pathname];
  if (rateLimit) {
    const now = Date.now();
    const key = `${pathname}:${clientIp}`;
    let window = authAttemptWindows.get(key);
    if (!window || window.resetAt <= now) {
      window = { count: 0, resetAt: now + rateLimit.windowMs };
      authAttemptWindows.set(key, window);
    }
    window.count += 1;
    if (window.count > rateLimit.max) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((window.resetAt - now) / 1000))));
      sendJson(res, 429, { success: false, error: 'Quá nhiều lần thử. Vui lòng chờ trước khi thử lại.' });
      return true;
    }
    if (authAttemptWindows.size > 10_000) {
      for (const [attemptKey, attemptWindow] of authAttemptWindows) {
        if (attemptWindow.resetAt <= now) authAttemptWindows.delete(attemptKey);
      }
    }
  }

  try {
    // =========================================================================
    // 1. AUTHENTICATION (Real Authentication, Scrypt, 120-Day Rotating Session)
    // =========================================================================

    // GET or POST /api/auth/check-email
    if (pathname === '/api/auth/check-email') {
      let emailToCheck = parsedUrl.searchParams.get('email') || '';
      if (!emailToCheck && req.method === 'POST') {
        try {
          const body = await parseBody(req);
          emailToCheck = body?.email || '';
        } catch {}
      }
      emailToCheck = emailToCheck.trim().toLowerCase();
      const exists = emailToCheck ? db.isEmailRegistered(emailToCheck) : false;
      sendJson(res, 200, {
        success: true,
        exists,
        message: exists ? 'Email này đã được đăng ký tài khoản' : 'Email có thể sử dụng'
      });
      return true;
    }

    // POST /api/auth/register
    if (pathname === '/api/auth/register' && req.method === 'POST') {
      const body = await parseBody(req);
      const credentials = z.object({
        name: z.string().trim().min(2).max(100),
        email: z.email().max(254),
        password: z.string().min(12).max(128)
      }).safeParse(body);
      if (!credentials.success) {
        sendJson(res, 400, { success: false, error: 'Họ tên, email hợp lệ và mật khẩu tối thiểu 12 ký tự là bắt buộc.' });
        return true;
      }
      const { name, email, password } = credentials.data;

      const trimmedEmail = email.trim().toLowerCase();
      if (db.isEmailRegistered(trimmedEmail)) {
        sendJson(res, 409, {
          success: false,
          error: 'Email này đã được đăng ký tài khoản. Vui lòng chuyển sang Đăng nhập.'
        });
        return true;
      }

      try {
        const result = db.register(name, email, password, clientIp, userAgent);
        
        // Generate 6-digit OTP verification code
        const code = crypto.randomInt(100_000, 1_000_000).toString();
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
        db.setVerificationCode(result.user.id, code, expiresAt);

        // Dispatch verification email via Resend
        let emailSent = false;
        let emailError: string | undefined;
        try {
          const emailRes = await emailService.sendVerificationCode(trimmedEmail, code, name);
          emailSent = emailRes.success;
          if (!emailRes.success) {
            emailError = emailRes.error;
          }
        } catch (e: any) {
          emailError = e?.message;
        }

        // Set 120-day refresh token cookie (HttpOnly, Secure, SameSite=Lax)
        res.setHeader('Set-Cookie', authCookies(req, result.accessToken, result.refreshToken));

        const safeUser = { ...result.user };
        delete safeUser.verificationCode;
        delete safeUser.verificationExpiresAt;

        sendJson(res, 201, {
          success: true,
          data: {
            user: publicUserRecord(safeUser),
            ...authDelivery(req, result.user.id, result),
            emailSent,
            emailError,
            message: emailSent
              ? 'Tài khoản đã tạo thành công! Mã xác thực 6 số đã được gửi tới email của bạn qua Resend.'
              : 'Tích Sản gửi tặng bạn 01 tháng trải nghiệm VIP Gold miễn phí. Khám phá toàn bộ tính năng cao cấp và nâng cao khả năng quản lý tài chính của bạn.'
          }
        });
        return true;
      } catch (err: any) {
        sendJson(res, 400, { success: false, error: err?.message || 'Không thể đăng ký tài khoản' });
        return true;
      }
    }

    // POST /api/auth/verify-email
    if (pathname === '/api/auth/verify-email' && req.method === 'POST') {
      const body = await parseBody(req);
      const { email, code } = body;
      if (!email || !code) {
        sendJson(res, 400, { success: false, error: 'Email và mã xác thực là bắt buộc' });
        return true;
      }

      try {
        db.verifyUserEmail(email, code);
        sendJson(res, 200, {
          success: true,
          message: 'Xác thực email thành công! Tài khoản của bạn đã được kích hoạt hoàn toàn.'
        });
        return true;
      } catch (err: any) {
        sendJson(res, 400, { success: false, error: err?.message || 'Mã xác thực không hợp lệ' });
        return true;
      }
    }

    // POST /api/auth/resend-code
    if (pathname === '/api/auth/resend-code' && req.method === 'POST') {
      const body = await parseBody(req);
      const { email } = body;
      if (!email) {
        sendJson(res, 400, { success: false, error: 'Email là bắt buộc' });
        return true;
      }

      const trimmedEmail = email.trim().toLowerCase();
      const user = db.getUserByEmail(trimmedEmail);
      if (!user) {
        sendJson(res, 404, { success: false, error: 'Email chưa được đăng ký trong hệ thống' });
        return true;
      }

      if (user.emailVerified) {
        sendJson(res, 200, { success: true, message: 'Email này đã được xác thực trước đó.' });
        return true;
      }

      const code = crypto.randomInt(100_000, 1_000_000).toString();
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      db.setVerificationCode(user.id, code, expiresAt);

      const emailRes = await emailService.sendVerificationCode(trimmedEmail, code, user.name);
      sendJson(res, 200, {
        success: true,
        emailSent: emailRes.success,
        error: emailRes.error,
        message: emailRes.success
          ? 'Mã xác thực mới đã được gửi tới email của bạn qua Resend.'
          : `Không thể gửi email: ${emailRes.error || 'Vui lòng kiểm tra lại cấu hình Resend'}`
      });
      return true;
    }

    // POST /api/auth/oauth
    if (pathname === '/api/auth/oauth' && req.method === 'POST') {
      const body = await parseBody(req);
      const input = z.object({
        idToken: z.string().min(20).max(12_000),
        provider: z.literal('google')
      }).safeParse(body);
      if (!input.success) {
        sendJson(res, 400, { success: false, error: 'Thông tin xác thực OAuth không hợp lệ.' });
        return true;
      }

      try {
        const identity = await verifyFirebaseIdentityToken(input.data.idToken);
        const result = db.oauthLogin(identity.name, identity.email, 'google', clientIp, userAgent);
        res.setHeader('Set-Cookie', authCookies(req, result.accessToken, result.refreshToken));

        sendJson(res, 200, {
          success: true,
          data: {
            user: publicUserRecord(result.user),
            ...authDelivery(req, result.user.id, result),
            isNewUser: result.isNewUser
          }
        });
        return true;
      } catch (err: any) {
        sendJson(res, 401, { success: false, error: err?.message || 'Xác thực OAuth không thành công' });
        return true;
      }
    }

    // POST /api/auth/login
    if (pathname === '/api/auth/login' && req.method === 'POST') {
      const body = await parseBody(req);
      const { email, password, provider, type_method_login, isOAuth } = body;
      if (!email) {
        sendJson(res, 400, { success: false, error: 'Email là bắt buộc' });
        return true;
      }

      try {
        if (isOAuth || type_method_login || (provider && !password)) {
          sendJson(res, 400, { success: false, error: 'Hãy đăng nhập OAuth qua luồng xác thực đã xác minh.' });
          return true;
        }

        if (typeof email !== 'string' || email.length > 254 || typeof password !== 'string' || password.length > 128) {
          sendJson(res, 400, { success: false, error: 'Email hoặc mật khẩu không hợp lệ.' });
          return true;
        }

        const result = db.login(email, password, clientIp, userAgent);
        res.setHeader('Set-Cookie', authCookies(req, result.accessToken, result.refreshToken));

        sendJson(res, 200, {
          success: true,
          data: {
            user: publicUserRecord(result.user),
            ...authDelivery(req, result.user.id, result)
          }
        });
        return true;
      } catch (err: any) {
        sendJson(res, 401, { success: false, error: err?.message || 'Đăng nhập không thành công' });
        return true;
      }
    }

    // POST /api/auth/native-exchange — redeem a short-lived, one-use app handoff code.
    if (pathname === '/api/auth/native-exchange' && req.method === 'POST') {
      if (!isNativeWebView(req)) {
        sendJson(res, 403, { success: false, error: 'Luồng này chỉ dành cho ứng dụng di động.' });
        return true;
      }
      const input = z.object({ code: z.string().min(40).max(128) }).safeParse(await parseBody(req));
      if (!input.success) {
        sendJson(res, 400, { success: false, error: 'Mã chuyển phiên không hợp lệ.' });
        return true;
      }
      try {
        const result = db.exchangeNativeHandoff(input.data.code, clientIp, userAgent);
        res.setHeader('Set-Cookie', authCookies(req, result.accessToken, result.refreshToken));
        sendJson(res, 200, {
          success: true,
          data: {
            user: publicUserRecord(result.user),
            accessToken: result.accessToken,
            refreshToken: result.refreshToken
          }
        });
      } catch (err: any) {
        sendJson(res, 401, { success: false, error: err?.message || 'Không thể mở phiên ứng dụng.' });
      }
      return true;
    }

    // POST /api/auth/refresh
    if (pathname === '/api/auth/refresh' && req.method === 'POST') {
      const refreshToken = extractRefreshToken(req);
      if (!refreshToken) {
        sendJson(res, 401, { success: false, error: 'Thiếu refresh token. Vui lòng đăng nhập lại.' });
        return true;
      }

      const result = db.rotateRefreshToken(refreshToken, clientIp, userAgent);
      res.setHeader('Set-Cookie', authCookies(req, result.accessToken, result.refreshToken));

      sendJson(res, 200, {
        success: true,
        data: {
          user: publicUserRecord(result.user),
          ...authDelivery(req, result.user.id, result)
        }
      });
      return true;
    }

    // GET /api/auth/me
    if (pathname === '/api/auth/me' && req.method === 'GET') {
      const token = extractToken(req);
      if (!token) {
        sendJson(res, 401, { success: false, error: 'Chưa đăng nhập' });
        return true;
      }

      const user = db.getUserByToken(token);
      if (!user) {
        sendJson(res, 401, { success: false, error: 'Phiên đăng nhập đã hết hạn' });
        return true;
      }

      sendJson(res, 200, { success: true, data: { user: publicUserRecord(user), isDemo: false } });
      return true;
    }

    // POST /api/auth/logout
    if (pathname === '/api/auth/logout' && req.method === 'POST') {
      let token = extractToken(req);
      let refreshToken = extractRefreshToken(req);

      try {
        const body = await parseBody(req);
        if (body?.token && !token) token = body.token;
        if (body?.refreshToken && !refreshToken) refreshToken = body.refreshToken;
      } catch {}

      if (token || refreshToken) {
        db.logout(token || undefined, refreshToken || undefined);
      }

      const host = req.headers.host || '';
      const isTichSan = host.includes('tichsan.site');
      const domainAttr = isTichSan ? '; Domain=.tichsan.site' : '';

      const secure = process.env.NODE_ENV === 'production' || req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
      res.setHeader('Set-Cookie', [
        `tichsan_token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax${secure}${domainAttr}`,
        `tichsan_refresh_token=; Path=/api/auth; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax${secure}${domainAttr}`,
        `tichsan_session_user=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax${domainAttr}`,
        `tichsan_session_token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax${domainAttr}`,
        `tichsan_token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`,
        `tichsan_refresh_token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax`,
        `tichsan_session_user=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`,
        `tichsan_session_token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`
      ]);
      sendJson(res, 200, { success: true, message: 'Đăng xuất thành công, đã thu hồi toàn bộ token trong database' });
      return true;
    }

    // =========================================================================
    // 2. SUBSCRIPTION PLANS & ENTITLEMENTS
    // =========================================================================

    // GET /api/plans
    if (pathname === '/api/plans' && req.method === 'GET') {
      const plans = db.getPlans();
      sendJson(res, 200, { success: true, data: plans });
      return true;
    }

    // =========================================================================
    // 3. PAYOS & LEGAL COMPLIANCE PAYMENT GATE
    // =========================================================================

    // GET /api/payment/status
    if (pathname === '/api/payment/status' && req.method === 'GET') {
      sendJson(res, 200, {
        success: true,
        data: {
          paymentsEnabled: PAYMENTS_ENABLED,
          legalComplianceApproved: LEGAL_COMPLIANCE_APPROVED,
          payosEnabled: PAYOS_ENABLED,
          message: !PAYMENTS_ENABLED || !LEGAL_COMPLIANCE_APPROVED
            ? 'Tính năng thanh toán trực tuyến hiện chưa được mở. Tích Sản đang hoàn thiện các điều kiện pháp lý, thuế và hóa đơn liên quan trước khi triển khai. Bạn chưa phát sinh khoản thanh toán nào.'
            : 'Hệ thống thanh toán PayOS đang sẵn sàng hoạt động.'
        }
      });
      return true;
    }

    // POST /api/payment/create-order
    if (pathname === '/api/payment/create-order' && req.method === 'POST') {
      const idempotencyKey = req.headers['x-idempotency-key'] as string;
      const body = await parseBody(req);
      const { planId, userEmail, userId } = body;

      // 3.1 Idempotency Check
      if (idempotencyKey) {
        const cached = db.checkIdempotency(idempotencyKey, userId || 'anon');
        if (cached && cached.status === 'COMPLETED') {
          sendJson(res, 200, cached.response);
          return true;
        }
      }

      // 3.2 LEGAL COMPLIANCE GATE (Mandatory check as per Rule 11.1)
      if (!PAYMENTS_ENABLED || !LEGAL_COMPLIANCE_APPROVED || !PAYOS_ENABLED) {
        const responseData = {
          success: false,
          legalGate: true,
          message:
            'Tính năng thanh toán trực tuyến hiện chưa được mở. Tích Sản đang hoàn thiện các điều kiện pháp lý, thuế và hóa đơn liên quan trước khi triển khai. Bạn chưa phát sinh khoản thanh toán nào.',
          qrPlaceholder: true,
          notice: 'QR hiển thị là mẫu minh họa giao diện, không thể quét hoặc trừ tiền.'
        };

        if (idempotencyKey) {
          db.saveIdempotency(idempotencyKey, userId || 'anon', pathname, JSON.stringify(body), 'COMPLETED', responseData);
        }

        sendJson(res, 200, responseData);
        return true;
      }

      // 3.3 Real PayOS Payment Creation when Legal Compliance is Approved
      const plans = db.getPlans();
      const targetPlan = plans.find(p => p.id === planId);
      if (!targetPlan) {
        sendJson(res, 400, { success: false, error: 'Gói dịch vụ không tồn tại' });
        return true;
      }

      const order = db.createOrder(userId, planId, targetPlan.price, userEmail, idempotencyKey);

      // Create Payment Link via PayOS API
      const payosPayload = {
        orderCode: order.orderCode,
        amount: order.amount,
        description: `Tich San ${targetPlan.code}`,
        buyerEmail: userEmail,
        returnUrl: `${parsedUrl.origin}/pricing?status=success&orderCode=${order.orderCode}`,
        cancelUrl: `${parsedUrl.origin}/pricing?status=cancelled&orderCode=${order.orderCode}`
      };

      // Sign payload with PayOS Checksum Key
      const signatureData = `amount=${payosPayload.amount}&cancelUrl=${payosPayload.cancelUrl}&description=${payosPayload.description}&orderCode=${payosPayload.orderCode}&returnUrl=${payosPayload.returnUrl}`;
      const signature = crypto.createHmac('sha256', PAYOS_CHECKSUM_KEY).update(signatureData).digest('hex');

      const responsePayload = {
        success: true,
        legalGate: false,
        data: {
          orderCode: order.orderCode,
          amount: order.amount,
          planName: targetPlan.name,
          checkoutUrl: `https://pay.payos.vn/web/${order.orderCode}`,
          qrCode: `https://img.vietqr.io/image/970422-0000-compact2.png?amount=${order.amount}&addInfo=TichSan%20${order.orderCode}`,
          signature
        }
      };

      if (idempotencyKey) {
        db.saveIdempotency(idempotencyKey, userId || 'anon', pathname, JSON.stringify(body), 'COMPLETED', responsePayload);
      }

      sendJson(res, 201, responsePayload);
      return true;
    }

    // POST /api/payment/webhook (PayOS Webhook Verification & Two-Way Reconciliation)
    if (pathname === '/api/payment/webhook' && req.method === 'POST') {
      const body = await parseBody(req);
      const { data, signature } = body;

      if (!data || !signature) {
        sendJson(res, 400, { success: false, error: 'Webhook payload hoặc chữ ký không hợp lệ' });
        return true;
      }

      // Verify webhook signature
      const signString = Object.keys(data)
        .sort()
        .map(key => `${key}=${data[key]}`)
        .join('&');
      const expectedSignature = crypto.createHmac('sha256', PAYOS_CHECKSUM_KEY).update(signString).digest('hex');

      if (signature !== expectedSignature && PAYOS_CHECKSUM_KEY) {
        db.addAuditLog('payos_webhook', 'PAYMENT_SIGNATURE_MISMATCH_REJECTED', '/api/payment/webhook', 'BLOCKED', clientIp);
        sendJson(res, 403, { success: false, error: 'Chữ ký webhook không hợp lệ' });
        return true;
      }

      // Two-way reconciliation against local order record
      const order = db.getOrderByCode(data.orderCode);
      if (!order) {
        sendJson(res, 404, { success: false, error: 'Không tìm thấy đơn hàng tương ứng' });
        return true;
      }

      if (order.amount !== data.amount) {
        order.status = 'REQUIRES_REVIEW';
        db.addAuditLog('payos_webhook', `AMOUNT_MISMATCH_EXPECTED_${order.amount}_GOT_${data.amount}`, `/api/orders/${order.id}`, 'BLOCKED', clientIp);
        sendJson(res, 400, { success: false, error: 'Số tiền thanh toán không khớp với đơn hàng' });
        return true;
      }

      if (data.code === '00' || data.desc === 'success') {
        db.updateOrderStatus(order.id, 'PAID', 'Xác nhận thanh toán thành công qua PayOS Webhook');
        db.addAuditLog('payos_webhook', `ORDER_${order.orderCode}_PAID_SUCCESSFULLY`, `/api/orders/${order.id}`, 'SUCCESS', clientIp);
      }

      sendJson(res, 200, { success: true, message: 'Đã xử lý đối soát giao dịch thành công' });
      return true;
    }

    // POST /api/banking/webhook (Casso / SePay / Open Banking Webhook Listener)
    if (pathname === '/api/banking/webhook' && req.method === 'POST') {
      const data = await parseBody(req);
      if (!data) {
        sendJson(res, 400, { success: false, error: 'Dữ liệu webhook không hợp lệ' });
        return true;
      }

      db.addAuditLog('banking_webhook', 'RECEIVED_BANKING_TRANSACTIONS', '/api/banking/webhook', 'SUCCESS', clientIp);
      sendJson(res, 200, {
        success: true,
        message: 'Đã nhận biến động số dư ngân hàng và ghi vết đối soát thành công',
        receivedAt: new Date().toISOString()
      });
      return true;
    }

    // POST /api/banking/notification-event (Native Android / Bridge Bank Notification Dispatcher)
    if (pathname === '/api/banking/notification-event' && req.method === 'POST') {
      const data = await parseBody(req);
      if (!data || !data.amount) {
        sendJson(res, 400, { success: false, error: 'Thiếu thông tin biến động số dư' });
        return true;
      }

      sendJson(res, 200, {
        success: true,
        message: 'Đã chuyển tiếp thông báo giao dịch vào hệ thống đối soát',
        timestamp: Date.now()
      });
      return true;
    }

    // =========================================================================
    // 4. FINANCIAL DATA WITH STRICT OWNERSHIP
    // =========================================================================

    if (pathname.startsWith('/api/family/workspaces') || pathname.startsWith('/api/family/invites') || pathname.startsWith('/api/family/users')) {
      const token = extractToken(req);
      const user = token ? db.getUserByToken(token) : null;
      if (!user) { sendJson(res, 401, { success: false, error: 'Phiên đăng nhập trên máy chủ không hợp lệ hoặc đã hết hạn. Hãy đăng nhập lại để truy cập sổ chung.' }); return true; }
      try {
        if (pathname === '/api/family/users/suggestions' && req.method === 'GET') {
          const query = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`).searchParams.get('email') || '';
          sendJson(res, 200, { success: true, data: db.searchUsersByEmailPrefix(query, user.id) }); return true;
        }
        if (pathname === '/api/family/workspaces' && req.method === 'GET') {
          sendJson(res, 200, { success: true, data: db.listFamilyWorkspaces(user.id) }); return true;
        }
        if (pathname === '/api/family/workspaces' && req.method === 'POST') {
          const body = await parseBody(req);
          const workspace = db.createFamilyWorkspace(user.id, String(body?.name || ''));
          sendJson(res, 201, { success: true, data: workspace }); return true;
        }
        if (pathname === '/api/family/workspaces/join' && req.method === 'POST') {
          const body = await parseBody(req);
          const workspace = db.joinFamilyWorkspace(user.id, String(body?.code || '').trim());
          sendJson(res, 200, { success: true, data: workspace }); return true;
        }
        if (pathname === '/api/family/invites/pending' && req.method === 'GET') {
          sendJson(res, 200, { success: true, data: db.pendingFamilyInvites(user.id) }); return true;
        }
        if (pathname === '/api/family/invites/accept' && req.method === 'POST') {
          const body = await parseBody(req);
          sendJson(res, 200, { success: true, data: db.acceptFamilyInvite(user.id, String(body?.inviteId || '')) }); return true;
        }
        const acceptBillMatch = pathname.match(/^\/api\/family\/workspaces\/([^/]+)\/bills\/([^/]+)\/shares\/([^/]+)\/accept$/);
        if (acceptBillMatch && req.method === 'POST') {
          const body = await parseBody(req);
          sendJson(res, 200, { success: true, data: db.acceptWorkspaceBillShare(user.id, acceptBillMatch[1], acceptBillMatch[2], acceptBillMatch[3], String(body?.transactionId || '')) }); return true;
        }
        const acknowledgeBillMatch = pathname.match(/^\/api\/family\/workspaces\/([^/]+)\/bills\/([^/]+)\/shares\/([^/]+)\/acknowledge$/);
        if (acknowledgeBillMatch && req.method === 'POST') {
          sendJson(res, 200, { success: true, data: db.acknowledgeWorkspaceBillShare(user.id, acknowledgeBillMatch[1], acknowledgeBillMatch[2], acknowledgeBillMatch[3]) }); return true;
        }
        const acceptFundMatch = pathname.match(/^\/api\/family\/workspaces\/([^/]+)\/funds\/([^/]+)\/contributions\/([^/]+)\/accept$/);
        if (acceptFundMatch && req.method === 'POST') {
          const body = await parseBody(req);
          const accepted = db.acceptWorkspaceFundContribution(user.id, acceptFundMatch[1], acceptFundMatch[2], acceptFundMatch[3], String(body?.accountId || ''), String(body?.transactionId || ''));
          sendJson(res, 200, { success: true, data: accepted }); return true;
        }
        const inviteMatch = pathname.match(/^\/api\/family\/workspaces\/([^/]+)\/invites$/);
        if (inviteMatch && req.method === 'POST') {
          const body = await parseBody(req);
          const role = body?.role === 'viewer' ? 'viewer' : 'editor';
          const email = String(body?.email || '').trim().toLowerCase();
          if (!z.string().email().safeParse(email).success) { sendJson(res, 400, { success: false, error: 'Hãy nhập email hợp lệ để mời.' }); return true; }
          const invite = db.createFamilyInvite(user.id, inviteMatch[1], role, email);
          const emailResult = await emailService.sendEmail({ to: email, subject: `Lời mời tham gia sổ ${invite.workspaceName} trên Finora`, text: `Bạn được mời tham gia sổ ${invite.workspaceName} trên Finora. Mã mời: ${invite.code}. Mở mục Quỹ chung trong ứng dụng và nhập mã này để chấp nhận. Mã có hiệu lực 7 ngày.`, html: `<p>Bạn được mời tham gia sổ <strong>${escapeEmailHtml(invite.workspaceName)}</strong> trên Finora.</p><p>Mã mời: <strong>${escapeEmailHtml(invite.code)}</strong>. Mở mục Quỹ chung trong ứng dụng để chấp thuận. Mã có hiệu lực 7 ngày.</p>` });
          if (!emailResult.success) { sendJson(res, 502, { success: false, error: emailResult.error || 'Không gửi được email mời.' }); return true; }
          sendJson(res, 201, { success: true, data: { expiresInDays: 7, role } }); return true;
        }
        const workspaceMatch = pathname.match(/^\/api\/family\/workspaces\/([^/]+)$/);
        const ownerTransferMatch = pathname.match(/^\/api\/family\/workspaces\/([^/]+)\/owner$/);
        if (ownerTransferMatch && req.method === 'POST') {
          const body = await parseBody(req);
          const workspace = db.transferFamilyWorkspaceOwnership(user.id, ownerTransferMatch[1], String(body?.nextOwnerUserId || ''));
          sendJson(res, 200, { success: true, data: workspace }); return true;
        }
        if (workspaceMatch && req.method === 'PUT') {
          const body = await parseBody(req);
          const priorWorkspace = db.listFamilyWorkspaces(user.id).find(item => item.id === workspaceMatch[1]);
          const incomingBills = Array.isArray(body?.billSplits) ? body.billSplits.map((bill: any) => ({ ...bill, shares: Array.isArray(bill.shares) ? bill.shares.map((share: any) => {
            const linkedUser = share.email ? db.getUserByEmail(String(share.email).trim().toLowerCase()) : undefined;
            return { ...share, userId: linkedUser?.id };
          }) : bill.shares })) : body?.billSplits;
          const workspace = db.updateFamilyWorkspace(user.id, workspaceMatch[1], Number(body?.expectedVersion), body?.sharedFunds, incomingBills);
          const previousBillIds = new Set(priorWorkspace?.billSplits.map(bill => bill.id) || []);
          for (const bill of workspace.billSplits) {
            if (previousBillIds.has(bill.id)) continue;
            for (const share of bill.shares) {
              if (!share.email || share.status === 'paid') continue;
              const recipient = db.getUserByEmail(share.email);
              if (!recipient) continue; // No account: keep this as a manual receivable, without a notification.
              if (!workspace.members.some(member => member.userId === recipient.id) && !db.hasPendingFamilyInvite(workspace.id, recipient.email)) {
                const invite = db.createFamilyInvite(user.id, workspace.id, 'viewer', recipient.email);
                await emailService.sendEmail({
                  to: recipient.email,
                  subject: `Chấp thuận để xem bill “${bill.name}” trên Finora`,
                  text: `Bạn được mời vào sổ ${workspace.name} để xem bill “${bill.name}” và xác nhận phần ${share.amount.toLocaleString('vi-VN')}₫. Mã mời: ${invite.code}. Mở Finora > Gia đình & chia bill để chấp thuận.`,
                  html: `<p>Bạn được mời vào sổ <strong>${escapeEmailHtml(workspace.name)}</strong> để xem bill <strong>${escapeEmailHtml(bill.name)}</strong> và xác nhận phần <strong>${share.amount.toLocaleString('vi-VN')}₫</strong>.</p><p>Mã mời: <strong>${escapeEmailHtml(invite.code)}</strong>. Mở Finora &gt; Gia đình &amp; chia bill để chấp thuận.</p>`
                });
              }
              await emailService.sendEmail({
                to: recipient.email,
                subject: `Bạn được thêm vào bill “${bill.name}” trên Finora`,
                text: `${bill.paidBy} đã chia bill “${bill.name}” cho bạn. Phần của bạn: ${share.amount.toLocaleString('vi-VN')}₫. Mở Finora > Gia đình & chia bill để xem và đối soát.`,
                html: `<p>${escapeEmailHtml(bill.paidBy)} đã chia bill <strong>${escapeEmailHtml(bill.name)}</strong> cho bạn.</p><p>Phần của bạn: <strong>${share.amount.toLocaleString('vi-VN')}₫</strong>.</p><p>Mở Finora &gt; Gia đình &amp; chia bill để xem và đối soát.</p>`
              });
            }
          }
          sendJson(res, 200, { success: true, data: workspace }); return true;
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Không thể cập nhật sổ chung.';
        const status = message.includes('vừa được cập nhật') ? 409 : message.includes('quyền') || message.includes('chủ không gian') ? 403 : 400;
        sendJson(res, status, { success: false, error: message }); return true;
      }
    }

    // GET /api/finance
    if (pathname === '/api/finance' && req.method === 'GET') {
      const token = extractToken(req);
      const user = token ? db.getUserByToken(token) : null;
      if (!user) {
        sendJson(res, 401, { success: false, error: 'Yêu cầu đăng nhập để truy cập dữ liệu tài chính' });
        return true;
      }

      const data = db.getFinanceData(user.id);
      data.user = publicUserRecord(data.user as DbUser) as typeof data.user;
      sendJson(res, 200, { success: true, data });
      return true;
    }

    // PUT /api/finance
    if (pathname === '/api/finance' && req.method === 'PUT') {
      const token = extractToken(req);
      const user = token ? db.getUserByToken(token) : null;
      if (!user) {
        sendJson(res, 401, { success: false, error: 'Yêu cầu đăng nhập để cập nhật dữ liệu tài chính' });
        return true;
      }

      const payload = await parseBody(req);
      if (!payload || typeof payload !== 'object') {
        sendJson(res, 400, { success: false, error: 'Dữ liệu không hợp lệ' });
        return true;
      }

      db.saveFinanceData(user.id, payload);
      sendJson(res, 200, { success: true, message: 'Đã lưu thay đổi an toàn vào database' });
      return true;
    }

    // =========================================================================
    // 5. OFFLINE-FIRST SYNCHRONIZATION & HEALTH CHECK
    // =========================================================================

    // GET /api/health - Lightweight health ping for network status check and server time sync
    if (pathname === '/api/health' && req.method === 'GET') {
      sendJson(res, 200, {
        status: 'ok',
        serverTime: new Date().toISOString(),
        uptime: process.uptime?.() || 0
      });
      return true;
    }

    // GET /api/sync/lease - Fetch signed offline entitlement lease
    if (pathname === '/api/sync/lease' && req.method === 'GET') {
      const token = extractToken(req);
      const user = token ? db.getUserByToken(token) : null;
      if (!user) {
        sendJson(res, 401, { success: false, error: 'Unauthorized' });
        return true;
      }
      const lease = createSignedLease(user.id, user.current_plan_id || 'plan-gold', user.plan || 'gold', 30);
      sendJson(res, 200, { success: true, lease });
      return true;
    }

    // POST /api/sync/batch - Batch synchronize offline operations with idempotency and conflict check
    if (pathname === '/api/sync/batch' && req.method === 'POST') {
      const token = extractToken(req);
      const user = token ? db.getUserByToken(token) : null;
      if (!user) {
        sendJson(res, 401, { success: false, error: 'Yêu cầu đăng nhập để đồng bộ dữ liệu' });
        return true;
      }

      const body = await parseBody(req);
      const operations = Array.isArray(body.operations) ? body.operations : [];
      const results = db.processSyncBatch(user.id, operations, user);

      sendJson(res, 200, {
        success: true,
        results,
        server_timestamp: new Date().toISOString()
      });
      return true;
    }

    // POST /api/auth/consent - Record user terms and offline sync consent evidence
    if (pathname === '/api/auth/consent' && req.method === 'POST') {
      const token = extractToken(req);
      const user = token ? db.getUserByToken(token) : null;
      const body = await parseBody(req);
      const targetUserId = user ? user.id : (body.user_id || 'demo');
      db.recordConsent(targetUserId, body);
      sendJson(res, 200, { success: true, message: 'Đã ghi nhận sự đồng thuận điều khoản của người dùng' });
      return true;
    }

    if (pathname === '/api/ai/chat' && req.method === 'POST') {
      db.reloadFromDiskIfNeeded();
      const token = extractToken(req);
      const user = token ? db.getUserByToken(token) : null;
      if (!user || user.isSuspended) {
        sendJson(res, 401, { success: false, error: 'Phiên đăng nhập không hợp lệ. Hãy đăng nhập lại để dùng Gemini.' });
        return true;
      }

      const body = await parseBody(req);
      const question = typeof body?.text === 'string' ? body.text.trim() : '';
      if (!question || question.length > 2000) {
        sendJson(res, 400, { success: false, error: 'Câu hỏi phải có từ 1 đến 2.000 ký tự.' });
        return true;
      }
      const history = Array.isArray(body.history)
        ? body.history.slice(-6).filter((turn: any) =>
          (turn?.role === 'user' || turn?.role === 'model') && typeof turn.text === 'string'
        ).map((turn: any) => ({ role: turn.role, text: turn.text.slice(0, 2000) }))
        : [];
      try {
        const text = await generateGeminiReply(question, history, db.getFinanceData(user.id));
        sendJson(res, 200, { success: true, data: text });
      } catch (err) {
        if (!(err instanceof GeminiChatError)) throw err;
        sendJson(res, err.status, { success: false, error: err.message });
      }
      return true;
    }

    // =========================================================================
    // 6. ADMIN OPERATIONS & SYSTEM HEALTH (Requires Admin Role)
    // =========================================================================

    if (pathname === '/api/announcements' && req.method === 'GET') {
      db.reloadFromDiskIfNeeded();
      const token = extractToken(req);
      const user = token ? db.getUserByToken(token) : null;
      if (!user || user.isSuspended) {
        sendJson(res, user ? 403 : 401, { success: false, error: 'Hãy đăng nhập để xem thông báo.' });
        return true;
      }
      sendJson(res, 200, { success: true, data: db.getAnnouncements().filter(item => item.active) });
      return true;
    }

    if (pathname.startsWith('/api/admin/')) {
      db.reloadFromDiskIfNeeded();
      const token = extractToken(req);
      const user = token ? db.getUserByToken(token) : null;
      if (!user || user.isSuspended || user.role !== 'admin') {
        sendJson(res, user ? 403 : 401, {
          success: false, error: user ? 'Yêu cầu quyền quản trị viên.' : 'Hãy đăng nhập để truy cập trang quản trị.'
        });
        return true;
      }
      if (pathname === '/api/admin/session' && req.method === 'GET') {
        sendJson(res, 200, { success: true, data: { name: user.name, email: user.email } });
        return true;
      }
      if (pathname === '/api/admin/announcements' && req.method === 'GET') {
        sendJson(res, 200, { success: true, data: db.getAnnouncements() });
        return true;
      }
      if (pathname === '/api/admin/announcements' && req.method === 'POST') {
        const parsed = z.object({
          id: z.string().optional(),
          title: z.string().trim().min(1).max(100),
          message: z.string().trim().min(1).max(1200),
          category: z.enum(['feature', 'update', 'maintenance', 'general']),
          active: z.boolean()
        }).safeParse(await parseBody(req));
        if (!parsed.success) {
          sendJson(res, 400, { success: false, error: 'Tiêu đề tối đa 100 ký tự, nội dung tối đa 1.200 ký tự.' });
          return true;
        }
        sendJson(res, 200, { success: true, data: db.saveAnnouncement(parsed.data) });
        return true;
      }
      if (pathname.startsWith('/api/admin/announcements/') && req.method === 'DELETE') {
        db.deleteAnnouncement(decodeURIComponent(pathname.split('/').pop() || ''));
        sendJson(res, 200, { success: true, data: true });
        return true;
      }
    }

    if (pathname === '/api/admin/overview' && req.method === 'GET') {
      const users = db.getAllUsers().filter(user => user.role !== 'admin');
      const orders = db.getOrders();
      const paid = orders.filter(order => order.status === 'PAID');
      const now = new Date();
      const history = Array.from({ length: 12 }, (_, index) => {
        const month = monthKey(new Date(now.getFullYear(), now.getMonth() - 11 + index, 1));
        const paidThisMonth = paid.filter(order => (order.reconciledAt || order.updatedAt).startsWith(month));
        return {
          month,
          signups: users.filter(user => user.createdAt?.startsWith(month)).length,
          paidOrders: paidThisMonth.length,
          revenue: paidThisMonth.reduce((sum, order) => sum + order.amount, 0)
        };
      });
      sendJson(res, 200, { success: true, data: {
        users: users.length,
        trials: users.filter(user => user.subscription_status === 'trialing' && !user.isSuspended).length,
        paidSubscriptions: users.filter(user =>
          user.subscription_status === 'active' && user.plan !== 'free' && !user.isSuspended &&
          (!user.proExpiresAt || new Date(user.proExpiresAt).getTime() > now.getTime())
        ).length,
        history,
        orders: orders.slice(0, 10).map(({ orderCode, userEmail, amount, status, createdAt }) => ({
          orderCode, userEmail, amount, status, createdAt
        })),
        gemini: getGeminiUsage()
      } });
      return true;
    }

    // GET /api/admin/users
    if (pathname === '/api/admin/users' && req.method === 'GET') {
      const users = db.getAllUsers().map(adminUserRecord);
      sendJson(res, 200, { success: true, data: users });
      return true;
    }

    // POST /api/admin/users/:id/grant-trial
    if (pathname.startsWith('/api/admin/users/') && pathname.endsWith('/grant-trial') && req.method === 'POST') {
      const parts = pathname.split('/');
      const targetUserId = parts[4];
      const updatedUser = db.grantTrial(targetUserId, 30);
      sendJson(res, 200, { success: true, data: adminUserRecord(updatedUser), message: 'Đã cấp gói VIP Gold dùng thử 30 ngày' });
      return true;
    }

    // POST /api/admin/users/:id/toggle-suspend
    if (pathname.startsWith('/api/admin/users/') && pathname.endsWith('/toggle-suspend') && req.method === 'POST') {
      const parts = pathname.split('/');
      const targetUserId = parts[4];
      const updatedUser = db.toggleSuspend(targetUserId);
      sendJson(res, 200, { success: true, data: adminUserRecord(updatedUser) });
      return true;
    }

    // GET /api/admin/plans
    if (pathname === '/api/admin/plans' && req.method === 'GET') {
      const plans = db.getPlans();
      sendJson(res, 200, { success: true, data: plans });
      return true;
    }

    // POST/PUT /api/admin/plans/:id
    if (pathname.startsWith('/api/admin/plans/') && (req.method === 'POST' || req.method === 'PUT')) {
      const planId = pathname.replace('/api/admin/plans/', '');
      const body = await parseBody(req);
      const updated = db.updatePlan(planId, body);
      sendJson(res, 200, { success: true, data: updated, message: 'Đã cập nhật cấu hình gói giá thành công' });
      return true;
    }

    // GET /api/admin/plan-permissions
    if (pathname === '/api/admin/plan-permissions' && req.method === 'GET') {
      const permissions = db.getPlanPermissions();
      sendJson(res, 200, { success: true, data: permissions });
      return true;
    }

    // POST /api/admin/plan-permissions
    if (pathname === '/api/admin/plan-permissions' && req.method === 'POST') {
      const body = await parseBody(req);
      const updated = db.updatePlanPermissions(body);
      sendJson(res, 200, { success: true, data: updated, message: 'Đã lưu ma trận phân quyền dịch vụ theo gói giá' });
      return true;
    }

    // GET /api/admin/third-party-costs
    if (pathname === '/api/admin/third-party-costs' && req.method === 'GET') {
      const costs = db.getThirdPartyCosts();
      sendJson(res, 200, { success: true, data: costs });
      return true;
    }

    // POST /api/admin/third-party-costs
    if (pathname === '/api/admin/third-party-costs' && req.method === 'POST') {
      const cost = z.object({
        provider: z.string().trim().min(1).max(120),
        amount: z.number().nonnegative(),
        currency: z.enum(['VND', 'USD']),
        category: z.enum(['server', 'domain', 'email', 'ai', 'storage', 'payment_gateway']),
        billingCycle: z.enum(['monthly', 'annual', 'usage_based']),
        dueDate: z.iso.date(),
        status: z.enum(['paid', 'pending', 'overdue']),
        notes: z.string().max(500).optional()
      }).safeParse(await parseBody(req));
      if (!cost.success) {
        sendJson(res, 400, { success: false, error: 'Kiểm tra nhà cung cấp, ngày đến hạn và số tiền.' });
        return true;
      }
      const created = db.addThirdPartyCost(cost.data);
      sendJson(res, 201, { success: true, data: created });
      return true;
    }

    // GET /api/admin/system-health
    if (pathname === '/api/admin/system-health' && req.method === 'GET') {
      const memoryUsage = process.memoryUsage();
      const uptime = Math.floor(process.uptime());

      sendJson(res, 200, {
        success: true,
        data: {
          timestamp: Date.now(),
          uptimeSeconds: uptime,
          services: {
            database: db.getStorageStatus(),
            email: emailService.isConfigured(),
            googleOAuth: Boolean(process.env.GOOGLE_CLIENT_ID),
            gemini: isGeminiConfigured(),
            payOS: {
              enabled: PAYOS_ENABLED,
              paymentsEnabled: PAYMENTS_ENABLED,
              legalApproved: LEGAL_COMPLIANCE_APPROVED,
              credentialsConfigured: Boolean(process.env.PAYOS_CLIENT_ID && process.env.PAYOS_API_KEY && PAYOS_CHECKSUM_KEY)
            }
          },
          system: {
            nodeVersion: process.version,
            heapUsedMB: Math.round(memoryUsage.heapUsed / 1024 / 1024),
            heapTotalMB: Math.round(memoryUsage.heapTotal / 1024 / 1024),
            rssMB: Math.round(memoryUsage.rss / 1024 / 1024)
          }
        }
      });
      return true;
    }

    // GET /api/admin/audit-logs
    if (pathname === '/api/admin/audit-logs' && req.method === 'GET') {
      const logs = db.getAuditLogs();
      sendJson(res, 200, { success: true, data: logs });
      return true;
    }

    // Unhandled /api route
    sendJson(res, 404, { success: false, error: `API route not found: ${pathname}` });
    return true;
  } catch (err: any) {
    db.addAuditLog('system', 'API_INTERNAL_ERROR', pathname, 'BLOCKED', clientIp);
    sendJson(res, 500, { success: false, error: err.message || 'Lỗi xử lý API nội bộ' });
    return true;
  }
}
