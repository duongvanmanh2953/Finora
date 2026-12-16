/**
 * FINORA BANK APP REGISTRY & PAYMENT HANDOFF ADAPTER
 *
 * Configurable registry of Vietnamese commercial banks & digital wallets:
 * - Distinguishes Destination Bank (encoded in QR) vs Paying Bank (selected by user).
 * - Maps official Android package IDs, iOS URL schemes, and Universal deep links.
 * - Provides official CDN logos for instant bank recognition and rich mobile handoff.
 * - Provides graceful clipboard fallback when prefilled deep links are restricted.
 */

import type { PaymentIntent } from '../../types';

export interface BankAppAdapter {
  id: string; // Identifier: vcb, mb, tcb, ctg, bidv, vpb, tpb, acb, stb, vib, momo, zalopay, cake, timo, etc.
  name: string;
  shortName: string;
  bin?: string;
  logo: string;
  brandColor: string;
  textColor: string;
  androidPackageId: string;
  iosUrlScheme: string;
  universalLink?: string;
  supportsDirectDeeplink: boolean;
  supportsQrImport: boolean;
  compatibilityStatus: 'SUPPORTED' | 'CLIPBOARD_FALLBACK' | 'EXPERIMENTAL';
  fallbackStrategy: 'CLIPBOARD_AND_OPEN' | 'VIETQR_UNIVERSAL_LINK';
}

export interface PaymentHandoffPlan {
  bank: BankAppAdapter;
  primaryDeeplink: string;
  fallbackUrl: string;
  clipboardText: string;
  instructions: string;
  canDirectLaunch: boolean;
}

export const BANK_APP_REGISTRY: BankAppAdapter[] = [
  {
    id: 'mb',
    name: 'MBBank (Ngân hàng Quân Đội)',
    shortName: 'MBBank',
    bin: '970422',
    logo: 'https://cdn.vietqr.io/img/MB.png',
    brandColor: '#1039bb',
    textColor: '#ffffff',
    androidPackageId: 'com.mbmobile',
    iosUrlScheme: 'mbcustom://',
    universalLink: 'https://mbbank.com.vn',
    supportsDirectDeeplink: true,
    supportsQrImport: true,
    compatibilityStatus: 'SUPPORTED',
    fallbackStrategy: 'CLIPBOARD_AND_OPEN'
  },
  {
    id: 'vcb',
    name: 'Vietcombank (VCB Digibank)',
    shortName: 'Vietcombank',
    bin: '970436',
    logo: 'https://cdn.vietqr.io/img/VCB.png',
    brandColor: '#005f37',
    textColor: '#ffffff',
    androidPackageId: 'com.vcbmobile',
    iosUrlScheme: 'vcb://',
    universalLink: 'https://vcbdigibank.vietcombank.com.vn',
    supportsDirectDeeplink: true,
    supportsQrImport: true,
    compatibilityStatus: 'SUPPORTED',
    fallbackStrategy: 'CLIPBOARD_AND_OPEN'
  },
  {
    id: 'tcb',
    name: 'Techcombank Mobile',
    shortName: 'Techcombank',
    bin: '970407',
    logo: 'https://cdn.vietqr.io/img/TCB.png',
    brandColor: '#e30613',
    textColor: '#ffffff',
    androidPackageId: 'vn.com.techcombank.bb.app',
    iosUrlScheme: 'tcb://',
    universalLink: 'https://techcombank.com',
    supportsDirectDeeplink: true,
    supportsQrImport: true,
    compatibilityStatus: 'SUPPORTED',
    fallbackStrategy: 'CLIPBOARD_AND_OPEN'
  },
  {
    id: 'ctg',
    name: 'VietinBank iPay',
    shortName: 'VietinBank',
    bin: '970415',
    logo: 'https://cdn.vietqr.io/img/ICB.png',
    brandColor: '#004f9e',
    textColor: '#ffffff',
    androidPackageId: 'com.vietinbank.ipay',
    iosUrlScheme: 'vietinbankipay://',
    universalLink: 'https://ipay.vietinbank.vn',
    supportsDirectDeeplink: true,
    supportsQrImport: true,
    compatibilityStatus: 'SUPPORTED',
    fallbackStrategy: 'CLIPBOARD_AND_OPEN'
  },
  {
    id: 'bidv',
    name: 'BIDV SmartBanking',
    shortName: 'BIDV',
    bin: '970418',
    logo: 'https://cdn.vietqr.io/img/BIDV.png',
    brandColor: '#1d428a',
    textColor: '#ffffff',
    androidPackageId: 'com.vnpay.bidv',
    iosUrlScheme: 'bidvsmartbanking://',
    universalLink: 'https://bidv.com.vn',
    supportsDirectDeeplink: true,
    supportsQrImport: true,
    compatibilityStatus: 'SUPPORTED',
    fallbackStrategy: 'CLIPBOARD_AND_OPEN'
  },
  {
    id: 'vpb',
    name: 'VPBank NEO',
    shortName: 'VPBank',
    bin: '970432',
    logo: 'https://cdn.vietqr.io/img/VPB.png',
    brandColor: '#009a44',
    textColor: '#ffffff',
    androidPackageId: 'com.vnpay.vpbankonline',
    iosUrlScheme: 'vpbankneo://',
    universalLink: 'https://vpbank.com.vn',
    supportsDirectDeeplink: true,
    supportsQrImport: true,
    compatibilityStatus: 'SUPPORTED',
    fallbackStrategy: 'CLIPBOARD_AND_OPEN'
  },
  {
    id: 'tpb',
    name: 'TPBank Mobile',
    shortName: 'TPBank',
    bin: '970423',
    logo: 'https://cdn.vietqr.io/img/TPB.png',
    brandColor: '#842284',
    textColor: '#ffffff',
    androidPackageId: 'com.tpb.mb.gprsandroid',
    iosUrlScheme: 'tpbank://',
    universalLink: 'https://tpb.vn',
    supportsDirectDeeplink: true,
    supportsQrImport: true,
    compatibilityStatus: 'SUPPORTED',
    fallbackStrategy: 'CLIPBOARD_AND_OPEN'
  },
  {
    id: 'acb',
    name: 'ACB ONE',
    shortName: 'ACB',
    bin: '970416',
    logo: 'https://cdn.vietqr.io/img/ACB.png',
    brandColor: '#005baa',
    textColor: '#ffffff',
    androidPackageId: 'mobile.acb.com.vn',
    iosUrlScheme: 'acbone://',
    universalLink: 'https://acb.com.vn',
    supportsDirectDeeplink: true,
    supportsQrImport: true,
    compatibilityStatus: 'SUPPORTED',
    fallbackStrategy: 'CLIPBOARD_AND_OPEN'
  },
  {
    id: 'stb',
    name: 'Sacombank Pay',
    shortName: 'Sacombank',
    bin: '970403',
    logo: 'https://cdn.vietqr.io/img/STB.png',
    brandColor: '#0054a6',
    textColor: '#ffffff',
    androidPackageId: 'com.vnpay.sacombank',
    iosUrlScheme: 'sacombank://',
    supportsDirectDeeplink: true,
    supportsQrImport: true,
    compatibilityStatus: 'SUPPORTED',
    fallbackStrategy: 'CLIPBOARD_AND_OPEN'
  },
  {
    id: 'vib',
    name: 'MyVIB 2.0',
    shortName: 'VIB',
    bin: '970441',
    logo: 'https://cdn.vietqr.io/img/VIB.png',
    brandColor: '#00529c',
    textColor: '#ffffff',
    androidPackageId: 'com.vib.myvib2',
    iosUrlScheme: 'myvib2://',
    supportsDirectDeeplink: true,
    supportsQrImport: true,
    compatibilityStatus: 'SUPPORTED',
    fallbackStrategy: 'CLIPBOARD_AND_OPEN'
  },
  {
    id: 'shb',
    name: 'SHB Mobile',
    shortName: 'SHB',
    bin: '970443',
    logo: 'https://cdn.vietqr.io/img/SHB.png',
    brandColor: '#f15a24',
    textColor: '#ffffff',
    androidPackageId: 'com.shb.mobile',
    iosUrlScheme: 'shb://',
    supportsDirectDeeplink: true,
    supportsQrImport: true,
    compatibilityStatus: 'SUPPORTED',
    fallbackStrategy: 'CLIPBOARD_AND_OPEN'
  },
  {
    id: 'hdb',
    name: 'HDBank Mobile Banking',
    shortName: 'HDBank',
    bin: '970437',
    logo: 'https://cdn.vietqr.io/img/HDB.png',
    brandColor: '#ed1c24',
    textColor: '#ffffff',
    androidPackageId: 'com.vnpay.hdbank',
    iosUrlScheme: 'hdbank://',
    supportsDirectDeeplink: true,
    supportsQrImport: true,
    compatibilityStatus: 'SUPPORTED',
    fallbackStrategy: 'CLIPBOARD_AND_OPEN'
  },
  {
    id: 'msb',
    name: 'MSB mBank',
    shortName: 'MSB',
    bin: '970426',
    logo: 'https://cdn.vietqr.io/img/MSB.png',
    brandColor: '#eb1c24',
    textColor: '#ffffff',
    androidPackageId: 'com.msb.mb.customer',
    iosUrlScheme: 'msb://',
    supportsDirectDeeplink: true,
    supportsQrImport: true,
    compatibilityStatus: 'SUPPORTED',
    fallbackStrategy: 'CLIPBOARD_AND_OPEN'
  },
  {
    id: 'ocb',
    name: 'OCB OMNI',
    shortName: 'OCB',
    bin: '970448',
    logo: 'https://cdn.vietqr.io/img/OCB.png',
    brandColor: '#008542',
    textColor: '#ffffff',
    androidPackageId: 'com.vnpay.ocb',
    iosUrlScheme: 'ocb://',
    supportsDirectDeeplink: true,
    supportsQrImport: true,
    compatibilityStatus: 'SUPPORTED',
    fallbackStrategy: 'CLIPBOARD_AND_OPEN'
  },
  {
    id: 'lpb',
    name: 'LPBank (Lộc Phát Việt Nam)',
    shortName: 'LPBank',
    bin: '970449',
    logo: 'https://cdn.vietqr.io/img/LPB.png',
    brandColor: '#f7941d',
    textColor: '#ffffff',
    androidPackageId: 'com.lpb.lienvietpostbank',
    iosUrlScheme: 'lpbank://',
    supportsDirectDeeplink: true,
    supportsQrImport: true,
    compatibilityStatus: 'SUPPORTED',
    fallbackStrategy: 'CLIPBOARD_AND_OPEN'
  },
  {
    id: 'seab',
    name: 'SeAMobile (SeABank)',
    shortName: 'SeABank',
    bin: '970440',
    logo: 'https://cdn.vietqr.io/img/SEAB.png',
    brandColor: '#c8102e',
    textColor: '#ffffff',
    androidPackageId: 'vn.com.seabank.mb1',
    iosUrlScheme: 'seabank://',
    supportsDirectDeeplink: true,
    supportsQrImport: true,
    compatibilityStatus: 'SUPPORTED',
    fallbackStrategy: 'CLIPBOARD_AND_OPEN'
  },
  {
    id: 'cake',
    name: 'Cake by VPBank',
    shortName: 'Cake',
    bin: '546034',
    logo: 'https://cdn.vietqr.io/img/CAKE.png',
    brandColor: '#e0006f',
    textColor: '#ffffff',
    androidPackageId: 'xyz.be.cake',
    iosUrlScheme: 'cake://',
    supportsDirectDeeplink: true,
    supportsQrImport: true,
    compatibilityStatus: 'SUPPORTED',
    fallbackStrategy: 'CLIPBOARD_AND_OPEN'
  },
  {
    id: 'timo',
    name: 'Timo Digital Bank',
    shortName: 'Timo',
    bin: '963388',
    logo: 'https://cdn.vietqr.io/img/TIMO.png',
    brandColor: '#7a3e9d',
    textColor: '#ffffff',
    androidPackageId: 'com.timo.bank',
    iosUrlScheme: 'timo://',
    supportsDirectDeeplink: true,
    supportsQrImport: true,
    compatibilityStatus: 'SUPPORTED',
    fallbackStrategy: 'CLIPBOARD_AND_OPEN'
  },
  {
    id: 'momo',
    name: 'Ví MoMo',
    shortName: 'MoMo',
    logo: 'https://cdn.vietqr.io/img/momo.png',
    brandColor: '#a50064',
    textColor: '#ffffff',
    androidPackageId: 'com.mservice.momotransfer',
    iosUrlScheme: 'momo://',
    supportsDirectDeeplink: true,
    supportsQrImport: true,
    compatibilityStatus: 'SUPPORTED',
    fallbackStrategy: 'CLIPBOARD_AND_OPEN'
  },
  {
    id: 'zalopay',
    name: 'Ví ZaloPay',
    shortName: 'ZaloPay',
    logo: 'https://cdn.vietqr.io/img/ZALOPAY.png',
    brandColor: '#0068ff',
    textColor: '#ffffff',
    androidPackageId: 'vn.com.vng.zalopay',
    iosUrlScheme: 'zalopay://',
    supportsDirectDeeplink: true,
    supportsQrImport: true,
    compatibilityStatus: 'SUPPORTED',
    fallbackStrategy: 'CLIPBOARD_AND_OPEN'
  }
];

/**
 * Resolves a bank adapter by ID or BIN code
 */
export function getBankAppById(idOrBin: string): BankAppAdapter | undefined {
  if (!idOrBin) return undefined;
  const clean = idOrBin.toLowerCase().trim();
  return (
    BANK_APP_REGISTRY.find(b => b.id === clean) ||
    BANK_APP_REGISTRY.find(b => b.bin === clean) ||
    BANK_APP_REGISTRY.find(b => b.shortName.toLowerCase() === clean) ||
    BANK_APP_REGISTRY.find(b => clean.includes(b.id) || b.id.includes(clean))
  );
}

/**
 * Creates structured handoff plan for transferring from Finora to selected Bank Application
 */
export function createPaymentHandoffPlan(
  payingBankId: string,
  intent: PaymentIntent
): PaymentHandoffPlan {
  const bank = getBankAppById(payingBankId) || BANK_APP_REGISTRY[0];

  // 1. Prepare formatted clipboard copy text
  const amountStr = intent.amount ? `${intent.amount.toLocaleString('vi-VN')} ₫` : 'Tùy chọn';
  const clipboardText = [
    `Ngân hàng nhận: ${intent.destination_bank}`,
    `Số tài khoản: ${intent.destination_account}`,
    intent.beneficiary_name ? `Người nhận: ${intent.beneficiary_name}` : null,
    intent.amount ? `Số tiền: ${amountStr}` : null,
    intent.transfer_description ? `Nội dung: ${intent.transfer_description}` : null
  ]
    .filter(Boolean)
    .join('\n');

  // 2. Build deep links
  const isAndroid = typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);
  const isIos = typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);

  let primaryDeeplink = bank.iosUrlScheme;
  if (isAndroid) {
    // Android Intent URI targeting specific bank package
    primaryDeeplink = `intent://#Intent;package=${bank.androidPackageId};scheme=${bank.iosUrlScheme.replace('://', '')};end;`;
  } else if (isIos) {
    primaryDeeplink = bank.iosUrlScheme;
  }

  // Fallback URL (Play Store / App Store or universal link)
  const fallbackUrl = isAndroid
    ? `https://play.google.com/store/apps/details?id=${bank.androidPackageId}`
    : bank.universalLink || 'https://vietqr.net';

  return {
    bank,
    primaryDeeplink,
    fallbackUrl,
    clipboardText,
    instructions: `Đã sao chép thông tin thanh toán. Chuyển sang ứng dụng ${bank.shortName} để xác nhận chuyển tiền. Nếu Finora nhận được thông báo ngân hàng trên Android, ứng dụng sẽ tạo gợi ý để bạn kiểm tra và xác nhận giao dịch.`,
    canDirectLaunch: true
  };
}
