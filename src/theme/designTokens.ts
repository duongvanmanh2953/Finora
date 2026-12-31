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
  // Deep evergreen actions on a neutral, high-clarity canvas. Gold remains a premium accent.
  brand: {
    primary: '#176B5B',
    primaryHover: '#125548',
    primaryActive: '#0D463B',
    primarySoft: '#E4EFEB',
    primarySubtle: '#D0E3DC',
    accent: '#755B24',
    accentSoft: '#F5EBD0',
    accentHover: '#60491C'
  },

  // Neutral Surfaces (Calm Technology, Light Editorial & Dark Luxury)
  surfaces: {
    light: {
      appBg: '#F1F4F2',
      surface: '#FFFFFF',
      cardDefault: '#FFFFFF',
      surfaceSecondary: '#F7F9F8',
      secondary: '#F7F9F8',
      elevated: '#FFFFFF',
      border: '#A3B2AA',
      borderStrong: '#87968E',
      textPrimary: '#202824',
      textSecondary: '#3F4D46',
      textMuted: '#56645D',
      disabled: '#68756E'
    },
    dark: {
      appBg: '#171D1E',
      surface: '#253735',
      cardDefault: '#253735',
      surfaceSecondary: '#304642',
      secondary: '#304642',
      elevated: '#39504B',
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
      light: { text: '#0B6335', bg: '#D5F4DF', border: '#8DCFA2', contrastText: '#FFFFFF', solid: '#087A41' },
      dark: { text: '#52E6A1', bg: 'rgba(16, 185, 129, 0.22)', border: 'rgba(52, 211, 153, 0.48)', contrastText: '#FFFFFF', solid: '#087A41' }
    },
    warning: {
      light: { text: '#744B00', bg: '#FFF2C6', border: '#E8CC74', contrastText: '#FFFFFF' },
      dark: { text: '#FBBF24', bg: 'rgba(245, 158, 11, 0.15)', border: 'rgba(245, 158, 11, 0.35)', contrastText: '#FFFFFF' }
    },
    danger: {
      light: { text: '#A8172B', bg: '#FFE1E3', border: '#F0A6AE', contrastText: '#FFFFFF' },
      dark: { text: '#FF7F8C', bg: 'rgba(239, 68, 68, 0.23)', border: 'rgba(248, 113, 113, 0.48)', contrastText: '#FFFFFF' }
    },
      info: {
      light: { text: '#145D82', bg: '#DCEFFA', border: '#9CCDE4', contrastText: '#FFFFFF' },
      dark: { text: '#7DD3FC', bg: 'rgba(14, 165, 233, 0.2)', border: 'rgba(56, 189, 248, 0.42)', contrastText: '#FFFFFF' }
    },
    neutral: {
      light: { text: '#3A3D40', bg: '#EEF1F4', border: '#D6DEE6', contrastText: '#FFFFFF' },
      dark: { text: '#CBD5E1', bg: 'rgba(148, 163, 184, 0.12)', border: 'rgba(148, 163, 184, 0.25)', contrastText: '#FFFFFF' }
    }
  },

  // Desaturated financial surfaces with readable accents in both themes.
  overviewCards: {
      assets: {
      light: { bg: '#DEE5EA', border: '#A8B8C4', text: '#243C4D', accent: '#245B7A', iconBg: '#C7D4DE' },
      dark: { bg: '#252F38', border: '#455866', text: '#E1E9EF', accent: '#78BDE0', iconBg: '#344550' },
    },
    income: {
      light: { bg: '#DEE7DF', border: '#A6BCA9', text: '#293F30', accent: '#247342', iconBg: '#C7D8CA' },
      dark: { bg: '#28342D', border: '#465E4C', text: '#E0EAE2', accent: '#66D391', iconBg: '#35483B' },
    },
    expense: {
      light: { bg: '#EBDDD9', border: '#C6AAA1', text: '#573B34', accent: '#B33C2E', iconBg: '#DEC8C1' },
      dark: { bg: '#382C29', border: '#665047', text: '#F0E2DD', accent: '#FF8878', iconBg: '#4C3A33' },
    },
    cashflow: {
      light: { bg: '#DAE5E3', border: '#A0B9B3', text: '#29443E', accent: '#176B5B', iconBg: '#C1D5D0' },
      dark: { bg: '#25332F', border: '#425D55', text: '#DFEBE6', accent: '#62C8AE', iconBg: '#33473F' },
    },
    savings: {
      light: { bg: '#E4E0E8', border: '#B5ACBF', text: '#443B50', accent: '#69418A', iconBg: '#D2CADA' },
      dark: { bg: '#2F2C36', border: '#554D62', text: '#E9E3F0', accent: '#C29BE8', iconBg: '#40394B' },
    },
    budget: {
      light: { bg: '#E9E3D5', border: '#BFB297', text: '#4F4430', accent: '#866000', iconBg: '#DCD1BA' },
      dark: { bg: '#353125', border: '#62583F', text: '#EFE8D9', accent: '#E5C46C', iconBg: '#494230' },
    },
    debt: {
      light: { bg: '#FFF0F1', border: '#F1B8BE', text: '#9F2535', accent: '#C52F45', iconBg: '#FFDBDF' },
      dark: { bg: '#3A2429', border: '#75404A', text: '#FFD5DA', accent: '#FF8292', iconBg: '#542F38' },
    },
  },

  // Discrete stock-market palette. These are fixed stops; gauges and percentages must not interpolate between hues.
  financialHealth: {
    zones: [
      { min: 0, max: 17, label: 'Nguy cấp', light: '#C3444F', dark: '#FF7C86', contrastLight: '#FFFFFF', contrastDark: '#281719', surfaceLight: '#F8E5E6', surfaceDark: '#352528' },
      { min: 17, max: 34, label: 'Cần chú ý', light: '#9A4D12', dark: '#F3A15F', contrastLight: '#FFFFFF', contrastDark: '#2B1D12', surfaceLight: '#F8EBDD', surfaceDark: '#352A21' },
      { min: 34, max: 51, label: 'Trung bình', light: '#80600F', dark: '#E6C963', contrastLight: '#FFFFFF', contrastDark: '#292414', surfaceLight: '#F5EFD9', surfaceDark: '#332F21' },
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

  // Compact geometry shared by cards, forms and dialogs
  radius: {
    badge: 4,
    input: 4,
    button: 4,
    cardSmall: 8,
    cardStandard: 8,
    cardLarge: 8,
    modal: 8,
    dialog: 8,
    // Backward-compat aliases
    outer: 8,
    inner: 8
  },

  // Backward-compat aliases for older components
  primary: {
    main: '#176B5B',
    hover: '#125548',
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
  const s = (status || '').normalize('NFC').toLocaleLowerCase('vi').trim().replaceAll('_', ' ');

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
  if (['running', 'active', 'completed', 'complete', 'done', 'paid', 'verified', 'approved', 'success', 'settled', 'hoạt động', 'đang hoạt động', 'đang chạy', 'đang bật', 'hoạt động tốt', 'đang dùng', 'đang sử dụng', 'kích hoạt', 'đã nhận', 'đã thu', 'đã trả', 'đã thanh toán', 'đã ghi nhận', 'đã xác nhận', 'hoàn thành', 'hoàn tất', 'đã hoàn thành', 'đã hoàn tất', 'đã tất toán', 'đã đối soát', 'thành công'].includes(s)) {
    return {
      type: 'success',
      color: FINORA_TOKENS.semantic.success.light.text,
      bg: FINORA_TOKENS.semantic.success.light.bg,
      border: FINORA_TOKENS.semantic.success.light.border,
      label: s.includes('hoàn') || s.includes('tất toán') ? 'Hoàn tất' : 'Hoạt động'
    };
  }

  // Warning / Pending / Degraded / Maintenance
  if (['pending', 'awaiting', 'requires review', 'trialing', 'đang dùng thử', 'dùng thử gold', 'paused', 'degraded', 'maintenance', 'partial', 'partially paid', 'chưa thanh toán', 'chưa trả', 'sắp đến hạn', 'đến hạn hôm nay', 'một phần', 'chờ', 'chờ xử lý', 'đang chờ', 'chờ duyệt', 'tạm dừng', 'cần chú ý'].includes(s)) {
    return {
      type: 'warning',
      color: FINORA_TOKENS.semantic.warning.light.text,
      bg: FINORA_TOKENS.semantic.warning.light.bg,
      border: FINORA_TOKENS.semantic.warning.light.border,
      label: s.includes('dừng') || s.includes('paused') ? 'Tạm dừng' : 'Đang chờ'
    };
  }

  // Danger / Error / Failed / Expired
  if (['error', 'failed', 'expired', 'locked', 'suspended', 'đã khóa', 'tạm khóa', 'đã tạm khóa', 'hết hạn thử', 'stopped', 'rejected', 'bị từ chối', 'thất bại', 'quá hạn', 'trễ hạn', 'đã hết hạn', 'lỗi', 'lỗ'].includes(s)) {
    return {
      type: 'danger',
      color: FINORA_TOKENS.semantic.danger.light.text,
      bg: FINORA_TOKENS.semantic.danger.light.bg,
      border: FINORA_TOKENS.semantic.danger.light.border,
      label: 'Lỗi / Thất bại'
    };
  }

  // Info / Checking
  if (['checking', 'draft', 'created', 'refunded', 'scheduled', 'processing', 'in progress', 'đang xử lý', 'đang thực hiện', 'đang đồng bộ', 'mới'].includes(s)) {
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
