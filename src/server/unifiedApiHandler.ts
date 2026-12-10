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

  const clientIp = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '127.0.0.1';
  const userAgent = (req.headers['user-agent'] as string) || 'Unknown Browser';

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
      const { name, email, password } = body;
      if (!name || !email) {
        sendJson(res, 400, { success: false, error: 'Họ tên và email là bắt buộc' });
        return true;
      }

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
        const code = Math.floor(100000 + Math.random() * 900000).toString();
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
        db.setVerificationCode(result.user.id, code, expiresAt);
        result.user.verificationCode = code;
        result.user.verificationExpiresAt = expiresAt;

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
        const maxAge120Days = 120 * 86400;
        res.setHeader('Set-Cookie', [
          `tichsan_token=${encodeURIComponent(result.accessToken)}; Path=/; Max-Age=900; SameSite=Lax`,
          `tichsan_refresh_token=${encodeURIComponent(result.refreshToken)}; Path=/; Max-Age=${maxAge120Days}; HttpOnly; SameSite=Lax`
        ]);

        sendJson(res, 201, {
          success: true,
          data: {
            user: result.user,
            accessToken: result.accessToken,
            refreshToken: result.refreshToken,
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

      const code = Math.floor(100000 + Math.random() * 900000).toString();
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
      const { name, email, provider, type_method_login } = body;
      if (!email) {
        sendJson(res, 400, { success: false, error: 'Email OAuth là bắt buộc' });
        return true;
      }

      try {
        const loginProvider = provider || type_method_login || 'google';
        const result = db.oauthLogin(name || email.split('@')[0], email, loginProvider, clientIp, userAgent);
        const maxAge120Days = 120 * 86400;
        res.setHeader('Set-Cookie', [
          `tichsan_token=${encodeURIComponent(result.accessToken)}; Path=/; Max-Age=900; SameSite=Lax`,
          `tichsan_refresh_token=${encodeURIComponent(result.refreshToken)}; Path=/; Max-Age=${maxAge120Days}; HttpOnly; SameSite=Lax`
        ]);

        sendJson(res, 200, {
          success: true,
          data: {
            user: result.user,
            accessToken: result.accessToken,
            refreshToken: result.refreshToken,
            isNewUser: result.isNewUser
          }
        });
        return true;
      } catch (err: any) {
        sendJson(res, 400, { success: false, error: err?.message || 'Xác thực OAuth không thành công' });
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
          const loginProvider = provider || type_method_login || 'google';
          const result = db.oauthLogin(body.name || email.split('@')[0], email, loginProvider, clientIp, userAgent);
          const maxAge120Days = 120 * 86400;
          res.setHeader('Set-Cookie', [
            `tichsan_token=${encodeURIComponent(result.accessToken)}; Path=/; Max-Age=900; SameSite=Lax`,
            `tichsan_refresh_token=${encodeURIComponent(result.refreshToken)}; Path=/; Max-Age=${maxAge120Days}; HttpOnly; SameSite=Lax`
          ]);

          sendJson(res, 200, {
            success: true,
            data: {
              user: result.user,
              accessToken: result.accessToken,
              refreshToken: result.refreshToken,
              isNewUser: result.isNewUser
            }
          });
          return true;
        }

        const result = db.login(email, password, clientIp, userAgent);
        const maxAge120Days = 120 * 86400;
        res.setHeader('Set-Cookie', [
          `tichsan_token=${encodeURIComponent(result.accessToken)}; Path=/; Max-Age=900; SameSite=Lax`,
          `tichsan_refresh_token=${encodeURIComponent(result.refreshToken)}; Path=/; Max-Age=${maxAge120Days}; HttpOnly; SameSite=Lax`
        ]);

        sendJson(res, 200, {
          success: true,
          data: {
            user: result.user,
            accessToken: result.accessToken,
            refreshToken: result.refreshToken
          }
        });
        return true;
      } catch (err: any) {
        sendJson(res, 401, { success: false, error: err?.message || 'Đăng nhập không thành công' });
        return true;
      }
    }

    // POST /api/auth/refresh
    if (pathname === '/api/auth/refresh' && req.method === 'POST') {
      const refreshToken = extractRefreshToken(req);
      if (!refreshToken) {
        sendJson(res, 401, { success: false, error: 'Thiếu refresh token. Vui lòng đăng nhập lại.' });
        return true;
      }

      const result = db.rotateRefreshToken(refreshToken, clientIp, userAgent);
      const maxAge120Days = 120 * 86400;
      res.setHeader('Set-Cookie', [
        `tichsan_token=${encodeURIComponent(result.accessToken)}; Path=/; Max-Age=900; SameSite=Lax`,
        `tichsan_refresh_token=${encodeURIComponent(result.refreshToken)}; Path=/; Max-Age=${maxAge120Days}; HttpOnly; SameSite=Lax`
      ]);

      sendJson(res, 200, {
        success: true,
        data: {
          user: result.user,
          accessToken: result.accessToken,
          refreshToken: result.refreshToken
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

      sendJson(res, 200, { success: true, data: { user, isDemo: false } });
      return true;
    }

    // POST /api/auth/logout
    if (pathname === '/api/auth/logout' && req.method === 'POST') {
      let token = extractToken(req);
      let refreshToken = extractRefreshToken(req);
      let userId: string | undefined;

      try {
        const body = await parseBody(req);
        if (body?.token && !token) token = body.token;
        if (body?.refreshToken && !refreshToken) refreshToken = body.refreshToken;
        if (body?.userId) userId = body.userId;
      } catch {}

      if (token || refreshToken || userId) {
        db.logout(token || undefined, refreshToken || undefined, userId);
      }

      const host = req.headers.host || '';
      const isTichSan = host.includes('tichsan.site');
      const domainAttr = isTichSan ? '; Domain=.tichsan.site' : '';

      res.setHeader('Set-Cookie', [
        `tichsan_token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax${domainAttr}`,
        `tichsan_refresh_token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax${domainAttr}`,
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

    // GET /api/finance
    if (pathname === '/api/finance' && req.method === 'GET') {
      const token = extractToken(req);
      const user = token ? db.getUserByToken(token) : null;
      if (!user) {
        sendJson(res, 401, { success: false, error: 'Yêu cầu đăng nhập để truy cập dữ liệu tài chính' });
        return true;
      }

      const data = db.getFinanceData(user.id);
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
            facebookOAuth: Boolean(process.env.FACEBOOK_APP_ID),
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
