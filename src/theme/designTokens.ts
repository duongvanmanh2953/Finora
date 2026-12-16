/**
 * Finora Global Design Tokens System
 * Fintech design tokens: system UI type scale, 4px spacing rhythm, semantic status mapping,
 * WCAG 2.2 AA compliant contrast.
 */

export interface SemanticColorToken {
  text: string;
  bg: string;
  border: string;
  contrastText: string;
}

export const FINORA_TOKENS = {
  // Finora champagne gold brand accents with calm, neutral supporting surfaces.
  brand: {
    primary: '#805F1B',
    primaryHover: '#6D5015',
    primaryActive: '#5E4512',
    primarySoft: '#F7EBC5',
    primarySubtle: '#EFE0AE',
    accent: '#755B24',
    accentSoft: '#F5EBD0',
    accentHover: '#60491C'
  },

  // Neutral Surfaces (Calm Technology, Light Editorial & Dark Luxury)
  surfaces: {
    light: {
      appBg: '#ECE6E3',
      surface: '#FFFFFF',
      cardDefault: '#FFFFFF',
      surfaceSecondary: '#F7E8E7',
      secondary: '#F7E8E7',
      elevated: '#FFFFFF',
      border: '#D8C8C2',
      borderStrong: '#B29C93',
      textPrimary: '#302B20',
      textSecondary: '#514B3D',
      textMuted: '#6B6454',
      disabled: '#756D5A'
    },
    dark: {
      appBg: '#17191A',
      surface: '#212426',
      cardDefault: '#242729',
      surfaceSecondary: '#292D2F',
      secondary: '#292D2F',
      elevated: '#303436',
      border: 'rgba(236, 239, 238, 0.13)',
      borderStrong: 'rgba(236, 239, 238, 0.24)',
      textPrimary: '#F0F1EF',
      textSecondary: '#C5C9C8',
      textMuted: '#AEB5B4',
      disabled: '#8E9695'
    }
  },

  // Semantic Colors (Explicit Text, Background, Border & Contrast)
  semantic: {
    success: {
      light: { text: '#145B36', bg: '#DDF5E4', border: '#A9DDB8', contrastText: '#FFFFFF', solid: '#168044' },
      dark: { text: '#34D399', bg: 'rgba(16, 185, 129, 0.15)', border: 'rgba(16, 185, 129, 0.35)', contrastText: '#FFFFFF', solid: '#166B4D' }
    },
    warning: {
      light: { text: '#744B00', bg: '#FFF2C6', border: '#E8CC74', contrastText: '#FFFFFF' },
      dark: { text: '#FBBF24', bg: 'rgba(245, 158, 11, 0.15)', border: 'rgba(245, 158, 11, 0.35)', contrastText: '#FFFFFF' }
    },
    danger: {
      light: { text: '#A32435', bg: '#FFE3E1', border: '#F4B0AA', contrastText: '#FFFFFF' },
      dark: { text: '#F87171', bg: 'rgba(239, 68, 68, 0.15)', border: 'rgba(239, 68, 68, 0.35)', contrastText: '#FFFFFF' }
    },
      info: {
      light: { text: '#355E78', bg: '#EAF1F5', border: '#C3D6E1', contrastText: '#FFFFFF' },
      dark: { text: '#A8D2E8', bg: 'rgba(91, 153, 190, 0.16)', border: 'rgba(91, 153, 190, 0.34)', contrastText: '#FFFFFF' }
    },
    neutral: {
      light: { text: '#3A3D40', bg: '#EEF1F4', border: '#D6DEE6', contrastText: '#FFFFFF' },
      dark: { text: '#94A3B8', bg: 'rgba(148, 163, 184, 0.12)', border: 'rgba(148, 163, 184, 0.25)', contrastText: '#FFFFFF' }
    }
  },

  // Financial overview tones: distinct tinted surfaces so each money category scans at a glance.
  overviewCards: {
    assets: {
      light: { bg: '#B8D9F0', border: '#83B9D9', text: '#164D70', accent: '#145B83', iconBg: '#95C7E4' },
      dark: { bg: '#233E55', border: 'rgba(120, 190, 236, 0.5)', text: '#B8E2FC', accent: '#91D5FF', iconBg: 'rgba(145, 213, 255, 0.22)' }
    },
    income: {
      // Emerald / Green tint
      light: { bg: '#BFE8C9', border: '#87C99A', text: '#14532D', accent: '#126B3A', iconBg: '#9EDAAF' },
      dark: { bg: '#244732', border: 'rgba(111, 211, 146, 0.48)', text: '#B8F0C8', accent: '#83E7A5', iconBg: 'rgba(131, 231, 165, 0.22)' }
    },
    expense: {
      // Coral / Red tint
      light: { bg: '#F3C8CB', border: '#E29AA1', text: '#7F1D2A', accent: '#A51F32', iconBg: '#EAA3AA' },
      dark: { bg: '#4B2A30', border: 'rgba(255, 132, 145, 0.48)', text: '#FFC0C5', accent: '#FF929B', iconBg: 'rgba(255, 146, 155, 0.22)' }
    },
    cashflow: {
      light: { bg: '#B7E9E1', border: '#7FCFC2', text: '#155B51', accent: '#137668', iconBg: '#93DCCF' },
      dark: { bg: '#1F4850', border: 'rgba(111, 218, 201, 0.48)', text: '#B4F4E9', accent: '#79E7D5', iconBg: 'rgba(121, 231, 213, 0.22)' }
    },
    savings: {
      light: { bg: '#DCC7F3', border: '#B89BDA', text: '#503273', accent: '#68429A', iconBg: '#C9A9EA' },
      dark: { bg: '#40304F', border: 'rgba(194, 157, 241, 0.48)', text: '#E3CCFF', accent: '#D2AEFF', iconBg: 'rgba(210, 174, 255, 0.22)' }
    },
    budget: {
      // Amber / Yellow tint
      light: { bg: '#F4E0A3', border: '#D6BC63', text: '#5E4710', accent: '#795B12', iconBg: '#E9CF75' },
      dark: { bg: '#4B401F', border: 'rgba(237, 206, 105, 0.48)', text: '#F9E8A4', accent: '#F0D36D', iconBg: 'rgba(240, 211, 109, 0.22)' }
    },
    debt: {
      // Rose / Rose tint
      light: { bg: '#F0C7B7', border: '#D9A28C', text: '#75342B', accent: '#A64130', iconBg: '#E6AC97' },
      dark: { bg: '#4B3127', border: 'rgba(239, 160, 127, 0.48)', text: '#FFD0BC', accent: '#FFAF8F', iconBg: 'rgba(255, 175, 143, 0.22)' }
    }
  },

  // Discrete stock-market palette. These are fixed stops; gauges and percentages must not interpolate between hues.
  financialHealth: {
    zones: [
      { min: 0, max: 17, label: 'Nguy cấp', light: '#C3444F', dark: '#FF7C86', contrastLight: '#FFFFFF', contrastDark: '#281719', surfaceLight: '#F8E5E6', surfaceDark: '#352528' },
      { min: 17, max: 34, label: 'Cần chú ý', light: '#C76B20', dark: '#F3A15F', contrastLight: '#FFFFFF', contrastDark: '#2B1D12', surfaceLight: '#F8EBDD', surfaceDark: '#352A21' },
      { min: 34, max: 51, label: 'Trung bình', light: '#9C7618', dark: '#E6C963', contrastLight: '#FFFFFF', contrastDark: '#292414', surfaceLight: '#F5EFD9', surfaceDark: '#332F21' },
      { min: 51, max: 68, label: 'Ổn định', light: '#25834F', dark: '#73D79C', contrastLight: '#FFFFFF', contrastDark: '#17271E', surfaceLight: '#E8F2EA', surfaceDark: '#233129' },
      { min: 68, max: 84, label: 'Tốt', light: '#087F91', dark: '#69D7E3', contrastLight: '#FFFFFF', contrastDark: '#14272A', surfaceLight: '#E5F2F3', surfaceDark: '#202D30' },
      { min: 84, max: 101, label: 'Xuất sắc', light: '#795AA9', dark: '#B99AE4', contrastLight: '#FFFFFF', contrastDark: '#271D34', surfaceLight: '#F0EAF6', surfaceDark: '#2B2533' }
    ]
  },

  // Distinct Champagne Gold Tokens (VIP Tier)
  gold: {
    primary: '#C5A059',
    light: '#DFBA73',
    dark: '#9E7D3B',
    bgLight: '#FFFDF5',
    bgDark: '#231B0F',
    borderLight: '#E8D5A3',
    borderDark: '#5E4B28',
    badgeTextLight: '#7A5C1E',
    badgeTextDark: '#FDE68A',
    gradient: '#C5A059'
  },

  // One family across interface and tabular financial values keeps the voice consistent.
  typography: {
    fontFamily: '"Plus Jakarta Sans", sans-serif',
    numbersFontFamily: '"Plus Jakarta Sans", sans-serif',
    display: { size: 34, weight: 700, lineHeight: 1.2, letterSpacing: '-0.025em' },
    h1: { size: 28, weight: 650, lineHeight: 1.3, letterSpacing: '-0.015em' },
    h2: { size: 24, weight: 600, lineHeight: 1.35, letterSpacing: '-0.01em' },
    h3: { size: 20, weight: 600, lineHeight: 1.4, letterSpacing: '-0.005em' },
    h4: { size: 18, weight: 600, lineHeight: 1.4, letterSpacing: '0em' },
    bodyLarge: { size: 16, weight: 450, lineHeight: 1.5, letterSpacing: '0em' },
    body: { size: 14, weight: 400, lineHeight: 1.5, letterSpacing: '0em' },
    bodySmall: { size: 13, weight: 400, lineHeight: 1.45, letterSpacing: '0em' },
    caption: { size: 12, weight: 500, lineHeight: 1.4, letterSpacing: '0em' },
    micro: { size: 11, weight: 500, lineHeight: 1.35, letterSpacing: '0em' }
  },

  // 4px Spacing Rhythm
  spacing: {
    1: 4,
    2: 8,
    3: 12,
    4: 16,
    5: 20,
    6: 24,
    8: 32,
    10: 40,
    12: 48,
    16: 64
  },

  // Border Radius Standards (Modern rounded fintech aesthetic)
  radius: {
    badge: 4,
    input: 8,
    button: 8,
    cardSmall: 8,
    cardStandard: 12,
    cardLarge: 16,
    modal: 12,
    dialog: 12,
    // Backward-compat aliases
    outer: 12,
    inner: 8
  },

  // Backward-compat aliases for older components
  primary: {
    main: '#805F1B',
    hover: '#6D5015',
    darkMain: '#E1BD57',
    darkHover: '#F0D477'
  },

  moduleIdentity: {
    income: { color: '#168044', bgLight: '#DDF5E4', bgDark: 'rgba(34, 168, 90, 0.2)' },
    expense: { color: '#D92D3F', bgLight: '#FFE3E1', bgDark: 'rgba(240, 68, 68, 0.2)' },
    investments: { color: '#8C6A1D', bgLight: '#F7EBC5', bgDark: 'rgba(208, 168, 70, 0.18)' },
    budgets: { color: '#8A5A00', bgLight: '#FFF2C6', bgDark: 'rgba(255, 176, 32, 0.2)' },
    savings: { color: '#68783B', bgLight: '#EEF1E0', bgDark: 'rgba(161, 185, 103, 0.18)' },
    accounts: { color: '#8C6A1D', bgLight: '#F7EBC5', bgDark: 'rgba(208, 168, 70, 0.18)' },
    debts: { color: '#D92D3F', bgLight: '#FFE5D9', bgDark: 'rgba(244, 117, 64, 0.2)' },
    reports: { color: '#6C7044', bgLight: '#EEF0DF', bgDark: 'rgba(139, 151, 88, 0.18)' },
    admin: { color: '#8C6A1D', bgLight: '#F7EBC5', bgDark: 'rgba(208, 168, 70, 0.18)' }
  },

  // Component Standard Heights
  heights: {
    btnSmall: 32,
    btnMedium: 40,
    btnLarge: 44,
    input: 42,
    tableRow: 50,
    sidebarItem: 42,
    topbar: 62,
    sidebarExpanded: 248,
    sidebarCollapsed: 72
  },

  // Speedometer Risk Zones (0-100 score)
  gaugeZones: {
    low: { min: 0, max: 24, color: '#168044', label: 'An toàn / Rủi ro thấp' },
    moderate: { min: 25, max: 49, color: '#946000', label: 'Trung bình / Ổn định' },
    high: { min: 50, max: 74, color: '#A7480A', label: 'Cảnh báo / Rủi ro cao' },
    critical: { min: 75, max: 100, color: '#C72E3A', label: 'Nguy cấp / Cần can thiệp' }
  }
};

export type SemanticStatusType = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

/**
 * Global Status Color & Label Resolver (Shared between User App & Admin Console)
 */
export function resolveUniversalStatus(status: string | null | undefined): {
  type: SemanticStatusType;
  color: string;
  bg: string;
  border: string;
  label: string;
} {
  const s = (status || '').toLocaleLowerCase('vi').trim();

  // Cancellation and unconfigured states are neutral; they are not errors.
  if (['canceled', 'cancelled', 'đã hủy', 'đã huỷ', 'not configured', 'not installed', 'chưa cài đặt', 'chưa thiết lập', 'chưa cấu hình', 'chưa đặt'].includes(s)) {
    return {
      type: 'neutral',
      color: FINORA_TOKENS.semantic.neutral.light.text,
      bg: FINORA_TOKENS.semantic.neutral.light.bg,
      border: FINORA_TOKENS.semantic.neutral.light.border,
      label: s.includes('hủy') || s.includes('huỷ') || s.includes('cancel') ? 'Đã hủy' : 'Chưa thiết lập'
    };
  }

  // Success / Active / Running
  if (['running', 'active', 'completed', 'complete', 'done', 'paid', 'verified', 'approved', 'success', 'settled', 'hoạt động', 'đang hoạt động', 'đang dùng', 'đang sử dụng', 'kích hoạt', 'đã nhận', 'đã thu', 'đã trả', 'đã thanh toán', 'đã ghi nhận', 'đã xác nhận', 'hoàn thành', 'hoàn tất', 'đã hoàn thành', 'đã tất toán', 'đã đối soát', 'thành công'].includes(s)) {
    return {
      type: 'success',
      color: FINORA_TOKENS.semantic.success.light.text,
      bg: FINORA_TOKENS.semantic.success.light.bg,
      border: FINORA_TOKENS.semantic.success.light.border,
      label: s.includes('hoàn') || s.includes('tất toán') ? 'Hoàn tất' : 'Hoạt động'
    };
  }

  // Warning / Pending / Degraded / Maintenance
  if (['pending', 'awaiting', 'paused', 'degraded', 'maintenance', 'partial', 'partially paid', 'chưa thanh toán', 'chưa trả', 'sắp đến hạn', 'đến hạn hôm nay', 'một phần', 'chờ', 'chờ xử lý', 'đang chờ', 'chờ duyệt', 'tạm dừng', 'cần chú ý'].includes(s)) {
    return {
      type: 'warning',
      color: FINORA_TOKENS.semantic.warning.light.text,
      bg: FINORA_TOKENS.semantic.warning.light.bg,
      border: FINORA_TOKENS.semantic.warning.light.border,
      label: s.includes('dừng') || s.includes('paused') ? 'Tạm dừng' : 'Đang chờ'
    };
  }

  // Danger / Error / Failed / Expired
  if (['error', 'failed', 'expired', 'stopped', 'rejected', 'bị từ chối', 'thất bại', 'quá hạn', 'trễ hạn', 'đã hết hạn', 'lỗi', 'lỗ'].includes(s)) {
    return {
      type: 'danger',
      color: FINORA_TOKENS.semantic.danger.light.text,
      bg: FINORA_TOKENS.semantic.danger.light.bg,
      border: FINORA_TOKENS.semantic.danger.light.border,
      label: 'Lỗi / Thất bại'
    };
  }

  // Info / Checking
  if (['checking', 'draft', 'scheduled', 'processing', 'in progress', 'đang xử lý', 'đang thực hiện', 'đang đồng bộ', 'mới'].includes(s)) {
    return {
      type: 'info',
      color: FINORA_TOKENS.semantic.info.light.text,
      bg: FINORA_TOKENS.semantic.info.light.bg,
      border: FINORA_TOKENS.semantic.info.light.border,
      label: s.includes('đang') || s === 'processing' || s === 'in progress' ? 'Đang xử lý' : 'Thông tin'
    };
  }

  // Neutral / Disabled / Inactive
  return {
    type: 'neutral',
    color: FINORA_TOKENS.semantic.neutral.light.text,
    bg: FINORA_TOKENS.semantic.neutral.light.bg,
    border: FINORA_TOKENS.semantic.neutral.light.border,
    label: 'Không hoạt động'
  };
}

export const resolveFinoraStatus = (status: string) => resolveUniversalStatus(status).type;
export const TICHSAN_TOKENS = FINORA_TOKENS;
