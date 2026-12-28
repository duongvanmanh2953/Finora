import { recordFundPeriod } from '../../lib/fundSchedule';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { FinanceData, User } from '../../types';
import type { FamilyWorkspace } from '../../types/familyWorkspace';
import { seed } from '../../mocks/data';
import { todayKey, uid } from '../../lib/finance';
import { auditCollectionChanges } from '../../lib/activityAudit';
import { hashPassword, verifyPassword, hashToken, generateSecureToken } from '../auth/security';

export interface DbUser extends User {
  role?: 'user' | 'admin';
  passwordHash?: string;
  isSuspended: boolean;
  createdAt: string;
  lastActive: string;
  mustChangePassword?: boolean;
  lastAdminResetTimestamp?: number;
  emailVerified?: boolean;
  verificationCode?: string;
  verificationExpiresAt?: string;
  type_method_login?: string;
}

export interface RefreshTokenSession {
  id: string;
  userId: string;
  tokenHash: string;
  ip: string;
  userAgent: string;
  createdAt: number;
  expiresAt: number; // Max 120 days
  isRevoked: boolean;
  replacedByTokenHash?: string; // For reuse detection
}

export interface AccessTokenSession {
  userId: string;
  expiresAt: number;
}

export interface NativeHandoffRecord {
  userId: string;
  expiresAt: number;
}

export interface SubscriptionPlan {
  id: string;
  code: 'FREE' | 'VIP_GOLD' | 'PRO';
  name: string;
  price: number;
  originalPrice?: number;
  billingPeriod: string;
  billingCycle: 'monthly' | 'annual';
  badge?: string;
  features: string[];
  isActive: boolean;
  tier: 'free' | 'pro' | 'gold';
}

export interface PaymentOrder {
  id: string;
  orderCode: number;
  userId: string;
  userEmail: string;
  planId: string;
  amount: number;
  currency: 'VND';
  status: 'CREATED' | 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED' | 'FAILED' | 'REFUNDED' | 'REQUIRES_REVIEW';
  paymentLinkId?: string;
  checkoutUrl?: string;
  qrCode?: string;
  idempotencyKey?: string;
  payosTransactionId?: string;
  reconciledAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IdempotencyRecord {
  key: string;
  scope: string;
  endpoint: string;
  requestHash: string;
  status: 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
  response?: any;
  createdAt: number;
  expiresAt: number;
}

export interface ThirdPartyCost {
  id: string;
  provider: string;
  category: 'server' | 'domain' | 'email' | 'ai' | 'storage' | 'payment_gateway';
  amount: number;
  currency: 'VND' | 'USD';
  billingCycle: 'monthly' | 'annual' | 'usage_based';
  dueDate: string;
  status: 'paid' | 'pending' | 'overdue';
  invoiceUrl?: string;
  approvedBy?: string;
  createdAt: string;
  paidAt?: string;
  notes?: string;
}

export interface AuditLogEntry {
  id: string;
  admin: string;
  action: string;
  resource: string;
  status: 'SUCCESS' | 'BLOCKED';
  ip: string;
  time: string;
  timestamp: number;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  category: 'feature' | 'update' | 'maintenance' | 'general';
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DatabaseSchema {
  users: Record<string, DbUser>;
  financeData: Record<string, FinanceData>;
  sessions: Record<string, AccessTokenSession>; // HMAC token hash -> short-lived session
  refreshTokens: Record<string, RefreshTokenSession>; // tokenHash -> session
  nativeHandoffs: Record<string, NativeHandoffRecord>; // one-time code hash -> user
  plans: Record<string, SubscriptionPlan>;
  orders: Record<string, PaymentOrder>;
  idempotency: Record<string, IdempotencyRecord>;
  thirdPartyCosts: ThirdPartyCost[];
  auditLogs: AuditLogEntry[];
  planPermissions?: Record<string, string[]>;
  announcements?: Announcement[];
  familyWorkspaces?: Record<string, FamilyWorkspace & { invitations: Array<{ id?: string; tokenHash: string; role: 'editor' | 'viewer'; expiresAt: number; email?: string }> }>;
}

const isTestEnv = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);
const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = isTestEnv ? path.join(DATA_DIR, 'finora_test_db.json') : path.join(DATA_DIR, 'finora_db.json');
const MAX_SESSION_DAYS = 120;
const ACCESS_TOKEN_TTL_MS = 15 * 60 * 1000;

function applyStoragePermissions(target: string, mode: number): void {
  try {
    fs.chmodSync(target, mode);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (!code || !['EPERM', 'ENOTSUP', 'EOPNOTSUPP', 'EROFS'].includes(code)) throw error;
    console.warn(`[TichSanDatabase] Cannot set permissions on ${target} (${code}); verify ownership and filesystem permissions.`);
  }
}

function databaseEncryptionKey(): Buffer | null {
  const configured = process.env.DB_ENCRYPTION_KEY?.trim();
  if (!configured) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('DB_ENCRYPTION_KEY is required in production (32-byte hex key).');
    }
    return null;
  }
  if (!/^[a-f0-9]{64}$/i.test(configured)) {
    throw new Error('DB_ENCRYPTION_KEY must be exactly 64 hexadecimal characters.');
  }
  return Buffer.from(configured, 'hex');
}

function decodeDatabase(raw: string): DatabaseSchema {
  let parsed: any;
  try { parsed = JSON.parse(raw); } catch { throw new Error('Database file is not valid JSON/encrypted data.'); }
  if (parsed?._encryption !== 'aes-256-gcm' || parsed?.version !== 1) return parsed as DatabaseSchema;
  const key = databaseEncryptionKey();
  if (!key) throw new Error('DB_ENCRYPTION_KEY is required to decrypt the database.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(parsed.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(parsed.tag, 'base64'));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(parsed.ciphertext, 'base64')),
    decipher.final()
  ]).toString('utf8');
  return JSON.parse(plaintext) as DatabaseSchema;
}

function encodeDatabase(schema: DatabaseSchema): string {
  const key = databaseEncryptionKey();
  const plaintext = JSON.stringify(schema, null, 2);
  if (!key) return plaintext;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return JSON.stringify({
    _encryption: 'aes-256-gcm',
    version: 1,
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    ciphertext: ciphertext.toString('base64')
  });
}

function accessTokenKey(token: string): string {
  return hashToken(`access:${token}`);
}

function createAccessToken(userId: string): { token: string; session: AccessTokenSession } {
  const token = `atk_${generateSecureToken(32)}`;
  return { token, session: { userId, expiresAt: Date.now() + ACCESS_TOKEN_TTL_MS } };
}

class TichSanDatabase {
  private schema: DatabaseSchema;
  private initialized = false;
  private lastMtime = 0;

  constructor() {
    // Fail closed in production before touching the database if encryption is misconfigured.
    if (process.env.NODE_ENV === 'production') databaseEncryptionKey();
    this.schema = {
      users: {},
      financeData: {},
      sessions: {},
      refreshTokens: {},
      nativeHandoffs: {},
      plans: {},
      orders: {},
      idempotency: {},
      thirdPartyCosts: [],
      auditLogs: [],
      announcements: [],
      familyWorkspaces: {}
    };
    this.init();
  }

  public reloadFromDiskIfNeeded(): void {
    try {
      if (!fs.existsSync(DB_FILE)) return;
      const stats = fs.statSync(DB_FILE);
      if (stats.mtimeMs > this.lastMtime) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const loaded = decodeDatabase(raw);
        this.schema = {
          ...this.schema,
          ...loaded,
          users: loaded.users || {},
          financeData: loaded.financeData || {},
          sessions: loaded.sessions || {},
          refreshTokens: loaded.refreshTokens || {},
          nativeHandoffs: loaded.nativeHandoffs || {},
          plans: loaded.plans || {},
          orders: loaded.orders || {},
          idempotency: loaded.idempotency || {},
          thirdPartyCosts: loaded.thirdPartyCosts || [],
          auditLogs: loaded.auditLogs || [],
          announcements: loaded.announcements || [],
          familyWorkspaces: loaded.familyWorkspaces || {}
        };
        // Raw-token sessions from older database formats are intentionally invalidated.
        this.schema.sessions = Object.fromEntries(Object.entries(loaded.sessions || {}).filter(([, value]) =>
          value && typeof value === 'object' && typeof (value as AccessTokenSession).expiresAt === 'number'
        )) as Record<string, AccessTokenSession>;
        this.lastMtime = stats.mtimeMs;
      }
    } catch (err) {
      // Ignore reading error during active concurrent write
    }
  }

  private init() {
    if (this.initialized) return;
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
      }
      applyStoragePermissions(DATA_DIR, 0o700);

      if (fs.existsSync(DB_FILE)) {
        const stats = fs.statSync(DB_FILE);
        this.lastMtime = stats.mtimeMs;
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const loaded = decodeDatabase(raw);
        this.schema = {
          ...this.schema,
          ...loaded,
          refreshTokens: loaded.refreshTokens || {},
          nativeHandoffs: loaded.nativeHandoffs || {},
          plans: loaded.plans || {},
          orders: loaded.orders || {},
          idempotency: loaded.idempotency || {},
          thirdPartyCosts: loaded.thirdPartyCosts || [],
          auditLogs: loaded.auditLogs || []
        };
        // Force a fresh login after migrating legacy raw access-token records.
        this.schema.sessions = Object.fromEntries(Object.entries(loaded.sessions || {}).filter(([, value]) =>
          value && typeof value === 'object' && typeof (value as AccessTokenSession).expiresAt === 'number'
        )) as Record<string, AccessTokenSession>;
        // Purge legacy demo accounts and old demo state
        delete this.schema.users['usr_demo_vip'];
        delete this.schema.users['usr_free_user'];
        delete this.schema.financeData['usr_demo_vip'];
        delete this.schema.financeData['usr_free_user'];
        for (const [uidKey, u] of Object.entries(this.schema.users)) {
          if (
            u.email === 'minhanh@tichsan.site' ||
            u.email === 'minhanh@tichsan.vn' ||
            u.email === 'demo@finora.app' ||
            u.email === 'demo@tichsan.site' ||
            u.email === 'demo@tichsan.vn'
          ) {
            delete this.schema.users[uidKey];
            delete this.schema.financeData[uidKey];
          }
        }
        this.persist();
      } else {
        this.seedInitialData();
        this.persist();
      }

      // Ensure default plans exist
      if (Object.keys(this.schema.plans).length === 0) {
        this.seedDefaultPlans();
        this.persist();
      }

    } catch (error) {
      // Never replace an unreadable database with an apparently usable empty one.
      console.error('[TichSanDatabase] Error initializing database:', error);
      throw error;
    }
    this.initialized = true;
  }

  private persist() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
      }
      applyStoragePermissions(DATA_DIR, 0o700);
      const tmpFile = `${DB_FILE}.tmp`;
      fs.writeFileSync(tmpFile, encodeDatabase(this.schema), { encoding: 'utf-8', mode: 0o600 });
      fs.renameSync(tmpFile, DB_FILE);
      applyStoragePermissions(DB_FILE, 0o600);
      const stats = fs.statSync(DB_FILE);
      this.lastMtime = stats.mtimeMs;
    } catch (err) {
      console.error('[TichSanDatabase] Error persisting database:', err);
      // CLI callers must not report a successful reset unless storage succeeded.
      throw err;
    }
  }

  private seedDefaultPlans() {
    const plans: SubscriptionPlan[] = [
      {
        id: 'plan-free',
        code: 'FREE',
        name: 'Gói Cơ Bản (Free)',
        price: 0,
        billingPeriod: 'Miễn phí vĩnh viễn',
        billingCycle: 'monthly',
        features: [
          'Tối đa 2 tài khoản tiền mặt & ngân hàng',
          'Ghi chép giao dịch không giới hạn',
          '3 danh mục ngân sách chi tiêu',
          '1 mục tiêu tích lũy tài chính',
          'Lưu trữ dữ liệu Local-First bảo mật'
        ],
        isActive: true,
        tier: 'free'
      },
      {
        id: 'plan-trial',
        code: 'VIP_GOLD',
        name: 'Dùng Thử VIP Gold (30 Ngày)',
        price: 0,
        billingPeriod: 'Tặng miễn phí 30 ngày',
        billingCycle: 'monthly',
        badge: 'ƯU ĐÃI CHÀO MỪNG',
        features: [
          'Toàn bộ đặc quyền của Gói Gold VIP',
          'Không giới hạn tài khoản & danh mục',
          'Định giá danh mục đầu tư Realtime',
          'Speedometer Gauges phân tích sức khỏe tài chính',
          'Tự động quay về Free sau 30 ngày (Bảo toàn dữ liệu 100%)'
        ],
        isActive: true,
        tier: 'gold'
      },
      {
        id: 'plan-pro-year',
        code: 'PRO',
        name: 'Tích Sản Pro (Năm)',
        price: 499000,
        originalPrice: 840000,
        billingPeriod: '499.000 ₫/năm (~41k/tháng)',
        billingCycle: 'annual',
        badge: 'TIẾT KIỆM 40%',
        features: [
          'Không giới hạn tài khoản ngân hàng & ví',
          'Tự động ghi nhận giao dịch định kỳ (Auto-recurring)',
          'Đồng bộ giá cổ phiếu HOSE/HNX & Vàng SJC',
          'Xuất báo cáo tài chính Excel & PDF đa kỳ',
          'Hỗ trợ ưu tiên 24/7'
        ],
        isActive: true,
        tier: 'pro'
      },
      {
        id: 'plan-gold-year',
        code: 'VIP_GOLD',
        name: 'Tích Sản VIP Gold (Năm)',
        price: 999000,
        originalPrice: 1800000,
        billingPeriod: '999.000 ₫/năm (~83k/tháng)',
        billingCycle: 'annual',
        badge: 'KHUYÊN DÙNG — TOÀN DIỆN NHẤT',
        features: [
          'Toàn bộ đặc quyền của Gói Pro',
          'Smart Ledger: Phân tách vốn đầu tư chưa thu hồi',
          'Speedometer Gauges 4 cấp độ cảnh báo rủi ro',
          'Tự tính lãi kép danh mục vàng, tiết kiệm & trái phiếu',
          'Trợ lý AI Phân tích dòng tiền không giới hạn',
          'Cố vấn tài chính chuyên biệt'
        ],
        isActive: true,
        tier: 'gold'
      }
    ];

    for (const p of plans) {
      this.schema.plans[p.id] = p;
    }
  }

  private seedInitialData() {
    // Production database: starts clean with zero demo accounts!
    this.schema.users = {};
    this.schema.financeData = {};
    this.schema.sessions = {};
    this.schema.refreshTokens = {};
    this.schema.nativeHandoffs = {};
    this.schema.orders = {};
    this.schema.idempotency = {};

    this.schema.auditLogs = [
      {
        id: 'aud-init-prod',
        admin: 'system',
        action: 'BOOTSTRAP_PRODUCTION_DATABASE',
        resource: '/system/db',
        status: 'SUCCESS',
        ip: '127.0.0.1',
        time: 'Khởi tạo hệ thống chính thức',
        timestamp: Date.now()
      }
    ];

    this.seedDefaultPlans();
  }

  // --- USER AUTHENTICATION & TRIAL MANAGEMENT ---

  public isEmailRegistered(email: string): boolean {
    this.reloadFromDiskIfNeeded();
    const trimmedEmail = email.trim().toLowerCase();
    return Object.values(this.schema.users).some(u => u.email.toLowerCase() === trimmedEmail);
  }

  public setVerificationCode(userId: string, code: string, expiresAt: string): void {
    const user = this.schema.users[userId];
    if (user) {
      user.verificationCode = code;
      user.verificationExpiresAt = expiresAt;
      this.persist();
    }
  }

  public getUserByEmail(email: string): DbUser | undefined {
    this.reloadFromDiskIfNeeded();
    const trimmedEmail = email.trim().toLowerCase();
    return Object.values(this.schema.users).find(u => u.email.toLowerCase() === trimmedEmail);
  }

  public searchUsersByEmailPrefix(prefix: string, excludeUserId: string, limit = 6): Array<Pick<User, 'id' | 'name' | 'email'>> {
    this.reloadFromDiskIfNeeded();
    const normalized = prefix.trim().toLowerCase();
    if (normalized.length < 3) return [];
    return Object.values(this.schema.users)
      .filter(user => user.id !== excludeUserId && !user.isSuspended && user.emailVerified !== false && user.email.toLowerCase().includes(normalized))
      .slice(0, Math.min(limit, 6))
      .map(({ id, name, email }) => ({ id, name, email }));
  }

  public verifyUserEmail(email: string, code: string): boolean {
    this.reloadFromDiskIfNeeded();
    const trimmedEmail = email.trim().toLowerCase();
    const user = Object.values(this.schema.users).find(u => u.email.toLowerCase() === trimmedEmail);
    if (!user) {
      throw new Error('Email chưa được đăng ký trong hệ thống.');
    }
    if (user.emailVerified) {
      return true;
    }
    if (!user.verificationCode || user.verificationCode !== code) {
      throw new Error('Mã xác thực không chính xác. Vui lòng kiểm tra lại email.');
    }
    if (user.verificationExpiresAt && new Date(user.verificationExpiresAt).getTime() < Date.now()) {
      throw new Error('Mã xác thực đã hết hạn (hiệu lực 15 phút). Vui lòng yêu cầu gửi lại mã.');
    }
    user.emailVerified = true;
    delete user.verificationCode;
    delete user.verificationExpiresAt;
    this.persist();
    return true;
  }

  public register(name: string, email: string, password?: string, ip = '127.0.0.1', userAgent = 'Browser'): { user: DbUser; accessToken: string; refreshToken: string } {
    const trimmedEmail = email.trim().toLowerCase();
    const existing = Object.values(this.schema.users).find(u => u.email.toLowerCase() === trimmedEmail);
    if (existing) {
      throw new Error('Email này đã được đăng ký tài khoản. Vui lòng chuyển sang Đăng nhập.');
    }

    const now = new Date();
    // 30-Day VIP Gold Trial
    const trialEnds = new Date(now.getTime() + 30 * 86400 * 1000);

    const newUser: DbUser = {
      id: `usr_${uid()}`,
      name: name.trim(),
      email: trimmedEmail,
      role: 'user',
      currency: 'VND',
      financialMonthStart: 1,
      plan: 'gold',
      subscription_status: 'trialing',
      trial_started_at: now.toISOString(),
      trial_ends_at: trialEnds.toISOString(),
      current_plan_id: 'plan-trial',
      streakCount: 1,
      lastCheckInDate: todayKey(),
      defaultAccountId: 'acc_wallet',
      isSuspended: false,
      createdAt: todayKey(),
      lastActive: todayKey(),
      nlpUsageToday: { date: todayKey(), count: 0 },
      emailVerified: false,
      passwordHash: password ? hashPassword(password) : undefined,
      type_method_login: 'password'
    };

    this.schema.users[newUser.id] = newUser;

    // Create fresh initial finance data for new user - completely clean data
    const freshData = this.createCleanFinanceData(newUser);
    this.schema.financeData[newUser.id] = freshData;

    // Issue tokens: Access token (15 mins) & Refresh token (120 days)
    const { accessToken, refreshToken } = this.createSession(newUser.id, ip, userAgent);

    this.addAuditLog('system', 'USER_REGISTERED_30D_GOLD_TRIAL', `/api/users/${newUser.id}`, 'SUCCESS', ip);
    this.persist();
    return { user: newUser, accessToken, refreshToken };
  }

  public createCleanFinanceData(user: DbUser): FinanceData {
    return {
      user,
      accounts: [
        {
          id: 'acc_wallet',
          name: 'Ví tiền mặt',
          type: 'cash',
          openingBalance: 0,
          color: '#10B981',
          createdAt: todayKey(),
          active: true
        }
      ],
      transactions: [],
      categories: structuredClone(seed.categories),
      budgets: [],
      goals: [],
      debts: [],
      investments: [],
      smartInvestmentNotes: [],
      recurring: [],
      notifications: [
        {
          id: `noti_${uid()}`,
          title: 'Chào mừng bạn đến với Finora - Tích Sản! Sổ tài chính của bạn đã sẵn sàng.',
          date: todayKey(),
          read: false
        }
      ],
      quickTemplates: structuredClone(seed.quickTemplates)
    };
  }

  public oauthLogin(
    name: string,
    email: string,
    provider: 'google' = 'google',
    ip = '127.0.0.1',
    userAgent = 'Browser'
  ): { user: DbUser; accessToken: string; refreshToken: string; isNewUser: boolean } {
    const trimmedEmail = email.trim().toLowerCase();
    let user = Object.values(this.schema.users).find(u => u.email.toLowerCase() === trimmedEmail);
    let isNewUser = false;

    if (!user) {
      isNewUser = true;
      const now = new Date();
      const trialEnds = new Date(now.getTime() + 30 * 86400 * 1000);

      user = {
        id: `usr_${uid()}`,
        name: (name || trimmedEmail.split('@')[0]).trim(),
        email: trimmedEmail,
        role: 'user',
        currency: 'VND',
        financialMonthStart: 1,
        plan: 'gold',
        subscription_status: 'trialing',
        trial_started_at: now.toISOString(),
        trial_ends_at: trialEnds.toISOString(),
        current_plan_id: 'plan-trial',
        streakCount: 1,
        lastCheckInDate: todayKey(),
        defaultAccountId: 'acc_wallet',
        isSuspended: false,
        createdAt: todayKey(),
        lastActive: todayKey(),
        nlpUsageToday: { date: todayKey(), count: 0 },
        emailVerified: true,
        type_method_login: provider
      };

      this.schema.users[user.id] = user;
      this.schema.financeData[user.id] = this.createCleanFinanceData(user);
      this.addAuditLog('system', `USER_REGISTERED_OAUTH_${provider.toUpperCase()}`, `/api/auth/oauth`, 'SUCCESS', ip);
    } else {
      if (user.isSuspended) {
        this.addAuditLog(user.email, 'OAUTH_LOGIN_BLOCKED_SUSPENDED', '/api/auth/oauth', 'BLOCKED', ip);
        throw new Error('Tài khoản đã bị tạm khóa do vi phạm chính sách bảo mật');
      }

      user.lastActive = todayKey();
      user.emailVerified = true;
      if (!user.type_method_login) {
        user.type_method_login = provider;
      }
      this.checkTrialExpiry(user);

      // If user had no financeData or corrupted data, ensure clean data
      if (!this.schema.financeData[user.id]) {
        this.schema.financeData[user.id] = this.createCleanFinanceData(user);
      } else {
        this.schema.financeData[user.id].user = user;
      }

      this.addAuditLog(user.email, `USER_LOGIN_OAUTH_${provider.toUpperCase()}`, '/api/auth/oauth', 'SUCCESS', ip);
    }

    const { accessToken, refreshToken } = this.createSession(user.id, ip, userAgent);
    this.persist();
    return { user, accessToken, refreshToken, isNewUser };
  }

  public login(email: string, password?: string, ip = '127.0.0.1', userAgent = 'Browser'): { user: DbUser; accessToken: string; refreshToken: string } {
    this.reloadFromDiskIfNeeded();
    const trimmedEmail = email.trim().toLowerCase();
    let user = Object.values(this.schema.users).find(u => u.email.toLowerCase() === trimmedEmail);

    if (!user) {
      this.addAuditLog(trimmedEmail, 'LOGIN_FAILED_USER_NOT_FOUND', '/api/auth/login', 'BLOCKED', ip);
      throw new Error('Email này chưa được đăng ký tài khoản. Vui lòng đăng ký tài khoản mới.');
    }

    if (user.isSuspended) {
      throw new Error('Tài khoản đã bị tạm khóa do vi phạm chính sách bảo mật');
    }

    if (!user.passwordHash || !password || !verifyPassword(password, user.passwordHash)) {
      this.addAuditLog(user.email, 'LOGIN_FAILED_WRONG_PASSWORD', `/api/auth/login`, 'BLOCKED', ip);
      throw new Error('Thông tin đăng nhập không chính xác');
    }

    user.lastActive = todayKey();
    this.checkTrialExpiry(user);

    const { accessToken, refreshToken } = this.createSession(user.id, ip, userAgent);

    this.addAuditLog(user.email, 'USER_LOGIN_SUCCESS', `/api/auth/login`, 'SUCCESS', ip);
    this.persist();
    return { user, accessToken, refreshToken };
  }

  /**
   * 120-Day Session Management with Rotating Refresh Tokens
   */
  public createSession(userId: string, ip: string, userAgent: string): { accessToken: string; refreshToken: string } {
    const { token: accessToken, session: accessSession } = createAccessToken(userId);
    const refreshToken = `rtk_${generateSecureToken(32)}_${Date.now()}`;
    const tokenHash = hashToken(refreshToken);

    const now = Date.now();
    const expiresAt = now + MAX_SESSION_DAYS * 86400 * 1000; // 120 days

    this.schema.sessions[accessTokenKey(accessToken)] = accessSession;
    this.schema.refreshTokens[tokenHash] = {
      id: `ses_${uid()}`,
      userId,
      tokenHash,
      ip,
      userAgent,
      createdAt: now,
      expiresAt,
      isRevoked: false
    };

    return { accessToken, refreshToken };
  }

  public createNativeHandoff(userId: string): string {
    const user = this.schema.users[userId];
    if (!user || user.isSuspended) throw new Error('Tài khoản không hợp lệ hoặc đã bị khóa');
    for (const [key, handoff] of Object.entries(this.schema.nativeHandoffs)) {
      if (Date.now() >= handoff.expiresAt) delete this.schema.nativeHandoffs[key];
    }
    const code = generateSecureToken(32);
    this.schema.nativeHandoffs[hashToken(`native-handoff:${code}`)] = {
      userId,
      expiresAt: Date.now() + 2 * 60 * 1000
    };
    this.persist();
    return code;
  }

  public exchangeNativeHandoff(code: string, ip: string, userAgent: string): { user: DbUser; accessToken: string; refreshToken: string } {
    const codeHash = hashToken(`native-handoff:${code}`);
    const handoff = this.schema.nativeHandoffs[codeHash];
    delete this.schema.nativeHandoffs[codeHash];
    if (!handoff || Date.now() >= handoff.expiresAt) {
      this.persist();
      throw new Error('Liên kết đăng nhập ứng dụng đã hết hạn hoặc đã được sử dụng.');
    }
    const user = this.schema.users[handoff.userId];
    if (!user || user.isSuspended) {
      this.persist();
      throw new Error('Tài khoản không hợp lệ hoặc đã bị khóa');
    }
    const tokens = this.createSession(user.id, ip, userAgent);
    this.persist();
    return { user, ...tokens };
  }

  /**
   * Refresh Token Rotation with Reuse Detection
   */
  public rotateRefreshToken(oldRefreshToken: string, ip: string, userAgent: string): { accessToken: string; refreshToken: string; user: DbUser } {
    const oldHash = hashToken(oldRefreshToken);
    const session = this.schema.refreshTokens[oldHash];

    if (!session) {
      throw new Error('Refresh token không hợp lệ hoặc không tồn tại');
    }

    // Reuse detection: If token was already replaced, someone might have stolen it!
    if (session.isRevoked || session.replacedByTokenHash) {
      // Revoke all sessions for this user immediately for safety
      this.revokeAllUserSessions(session.userId);
      this.addAuditLog(session.userId, 'SECURITY_ALERT_REFRESH_TOKEN_REUSE_DETECTED', '/api/auth/refresh', 'BLOCKED', ip);
      this.persist();
      throw new Error('Phát hiện token đã qua sử dụng. Toàn bộ phiên đăng nhập đã bị thu hồi vì lý do bảo mật.');
    }

    if (Date.now() > session.expiresAt) {
      session.isRevoked = true;
      this.persist();
      throw new Error('Phiên đăng nhập 120 ngày đã hết hạn. Vui lòng đăng nhập lại.');
    }

    const user = this.schema.users[session.userId];
    if (!user || user.isSuspended) {
      throw new Error('Tài khoản không hợp lệ hoặc đã bị khóa');
    }

    // Issue new pair and rotate
    const { token: newAccessToken, session: accessSession } = createAccessToken(user.id);
    const newRefreshToken = `rtk_${generateSecureToken(32)}_${Date.now()}`;
    const newHash = hashToken(newRefreshToken);

    const now = Date.now();
    // Maintain original session lifespan or slide safely within 120 days
    const expiresAt = Math.min(session.expiresAt, now + MAX_SESSION_DAYS * 86400 * 1000);

    // Invalidate old token and link to new one
    session.isRevoked = true;
    session.replacedByTokenHash = newHash;

    this.schema.sessions[accessTokenKey(newAccessToken)] = accessSession;
    this.schema.refreshTokens[newHash] = {
      id: `ses_${uid()}`,
      userId: user.id,
      tokenHash: newHash,
      ip,
      userAgent,
      createdAt: now,
      expiresAt,
      isRevoked: false
    };

    this.checkTrialExpiry(user);
    this.persist();

    return { accessToken: newAccessToken, refreshToken: newRefreshToken, user };
  }

  public getUserByToken(accessToken: string): DbUser | null {
    const tokenKey = accessTokenKey(accessToken);
    const session = this.schema.sessions[tokenKey];
    if (!session) return null;
    if (Date.now() >= session.expiresAt) {
      delete this.schema.sessions[tokenKey];
      this.persist();
      return null;
    }
    const userId = session.userId;
    const user = this.schema.users[userId];
    if (user) {
      this.checkTrialExpiry(user);
    }
    return user || null;
  }

  public logout(accessToken?: string, refreshToken?: string, userId?: string) {
    let targetUserId = userId;
    if (accessToken && !targetUserId) {
      targetUserId = this.schema.sessions[accessTokenKey(accessToken)]?.userId;
    }
    if (refreshToken && !targetUserId) {
      const hash = hashToken(refreshToken);
      const session = this.schema.refreshTokens[hash];
      if (session) {
        targetUserId = session.userId;
      }
    }

    if (accessToken) {
      delete this.schema.sessions[accessTokenKey(accessToken)];
    }
    if (refreshToken) {
      const hash = hashToken(refreshToken);
      const session = this.schema.refreshTokens[hash];
      if (session) {
        session.isRevoked = true;
      }
    }

    // Revoke all active sessions and refresh tokens for this user in DB
    if (targetUserId) {
      for (const [token, session] of Object.entries(this.schema.sessions)) {
        if (session.userId === targetUserId) {
          delete this.schema.sessions[token];
        }
      }
      for (const session of Object.values(this.schema.refreshTokens)) {
        if (session.userId === targetUserId) {
          session.isRevoked = true;
        }
      }
      for (const [codeHash, handoff] of Object.entries(this.schema.nativeHandoffs)) {
        if (handoff.userId === targetUserId) delete this.schema.nativeHandoffs[codeHash];
      }
    }
    this.persist();
  }

  public revokeAllUserSessions(userId: string) {
    // Revoke all access tokens
    for (const [token, session] of Object.entries(this.schema.sessions)) {
      if (session.userId === userId) {
        delete this.schema.sessions[token];
      }
    }
    // Revoke all refresh tokens
    for (const session of Object.values(this.schema.refreshTokens)) {
      if (session.userId === userId) {
        session.isRevoked = true;
      }
    }
    for (const [codeHash, handoff] of Object.entries(this.schema.nativeHandoffs)) {
      if (handoff.userId === userId) delete this.schema.nativeHandoffs[codeHash];
    }
    this.persist();
  }

  /**
   * Auto-expire 30-Day VIP Gold trial and revert gracefully to Free without data loss
   */
  public checkTrialExpiry(user: DbUser) {
    if (user.subscription_status === 'trialing' && user.trial_ends_at) {
      const endsAt = new Date(user.trial_ends_at).getTime();
      if (Date.now() > endsAt) {
        user.subscription_status = 'expired';
        user.plan = 'free';
        user.current_plan_id = 'plan-free';

        const userFinance = this.schema.financeData[user.id];
        if (userFinance) {
          userFinance.user.subscription_status = 'expired';
          userFinance.user.plan = 'free';
          userFinance.user.current_plan_id = 'plan-free';
        }

        this.addAuditLog('system', 'TRIAL_AUTO_EXPIRED_REVERT_TO_FREE', `/api/users/${user.id}`, 'SUCCESS');
      }
    }
  }

  private publicFamilyWorkspace(workspace: FamilyWorkspace & { invitations: Array<{ id?: string; tokenHash: string; role: 'editor' | 'viewer'; expiresAt: number; email?: string }> }): FamilyWorkspace {
    const { invitations: _privateInvitations, ...publicWorkspace } = workspace;
    return publicWorkspace;
  }

  public listFamilyWorkspaces(userId: string): FamilyWorkspace[] {
    this.reloadFromDiskIfNeeded();
    return Object.values(this.schema.familyWorkspaces || {})
      .filter(workspace => workspace.members.some(member => member.userId === userId))
      .map(workspace => this.publicFamilyWorkspace(workspace));
  }

  public createFamilyWorkspace(userId: string, name: string): FamilyWorkspace {
    this.reloadFromDiskIfNeeded();
    const user = this.schema.users[userId];
    if (!user) throw new Error('Tài khoản không tồn tại.');
    if (!name.trim() || name.trim().length > 80) throw new Error('Tên không gian phải từ 1 đến 80 ký tự.');
    const workspace = {
      id: uid(), name: name.trim(), ownerUserId: userId,
      members: [{ userId, name: user.name, role: 'owner' as const }],
      sharedFunds: [], billSplits: [], invitations: [], version: 1, updatedAt: new Date().toISOString()
    };
    (this.schema.familyWorkspaces ||= {})[workspace.id] = workspace;
    this.persist();
    return this.publicFamilyWorkspace(workspace);
  }

  public createFamilyInvite(userId: string, workspaceId: string, role: 'editor' | 'viewer' = 'editor', email?: string): { code: string; workspaceName: string } {
    this.reloadFromDiskIfNeeded();
    const workspace = this.schema.familyWorkspaces?.[workspaceId];
    const inviter = workspace?.members.find(member => member.userId === userId);
    if (!workspace || !inviter || inviter.role === 'viewer') throw new Error('Bạn không có quyền mời thành viên vào sổ này.');
    const code = generateSecureToken(12);
    workspace.invitations = workspace.invitations.filter(invite => invite.expiresAt > Date.now());
    workspace.invitations.push({ id: uid(), tokenHash: hashToken(code), role, email: email?.trim().toLowerCase(), expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000 });
    this.persist();
    return { code, workspaceName: workspace.name };
  }

  public pendingFamilyInvites(userId: string): Array<{ id: string; workspaceName: string; role: 'editor' | 'viewer'; expiresAt: number }> {
    this.reloadFromDiskIfNeeded();
    const user = this.schema.users[userId];
    if (!user) return [];
    return Object.values(this.schema.familyWorkspaces || {}).flatMap(workspace => workspace.invitations
      .filter(invite => invite.email === user.email.toLowerCase() && invite.expiresAt > Date.now())
      .map(invite => ({ id: invite.id || '', workspaceName: workspace.name, role: invite.role, expiresAt: invite.expiresAt })));
  }

  public hasPendingFamilyInvite(workspaceId: string, email: string): boolean {
    this.reloadFromDiskIfNeeded();
    const normalizedEmail = email.trim().toLowerCase();
    return Boolean(this.schema.familyWorkspaces?.[workspaceId]?.invitations.some(invite => invite.email === normalizedEmail && invite.expiresAt > Date.now()));
  }

  public acceptFamilyInvite(userId: string, inviteId: string): FamilyWorkspace {
    this.reloadFromDiskIfNeeded();
    const user = this.schema.users[userId];
    const workspace = Object.values(this.schema.familyWorkspaces || {}).find(item => item.invitations.some(invite => invite.id === inviteId && invite.email === user?.email.toLowerCase() && invite.expiresAt > Date.now()));
    if (!user || !workspace) throw new Error('Lời mời không hợp lệ hoặc đã hết hạn.');
    const invite = workspace.invitations.find(item => item.id === inviteId)!;
    if (!workspace.members.some(member => member.userId === userId)) workspace.members.push({ userId, name: user.name, role: invite.role });
    workspace.invitations = workspace.invitations.filter(item => item.id !== inviteId);
    workspace.version += 1; workspace.updatedAt = new Date().toISOString(); this.persist();
    return this.publicFamilyWorkspace(workspace);
  }

  public joinFamilyWorkspace(userId: string, code: string): FamilyWorkspace {
    this.reloadFromDiskIfNeeded();
    if (!code || code.length > 128) throw new Error('Mã mời không hợp lệ hoặc đã hết hạn.');
    const hash = hashToken(code);
    const workspace = Object.values(this.schema.familyWorkspaces || {}).find(item => item.invitations.some(invite => invite.tokenHash === hash && invite.expiresAt > Date.now()));
    if (!workspace) throw new Error('Mã mời không hợp lệ hoặc đã hết hạn.');
    const user = this.schema.users[userId];
    if (!user) throw new Error('Tài khoản không tồn tại.');
    const invite = workspace.invitations.find(item => item.tokenHash === hash)!;
    if (invite.email && invite.email !== user.email.toLowerCase()) throw new Error('Lời mời này được gửi đến email khác.');
    if (!workspace.members.some(member => member.userId === userId)) workspace.members.push({ userId, name: user.name, role: invite.role });
    workspace.invitations = workspace.invitations.filter(item => item.tokenHash !== hash);
    workspace.version += 1; workspace.updatedAt = new Date().toISOString();
    this.persist();
    return this.publicFamilyWorkspace(workspace);
  }

  public updateFamilyWorkspace(userId: string, workspaceId: string, expectedVersion: number, sharedFunds: unknown, billSplits: unknown): FamilyWorkspace {
    this.reloadFromDiskIfNeeded();
    const workspace = this.schema.familyWorkspaces?.[workspaceId];
    const member = workspace?.members.find(item => item.userId === userId);
    if (!workspace || !member) throw new Error('Không có quyền truy cập không gian này.');
    if (member.role === 'viewer') throw new Error('Quyền chỉ xem không được sửa dữ liệu.');
    if (workspace.version !== expectedVersion) throw new Error('Dữ liệu nhóm vừa được cập nhật. Tải lại rồi thử lại.');
    if (!Array.isArray(sharedFunds) || !Array.isArray(billSplits) || sharedFunds.length > 1000 || billSplits.length > 5000) throw new Error('Dữ liệu quỹ hoặc bill không hợp lệ.');
    const nextFunds = sharedFunds as FamilyWorkspace['sharedFunds'];
    const nextBills = billSplits as FamilyWorkspace['billSplits'];
    if (member.role !== 'owner' && JSON.stringify(nextFunds) !== JSON.stringify(workspace.sharedFunds)) throw new Error('Chỉ chủ sổ được quản lý quỹ chung.');
    const auditEvents = [
      ...auditCollectionChanges(workspace.sharedFunds, nextFunds, 'Quỹ chung'),
      ...auditCollectionChanges(workspace.billSplits, nextBills, 'Chia bill')
    ].map(event => ({ ...event, actor: this.schema.users[userId]?.name || this.schema.users[userId]?.email }));
    workspace.sharedFunds = nextFunds;
    workspace.billSplits = nextBills;
    workspace.activityLog = [...(workspace.activityLog || []), ...auditEvents].slice(-2000);
    workspace.version += 1; workspace.updatedAt = new Date().toISOString();
    this.persist();
    return this.publicFamilyWorkspace(workspace);
  }

  public transferFamilyWorkspaceOwnership(userId: string, workspaceId: string, nextOwnerUserId: string): FamilyWorkspace {
    this.reloadFromDiskIfNeeded();
    const workspace = this.schema.familyWorkspaces?.[workspaceId];
    if (!workspace || workspace.ownerUserId !== userId) throw new Error('Chỉ chủ sổ hiện tại mới được chuyển quyền chủ quỹ.');
    if (nextOwnerUserId === userId) throw new Error('Hãy chọn một thành viên khác để bàn giao.');
    const nextOwner = workspace.members.find(item => item.userId === nextOwnerUserId);
    const currentOwner = workspace.members.find(item => item.userId === userId);
    if (!nextOwner || !currentOwner) throw new Error('Người nhận bàn giao phải là thành viên của sổ chung.');
    nextOwner.role = 'owner';
    currentOwner.role = 'editor';
    workspace.ownerUserId = nextOwnerUserId;
    workspace.version += 1;
    workspace.updatedAt = new Date().toISOString();
    workspace.activityLog = [...(workspace.activityLog || []), { id: uid(), date: todayKey(), entityType: 'family_workspace', entityId: workspaceId, action: 'updated' as const, actor: this.schema.users[userId]?.name || this.schema.users[userId]?.email, title: 'Bàn giao quyền chủ quỹ', detail: `Đã bàn giao quyền chủ quỹ cho ${nextOwner.name}.` }].slice(-2000);
    this.persist();
    return this.publicFamilyWorkspace(workspace);
  }

  public recordSharedFundCredit(userId: string, accountId: string, amount: number, transactionId: string, fundName: string, date: string): void {
    if (!accountId || !Number.isFinite(amount) || amount <= 0 || !transactionId) return;
    const finance = this.getFinanceData(userId);
    if (finance.transactions.some(transaction => transaction.id === transactionId)) return;
    if (!finance.accounts.some(account => account.id === accountId)) return;
    finance.transactions = [{
      id: transactionId,
      name: `Tiền góp vào quỹ · ${fundName}`,
      amount,
      type: 'income',
      accountId,
      date,
      method: 'shared_fund_contribution',
      note: 'Tiền góp quỹ đã được thành viên chấp thuận và ghi nợ ở tài khoản người góp.',
      status: 'completed'
    }, ...finance.transactions];
    this.saveFinanceData(userId, finance);
  }

  public acceptWorkspaceBillShare(userId: string, workspaceId: string, billId: string, shareId: string, transactionId: string): FamilyWorkspace {
    this.reloadFromDiskIfNeeded();
    const user = this.schema.users[userId];
    const workspace = this.schema.familyWorkspaces?.[workspaceId];
    const bill = workspace?.billSplits.find(item => item.id === billId);
    const share = bill?.shares.find(item => item.id === shareId);
    if (!user || !workspace?.members.some(member => member.userId === userId) || !share || share.email?.toLowerCase() !== user.email.toLowerCase()) throw new Error('Khoản bill này không thuộc tài khoản của bạn.');
    if (share.status === 'paid') return this.publicFamilyWorkspace(workspace);
    const transaction = this.getFinanceData(userId).transactions.find(item => item.id === transactionId);
    if (!transaction || transaction.type !== 'expense' || transaction.amount !== share.amount - share.paidAmount) throw new Error('Cần ghi đúng khoản chi vào tài khoản trước khi chấp thuận bill.');
    share.paidAmount = share.amount;
    share.status = 'paid';
    share.paidAt = todayKey();
    share.transactionId = transactionId;
    workspace.version += 1; workspace.updatedAt = new Date().toISOString(); this.persist();
    return this.publicFamilyWorkspace(workspace);
  }

  public acknowledgeWorkspaceBillShare(userId: string, workspaceId: string, billId: string, shareId: string): FamilyWorkspace {
    this.reloadFromDiskIfNeeded();
    const user = this.schema.users[userId];
    const workspace = this.schema.familyWorkspaces?.[workspaceId];
    const bill = workspace?.billSplits.find(item => item.id === billId);
    const share = bill?.shares.find(item => item.id === shareId);
    if (!user || !workspace?.members.some(member => member.userId === userId) || !share || share.email?.toLowerCase() !== user.email.toLowerCase()) throw new Error('Khoản bill này không thuộc tài khoản của bạn.');
    if (share.status === 'paid' || share.status === 'accepted') return this.publicFamilyWorkspace(workspace);
    const previousBills = structuredClone(workspace.billSplits);
    share.status = 'accepted';
    share.acceptedAt = todayKey();
    workspace.activityLog = [...(workspace.activityLog || []), ...auditCollectionChanges(previousBills, workspace.billSplits, 'Chia bill đã đồng ý trả').map(event => ({ ...event, actor: user.name || user.email }))].slice(-2000);
    workspace.version += 1; workspace.updatedAt = new Date().toISOString(); this.persist();
    return this.publicFamilyWorkspace(workspace);
  }

  public acceptWorkspaceFundContribution(userId: string, workspaceId: string, fundId: string, contributionId: string, accountId: string, transactionId: string): FamilyWorkspace {
    this.reloadFromDiskIfNeeded();
    const user = this.schema.users[userId];
    const workspace = this.schema.familyWorkspaces?.[workspaceId];
    const fund = workspace?.sharedFunds.find(item => item.id === fundId);
    const contribution = fund?.contributions.find(item => item.id === contributionId);
    if (!user || !workspace?.members.some(member => member.userId === userId) || !contribution || contribution.memberEmail?.toLowerCase() !== user.email.toLowerCase()) throw new Error('Khoản góp này không thuộc tài khoản của bạn.');
    const personalData = this.getFinanceData(userId);
    if (!personalData.accounts.some(account => account.id === accountId)) throw new Error('Hãy chọn tài khoản cá nhân hợp lệ để ghi khoản góp.');
    if (contribution.paidAt) return this.publicFamilyWorkspace(workspace);
    const personalTransaction = personalData.transactions.find(item => item.id === transactionId);
    if (!personalTransaction || personalTransaction.type !== 'expense' || personalTransaction.amount !== contribution.amount || personalTransaction.accountId !== accountId) throw new Error('Cần ghi khoản góp vào đúng tài khoản trước khi chấp thuận quỹ.');
    const paidDate = todayKey();
    const current = { ...contribution, approvalStatus: 'approved' as const, accountId, paidAt: paidDate, transactionId };
    fund!.contributions = recordFundPeriod(fund!.contributions, current);
    workspace!.version += 1; workspace!.updatedAt = new Date().toISOString(); this.persist();
    if (workspace!.ownerUserId !== userId) this.recordSharedFundCredit(workspace!.ownerUserId, contribution.fundAccountId || '', contribution.amount, transactionId, fund!.name, paidDate);
    return this.publicFamilyWorkspace(workspace!);
  }

  // --- FINANCIAL DATA ACCESS ---

  public getFinanceData(userId: string): FinanceData {
    this.reloadFromDiskIfNeeded();
    const user = this.schema.users[userId];
    if (!user) {
      throw new Error('User không tồn tại');
    }
    this.checkTrialExpiry(user);

    let data = this.schema.financeData[userId];
    if (!data) {
      data = this.createCleanFinanceData(user);
      this.schema.financeData[userId] = data;
      this.persist();
    } else {
      data.user = user;
    }

    return data;
  }

  public saveFinanceData(userId: string, data: FinanceData): void {
    let user = this.schema.users[userId];
    if (!user) {
      if (userId === 'usr_demo_vip' || userId.startsWith('usr_')) {
        user = {
          id: userId,
          name: data.user?.name || 'Khách hàng Tích Sản',
          email: data.user?.email || `${userId}@finora.vn`,
          role: 'user',
          currency: 'VND',
          financialMonthStart: 1,
          plan: data.user?.plan || 'free',
          subscription_status: data.user?.subscription_status || 'free',
          streakCount: 1,
          lastCheckInDate: todayKey(),
          defaultAccountId: 'wallet',
          isSuspended: false,
          createdAt: todayKey(),
          lastActive: todayKey(),
          emailVerified: false
        };
        this.schema.users[userId] = user;
      } else {
        throw new Error('Unauthorized: User không tồn tại');
      }
    }

    data.user = {
      ...user,
      ...data.user,
      id: user.id,
      email: user.email,
      role: user.role,
      plan: user.plan,
      subscription_status: user.subscription_status
    };

    this.schema.financeData[userId] = data;
    this.persist();
  }

  public processSyncBatch(
    userId: string,
    operations: any[],
    user?: DbUser | null
  ): Array<{ operation_id: string; status: string; error?: string; server_version?: number }> {
    const results: Array<{ operation_id: string; status: string; error?: string; server_version?: number }> = [];
    let currentData = this.getFinanceData(userId);
    let currentVersion = currentData.server_version || 1;

    // Check if user's trial is expired
    const isExpired = user && (
      user.subscription_status === 'expired' ||
      (user.subscription_status === 'trialing' && user.trial_ends_at && new Date(user.trial_ends_at).getTime() < Date.now())
    );

    for (const op of operations) {
      // 1. Idempotency Check
      const idempotencyKey = op.idempotency_key || `op_${op.operation_id}`;
      if (this.schema.idempotency[idempotencyKey]) {
        results.push({
          operation_id: op.operation_id,
          status: 'SYNCED',
          server_version: currentVersion
        });
        continue;
      }

      // 2. VIP Entitlement Protection: If user is expired and op requires VIP entitlement
      if (isExpired && op.payload && op.payload.requires_vip) {
        results.push({
          operation_id: op.operation_id,
          status: 'REQUIRES_PLAN',
          error: 'Thời gian dùng thử VIP Gold đã kết thúc. Tính năng này yêu cầu gia hạn gói VIP.',
          server_version: currentVersion
        });
        continue;
      }

      // 3. Concurrency check
      if (op.local_version && op.local_version < currentVersion - 5) {
        results.push({
          operation_id: op.operation_id,
          status: 'CONFLICT',
          error: 'Phiên bản dữ liệu cũ hơn so với máy chủ',
          server_version: currentVersion
        });
        continue;
      }

      // 4. Apply mutation
      try {
        if (op.entity_type === 'bulk_sync' && op.payload) {
          this.saveFinanceData(userId, op.payload);
          currentData = this.schema.financeData[userId];
        } else if (op.entity_type === 'transaction' && op.payload) {
          if (op.operation_type === 'CREATE') {
            currentData.transactions = currentData.transactions || [];
            currentData.transactions.unshift({ ...op.payload, is_synced: true, sync_status: 'SYNCED' });
          } else if (op.operation_type === 'UPDATE') {
            currentData.transactions = (currentData.transactions || []).map(t =>
              t.id === op.entity_id ? { ...t, ...op.payload, is_synced: true, sync_status: 'SYNCED' } : t
            );
          } else if (op.operation_type === 'DELETE') {
            currentData.transactions = (currentData.transactions || []).filter(t => t.id !== op.entity_id);
          }
          this.saveFinanceData(userId, currentData);
        }

        currentVersion++;
        currentData.server_version = currentVersion;
        this.schema.financeData[userId].server_version = currentVersion;

        // Record idempotency
        this.schema.idempotency[idempotencyKey] = {
          key: idempotencyKey,
          scope: 'sync_batch',
          endpoint: '/api/sync/batch',
          requestHash: idempotencyKey,
          status: 'COMPLETED',
          response: { status: 'SYNCED', operation_id: op.operation_id },
          createdAt: Date.now(),
          expiresAt: Date.now() + 86400000
        };

        results.push({
          operation_id: op.operation_id,
          status: 'SYNCED',
          server_version: currentVersion
        });
      } catch (err: any) {
        results.push({
          operation_id: op.operation_id,
          status: 'FAILED',
          error: err.message || 'Lỗi áp dụng thay đổi trên máy chủ'
        });
      }
    }

    this.persist();
    return results;
  }

  public recordConsent(userId: string, consent: any): void {
    const key = `consent_${userId}_${consent?.terms_version || 'default'}`;
    this.schema.idempotency[key] = {
      key,
      scope: 'consent',
      endpoint: '/api/auth/consent',
      requestHash: key,
      status: 'COMPLETED',
      response: consent,
      createdAt: Date.now(),
      expiresAt: Date.now() + 365 * 86400000
    };
    this.persist();
  }

  // --- ADMIN & BOOTSTRAP CLI OPERATIONS ---

  public getOrCreateBootstrapAdmin(adminEmail = 'admin@tichsan.ai'): { admin: DbUser; isNew: boolean } {
    this.reloadFromDiskIfNeeded();
    let admin = Object.values(this.schema.users).find(u => u.email === adminEmail);
    if (!admin && (adminEmail === 'admin@tichsan.ai' || adminEmail === 'admin@tichsan.site' || adminEmail === 'admin@tichsan.vn')) {
      admin = Object.values(this.schema.users).find(u => u.role === 'admin' || u.email === 'admin@tichsan.site' || u.email === 'admin@tichsan.vn');
      if (admin) {
        admin.email = adminEmail;
      }
    }
    if (!admin) {
      admin = {
        id: `usr_admin_${uid()}`,
        name: 'Quản trị viên Hệ thống',
        email: adminEmail,
        role: 'admin',
        currency: 'VND',
        financialMonthStart: 1,
        plan: 'gold',
        subscription_status: 'active',
        streakCount: 0,
        lastCheckInDate: todayKey(),
        defaultAccountId: 'acc_wallet',
        isSuspended: false,
        createdAt: todayKey(),
        lastActive: todayKey(),
        emailVerified: true
      };
      this.schema.users[admin.id] = admin;
      this.persist();
      return { admin, isNew: true };
    }
    return { admin, isNew: false };
  }

  public rotateAdminPassword(newPasswordPlain: string, adminEmail = 'admin@tichsan.ai', force = false): { admin: DbUser; cooldownDays: number } {
    const { admin } = this.getOrCreateBootstrapAdmin(adminEmail);

    const now = Date.now();
    const SEVEN_DAYS_MS = 7 * 86400 * 1000;

    // Check 7-day cooldown unless forced by authenticated master key
    if (!force && admin.lastAdminResetTimestamp && now - admin.lastAdminResetTimestamp < SEVEN_DAYS_MS) {
      const remainingMs = SEVEN_DAYS_MS - (now - admin.lastAdminResetTimestamp);
      const remainingDays = Math.ceil(remainingMs / (86400 * 1000));
      throw new Error(`Chỉ được phép reset mật khẩu Admin tối đa 1 lần mỗi 7 ngày. Bạn cần đợi thêm ${remainingDays} ngày nữa.`);
    }

    admin.passwordHash = hashPassword(newPasswordPlain);
    admin.mustChangePassword = false;
    admin.lastAdminResetTimestamp = now;
    admin.role = 'admin';

    // Revoke all existing sessions for Admin (Forces full logout on all devices)
    this.revokeAllUserSessions(admin.id);

    this.addAuditLog('server_cli', 'ADMIN_PASSWORD_ROTATED_VIA_SERVER_CLI', `/admin/bootstrap`, 'SUCCESS');
    this.persist();

    return { admin, cooldownDays: 7 };
  }

  public getAllUsers(): DbUser[] {
    this.reloadFromDiskIfNeeded();
    return Object.values(this.schema.users).map(u => {
      this.checkTrialExpiry(u);
      return u;
    });
  }

  /** Replace local demo accounts atomically while preserving every administrator. */
  public replaceAccountsForLocalDemo(
    fixtures: Array<{ user: DbUser; financeData: FinanceData }>,
    workspaces: FamilyWorkspace[] = []
  ): void {
    if (process.env.NODE_ENV === 'production') throw new Error('Demo account reset is disabled in production.');
    this.reloadFromDiskIfNeeded();
    const admins = Object.values(this.schema.users).filter(user => user.role === 'admin');
    if (admins.length === 0) throw new Error('Refusing to reset accounts because no admin account exists.');
    const adminIds = new Set(admins.map(user => user.id));
    const fixtureIds = new Set<string>();
    const fixtureEmails = new Set<string>();
    for (const fixture of fixtures) {
      const email = fixture.user.email.trim().toLowerCase();
      if (!fixture.user.id || !email || adminIds.has(fixture.user.id) || fixtureIds.has(fixture.user.id) || fixtureEmails.has(email)) {
        throw new Error('Demo fixture IDs and emails must be present and unique.');
      }
      fixtureIds.add(fixture.user.id);
      fixtureEmails.add(email);
      fixture.user.email = email;
      fixture.financeData.user = fixture.user;
    }

    this.schema.users = Object.fromEntries(admins.map(user => [user.id, user]));
    this.schema.financeData = Object.fromEntries(admins.flatMap(user => {
      const finance = this.schema.financeData[user.id];
      return finance ? [[user.id, finance]] : [];
    }));
    this.schema.sessions = Object.fromEntries(Object.entries(this.schema.sessions).filter(([, session]) => adminIds.has(session.userId)));
    this.schema.refreshTokens = Object.fromEntries(Object.entries(this.schema.refreshTokens).filter(([, session]) => adminIds.has(session.userId)));
    this.schema.nativeHandoffs = Object.fromEntries(Object.entries(this.schema.nativeHandoffs).filter(([, handoff]) => adminIds.has(handoff.userId)));
    this.schema.orders = Object.fromEntries(Object.entries(this.schema.orders).filter(([, order]) => adminIds.has(order.userId)));
    this.schema.familyWorkspaces = Object.fromEntries(workspaces.map(workspace => [workspace.id, { ...workspace, invitations: [] }]));

    for (const fixture of fixtures) {
      this.schema.users[fixture.user.id] = fixture.user;
      this.schema.financeData[fixture.user.id] = fixture.financeData;
    }
    this.schema.auditLogs.unshift({
      id: `aud-${crypto.randomUUID()}`,
      admin: 'local_demo_seed',
      action: 'LOCAL_DEMO_ACCOUNT_RESET',
      resource: `preserved ${admins.length} admin; seeded ${fixtures.length} demo accounts`,
      status: 'SUCCESS',
      ip: '127.0.0.1',
      time: new Date().toISOString(),
      timestamp: Date.now()
    });
    this.persist();
  }

  public grantTrial(userId: string, days = 30): DbUser {
    const user = this.schema.users[userId];
    if (!user) throw new Error('User không tồn tại');

    const now = new Date();
    user.plan = 'gold';
    user.subscription_status = 'trialing';
    user.trial_started_at = now.toISOString();
    user.trial_ends_at = new Date(now.getTime() + days * 86400 * 1000).toISOString();
    user.current_plan_id = 'plan-trial';

    const userFinance = this.schema.financeData[userId];
    if (userFinance) {
      userFinance.user = { ...user };
    }

    this.addAuditLog('admin', `ADMIN_GRANT_${days}D_TRIAL`, `/api/users/${userId}`, 'SUCCESS');
    this.persist();
    return user;
  }

  public toggleSuspend(userId: string): DbUser {
    const user = this.schema.users[userId];
    if (!user) throw new Error('User không tồn tại');

    user.isSuspended = !user.isSuspended;
    const action = user.isSuspended ? 'ADMIN_SUSPEND_USER' : 'ADMIN_UNSUSPEND_USER';
    this.addAuditLog('admin', action, `/api/users/${userId}`, 'SUCCESS');
    this.persist();
    return user;
  }

  public getPlans(): SubscriptionPlan[] {
    this.reloadFromDiskIfNeeded();
    return Object.values(this.schema.plans);
  }

  public updatePlan(planId: string, updates: Partial<SubscriptionPlan>): SubscriptionPlan {
    this.reloadFromDiskIfNeeded();
    let plan = this.schema.plans[planId];
    if (!plan) {
      plan = {
        id: planId,
        code: (updates.code || 'PRO') as any,
        name: updates.name || 'Gói Dịch Vụ Mới',
        price: updates.price ?? 0,
        billingPeriod: updates.billingPeriod || '',
        billingCycle: updates.billingCycle || 'annual',
        features: updates.features || [],
        isActive: updates.isActive ?? true,
        tier: (updates.tier || 'pro') as any,
        badge: updates.badge,
        originalPrice: updates.originalPrice
      };
      this.schema.plans[planId] = plan;
    } else {
      Object.assign(plan, updates);
    }
    this.addAuditLog('admin', 'UPDATE_SUBSCRIPTION_PLAN', `/api/admin/plans/${planId}`, 'SUCCESS');
    this.persist();
    return plan;
  }

  public getPlanPermissions(): Record<string, string[]> {
    this.reloadFromDiskIfNeeded();
    if (!this.schema.planPermissions || Object.keys(this.schema.planPermissions).length === 0) {
      this.schema.planPermissions = {
        'plan-free': ['accounts_basic', 'budgets_basic', 'transactions_basic', 'local_first'],
        'plan-trial': [
          'accounts_unlimited',
          'budgets_advanced',
          'smart_ledger',
          'speedometer_gauges',
          'ai_webmcp_assistant',
          'recurring_automation',
          'stock_gold_realtime',
          'export_reports',
          'offline_cloud_sync',
          'vip_priority_support'
        ],
        'plan-pro-year': [
          'accounts_unlimited',
          'budgets_advanced',
          'transactions_basic',
          'recurring_automation',
          'stock_gold_realtime',
          'export_reports',
          'offline_cloud_sync',
          'vip_priority_support'
        ],
        'plan-gold-year': [
          'accounts_unlimited',
          'budgets_advanced',
          'smart_ledger',
          'speedometer_gauges',
          'ai_webmcp_assistant',
          'recurring_automation',
          'stock_gold_realtime',
          'export_reports',
          'offline_cloud_sync',
          'vip_priority_support'
        ]
      };
      this.persist();
    }
    return this.schema.planPermissions;
  }

  public updatePlanPermissions(permissions: Record<string, string[]>): Record<string, string[]> {
    this.reloadFromDiskIfNeeded();
    this.schema.planPermissions = permissions;
    this.addAuditLog('admin', 'UPDATE_PLAN_PERMISSIONS_MATRIX', '/api/admin/plan-permissions', 'SUCCESS');
    this.persist();
    return this.schema.planPermissions;
  }

  public getThirdPartyCosts(): ThirdPartyCost[] {
    this.reloadFromDiskIfNeeded();
    const legacySampleIds = new Set(['cost-hetzner', 'cost-cloudflare', 'cost-resend', 'cost-gemini-ai']);
    return this.schema.thirdPartyCosts.filter(cost => !legacySampleIds.has(cost.id));
  }

  public addThirdPartyCost(cost: Omit<ThirdPartyCost, 'id' | 'createdAt'>): ThirdPartyCost {
    const newCost: ThirdPartyCost = {
      ...cost,
      id: `cost_${uid()}`,
      createdAt: todayKey()
    };
    this.schema.thirdPartyCosts.push(newCost);
    this.persist();
    return newCost;
  }

  // --- ORDERS & PAYOS TRANSACTIONS ---

  public createOrder(userId: string, planId: string, amount: number, userEmail: string, idempotencyKey?: string): PaymentOrder {
    const orderCode = Math.floor(100000 + Math.random() * 900000);
    const order: PaymentOrder = {
      id: `ord_${uid()}`,
      orderCode,
      userId,
      userEmail,
      planId,
      amount,
      currency: 'VND',
      status: 'CREATED',
      idempotencyKey,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.schema.orders[order.id] = order;
    this.persist();
    return order;
  }

  public getOrders(): PaymentOrder[] {
    this.reloadFromDiskIfNeeded();
    return Object.values(this.schema.orders).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public getStorageStatus(): 'available' | 'unavailable' {
    try {
      fs.accessSync(DB_FILE, fs.constants.R_OK | fs.constants.W_OK);
      return 'available';
    } catch {
      return 'unavailable';
    }
  }

  public getOrder(orderId: string): PaymentOrder | null {
    return this.schema.orders[orderId] || null;
  }

  public getOrderByCode(orderCode: number): PaymentOrder | null {
    return Object.values(this.schema.orders).find(o => o.orderCode === orderCode) || null;
  }

  public updateOrderStatus(orderId: string, status: PaymentOrder['status'], notes?: string): PaymentOrder {
    const order = this.schema.orders[orderId];
    if (!order) throw new Error('Order không tồn tại');
    order.status = status;
    order.updatedAt = new Date().toISOString();
    if (notes) order.notes = notes;

    // If marked PAID, grant subscription entitlements cleanly
    if (status === 'PAID') {
      const user = this.schema.users[order.userId];
      if (user) {
        user.plan = order.planId.includes('gold') ? 'gold' : 'pro';
        user.subscription_status = 'active';
        user.current_plan_id = order.planId;
        const now = new Date();
        user.trial_started_at = undefined;
        user.trial_ends_at = undefined;
        (user as any).proExpiresAt = new Date(now.getTime() + 365 * 86400 * 1000).toISOString();

        const userFinance = this.schema.financeData[order.userId];
        if (userFinance) {
          userFinance.user = { ...user };
        }
      }
    }

    this.persist();
    return order;
  }

  // --- IDEMPOTENCY ---

  public checkIdempotency(key: string, scope: string): IdempotencyRecord | null {
    const record = this.schema.idempotency[`${scope}:${key}`];
    if (!record) return null;
    if (Date.now() > record.expiresAt) {
      delete this.schema.idempotency[`${scope}:${key}`];
      this.persist();
      return null;
    }
    return record;
  }

  public saveIdempotency(key: string, scope: string, endpoint: string, requestHash: string, status: IdempotencyRecord['status'], response?: any) {
    this.schema.idempotency[`${scope}:${key}`] = {
      key,
      scope,
      endpoint,
      requestHash,
      status,
      response,
      createdAt: Date.now(),
      expiresAt: Date.now() + 24 * 3600 * 1000 // 24 hours
    };
    this.persist();
  }

  public clearAllUserData(): void {
    this.schema.users = {};
    this.schema.financeData = {};
    this.schema.sessions = {};
    this.schema.refreshTokens = {};
    this.schema.nativeHandoffs = {};
    this.schema.orders = {};
    this.schema.idempotency = {};
    this.addAuditLog('system', 'CLEARED_ALL_DATA_FOR_PRODUCTION', '/system/db', 'SUCCESS');
    this.persist();
  }

  public getAuditLogs(): AuditLogEntry[] {
    return [...this.schema.auditLogs].sort((a, b) => b.timestamp - a.timestamp);
  }

  public getAnnouncements(): Announcement[] {
    return [...(this.schema.announcements || [])].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public saveAnnouncement(input: Omit<Announcement, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Announcement {
    const now = new Date().toISOString();
    const list = this.schema.announcements || (this.schema.announcements = []);
    const existing = input.id ? list.find(item => item.id === input.id) : undefined;
    const next: Announcement = {
      id: existing?.id || input.id || `ann-${crypto.randomUUID()}`,
      title: input.title,
      message: input.message,
      category: input.category,
      active: input.active,
      createdAt: existing?.createdAt || now,
      updatedAt: now
    };
    this.schema.announcements = [next, ...list.filter(item => item.id !== next.id)];
    this.persist();
    return next;
  }

  public deleteAnnouncement(id: string): void {
    this.schema.announcements = (this.schema.announcements || []).filter(item => item.id !== id);
    this.persist();
  }

  public addAuditLog(admin: string, action: string, resource: string, status: 'SUCCESS' | 'BLOCKED', ip = '127.0.0.1') {
    const entry: AuditLogEntry = {
      id: `aud-${Math.floor(100 + Math.random() * 900)}`,
      admin,
      action,
      resource,
      status,
      ip,
      time: 'Vừa xong',
      timestamp: Date.now()
    };
    this.schema.auditLogs.unshift(entry);
    if (this.schema.auditLogs.length > 200) {
      this.schema.auditLogs.pop();
    }
    this.persist();
  }
}

export const db = new TichSanDatabase();
