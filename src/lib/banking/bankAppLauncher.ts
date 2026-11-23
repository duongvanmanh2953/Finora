/**
 * FINORA BANK APPLICATION LAUNCHER
 *
 * Provides resilient, safe cross-platform launching of Vietnamese banking apps & wallets:
 * - VietQR Universal Deep Link (https://dl.vietqr.io/pay?app=<mã_app>&ba=<số_tài_khoản>@<mã_ngân_hàng>&am=<số_tiền>&tn=<nội_dung>&bn=<tên_chủ_tài_khoản>)
 * - Direct intent:// dispatching with embedded Google Play Store fallback for Android
 * - Direct custom scheme dispatching for iOS
 * - Automatic clipboard buffering for destination bank account, amount, and memo
 * - Preferred bank memory persistence
 */

import { getBankAppById, type BankAppAdapter } from './bankAppRegistry';

export interface BankLaunchOptions {
  amount?: number;
  accountNumber?: string;
  accountName?: string;
  note?: string;
  bankName?: string;
  bankBin?: string;
  bankCode?: string;
  onNotice?: (msg: string) => void;
}

/**
 * Vietnamese Bank Registry mapping for standard VietQR deep link routing
 */
interface BankCodeMapping {
  bin: string;
  code: string;
  shortName: string;
  aliases: string[];
}

const VIETNAM_BANK_MAPPINGS: BankCodeMapping[] = [
  { bin: '970436', code: 'vcb', shortName: 'Vietcombank', aliases: ['vcb', 'vietcombank', 'ngoai thuong', 'ngan hang tmcp ngoai thuong'] },
  { bin: '970422', code: 'mb', shortName: 'MBBank', aliases: ['mb', 'mbbank', 'quan doi', 'ngan hang tmcp quan doi'] },
  { bin: '970407', code: 'tcb', shortName: 'Techcombank', aliases: ['tcb', 'techcombank', 'ky thuong', 'ngan hang tmcp ky thuong'] },
  { bin: '970415', code: 'icb', shortName: 'VietinBank', aliases: ['ctg', 'icb', 'vietinbank', 'cong thuong', 'ngan hang tmcp cong thuong'] },
  { bin: '970418', code: 'bidv', shortName: 'BIDV', aliases: ['bidv', 'dau tu va phat trien', 'ngan hang dau tu'] },
  { bin: '970416', code: 'acb', shortName: 'ACB', aliases: ['acb', 'a chau', 'ngan hang tmcp a chau'] },
  { bin: '970432', code: 'vpb', shortName: 'VPBank', aliases: ['vpb', 'vpbank', 'thinh vuong', 'viet nam thinh vuong'] },
  { bin: '970423', code: 'tpb', shortName: 'TPBank', aliases: ['tpb', 'tpbank', 'tien phong', 'ngan hang tmcp tien phong'] },
  { bin: '970403', code: 'stb', shortName: 'Sacombank', aliases: ['stb', 'sacombank', 'sai gon thuong tin'] },
  { bin: '970437', code: 'hdb', shortName: 'HDBank', aliases: ['hdb', 'hdbank', 'phat trien thanh pho ho chi minh', 'phat trien tp'] },
  { bin: '970441', code: 'vib', shortName: 'VIB', aliases: ['vib', 'quoc te', 'ngan hang quoc te'] },
  { bin: '970443', code: 'shb', shortName: 'SHB', aliases: ['shb', 'sai gon ha noi', 'sai gon - ha noi'] },
  { bin: '970426', code: 'msb', shortName: 'MSB', aliases: ['msb', 'hang hai', 'ngan hang hang hai'] },
  { bin: '970448', code: 'ocb', shortName: 'OCB', aliases: ['ocb', 'phuong dong', 'ngan hang phuong dong'] },
  { bin: '970449', code: 'lpb', shortName: 'LPBank', aliases: ['lpb', 'lpbank', 'loc phat', 'lien viet', 'lienvietpostbank'] },
  { bin: '970440', code: 'seab', shortName: 'SeABank', aliases: ['seab', 'seabank', 'dong nam a'] },
  { bin: '970409', code: 'bab', shortName: 'BacABank', aliases: ['bab', 'bacabank', 'bac a'] },
  { bin: '970428', code: 'nab', shortName: 'NamABank', aliases: ['nab', 'namabank', 'nam a'] },
  { bin: '970419', code: 'ncb', shortName: 'NCB', aliases: ['ncb', 'quoc dan'] },
  { bin: '970452', code: 'klb', shortName: 'Kienlongbank', aliases: ['klb', 'kienlongbank', 'kien long'] },
  { bin: '970454', code: 'bvb', shortName: 'BVBank', aliases: ['bvb', 'bvbank', 'ban viet', 'vietcapital'] },
  { bin: '970425', code: 'abb', shortName: 'ABBank', aliases: ['abb', 'abbank', 'an binh'] },
  { bin: '970412', code: 'pvb', shortName: 'PVcomBank', aliases: ['pvb', 'pvcombank', 'dai chung'] },
  { bin: '970429', code: 'scb', shortName: 'SCB', aliases: ['scb', 'sai gon'] },
  { bin: '970431', code: 'eib', shortName: 'Eximbank', aliases: ['eib', 'eximbank', 'xuat nhap khau'] },
  { bin: '970438', code: 'baoviet', shortName: 'BaoVietBank', aliases: ['baoviet', 'baovietbank', 'bao viet'] },
  { bin: '970400', code: 'sgb', shortName: 'SaigonBank', aliases: ['sgb', 'saigonbank'] },
  { bin: '970405', code: 'vba', shortName: 'Agribank', aliases: ['vba', 'agribank', 'nong nghiep'] },
  { bin: '963388', code: 'timo', shortName: 'Timo', aliases: ['timo'] },
  { bin: '546034', code: 'cake', shortName: 'Cake', aliases: ['cake'] },
  { bin: '', code: 'momo', shortName: 'MoMo', aliases: ['momo'] },
  { bin: '', code: 'zalopay', shortName: 'ZaloPay', aliases: ['zalopay'] }
];

/**
 * Resolves a raw bank string (name, BIN, or code) into a standardized bank BIN and code.
 * Essential for VietQR deep link to properly populate the destination account and jump directly into transaction.
 */
export function resolveDestinationBank(raw?: string): { bin: string; code: string; shortName: string } | null {
  if (!raw) return null;
  const clean = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  // 1. Direct 6-digit BIN match
  const binMatch = clean.match(/\b(9704\d{2}|963388|546034)\b/);
  if (binMatch) {
    const found = VIETNAM_BANK_MAPPINGS.find(b => b.bin === binMatch[1]);
    if (found) return { bin: found.bin, code: found.code, shortName: found.shortName };
    return { bin: binMatch[1], code: '', shortName: binMatch[1] };
  }

  // 2. Direct code or alias match
  for (const b of VIETNAM_BANK_MAPPINGS) {
    if (b.code === clean || b.bin === clean || b.shortName.toLowerCase() === clean) {
      return { bin: b.bin, code: b.code, shortName: b.shortName };
    }
    for (const alias of b.aliases) {
      if (clean === alias || clean.includes(alias)) {
        return { bin: b.bin, code: b.code, shortName: b.shortName };
      }
    }
  }

  return null;
}

/**
 * Normalizes bank adapter ID to standard VietQR app identifier
 */
export function getVietQrAppCode(bankId: string): string {
  const clean = bankId.toLowerCase().trim();
  const map: Record<string, string> = {
    ctg: 'icb',
    vietinbank: 'icb',
    vcb: 'vcb',
    vietcombank: 'vcb',
    tcb: 'tcb',
    techcombank: 'tcb',
    mb: 'mb',
    mbbank: 'mb',
    bidv: 'bidv',
    vpb: 'vpb',
    vpbank: 'vpb',
    tpb: 'tpb',
    tpbank: 'tpb',
    acb: 'acb',
    stb: 'stb',
    sacombank: 'stb',
    vib: 'vib',
    shb: 'shb',
    hdb: 'hdb',
    hdbank: 'hdb',
    msb: 'msb',
    ocb: 'ocb',
    lpb: 'lpb',
    lpbank: 'lpb',
    seab: 'seab',
    seabank: 'seab',
    cake: 'cake',
    timo: 'timo',
    momo: 'momo',
    zalopay: 'zalopay'
  };
  return map[clean] || clean;
}

/**
 * Builds standard VietQR Universal Deep Link:
 * https://dl.vietqr.io/pay?app=<mã_app>&ba=<số_tài_khoản>@<mã_ngân_hàng_hoặc_bin>&am=<số_tiền>&tn=<nội_dung>&bn=<tên_chủ_tài_khoản>
 */
export function buildVietQrDeepLink(options: {
  payingAppId: string;
  accountNumber?: string;
  destinationBankCode?: string;
  destinationBankBin?: string;
  amount?: number;
  note?: string;
  accountName?: string;
}): string {
  const appCode = getVietQrAppCode(options.payingAppId);
  const resolved = resolveDestinationBank(options.destinationBankBin || options.destinationBankCode);
  
  // Use 6-digit BIN first, or resolved code, or fallback to cleaned code
  const destBank = resolved
    ? (resolved.bin || resolved.code)
    : (options.destinationBankBin || options.destinationBankCode || '').replace(/\s+/g, '');
    
  const cleanStk = (options.accountNumber || '').replace(/\s+/g, '');

  const params = new URLSearchParams();
  if (appCode) {
    params.set('app', appCode);
  }
  if (cleanStk) {
    // Standard VietQR ba format: <account_number>@<bin_or_code>
    params.set('ba', destBank ? `${cleanStk}@${destBank}` : cleanStk);
  }
  if (options.amount && options.amount > 0) {
    params.set('am', String(Math.round(options.amount)));
  }
  if (options.note) {
    params.set('tn', options.note.trim());
  }
  if (options.accountName) {
    params.set('bn', options.accountName.trim());
  }

  return `https://dl.vietqr.io/pay?${params.toString()}`;
}

/**
 * Copies the raw account number or formatted payment details to clipboard
 */
export async function copyTransferDetailsToClipboard(options: {
  accountNumber?: string;
  amount?: number;
  note?: string;
  bankName?: string;
  accountName?: string;
}): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.clipboard) return false;

  const structuredText = [
    options.bankName ? `Ngân hàng nhận: ${options.bankName}` : null,
    options.accountNumber ? `Số tài khoản: ${options.accountNumber}` : null,
    options.accountName ? `Chủ tài khoản: ${options.accountName}` : null,
    options.amount ? `Số tiền: ${options.amount.toLocaleString('vi-VN')} ₫` : null,
    options.note ? `Nội dung: ${options.note}` : null
  ]
    .filter(Boolean)
    .join('\n');

  try {
    if (options.accountNumber && !options.bankName) {
      await navigator.clipboard.writeText(options.accountNumber);
    } else {
      await navigator.clipboard.writeText(structuredText);
    }
    return true;
  } catch {
    return false;
  }
}

export function launchBankingApp(
  bankIdOrAdapter: string | BankAppAdapter,
  options?: BankLaunchOptions
): boolean {
  const bank = typeof bankIdOrAdapter === 'string' ? getBankAppById(bankIdOrAdapter) : bankIdOrAdapter;
  if (!bank) return false;

  // Persist user's preferred bank for payment transactions
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem('finora:preferred_paying_bank_id', bank.id);
    } catch {}
  }

  const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isAndroid = /android/i.test(userAgent);
  const isIos = /iphone|ipad|ipod/i.test(userAgent);
  const isMobile = isAndroid || isIos;

  const playStoreUrl = `https://play.google.com/store/apps/details?id=${bank.androidPackageId}`;

  // 1. Copy destination account number to clipboard automatically
  if (options?.accountNumber) {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(options.accountNumber);
      }
    } catch {}
  }

  // 2. Build standard VietQR Universal Deep Link with resolved BIN/bankCode
  const destBankInput = options?.bankBin || options?.bankCode || options?.bankName || '';
  const vietQrUniversalUrl = buildVietQrDeepLink({
    payingAppId: bank.id,
    accountNumber: options?.accountNumber,
    destinationBankCode: destBankInput,
    destinationBankBin: options?.bankBin,
    amount: options?.amount,
    note: options?.note,
    accountName: options?.accountName
  });

  options?.onNotice?.(`Đang mở ứng dụng ${bank.shortName}... Đã sao chép số tài khoản.`);

  // 3. Desktop handling: Open VietQR Universal router in a new tab
  if (!isMobile) {
    if (typeof window !== 'undefined') {
      window.open(vietQrUniversalUrl, '_blank', 'noopener,noreferrer');
    }
    return true;
  }

  // 4. Mobile handling: Direct navigation to VietQR Universal Link
  // Using hidden anchor click for the most reliable universal link dispatch on mobile Safari & Chrome
  try {
    if (typeof window !== 'undefined') {
      const a = document.createElement('a');
      a.href = vietQrUniversalUrl;
      a.target = '_self';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        try {
          if (a.parentNode) a.parentNode.removeChild(a);
        } catch {}
      }, 500);
    }
  } catch {
    // If navigation fails, fallback to custom scheme or Play Store
    if (typeof window !== 'undefined') {
      window.location.href = isIos ? bank.iosUrlScheme : playStoreUrl;
    }
  }

  return true;
}
