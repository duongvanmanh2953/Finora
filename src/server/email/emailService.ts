/**
 * Resend & SMTP Email Service for Finora / Tích Sản
 */

interface SendEmailParams {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  from?: string;
}

interface SendEmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
  fallbackUsed?: boolean;
}

export class EmailService {
  private resendApiKey: string;
  private defaultFromEmail: string;
  private defaultFromName: string;

  constructor() {
    this.resendApiKey = process.env.RESEND_API_KEY || (process.env.SMTP_PASSWORD?.startsWith('re_') ? process.env.SMTP_PASSWORD : '');
    this.defaultFromEmail = process.env.SMTP_FROM_EMAIL || 'hotro@tichsan.vn';
    this.defaultFromName = process.env.SMTP_FROM_NAME || 'Tích Sản';
  }

  /**
   * Check whether email sending is configured (Resend API key exists)
   */
  public isConfigured(): boolean {
    return Boolean(this.resendApiKey && this.resendApiKey.trim().length > 0);
  }

  /**
   * Send an email using Resend HTTP REST API
   * Handles automatic fallback to onboarding@resend.dev if custom domain is not verified
   */
  public async sendEmail(params: SendEmailParams): Promise<SendEmailResult> {
    const apiKey = this.resendApiKey;
    if (!apiKey) {
      console.warn('[EmailService] RESEND_API_KEY is not configured. Email skipped:', params.subject);
      return {
        success: false,
        error: 'Chưa cấu hình RESEND_API_KEY trong hệ thống'
      };
    }

    const recipients = Array.isArray(params.to) ? params.to : [params.to];
    const preferredFrom = params.from || `${this.defaultFromName} <${this.defaultFromEmail}>`;

    try {
      // 1. Try sending with preferred domain
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: preferredFrom,
          to: recipients,
          subject: params.subject,
          html: params.html,
          text: params.text || ''
        })
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok && data.id) {
        return {
          success: true,
          messageId: data.id
        };
      }

      // Check if domain is unverified: "The tichsan.vn domain is not verified"
      const errMsg = (data.message || data.error || JSON.stringify(data)).toString();
      const isUnverifiedDomain = errMsg.toLowerCase().includes('not verified') || response.status === 403;

      if (isUnverifiedDomain && !preferredFrom.includes('resend.dev')) {
        console.warn(`[EmailService] Domain unverified on Resend. Attempting fallback to onboarding@resend.dev... (Original error: ${errMsg})`);
        
        const fallbackFrom = `${this.defaultFromName} <onboarding@resend.dev>`;
        const fallbackRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: fallbackFrom,
            to: recipients,
            subject: params.subject,
            html: params.html,
            text: params.text || ''
          })
        });

        const fallbackData = await fallbackRes.json().catch(() => ({}));
        if (fallbackRes.ok && fallbackData.id) {
          return {
            success: true,
            messageId: fallbackData.id,
            fallbackUsed: true
          };
        }

        const fallbackErrMsg = fallbackData.message || fallbackData.error || JSON.stringify(fallbackData);
        console.error('[EmailService] Fallback to onboarding@resend.dev failed:', fallbackErrMsg);
        return {
          success: false,
          error: `Resend: ${fallbackErrMsg}`
        };
      }

      console.error('[EmailService] Send email failed:', errMsg);
      return {
        success: false,
        error: `Resend: ${errMsg}`
      };
    } catch (err: any) {
      console.error('[EmailService] Network exception while sending email:', err?.message || err);
      return {
        success: false,
        error: err?.message || 'Lỗi kết nối khi gửi email qua Resend'
      };
    }
  }

  /**
   * Send account verification code (OTP 6 digits)
   */
  public async sendVerificationCode(email: string, code: string, name?: string): Promise<SendEmailResult> {
    const greetingName = name ? name.trim() : email.split('@')[0];
    const subject = `[Tích Sản] Mã xác thực tài khoản của bạn: ${code}`;
    
    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b; }
    .card { max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 16px; padding: 32px; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.06); border: 1px solid #e2e8f0; }
    .logo { font-size: 24px; font-weight: 800; color: #0284c7; text-align: center; margin-bottom: 24px; letter-spacing: -0.5px; }
    .code-box { background: #f0fdf4; border: 2px dashed #16a34a; border-radius: 12px; padding: 18px; text-align: center; margin: 24px 0; }
    .code { font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #15803d; font-family: monospace; }
    .notice { font-size: 13px; color: #64748b; line-height: 1.5; margin-top: 24px; border-top: 1px solid #e2e8f0; padding-top: 16px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="logo">🌿 TÍCH SẢN — FINORA</div>
    <p>Xin chào <strong>${greetingName}</strong>,</p>
    <p>Cảm ơn bạn đã đăng ký mở sổ tài chính tại <strong>Tích Sản</strong>. Dưới đây là mã xác thực tài khoản của bạn:</p>
    
    <div class="code-box">
      <div class="code">${code}</div>
    </div>
    
    <p style="font-size: 14px; color: #475569;">Mã xác thực có hiệu lực trong vòng <strong>15 phút</strong>. Vui lòng không chia sẻ mã này cho bất kỳ ai để đảm bảo an toàn tài khoản.</p>
    
    <div class="notice">
      Đây là email tự động từ hệ thống Tích Sản. Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email.
    </div>
  </div>
</body>
</html>
    `;

    return this.sendEmail({
      to: email,
      subject,
      html,
      text: `Mã xác thực tài khoản Tích Sản của bạn là: ${code} (hiệu lực trong 15 phút).`
    });
  }
}

export const emailService = new EmailService();
