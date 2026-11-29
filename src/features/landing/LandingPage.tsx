import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { mockFinanceService } from '../../services/financeService';
import { navigateToAuth, navigateToApp } from '../../lib/domainRouting';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import {
  SpotlightCard,
  ShinyText,
  DecryptedText,
  AuroraBackground,
  MagnetButton
} from '../../components/reactbits';
import {
  ArrowRight,
  LayoutDashboard,
  ShieldCheck,
  Crown,
  Sparkles,
  Lock,
  Bot,
  Zap,
  CheckCircle2,
  ChevronDown,
  Activity,
  EyeOff,
  Check,
  TrendingUp,
  PieChart,
  BellRing,
  Smartphone,
  Quote,
  Star,
  Users,
  Menu,
  X,
  DownloadCloud,
  QrCode,
  HelpCircle,
  Share,
  ExternalLink,
  Coins,
  Layers,
  WifiOff,
  SlidersHorizontal,
  FileSpreadsheet,
  CheckCircle,
  Calendar,
  Landmark,
  CheckCheck
} from 'lucide-react';
import {
  Box,
  Button,
  Typography,
  Chip,
  Paper,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Container,
  Drawer,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  useMediaQuery,
  Slider,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow
} from '@mui/material';
import { SemiCircleGauge } from '../../components/gauges/SemiCircleGauge';
import { GOLD_COLOR_TOKENS } from '../../lib/subscription';
import { TierBadgeIcon } from '../../components/subscription/TierBadgeIcon';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

// Crisp Vector SVG Components for Android and Apple iOS
export function AndroidSvgIcon({ size = 20, color = 'currentColor', className }: { size?: number; color?: string; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} className={className} style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0 }}>
      <path d="M17.6 9.48l1.84-3.18c.16-.31.04-.69-.26-.85-.29-.15-.65-.06-.83.22l-1.88 3.24c-2.86-1.21-6.08-1.21-8.94 0L5.65 5.67c-.19-.29-.58-.38-.87-.2-.28.18-.37.54-.22.83L6.4 9.48C3.3 11.25 1.28 14.44 1 18h22c-.28-3.56-2.3-6.75-5.4-8.52zM7 15.25c-.69 0-1.25-.56-1.25-1.25s.56-1.25 1.25-1.25 1.25.56 1.25 1.25-.56 1.25-1.25 1.25zm10 0c-.69 0-1.25-.56-1.25-1.25s.56-1.25 1.25-1.25 1.25.56 1.25 1.25-.56 1.25-1.25 1.25z"/>
    </svg>
  );
}

export function AppleSvgIcon({ size = 20, color = 'currentColor', className }: { size?: number; color?: string; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} className={className} style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0 }}>
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
    </svg>
  );
}

// 7 Financial Overview Cards showcase with modern dark theme glassmorphism
const DEMO_CARDS = [
  {
    title: 'Tổng Tài Sản Thực Tế',
    value: '542.800.000 ₫',
    sub: '+14.8% (Tím trần danh mục)',
    color: '#A78BFA', // Tím trần
    bg: 'rgba(167, 139, 250, 0.08)',
    border: 'rgba(167, 139, 250, 0.28)',
    badge: '4 Tài khoản & Ví'
  },
  {
    title: 'Tổng Thu Nhập Tháng',
    value: '45.000.000 ₫',
    sub: 'Trung bình 1.500.000 ₫/ngày',
    color: '#34D399',
    bg: 'rgba(52, 211, 153, 0.08)',
    border: 'rgba(52, 211, 153, 0.28)',
    badge: 'Hoàn thành 100%'
  },
  {
    title: 'Tổng Chi Tiêu Đã Chi',
    value: '18.250.000 ₫',
    sub: 'Chiếm 40.5% tổng thu',
    color: '#F87171',
    bg: 'rgba(248, 113, 113, 0.08)',
    border: 'rgba(248, 113, 113, 0.28)',
    badge: '36 Giao dịch'
  },
  {
    title: 'Dòng Tiền Thuần (Net)',
    value: '+26.750.000 ₫',
    sub: 'Thặng dư ngân sách an toàn',
    color: '#2DD4BF',
    bg: 'rgba(45, 212, 191, 0.08)',
    border: 'rgba(45, 212, 191, 0.28)',
    badge: 'Dương +59.5%'
  },
  {
    title: 'Tích Lũy Tiết Kiệm',
    value: '15.000.000 ₫',
    sub: 'Đạt 75% mục tiêu mua nhà',
    color: '#818CF8',
    bg: 'rgba(129, 140, 248, 0.08)',
    border: 'rgba(129, 140, 248, 0.28)',
    badge: 'Tỷ lệ 33.3%'
  },
  {
    title: 'Ngân Sách Kiểm Soát',
    value: '67.8%',
    sub: 'Còn lại 8.750.000 ₫ hạn mức',
    color: '#FBBF24',
    bg: 'rgba(251, 191, 36, 0.08)',
    border: 'rgba(251, 191, 36, 0.28)',
    badge: '0/8 Hạng mục vượt'
  },
  {
    title: 'Nghĩa Vụ Nợ & Thẻ Tín Dụng',
    value: '3.200.000 ₫',
    sub: 'Kỳ thanh toán kế tiếp: 15/11',
    color: '#FB923C',
    bg: 'rgba(251, 146, 60, 0.08)',
    border: 'rgba(251, 146, 60, 0.28)',
    badge: 'Tỷ lệ nợ 0.59%'
  }
];

// Highlighted showcase data for the AI Investment & Advisory Engine
const LANDING_ADVISORY_SHOWCASE = [
  {
    id: 'idle-cash',
    category: 'ĐẦU TƯ & TÍCH SẢN',
    badge: 'Cơ hội sinh lời',
    badgeColor: '#10B981',
    title: 'Tối ưu hóa dòng tiền nhàn rỗi trong tài khoản thanh toán không sinh lãi',
    summary: 'Phát hiện 42% tiền mặt (khoảng 45.000.000 ₫) nằm ở tài khoản vãng lai 0.1%/năm. Chuyển sang gửi tiết kiệm sinh lời linh hoạt hoặc Quỹ MMF.',
    impactMetric: '+3.240.000 ₫/năm',
    impactColor: '#10B981',
    actionText: 'Mô phỏng tối ưu',
    beforeLabel: 'Lãi tài khoản thanh toán thông thường',
    beforeValue: '45.000 ₫/năm (0.1%)',
    afterLabel: 'Lợi nhuận tích lũy linh hoạt Finora',
    afterValue: '3.285.000 ₫/năm (7.2%)',
    details: 'AI tự động tính toán số dư đệm an toàn cần giữ lại cho sinh hoạt 30 ngày, phần dôi dư được gợi ý chuyển thẳng vào các sản phẩm sinh lời thanh khoản T+0 hoặc T+1.'
  },
  {
    id: 'rebalance-gold',
    category: 'QUẢN TRỊ RỦI RO',
    badge: 'Hạ rủi ro danh mục',
    badgeColor: '#8B5CF6',
    title: 'Cảnh báo lệch tỷ trọng: Cổ phiếu tăng nóng chiếm 72% danh mục',
    summary: 'Khi thị trường điều chỉnh, danh mục sẽ sụt giảm mạnh. Gợi ý tái cân bằng chốt lời một phần phân bổ sang Vàng SJC/9999 để phòng hộ lạm phát.',
    impactMetric: 'Hạ 42% Max Drawdown',
    impactColor: '#8B5CF6',
    actionText: 'Xem cơ cấu tái cân bằng',
    beforeLabel: 'Tỷ lệ biến động tối đa (Sụt giảm danh mục)',
    beforeValue: '-28.5% (Mức rủi ro cao)',
    afterLabel: 'Biến động sau khi phân bổ Vàng & Trái phiếu',
    afterValue: '-11.8% (Cực kỳ vững chắc)',
    details: 'Theo chuẩn phân bổ All-Weather Portfolio của Ray Dalio, việc kết hợp tài sản tăng trưởng (Cổ phiếu) cùng tài sản phòng hộ (Vàng) giúp bảo toàn thành quả đầu tư qua mọi chu kỳ kinh tế.'
  },
  {
    id: 'budget-leak',
    category: 'DÒNG TIỀN THUẦN',
    badge: 'Cắt giảm lãng phí',
    badgeColor: '#EF4444',
    title: 'Phát hiện 3 khoản rò rỉ chi tiêu tùy hứng vượt định mức 24%',
    summary: 'Các khoản cafe, ăn ngoài và mua sắm không kế hoạch đang làm chậm 3.5 năm tự do tài chính. Gợi ý tự động tinh gọn 15% mà không giảm chất lượng sống.',
    impactMetric: '+2.400.000 ₫/tháng',
    impactColor: '#10B981',
    actionText: 'Mô phỏng tích lũy lãi kép',
    beforeLabel: 'Chi phí ngoài thiết yếu hiện tại',
    beforeValue: '16.000.000 ₫/tháng',
    afterLabel: 'Tiết kiệm thêm sau khi tinh gọn 15%',
    afterValue: '+28.800.000 ₫/năm chuyển vào quỹ đầu tư',
    details: 'Khoản tiết kiệm 2.400.000 ₫/tháng khi tích lũy đều đặn vào ETF với lãi suất 10%/năm sẽ tạo ra hơn 186.000.000 ₫ sau 5 năm và vượt 490.000.000 ₫ sau 10 năm nhờ sức mạnh lãi kép.'
  },
  {
    id: 'emergency-buffer',
    category: 'PHÒNG THỦ VỮNG VÀNG',
    badge: '0Đ Lãi phạt thẻ',
    badgeColor: '#F59E0B',
    title: 'Radar kiểm soát hạn mức nợ & Củng cố quỹ dự phòng 6 tháng',
    summary: 'Chủ động nhắc nợ thẻ tín dụng trước 3 ngày, khóa rủi ro bị phạt lãi 28-36%/năm và đảm bảo số dư thực an toàn không bị hụt tiền sinh hoạt.',
    impactMetric: 'Bảo vệ 6 tháng sống an tâm',
    impactColor: '#F59E0B',
    actionText: 'Khám phá đệm an toàn',
    beforeLabel: 'Số tháng chịu đựng nếu mất nguồn thu',
    beforeValue: '1.5 tháng (Nguy cơ thâm hụt)',
    afterLabel: 'Đệm dự phòng vững vàng sau thiết lập',
    afterValue: '6.0 tháng chi phí sinh hoạt thiết yếu',
    details: 'Nguyên tắc bất biến của Finora: Phòng thủ an toàn trước khi mạo hiểm tấn công. Bạn sẽ luôn biết chính xác số tiền thực sự được tiêu (True Spendable) mỗi ngày.'
  }
];

// Solutions matrix designed specifically for quick scanning
const LAZY_USER_SOLUTIONS = [
  {
    problem: 'Lười nhập từng cốc cafe, bát phở mỗi ngày',
    solution: 'WebMCP AI & Quét tin nhắn VietQR tự động ghi sổ trong 1 giây',
    tag: 'TỰ ĐỘNG 100%',
    icon: Smartphone,
    color: '#7C3AED'
  },
  {
    problem: 'Không biết tiền lương tháng này bốc hơi đi đâu',
    solution: 'Ngân sách 6 Hũ tự động chia tỷ lệ ngay khi có lương về tài khoản',
    tag: 'KIỂM SOÁT DÒNG TIỀN',
    icon: PieChart,
    color: '#059669'
  },
  {
    problem: 'Đầu tư cổ phiếu, vàng, tiết kiệm lung tung không rõ lời hay lỗ',
    solution: 'Smart Ledger đồng bộ giá HOSE & SJC, tự bóc tách vốn gốc và lãi thực tế',
    tag: 'ĐỊNH GIÁ REALTIME',
    icon: TrendingUp,
    color: '#7C3AED'
  },
  {
    problem: 'Sợ quên ngày trả nợ thẻ tín dụng bị phạt lãi cao',
    solution: 'Tự động nhắc hạn trước 3 ngày, gợi ý số tiền thanh toán an toàn',
    tag: 'KHÔNG LO PHẠT LÃI',
    icon: BellRing,
    color: '#EA580C'
  },
  {
    problem: 'Không biết sức khỏe tài chính của mình đang ở mức nào',
    solution: 'Đồng hồ Speedometer đo 6 chỉ số chuẩn quốc tế, chỉ ra điểm yếu cần khắc phục',
    tag: 'CHẨN ĐOÁN CHUẨN',
    icon: Activity,
    color: '#06B6D4'
  },
  {
    problem: 'Sợ dùng thử bị tự động trừ tiền thẻ tín dụng',
    solution: 'VIP Gold 30 Ngày không cần nhập thẻ, hết hạn tự chuyển về gói Free an toàn',
    tag: '0Đ RỦI RO',
    icon: ShieldCheck,
    color: GOLD_COLOR_TOKENS.goldMetallic
  }
];

// Preset NLP Demo commands for Interactive Lab
const PRESET_NLP_COMMANDS = [
  {
    label: '☕ Trà sữa 45k ví Momo',
    text: 'Trà sữa Phúc Long 45k ví Momo',
    intent: 'Giao dịch Chi tiêu',
    category: 'Ăn uống & Cà phê',
    amount: '45.000 ₫',
    account: 'Ví MoMo',
    impact: 'Trừ 45k số dư Ví Momo · Ngân sách Ăn uống: 72% · Daily Streak 🔥 +1',
    tagColor: '#10B981'
  },
  {
    label: '📈 Mua 100 cổ HPG 28tr',
    text: 'Mua 100 cổ HPG giá 28tr tài khoản SSI',
    intent: 'Đầu tư & Tích sản',
    category: 'Cổ phiếu HOSE',
    amount: '28.000.000 ₫',
    account: 'TK Chứng khoán SSI',
    impact: 'Thêm vào Smart Ledger · Vốn gốc 28tr · Đồng bộ PnL tự động · Tím trần',
    tagColor: '#7C3AED'
  },
  {
    label: '💳 Quẹt thẻ VCB 12tr trả góp 6T',
    text: 'Quẹt thẻ VCB mua tủ lạnh 12tr trả góp 6 tháng',
    intent: 'Thẻ tín dụng / BNPL',
    category: 'Thiết bị gia đình',
    amount: '12.000.000 ₫',
    account: 'VCB Visa Signature',
    impact: 'Chia 6 kỳ 2.000.000 ₫/tháng · Bật Radar nhắc nợ trước 3 ngày đến hạn',
    tagColor: '#F59E0B'
  },
  {
    label: '🍲 Lẩu nướng 1200k chia 4 người',
    text: 'Ăn lẩu nướng 1200k chia 4 người',
    intent: 'Chia tiền nhóm (Split Bill)',
    category: 'Ăn uống bạn bè',
    amount: '1.200.000 ₫',
    account: 'Techcombank',
    impact: 'Ghi chi tiêu cá nhân 300k · Tự động ghi Sổ nợ 900k chia đều 3 bạn',
    tagColor: '#06B6D4'
  },
  {
    label: '💰 Lương về 35tr chia 6 hũ',
    text: 'Lương về 35tr chia 6 hũ',
    intent: 'Quy tắc 6 Hũ tài chính',
    category: 'Thu nhập chủ động',
    amount: '35.000.000 ₫',
    account: 'Tài khoản Lương',
    impact: 'Thiết yếu 19.25tr (55%) · Tiết kiệm 3.5tr · Đầu tư 3.5tr · Hưởng thụ 3.5tr · Học tập 3.5tr · Cho đi 1.75tr',
    tagColor: '#34D399'
  }
];

// Interactive Financial Advisory Profiles
const DEMO_RECOMMENDATION_PROFILES = [
  {
    id: 'office',
    name: '1. Nhân viên Văn phòng',
    subtitle: 'Mục tiêu: Cắt giảm rò rỉ chi phí & Tích lũy 30%',
    badge: 'TỐI ƯU CHI PHÍ',
    color: '#10B981',
    income: '28.000.000 ₫/tháng',
    baseScore: 68,
    savingsRate: '18%',
    savingsStatus: 'Cần nâng lên 30%',
    freeCashflow: '+5.040.000 ₫/tháng',
    debtRatio: '14% (An toàn)',
    diagnosis: 'Phát hiện 3 gói đăng ký định kỳ không dùng và chi tiêu ăn ngoài cuối tuần vượt 35% hạn mức.',
    recommendations: [
      {
        id: 'rec-sub',
        title: 'Hủy bỏ 3 gói hội viên không sử dụng',
        action: 'Cắt tự động gia hạn: Netflix 4K, Gym cũ, App đọc sách',
        impact: '+450.000 ₫/tháng',
        scoreGain: 8,
        tag: 'DÒNG TIỀN DÔI DƯ',
        tagColor: '#10B981'
      },
      {
        id: 'rec-dining',
        title: 'Thiết lập trần chi tiêu ăn ngoài & giải trí',
        action: 'Giới hạn mức 4.0tr/tháng qua quy tắc phân bổ hũ Hưởng thụ (PLAY 10%)',
        impact: '+2.400.000 ₫/tháng',
        scoreGain: 12,
        tag: 'KIỂM SOÁT NGÂN SÁCH',
        tagColor: '#38BDF8'
      },
      {
        id: 'rec-auto-save',
        title: 'Tự động trích lập 20% thu nhập ngay khi nhận lương',
        action: 'Chuyển thẳng sang Hũ Tự Do Tài Chính (FFA) trước khi chi tiêu sinh hoạt',
        impact: '+5.600.000 ₫/tháng',
        scoreGain: 10,
        tag: 'TÍCH SẢN TỰ ĐỘNG',
        tagColor: '#A78BFA'
      }
    ]
  },
  {
    id: 'investor',
    name: '2. Nhà đầu tư Tích sản',
    subtitle: 'Mục tiêu: Tối ưu danh mục Cổ phiếu VN30 & Vàng SJC',
    badge: 'TĂNG TRƯỞNG DANH MỤC',
    color: '#7C3AED',
    income: '55.000.000 ₫/tháng',
    baseScore: 84,
    savingsRate: '45%',
    savingsStatus: 'Xuất sắc',
    freeCashflow: '+24.750.000 ₫/tháng',
    debtRatio: '0% (Tuyệt vời)',
    diagnosis: 'Dòng tiền dôi dư lớn nhưng để ở tài khoản không kỳ hạn lãi 0.2%/năm, bị lạm phát làm hao hụt sức mua.',
    recommendations: [
      {
        id: 'rec-stock',
        title: 'Tích sản định kỳ Cổ phiếu VN30 (FPT, SSI, HPG)',
        action: 'DCA đều đặn hàng tháng vào các mã đầu ngành có ROE > 20% đón sóng Tím trần',
        impact: 'Kỳ vọng +20.5%/năm 🟣',
        scoreGain: 7,
        tag: 'TÍM TRẦN HOSE',
        tagColor: '#7C3AED'
      },
      {
        id: 'rec-gold',
        title: 'Phòng vệ tiền tệ bằng Vàng miếng SJC & Nhẫn 9999',
        action: 'Phân bổ 15% tổng tài sản ròng vào vàng vật chất dài hạn',
        impact: 'Phòng ngừa lạm phát 🟡',
        scoreGain: 5,
        tag: 'BẢO TOÀN VỐN GỐC',
        tagColor: '#DFBA73'
      },
      {
        id: 'rec-drip',
        title: 'Tái đầu tư toàn bộ cổ tức tiền mặt (DRIP)',
        action: 'Tự động mua thêm chứng chỉ quỹ mở DCDS ngay khi nhận cổ tức',
        impact: '+14.2% Lãi kép 5 năm',
        scoreGain: 4,
        tag: 'LÃI KÉP LŨY TIẾN',
        tagColor: '#10B981'
      }
    ]
  },
  {
    id: 'debt',
    name: '3. Người chịu Nợ Thẻ',
    subtitle: 'Mục tiêu: Kích hoạt Tuyết Lăn (Snowball) dập nợ lãi cao',
    badge: 'DẬP NỢ CẤP TỐC',
    color: '#EF4444',
    income: '32.000.000 ₫/tháng',
    baseScore: 52,
    savingsRate: '6%',
    savingsStatus: 'Báo động đỏ',
    freeCashflow: '+1.920.000 ₫/tháng',
    debtRatio: '48% (Nguy cơ phạt lãi)',
    diagnosis: 'Gánh nặng 3 khoản nợ thẻ tín dụng và vay tiêu dùng chịu mức lãi suất 28% - 35%/năm khiến thâm hụt toàn bộ thặng dư.',
    recommendations: [
      {
        id: 'rec-snowball',
        title: 'Thực thi chiến lược Quả Cầu Tuyết (Snowball)',
        action: 'Tập trung toàn lực tất toán khoản nợ nhỏ nhất FE Credit (6.5tr) trong 30 ngày',
        impact: 'Tiết kiệm 2.8tr tiền lãi',
        scoreGain: 16,
        tag: 'DẬP NỢ ĐẦU TIÊN',
        tagColor: '#EF4444'
      },
      {
        id: 'rec-installment',
        title: 'Chuyển đổi dư nợ thẻ VCB 25tr sang trả góp 0%',
        action: 'Kỳ hạn 12 tháng giúp chia nhỏ khoản trả và triệt tiêu 100% lãi quá hạn',
        impact: 'Giảm 62% áp lực tháng',
        scoreGain: 14,
        tag: 'TÁI CẤU TRÚC NỢ',
        tagColor: '#F59E0B'
      },
      {
        id: 'rec-freeze',
        title: 'Khóa thẻ tín dụng phụ, chuyển 100% sang thẻ Debit',
        action: 'Cắt đứt thói quen quẹt trước trả sau để dòng tiền ổn định trở lại',
        impact: 'Ngăn nợ mới phát sinh',
        scoreGain: 9,
        tag: 'KỶ LUẬT THÉP',
        tagColor: '#38BDF8'
      }
    ]
  }
];

// Interactive Multi-Asset Investment Demo
const DEMO_INVESTMENT_ASSETS = [
  {
    code: 'FPT',
    name: 'Công ty CP FPT (Công nghệ & AI)',
    type: 'STOCK',
    category: 'Cổ phiếu HOSE',
    qty: '1.500 CP',
    buyPrice: 112500,
    currentPrice: 140000,
    pnlPct: 24.4,
    pnlAmount: 41250000,
    totalVal: 210000000,
    color: '#7C3AED',
    tag: 'Tím Trần HOSE 🟣'
  },
  {
    code: 'HPG',
    name: 'Tập đoàn Hòa Phát',
    type: 'STOCK',
    category: 'Cổ phiếu HOSE',
    qty: '3.000 CP',
    buyPrice: 25400,
    currentPrice: 29800,
    pnlPct: 17.3,
    pnlAmount: 13200000,
    totalVal: 89400000,
    color: '#8B5CF6',
    tag: 'Tăng trưởng 🟣'
  },
  {
    code: 'SJC',
    name: 'Vàng miếng SJC 999.9',
    type: 'GOLD',
    category: 'Kim loại quý',
    qty: '3 Lượng',
    buyPrice: 76000000,
    currentPrice: 85500000,
    pnlPct: 12.5,
    pnlAmount: 28500000,
    totalVal: 256500000,
    color: '#DFBA73',
    tag: 'Phòng vệ lạm phát 🟡'
  },
  {
    code: 'DCDS',
    name: 'Quỹ Năng động Dragon Capital',
    type: 'FUND',
    category: 'Chứng chỉ quỹ mở',
    qty: '2.500 CCQ',
    buyPrice: 28200,
    currentPrice: 32800,
    pnlPct: 16.3,
    pnlAmount: 11500000,
    totalVal: 82000000,
    color: '#10B981',
    tag: 'Tích sản mở 🟢'
  },
  {
    code: 'VCB-TERM',
    name: 'Tiền gửi tích lũy Vietcombank (12T)',
    type: 'SAVINGS',
    category: 'Tiết kiệm ngân hàng',
    qty: '1 Hợp đồng',
    buyPrice: 100000000,
    currentPrice: 105800000,
    pnlPct: 5.8,
    pnlAmount: 5800000,
    totalVal: 105800000,
    color: '#38BDF8',
    tag: 'Lãi cố định 5.8% 🟢'
  }
];

// Interactive Demo App Screens for UI Gallery
const DEMO_APP_SCREENS = [
  {
    id: 'dashboard',
    title: '1. Dashboard CFO & 7 Thẻ Dòng Tiền',
    tag: 'TỔNG QUAN TÀI CHÍNH',
    color: '#7C3AED',
    desc: 'Bức tranh tài sản toàn diện: Tài sản ròng bóc tách Tím trần, tốc độ chi tiêu ngày, đồng hồ sức khỏe Speedometer và dự báo ngày thâm hụt.'
  },
  {
    id: 'investment',
    title: '2. Danh Mục Đầu Tư Đa Lớp (Tím Trần)',
    tag: 'HOSE & SJC REALTIME',
    color: '#DFBA73',
    desc: 'Bóc tách rạch ròi Vốn gốc vs Lãi/Lỗ thực tế, tỷ suất ROI/IRR, tự động cập nhật giá cổ phiếu HOSE, vàng miếng SJC và lãi suất tiết kiệm kép.'
  },
  {
    id: 'advisor',
    title: '3. Cố Vấn Khuyến Nghị AI & Tự Động 6 Hũ',
    tag: 'AI ADVISORY ENGINE',
    color: '#10B981',
    desc: 'Phát hiện rò rỉ chi phí ẩn, đề xuất cắt giảm subscription không dùng, tự động chia 6 hũ dòng tiền ngay khi lương về và tối ưu thuế.'
  },
  {
    id: 'ledger',
    title: '4. Sổ Cái Zero-Touch & Lịch Dòng Tiền',
    tag: 'LOCAL-FIRST OFFLINE',
    color: '#06B6D4',
    desc: 'Lịch tài chính tương lai, cảnh báo hóa đơn định kỳ, quét hóa đơn QR OCR, dán SMS ngân hàng và hoạt động 100% ngoại tuyến bảo mật tuyệt đối.'
  }
];

// 5 Comprehensive Feature Pillars
const FEATURE_PILLARS = [
  {
    id: 0,
    title: 'Cơ Chế "Zero-Touch"',
    subtitle: 'Tối thiểu hóa nhập liệu cho người bận rộn',
    badge: '1 CHẠM GHI SỔ',
    color: '#10B981',
    icon: Zap,
    description: 'Xóa bỏ rào cản lười ghi chép với AI Multi-Intent Command Bar (Ctrl + K), phím tắt One-Tap Quick Chips và cơ chế cân bằng số dư trong 3 giây.',
    highlights: [
      {
        title: 'AI Multi-Intent Parser tiếng Việt',
        desc: 'Hiểu ngay 5 loại câu lệnh tự nhiên: Chi tiêu, Mua cổ phiếu/vàng, Quẹt thẻ trả góp, Chia tiền nhóm và Cân bằng số dư.'
      },
      {
        title: 'One-Tap Quick Chips & Streak 🔥',
        desc: 'Các nút bấm gợi ý nhanh như "☕ Cafe 35k", "🛵 Đổ xăng 50k", nút "Hôm nay 0đ" duy trì chuỗi kỷ luật tài chính.'
      },
      {
        title: 'Cân bằng số dư thực tế trong 3 giây',
        desc: 'Nhập số tiền thực có trong ví, hệ thống tự động bù trừ độ lệch vào mục "Chi tiêu quên ghi" mà không cần lục lại quá khứ.'
      },
      {
        title: 'Quét camera VietQR & SMS biến động',
        desc: 'Camera OCR đọc biên lai chuyển khoản và dán trực tiếp tin nhắn SMS ngân hàng (Vietcombank, MB, Techcombank...).'
      }
    ],
    mockup: {
      tag: 'COMMAND BAR PREVIEW',
      command: '"Ăn lẩu Hadilao 960k chia 3 người ví Momo"',
      items: [
        { label: 'Chi tiêu thực tế', val: '320.000 ₫', note: 'Ăn uống' },
        { label: 'Sổ nợ (Cho vay)', val: '640.000 ₫', note: '2 người bạn (320k/người)' },
        { label: 'Ví nguồn', val: 'Ví MoMo', note: 'Số dư khả dụng cập nhật ngay' }
      ]
    }
  },
  {
    id: 1,
    title: 'Credit & Risk Radar',
    subtitle: 'Quản trị rủi ro thẻ tín dụng & Ngày cháy túi',
    badge: 'BẢO VỆ DÒNG TIỀN',
    color: '#F59E0B',
    icon: BellRing,
    description: 'Chỉ số "Số Dư Thực Được Tiêu" giúp bạn xóa tan ảo giác dư dả. Radar rủi ro 3 tầng cảnh báo nguy cơ phạt lãi thẻ tín dụng và lạm phát chi tiêu.',
    highlights: [
      {
        title: 'Số Dư Thực Được Tiêu (True Spendable Balance)',
        desc: 'Bóc tách chuẩn xác: Tiền mặt/Bank - (Hóa đơn cố định chưa trả + Dư nợ thẻ tín dụng đến hạn + Nợ phải trả trong tháng).'
      },
      {
        title: 'Dự báo Ngày Cháy Túi (Burn-Rate Exhaustion)',
        desc: 'Dựa trên tốc độ chi tiêu 7 ngày gần nhất để tính chính xác số ngày dòng tiền còn duy trì được trước kỳ lương tiếp theo.'
      },
      {
        title: 'Radar Thẻ Tín Dụng & Ví Trả Sau (BNPL)',
        desc: 'Theo dõi hạn mức, chu kỳ chốt sao kê, ngày hạn thanh toán và tính lãi quá hạn. Nhắc nợ tự động trước 3 ngày.'
      },
      {
        title: 'Smart Budget Rebalancer (Điều phối thông minh)',
        desc: 'Khi 1 ngân sách bị lạm chi (VD: Ăn uống vượt 400k), hệ thống gợi ý bù trừ từ danh mục khác đang dư chỉ bằng 1 nút bấm.'
      }
    ],
    mockup: {
      tag: 'RISK RADAR PREVIEW',
      command: 'Trạng thái Dòng Tiền & Cảnh Báo Kỳ Sao Kê',
      items: [
        { label: 'Số Dư Thực Được Tiêu', val: '14.500.000 ₫', note: 'Đã trừ 8.5tr tiền phòng & thẻ' },
        { label: 'Hạn mức an toàn hôm nay', val: '483.000 ₫/ngày', note: 'Duy trì an toàn 30 ngày' },
        { label: 'Hạn chốt sao kê thẻ VCB', val: 'Còn 3 ngày', note: 'Cần thanh toán: 3.200.000 ₫' }
      ]
    }
  },
  {
    id: 2,
    title: 'Smart Ledger & Đa Tài Sản',
    subtitle: 'Đồng bộ giá HOSE, SJC & Bóc tách vốn gốc PnL',
    badge: 'TÍCH SẢN TÍM TRẦN',
    color: '#7C3AED',
    icon: TrendingUp,
    description: 'Theo dõi danh mục tài sản sinh lời đa lớp: Cổ phiếu Việt Nam (HOSE/HNX), Vàng miếng SJC, Nhẫn 9999, Crypto và Bất động sản với định giá tự động.',
    highlights: [
      {
        title: 'Bóc tách Vốn gốc vs Lãi/Lỗ thực tế (PnL)',
        desc: 'Rạch ròi số vốn thực nạp và giá trị tăng trưởng thị trường. Tính toán ROI (%) và lãi tích lũy theo thời gian thực.'
      },
      {
        title: 'Đồng bộ bảng giá thị trường Việt Nam',
        desc: 'Tích hợp nguồn giá chứng khoán (SSI, Yahoo Finance), giá vàng miếng SJC, vàng nhẫn 9999 và tiền mã hóa.'
      },
      {
        title: 'Sắc thái "Tím Trần" độc quyền',
        desc: 'Vị thế tài sản tăng trưởng vượt kỳ vọng được biểu đạt bằng mã màu Tím trần chuẩn thị trường chứng khoán Việt Nam.'
      },
      {
        title: 'Asset Projection Engine (Dự phóng tương lai)',
        desc: 'Mô phỏng đà tăng trưởng tài sản tích lũy sau 3, 5, 10 năm với kịch bản lãi suất kép và đóng góp định kỳ.'
      }
    ],
    mockup: {
      tag: 'PORTFOLIO LEDGER PREVIEW',
      command: 'Danh Mục Tích Sản Đa Lớp',
      items: [
        { label: 'Cổ phiếu FPT (1.500 CP)', val: '210.000.000 ₫', note: '+24.5% (Lãi +41.2tr) 🟣' },
        { label: 'Vàng miếng SJC (3 Lượng)', val: '255.000.000 ₫', note: '+12.8% (Lãi +29.0tr)' },
        { label: 'Tổng Tài Sản Ròng (Net Worth)', val: '542.800.000 ₫', note: 'Đã cấn trừ nghĩa vụ nợ' }
      ]
    }
  },
  {
    id: 3,
    title: 'Quy Tắc 6 Hũ & Tự Do Tài Chính',
    subtitle: 'Tự động phân bổ khi lương về & Thước đo Runway',
    badge: 'WEALTH ENGINE',
    color: '#06B6D4',
    icon: PieChart,
    description: 'Ứng dụng phương pháp 6 Hũ (T. Harv Eker) tự động chia tỷ lệ ngay khi có lương, phân loại 3 dòng thu nhập và đo lường khoảng cách đến Tự do tài chính.',
    highlights: [
      {
        title: 'Tự động chia 6 Hũ dòng tiền',
        desc: 'Thiết yếu (55%), Tiết kiệm dài hạn (10%), Giáo dục (10%), Hưởng thụ (10%), Tự do tài chính (10%), Cho đi (5%).'
      },
      {
        title: 'Bóc tách 3 luồng thu nhập',
        desc: 'Thu nhập Chủ động (Lương/Thưởng), Thu nhập Kinh doanh (Doanh thu/Giá vốn), Thu nhập Thụ động (Cổ tức/Cho thuê/Lãi).'
      },
      {
        title: 'Thước đo Freedom Runway',
        desc: 'Đo lường số tháng bạn có thể sống thoải mái nếu ngừng làm việc hôm nay dựa trên thu nhập thụ động và tài sản thanh khoản.'
      },
      {
        title: 'Sổ nợ 2 chiều & Quyết toán gia đình',
        desc: 'Quản lý nợ phải trả và tiền cho người khác vay, kết hợp công cụ quyết toán chi tiêu sinh hoạt chung trong gia đình/nhóm.'
      }
    ],
    mockup: {
      tag: '6 JARS & RUNWAY PREVIEW',
      command: 'Phân Bổ Lương 35.000.000 ₫ Vừa Nhận',
      items: [
        { label: 'Thiết yếu (NEC - 55%)', val: '19.250.000 ₫', note: 'Ăn uống, thuê nhà, hóa đơn' },
        { label: 'Tự do tài chính (FFA - 10%)', val: '3.500.000 ₫', note: 'Chuyển thẳng danh mục tích sản' },
        { label: 'Freedom Runway', val: '18.4 Tháng', note: 'Tỷ lệ thu nhập thụ động đạt 38%' }
      ]
    }
  },
  {
    id: 4,
    title: 'WebMCP AI & Local-First',
    subtitle: 'Chuẩn Model Context Protocol & Bảo mật ngoại tuyến',
    badge: 'CÔNG NGHỆ TIÊN PHONG',
    color: '#34D399',
    icon: Bot,
    description: 'Finora là nền tảng tài chính đầu tiên tại Việt Nam tích hợp WebMCP (document.modelContext) cho phép Agent AI tương tác 2 chiều và chạy ngoại tuyến 100%.',
    highlights: [
      {
        title: 'Chuẩn WebMCP tương tác 2 chiều',
        desc: 'AI Agent có thể gọi get_finance_summary và create_transaction trực tiếp trên trình duyệt mà không cần API key.'
      },
      {
        title: 'Kiến trúc Local-First & SQLite/IndexedDB',
        desc: 'Hoạt động mượt mà kể cả khi mất mạng internet. Khi có mạng trở lại, Outbox Manager sẽ tự động đồng bộ ngầm an toàn.'
      },
      {
        title: 'Zero-Knowledge & Tuyệt đối riêng tư',
        desc: 'Không yêu cầu mật khẩu ngân hàng, không lưu số CVV thẻ tín dụng, 100% không tracking theo dõi hành vi.'
      },
      {
        title: 'Đa nền tảng: Android APK & iOS Safari PWA',
        desc: 'Cài đặt trực tiếp file APK native tốc độ khởi chạy 0.2s hoặc ghim PWA toàn màn hình chuẩn Apple iOS.'
      }
    ],
    mockup: {
      tag: 'WEBMCP AI ASSISTANT',
      command: 'Hội Thoại 2 Chiều Với WebMCP AI',
      items: [
        { label: 'Hỏi AI', val: '"Tháng này ngân sách ăn uống còn bao nhiêu?"', note: 'Phân tích tự động' },
        { label: 'Phản hồi WebMCP', val: 'Còn 1.750.000 ₫ (145k/ngày)', note: 'Đã trừ 36 giao dịch' },
        { label: 'Hành động đề xuất', val: 'Điều phối 300k từ Hũ Hưởng Thụ', note: 'Bấm 1 chạm để thực thi' }
      ]
    }
  }
];

// Feature Comparison Matrix
const COMPARISON_ROWS = [
  {
    feature: 'Cơ chế nhập liệu',
    finora: 'AI Multi-Intent tiếng Việt, 1-Chạm Quick Chips, Quét VietQR & SMS',
    excel: 'Gõ tay từng ô thủ công, dễ quên',
    traditional: 'Form nhập liệu 5-6 bước rườm rà'
  },
  {
    feature: 'Số Dư Thực Được Tiêu (True Balance)',
    finora: 'Tự động trừ hóa đơn chưa thanh toán & dư nợ thẻ đến hạn',
    excel: 'Không có (Tự viết hàm phức tạp)',
    traditional: 'Chỉ hiện tổng số dư danh nghĩa (dễ chi tiêu lố)'
  },
  {
    feature: 'Dự báo Ngày Cháy Túi & Hạn mức ngày',
    finora: 'Tính toán theo tốc độ chi 7 ngày gần nhất & cảnh báo đỏ',
    excel: 'Không có',
    traditional: 'Không có'
  },
  {
    feature: 'Quản trị danh mục Đầu tư (Vàng, CP, Crypto)',
    finora: 'Đồng bộ giá HOSE, SJC realtime, bóc tách vốn gốc & PnL Tím trần',
    excel: 'Tự cập nhật giá tay thủ công',
    traditional: 'Không hỗ trợ hoặc chỉ ghi số tiền mua thô'
  },
  {
    feature: 'Quy tắc 6 Hũ tài chính (T. Harv Eker)',
    finora: 'Tự động chia tỷ lệ 6 hũ ngay khi có thu nhập lương về',
    excel: 'Phải tự chia cột tính toán',
    traditional: 'Phải tạo danh mục và gán tay từng khoản'
  },
  {
    feature: 'Cân bằng số dư thực tế ("Reconcile")',
    finora: 'Nhập số tiền thực có trong ví, tự bù trừ trong 3 giây',
    excel: 'Phải tìm giao dịch sai lệch',
    traditional: 'Bắt buộc xóa hoặc sửa lại lịch sử cũ'
  },
  {
    feature: 'Giao thức AI WebMCP & Action Planner',
    finora: 'document.modelContext tương tác 2 chiều với Agent AI',
    excel: 'Không hỗ trợ',
    traditional: 'Không hỗ trợ'
  },
  {
    feature: 'Bảo mật & Quyền riêng tư',
    finora: 'Local-First, 100% Offline, không lưu thẻ ngân hàng',
    excel: 'Lưu file rời rạc, dễ thất lạc',
    traditional: 'Lưu trên Cloud trung gian, nguy cơ rò rỉ'
  },
  {
    feature: 'Dùng thử trải nghiệm',
    finora: 'VIP Gold 30 Ngày 0đ — Tuyệt đối không cần nhập thẻ',
    excel: 'Miễn phí nhưng tốn công',
    traditional: 'Bắt nhập số thẻ tín dụng, tự gia hạn trừ tiền'
  }
];

export default function LandingPage() {
  const navigate = useNavigate();
  const currentUser = mockFinanceService.getCurrentUser();
  const isMobile = useMediaQuery('(max-width:600px)');
  const rootRef = useRef<HTMLDivElement>(null);
  
  // Interactive Lab states
  const [activeLabTab, setActiveLabTab] = useState<'recommendations' | 'investment' | 'calendar' | 'burnRate' | 'parser'>('recommendations');
  const [activePresetIndex, setActivePresetIndex] = useState<number>(0);
  const [customCommand, setCustomCommand] = useState<string>('');

  // AI Recommendation Lab states
  const [activeRecProfile, setActiveRecProfile] = useState<number>(0);
  const [appliedRecs, setAppliedRecs] = useState<string[]>([]);
  const [recNotification, setRecNotification] = useState<string | null>(null);

  // Investment Lab states
  const [assetFilter, setAssetFilter] = useState<'ALL' | 'STOCK' | 'GOLD' | 'FUND' | 'SAVINGS'>('ALL');
  const [dcaAmount, setDcaAmount] = useState<number>(6000000);

  // App UI Showcase Screen state
  const [activeAppScreen, setActiveAppScreen] = useState<'dashboard' | 'investment' | 'advisor' | 'ledger'>('dashboard');
  
  // Simulator states
  const [monthlyIncome, setMonthlyIncome] = useState<number>(35000000);
  const [fixedBills, setFixedBills] = useState<number>(12000000);
  const [creditDue, setCreditDue] = useState<number>(4500000);
  const [dailyBurn, setDailyBurn] = useState<number>(380000);

  // Speedometer Gauge State
  const [gaugeDemoScore] = useState<number>(85);

  // 5 Feature Pillars active tab
  const [activePillarTab, setActivePillarTab] = useState<number>(0);

  // Filter Solutions tab
  const [activeFilterTab, setActiveFilterTab] = useState<string>('all');

  // Dialog & Drawer states
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);
  const [installGuideOpen, setInstallGuideOpen] = useState<boolean>(false);
  const [guideModalPlatform, setGuideModalPlatform] = useState<'android' | 'ios'>('android');
  const [apkSizeMb, setApkSizeMb] = useState<string>('9.5 MB');
  const [selectedLandingAdvisory, setSelectedLandingAdvisory] = useState<any | null>(null);

  // True Spendable calculation
  const trueSpendable = Math.max(0, monthlyIncome - fixedBills - creditDue);
  const dailySafeSpend = Math.round(trueSpendable / 30);
  const burnDays = dailyBurn > 0 ? Math.floor(trueSpendable / dailyBurn) : 99;

  // Financial Advisor Profile & DCA Projection calculations
  const currentRecProfile = DEMO_RECOMMENDATION_PROFILES[activeRecProfile];
  const appliedScoreBoost = currentRecProfile.recommendations
    .filter(r => appliedRecs.includes(r.id))
    .reduce((sum, r) => sum + r.scoreGain, 0);
  const dynamicHealthScore = Math.min(100, currentRecProfile.baseScore + appliedScoreBoost);

  const filteredAssets = assetFilter === 'ALL'
    ? DEMO_INVESTMENT_ASSETS
    : DEMO_INVESTMENT_ASSETS.filter(a => a.type === assetFilter);

  const totalPortfolioValue = DEMO_INVESTMENT_ASSETS.reduce((sum, a) => sum + a.totalVal, 0);
  const totalPortfolioPnL = DEMO_INVESTMENT_ASSETS.reduce((sum, a) => sum + a.pnlAmount, 0);

  const dcaYear1 = Math.round(dcaAmount * 12 * 1.09);
  const dcaYear3 = Math.round(dcaAmount * 36 * 1.28);
  const dcaYear5 = Math.round(dcaAmount * 60 * 1.56);

  // Lấy chính xác dung lượng MB thực tế của file APK tải về
  useEffect(() => {
    let isMounted = true;
    fetch('/downloads/apk-info.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.sizeMb && isMounted) {
          setApkSizeMb(data.sizeMb);
          return;
        }
        return fetch('/downloads/finora-latest.apk', { method: 'HEAD' })
          .then((headRes) => {
            const contentLength = headRes.headers.get('content-length');
            if (contentLength && isMounted) {
              const bytes = parseInt(contentLength, 10);
              if (!isNaN(bytes) && bytes > 0) {
                const mb = (bytes / (1024 * 1024)).toFixed(1);
                setApkSizeMb(`${mb} MB`);
              }
            }
          });
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  // Auto detect user OS on load (Android / iOS)
  useEffect(() => {
    if (typeof navigator !== 'undefined') {
      const ua = navigator.userAgent || '';
      if (/iPad|iPhone|iPod/.test(ua)) {
        setGuideModalPlatform('ios');
      } else if (/Android/.test(ua)) {
        setGuideModalPlatform('android');
      }
    }
  }, []);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    // 1. Initialize Lenis Smooth Scroll Engine
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.6
    });

    lenis.on('scroll', ScrollTrigger.update);

    const updateLenis = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(updateLenis);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      gsap.from('.hero-anim', {
        y: 35,
        opacity: 0,
        duration: 0.85,
        stagger: 0.12,
        ease: 'power3.out'
      });

      gsap.utils.toArray<HTMLElement>('.reveal-section').forEach((sec: any) => {
        gsap.from(sec, {
          scrollTrigger: {
            trigger: sec,
            start: 'top 85%',
            toggleActions: 'play none none none'
          },
          y: 30,
          opacity: 0,
          duration: 0.7,
          ease: 'power2.out'
        });
      });
    }, rootRef);

    return () => {
      ctx.revert();
      gsap.ticker.remove(updateLenis);
      lenis.destroy();
    };
  }, []);

  const filteredSolutions = activeFilterTab === 'all'
    ? LAZY_USER_SOLUTIONS
    : activeFilterTab === 'auto'
      ? [LAZY_USER_SOLUTIONS[0], LAZY_USER_SOLUTIONS[1]]
      : activeFilterTab === 'invest'
        ? [LAZY_USER_SOLUTIONS[2], LAZY_USER_SOLUTIONS[4]]
        : [LAZY_USER_SOLUTIONS[3], LAZY_USER_SOLUTIONS[5]];

  const activePreset = PRESET_NLP_COMMANDS[activePresetIndex];
  const activePillar = FEATURE_PILLARS[activePillarTab];

  return (
    <Box
      ref={rootRef}
      sx={{
        bgcolor: '#030706',
        color: '#F8FAFC',
        minHeight: '100vh',
        overflowX: 'hidden',
        maxWidth: '100vw',
        width: '100%',
        position: 'relative'
      }}
    >
      {/* ATMOSPHERIC GRADIENTS & DOT MATRIX */}
      <Box
        sx={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          pointerEvents: 'none',
          zIndex: 0,
          background: `
            radial-gradient(ellipse 90% 55% at 50% -8%, rgba(139, 92, 246, 0.28) 0%, rgba(3, 7, 6, 0) 70%),
            radial-gradient(circle 850px at 90% 25%, rgba(16, 185, 129, 0.12) 0%, rgba(3, 7, 6, 0) 65%),
            radial-gradient(circle 900px at 10% 65%, rgba(124, 58, 237, 0.16) 0%, rgba(3, 7, 6, 0) 70%),
            radial-gradient(circle 600px at 50% 90%, rgba(223, 186, 115, 0.08) 0%, rgba(3, 7, 6, 0) 60%)
          `
        }}
      />
      <Box
        sx={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          pointerEvents: 'none',
          zIndex: 0,
          backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.14) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
          maskImage: 'radial-gradient(ellipse 85% 75% at 50% 30%, black 35%, transparent 88%)',
          WebkitMaskImage: 'radial-gradient(ellipse 85% 75% at 50% 30%, black 35%, transparent 88%)'
        }}
      />

      {/* 1. TOP NAVBAR */}
      <Box
        component="header"
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 100,
          backdropFilter: 'blur(20px)',
          bgcolor: 'rgba(3, 7, 6, 0.94)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          px: { xs: 2, sm: 3, md: 5 },
          py: 1.25
        }}
      >
        <Box sx={{ maxWidth: 1240, mx: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: { xs: 1, md: 2 } }}>
          {/* Logo & Brand Name */}
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', flexShrink: 0 }}>
            <Box
              component="img"
              src="/logo.png?v=20261105"
              alt="Finora"
              sx={{
                width: { xs: 32, sm: 36 },
                height: { xs: 32, sm: 36 },
                borderRadius: '8px',
                boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)',
                border: '1px solid rgba(52, 211, 153, 0.4)',
                objectFit: 'contain'
              }}
            />
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography variant="h6" sx={{ fontWeight: 900, letterSpacing: -0.5, color: '#FFFFFF', lineHeight: 1, fontSize: { xs: 17, sm: 19 } }}>
                Finora
              </Typography>
              <Chip
                label="AI Personal CFO"
                size="small"
                sx={{
                  display: { xs: 'none', sm: 'inline-flex' },
                  height: 20,
                  fontSize: 10,
                  fontWeight: 800,
                  bgcolor: 'rgba(16, 185, 129, 0.12)',
                  color: '#34D399',
                  border: '1px solid rgba(52, 211, 153, 0.25)',
                  letterSpacing: '0.02em'
                }}
              />
            </Box>
          </Link>

          {/* Desktop Nav Links - Clean & Uncluttered */}
          <Box sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', gap: { md: 2.2, lg: 3.2 }, fontSize: 13.5, fontWeight: 650 }}>
            <a
              href="#interactive-lab"
              style={{ color: '#E2E8F0', textDecoration: 'none', transition: 'color 0.2s' }}
              onMouseEnter={e => (e.currentTarget.style.color = '#34D399')}
              onMouseLeave={e => (e.currentTarget.style.color = '#E2E8F0')}
            >
              Trợ lý AI
            </a>
            <a
              href="#investment-advisory"
              style={{ color: '#34D399', textDecoration: 'none', transition: 'color 0.2s', fontWeight: 750 }}
            >
              Đầu tư & Khuyến nghị
            </a>
            <a
              href="#feature-pillars"
              style={{ color: '#E2E8F0', textDecoration: 'none', transition: 'color 0.2s' }}
              onMouseEnter={e => (e.currentTarget.style.color = '#34D399')}
              onMouseLeave={e => (e.currentTarget.style.color = '#E2E8F0')}
            >
              Trụ cột tính năng
            </a>
            <a
              href="#pricing"
              style={{ color: '#E2E8F0', textDecoration: 'none', transition: 'color 0.2s' }}
              onMouseEnter={e => (e.currentTarget.style.color = '#34D399')}
              onMouseLeave={e => (e.currentTarget.style.color = '#E2E8F0')}
            >
              Bảng giá VIP
            </a>
          </Box>

          {/* Actions: Desktop & Mobile */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 1.5 }, flexShrink: 0 }}>
            <Button
              component="a"
              href="#app-download"
              variant="outlined"
              size="small"
              startIcon={<Smartphone size={14} color="#34D399" />}
              sx={{
                borderColor: 'rgba(52, 211, 153, 0.35)',
                color: '#34D399',
                fontSize: 12,
                fontWeight: 700,
                borderRadius: '8px',
                px: 1.4,
                height: 34,
                bgcolor: 'rgba(16, 185, 129, 0.06)',
                display: { xs: 'none', lg: 'inline-flex' },
                textTransform: 'none',
                '&:hover': { borderColor: '#34D399', bgcolor: 'rgba(52, 211, 153, 0.14)' }
              }}
            >
              Tải App ({apkSizeMb})
            </Button>

            {currentUser ? (
              <Button
                variant="contained"
                onClick={() => navigateToApp('/', navigate)}
                startIcon={<LayoutDashboard size={14} />}
                sx={{
                  bgcolor: '#10B981',
                  color: '#FFFFFF',
                  fontSize: 13,
                  fontWeight: 800,
                  px: 2,
                  height: 36,
                  borderRadius: '8px',
                  whiteSpace: 'nowrap',
                  textTransform: 'none',
                  '&:hover': { bgcolor: '#059669' }
                }}
              >
                Vào App
              </Button>
            ) : (
              <>
                <Button
                  variant="text"
                  onClick={() => navigateToAuth('login', navigate)}
                  sx={{
                    color: 'rgba(255, 255, 255, 0.85)',
                    fontSize: 13,
                    fontWeight: 700,
                    px: 1.5,
                    height: 34,
                    borderRadius: '8px',
                    whiteSpace: 'nowrap',
                    textTransform: 'none',
                    '&:hover': { color: '#FFFFFF', bgcolor: 'rgba(255, 255, 255, 0.08)' }
                  }}
                >
                  Đăng nhập
                </Button>
                <Button
                  variant="contained"
                  onClick={() => navigateToAuth('register', navigate)}
                  startIcon={<Crown size={14} color="#09261E" />}
                  sx={{
                    bgcolor: GOLD_COLOR_TOKENS.goldMetallic,
                    color: '#09261E',
                    fontSize: 12.5,
                    fontWeight: 850,
                    px: { xs: 1.5, sm: 2 },
                    height: 36,
                    borderRadius: '8px',
                    boxShadow: '0 4px 14px rgba(197, 160, 89, 0.35)',
                    whiteSpace: 'nowrap',
                    textTransform: 'none',
                    '&:hover': { bgcolor: GOLD_COLOR_TOKENS.goldLight }
                  }}
                >
                  Dùng thử VIP 0Đ
                </Button>
              </>
            )}

            <IconButton
              onClick={() => setMobileDrawerOpen(true)}
              sx={{
                display: { xs: 'inline-flex', md: 'none' },
                color: '#FFFFFF',
                bgcolor: 'rgba(255, 255, 255, 0.06)',
                width: 36,
                height: 36,
                borderRadius: '8px',
                '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.12)' }
              }}
              aria-label="Mở menu di động"
            >
              <Menu size={20} />
            </IconButton>
          </Box>
        </Box>
      </Box>

      {/* MOBILE DRAWER */}
      <Drawer
        anchor="right"
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        slotProps={{
          paper: {
            sx: {
              width: '85%',
              maxWidth: 320,
              bgcolor: '#091310',
              borderLeft: '1px solid rgba(255, 255, 255, 0.1)',
              p: 2.5,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between'
            }
          }
        }}
      >
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pb: 2, mb: 2, borderBottom: '1px solid rgba(255, 255, 255, 0.08)' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2 }}>
              <img src="/logo.png?v=20261105" alt="Finora" style={{ width: 30, height: 30, borderRadius: 6 }} />
              <Typography variant="subtitle1" sx={{ fontWeight: 850, color: '#FFFFFF', fontSize: 16 }}>
                Finora · AI CFO
              </Typography>
            </Box>
            <IconButton onClick={() => setMobileDrawerOpen(false)} sx={{ color: '#94A3B8', p: 0.5 }}>
              <X size={20} />
            </IconButton>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.2, mb: 2.5 }}>
            <Button
              fullWidth
              variant="contained"
              onClick={() => {
                setMobileDrawerOpen(false);
                navigateToAuth('register', navigate);
              }}
              startIcon={<Crown size={15} color="#09261E" />}
              sx={{
                bgcolor: GOLD_COLOR_TOKENS.goldMetallic,
                color: '#09261E',
                fontWeight: 850,
                py: 1,
                fontSize: 13,
                borderRadius: '10px',
                '&:hover': { bgcolor: GOLD_COLOR_TOKENS.goldLight }
              }}
            >
              Đăng ký VIP Gold 30 Ngày (0đ)
            </Button>

            {currentUser ? (
              <Button
                fullWidth
                variant="contained"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  navigateToApp('/', navigate);
                }}
                startIcon={<LayoutDashboard size={16} />}
                sx={{
                  bgcolor: '#10B981',
                  color: '#FFFFFF',
                  fontWeight: 800,
                  py: 1.1,
                  fontSize: 14,
                  borderRadius: '10px',
                  '&:hover': { bgcolor: '#059669' }
                }}
              >
                Vào ứng dụng ngay
              </Button>
            ) : (
              <Button
                fullWidth
                variant="outlined"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  navigateToAuth('login', navigate);
                }}
                sx={{
                  borderColor: 'rgba(255, 255, 255, 0.2)',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  py: 0.9,
                  fontSize: 13,
                  borderRadius: '10px',
                  '&:hover': { borderColor: '#10B981', bgcolor: 'rgba(16, 185, 129, 0.08)' }
                }}
              >
                Đăng nhập tài khoản
              </Button>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, my: 1.5 }}>
            {[
              { href: '#interactive-lab', label: '⚡ Trợ lý AI Thông minh', icon: Zap, highlight: true },
              { href: '#investment-advisory', label: '💡 Đầu tư & Khuyến nghị', icon: TrendingUp, highlight: true },
              { href: '#app-showcase', label: '🖥️ Giao diện Ứng dụng', icon: LayoutDashboard },
              { href: '#feature-pillars', label: '5 Trụ cột tính năng', icon: Layers },
              { href: '#comparison', label: 'Bảng đối chiếu', icon: FileSpreadsheet },
              { href: '#overview', label: '7 Thẻ Dòng tiền', icon: PieChart },
              { href: '#app-download', label: 'Tải App Android & iOS', icon: Smartphone },
              { href: '#pricing', label: 'Bảng giá VIP', icon: Crown }
            ].map((item, idx) => {
              const IconCmp = item.icon;
              return (
                <a
                  key={idx}
                  href={item.href}
                  onClick={() => setMobileDrawerOpen(false)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    textDecoration: 'none',
                    color: item.highlight ? '#34D399' : '#E2E8F0',
                    fontWeight: item.highlight ? 800 : 650,
                    fontSize: 14,
                    padding: '8px 12px',
                    borderRadius: 8,
                    background: item.highlight ? 'rgba(16, 185, 129, 0.08)' : 'transparent'
                  }}
                >
                  <IconCmp size={18} color={item.highlight ? '#34D399' : '#94A3B8'} />
                  <span>{item.label}</span>
                </a>
              );
            })}
          </Box>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.2, pt: 2, borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
          <Button
            component="a"
            href="/downloads/finora-latest.apk"
            download="Finora-TichSan.apk"
            fullWidth
            variant="outlined"
            startIcon={<AndroidSvgIcon size={18} color="#34D399" />}
            sx={{
              borderColor: 'rgba(52, 211, 153, 0.35)',
              bgcolor: 'rgba(16, 185, 129, 0.08)',
              color: '#FFFFFF',
              fontWeight: 750,
              py: 1.1,
              borderRadius: '10px',
              textTransform: 'none',
              justifyContent: 'center',
              '&:hover': {
                borderColor: '#34D399',
                bgcolor: 'rgba(16, 185, 129, 0.16)'
              }
            }}
          >
            Tải APK Android ({apkSizeMb})
          </Button>
          <Button
            fullWidth
            variant="outlined"
            onClick={() => {
              setMobileDrawerOpen(false);
              setGuideModalPlatform('ios');
              setInstallGuideOpen(true);
            }}
            startIcon={<AppleSvgIcon size={18} color="#E2E8F0" />}
            sx={{
              borderColor: 'rgba(255, 255, 255, 0.2)',
              bgcolor: 'rgba(255, 255, 255, 0.05)',
              color: '#FFFFFF',
              fontWeight: 750,
              py: 1.1,
              borderRadius: '10px',
              textTransform: 'none',
              justifyContent: 'center',
              '&:hover': {
                borderColor: '#FFFFFF',
                bgcolor: 'rgba(255, 255, 255, 0.1)'
              }
            }}
          >
            Cài đặt cho iOS (iPhone)
          </Button>
        </Box>
      </Drawer>

      {/* 2. HERO SECTION (100VH ON DESKTOP) */}
      <AuroraBackground
        component="section"
        id="hero"
        sx={{
          minHeight: { xs: 'auto', md: 'calc(100vh - 65px)' },
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          pt: { xs: 6, md: 4 },
          pb: { xs: 6, md: 4 },
          position: 'relative',
          zIndex: 1,
          overflow: 'hidden'
        }}
      >
        <Container maxWidth="lg" sx={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <Box
            className="hero-anim"
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 1.2,
              px: 2,
              py: 0.75,
              borderRadius: 50,
              bgcolor: 'rgba(197, 160, 89, 0.12)',
              border: `1px solid ${GOLD_COLOR_TOKENS.goldBorder}`,
              backdropFilter: 'blur(10px)',
              mb: 2.5
            }}
          >
            <Crown size={16} color={GOLD_COLOR_TOKENS.goldMetallic} />
            <ShinyText
              text="HỆ ĐIỀU HÀNH TÀI CHÍNH CÁ NHÂN (AI PERSONAL CFO) ĐẦU TIÊN TẠI VIỆT NAM"
              color={GOLD_COLOR_TOKENS.goldLight}
              shineColor="#FFFFFF"
              speed={3.5}
              sx={{ fontWeight: 800, fontSize: { xs: 11, sm: 12.5 }, letterSpacing: 0.4 }}
            />
          </Box>

          <Typography
            className="hero-anim"
            variant="h1"
            sx={{
              fontSize: { xs: '2.1rem', sm: '3.4rem', md: '4.4rem' },
              fontWeight: 950,
              letterSpacing: { xs: '-0.02em', md: '-0.035em' },
              lineHeight: { xs: 1.18, md: 1.12 },
              maxWidth: 1000,
              mx: 'auto',
              mb: 2
            }}
          >
            Làm chủ dòng tiền cá nhân. <br />
            <ShinyText
              text="Kiến tạo tài sản vững bền."
              color="#34D399"
              shineColor="#E0E7FF"
              speed={3.8}
              sx={{
                fontSize: 'inherit',
                fontWeight: 'inherit',
                letterSpacing: 'inherit',
                lineHeight: 'inherit'
              }}
            />
          </Typography>

          <Typography
            className="hero-anim"
            variant="body1"
            sx={{
              fontSize: { xs: 15, sm: 17.5 },
              color: '#94A3B8',
              maxWidth: 780,
              mx: 'auto',
              lineHeight: { xs: 1.6, md: 1.65 },
              mb: { xs: 3, md: 3.5 },
              px: { xs: 1, sm: 0 }
            }}
          >
            Tối đa hóa chiều sâu thống kê nhưng <strong>tối thiểu hóa thao tác nhập liệu (Zero-Touch)</strong>: Cố vấn tài chính AI gợi ý cắt giảm chi phí, bóc tách vốn đầu tư Tím trần (HOSE/SJC), Radar cảnh báo ngày cháy túi và Trợ lý WebMCP AI 2 chiều chuẩn xác.
          </Typography>

          {/* Realtime Financial Ticker Bar with SpotlightCard & DecryptedText */}
          <Box className="hero-anim" sx={{ maxWidth: 920, width: '100%', mx: 'auto', mb: 3.5 }}>
            <SpotlightCard
              spotlightColor="rgba(124, 58, 237, 0.22)"
              borderColor="rgba(255, 255, 255, 0.1)"
              sx={{
                p: 1.25,
                borderRadius: '16px',
                bgcolor: 'rgba(15, 23, 20, 0.75)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-around',
                gap: 1.5,
                flexWrap: 'wrap'
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
                <TrendingUp size={15} color="#7C3AED" />
                <Typography variant="caption" sx={{ color: '#E2E8F0', fontWeight: 700 }}>
                  VN-Index: <DecryptedText text="1,286.4" sx={{ color: '#A78BFA', fontWeight: 800 }} /> <span style={{ color: '#7C3AED' }}>(+1.8% 🟣)</span>
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
                <Coins size={15} color="#DFBA73" />
                <Typography variant="caption" sx={{ color: '#E2E8F0', fontWeight: 700 }}>
                  Vàng SJC: <DecryptedText text="85.5 Tr/Lượng" sx={{ color: '#FCD34D', fontWeight: 800 }} />
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
                <Landmark size={15} color="#10B981" />
                <Typography variant="caption" sx={{ color: '#E2E8F0', fontWeight: 700 }}>
                  Lãi suất: <span style={{ color: '#34D399', fontWeight: 800 }}>5.8% - 6.5%/năm</span>
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
                <ShieldCheck size={15} color="#38BDF8" />
                <Typography variant="caption" sx={{ color: '#E2E8F0', fontWeight: 700 }}>
                  Bảo mật: <span style={{ color: '#38BDF8', fontWeight: 800 }}>100% Local-First Offline</span>
                </Typography>
              </Box>
            </SpotlightCard>
          </Box>

          {/* CTA Buttons with MagnetButton */}
          <Box
            className="hero-anim"
            sx={{
              display: 'flex',
              flexDirection: { xs: 'column', md: 'row' },
              justifyContent: 'center',
              alignItems: 'center',
              gap: { xs: 1.25, sm: 1.75 },
              mb: { xs: 3, md: 3.5 },
              width: '100%',
              maxWidth: { xs: 440, md: 'none' },
              mx: 'auto'
            }}
          >
            <MagnetButton
              variant="contained"
              size="large"
              onClick={() => navigateToAuth('register', navigate)}
              endIcon={<ArrowRight size={18} />}
              sx={{
                backgroundColor: GOLD_COLOR_TOKENS.goldMetallic,
                color: '#09261E',
                fontWeight: 850,
                fontSize: { xs: 14.5, sm: 15 },
                px: { xs: 3, sm: 3.5 },
                py: { xs: 1.4, sm: 1.45 },
                width: { xs: '100%', md: 'auto' },
                borderRadius: 2.5,
                boxShadow: '0 10px 30px rgba(197, 160, 89, 0.4)',
                textTransform: 'none',
                '&:hover': { backgroundColor: GOLD_COLOR_TOKENS.goldLight }
              }}
            >
              Nhận 30 Ngày VIP Gold Miễn Phí (0đ)
            </MagnetButton>

            <Box
              sx={{
                display: 'flex',
                gap: { xs: 1.25, sm: 1.75 },
                width: { xs: '100%', md: 'auto' }
              }}
            >
              <MagnetButton
                variant="outlined"
                size="large"
                component="a"
                href="#interactive-lab"
                startIcon={<Zap size={16} color="#34D399" />}
                sx={{
                  flex: { xs: 1, md: 'initial' },
                  borderColor: 'rgba(52, 211, 153, 0.35)',
                  color: '#34D399',
                  fontWeight: 750,
                  fontSize: { xs: 13.5, sm: 14.5 },
                  px: { xs: 2, sm: 2.8 },
                  py: { xs: 1.35, sm: 1.45 },
                  borderRadius: 2.5,
                  bgcolor: 'rgba(16, 185, 129, 0.08)',
                  textTransform: 'none',
                  '&:hover': { borderColor: '#34D399', bgcolor: 'rgba(16, 185, 129, 0.16)' }
                }}
              >
                Thử nghiệm Trực tiếp
              </MagnetButton>

              <MagnetButton
                component="a"
                href="#app-showcase"
                variant="outlined"
                size="large"
                startIcon={<LayoutDashboard size={16} color="#A78BFA" />}
                sx={{
                  flex: { xs: 1, md: 'initial' },
                  borderColor: 'rgba(139, 92, 246, 0.35)',
                  color: '#C4B5FD',
                  fontWeight: 750,
                  fontSize: { xs: 13.5, sm: 14.5 },
                  px: { xs: 2, sm: 2.8 },
                  py: { xs: 1.35, sm: 1.45 },
                  borderRadius: 2.5,
                  bgcolor: 'rgba(124, 58, 237, 0.08)',
                  textTransform: 'none',
                  '&:hover': { borderColor: '#A78BFA', bgcolor: 'rgba(124, 58, 237, 0.16)' }
                }}
              >
                Xem Giao diện App
              </MagnetButton>
            </Box>
          </Box>

          {/* Trust Badges */}
          <Box className="hero-anim" sx={{ display: 'flex', justifyContent: 'center', gap: { xs: 2, sm: 4 }, flexWrap: 'wrap', color: '#94A3B8', fontSize: 13 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <ShieldCheck size={16} color="#34D399" />
              <span>Mã hóa Zero-Knowledge</span>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <EyeOff size={16} color="#34D399" />
              <span>Không lưu dữ liệu ngân hàng</span>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <WifiOff size={16} color="#38BDF8" />
              <span>Chạy ngoại tuyến 100%</span>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Crown size={16} color="#DFBA73" />
              <span>0đ Thẻ tín dụng khi dùng thử</span>
            </Box>
          </Box>

          {/* Bottom glance cue for 100vh hero */}
          <Box
            className="hero-anim"
            component="a"
            href="#interactive-lab"
            sx={{
              mt: { xs: 2.5, md: 3 },
              display: 'inline-flex',
              alignItems: 'center',
              gap: 1.2,
              px: 2.2,
              py: 0.8,
              borderRadius: 50,
              bgcolor: 'rgba(16, 185, 129, 0.08)',
              border: '1px solid rgba(52, 211, 153, 0.25)',
              color: '#34D399',
              textDecoration: 'none',
              fontSize: { xs: 12, sm: 13 },
              fontWeight: 750,
              transition: 'all 0.25s ease',
              '&:hover': {
                bgcolor: 'rgba(16, 185, 129, 0.18)',
                borderColor: '#34D399'
              }
            }}
          >
            <span>⚡ Chạm để thử Cố vấn AI, Đầu tư Tím trần & Giao diện ứng dụng bên dưới</span>
            <ChevronDown size={15} />
          </Box>
        </Container>
      </AuroraBackground>

      {/* 3. INTERACTIVE FINANCE & ADVISORY LAB */}
      <Box
        id="interactive-lab"
        className="reveal-section"
        sx={{
          py: { xs: 6, md: 10 },
          bgcolor: 'rgba(9, 18, 14, 0.85)',
          borderTop: '1px solid rgba(52, 211, 153, 0.2)',
          borderBottom: '1px solid rgba(52, 211, 153, 0.2)',
          position: 'relative',
          overflow: 'hidden',
          zIndex: 1
        }}
      >
        <Container maxWidth="lg">
          <Box sx={{ textAlign: 'center', mb: 4.5 }}>
            <Chip
              icon={<Zap size={14} color="#34D399" />}
              label="TRẢI NGHIỆM TRỰC TIẾP (LIVE INTERACTIVE LAB)"
              sx={{
                bgcolor: 'rgba(16, 185, 129, 0.15)',
                color: '#34D399',
                border: '1px solid rgba(52, 211, 153, 0.35)',
                fontWeight: 850,
                fontSize: 11,
                mb: 1.5
              }}
            />
            <Typography variant="h3" sx={{ fontWeight: 900, letterSpacing: -1, mb: 1.5, fontSize: { xs: '1.75rem', sm: '2.4rem', md: '2.8rem' } }}>
              Chạm Để Thử — Xem Thuật Toán Vận Hành Ngay
            </Typography>
            <Typography variant="body1" sx={{ color: '#94A3B8', maxWidth: 720, mx: 'auto', fontSize: { xs: 14, sm: 16 } }}>
              Không cần đăng ký trước. Hãy chọn thử 1 trong 5 công cụ bên dưới để trải nghiệm thuật toán Cố vấn AI, Đầu tư Tím trần và Sổ quỹ tự động của Finora.
            </Typography>

            {/* 5 Tab Switchers */}
            <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1.2, mt: 3.5, flexWrap: 'wrap' }}>
              {[
                { id: 'recommendations', label: '1. Cố Vấn Khuyến Nghị AI 🤖', icon: Bot, color: '#10B981' },
                { id: 'investment', label: '2. Đầu Tư Tích Sản Tím Trần 🟣', icon: TrendingUp, color: '#7C3AED' },
                { id: 'calendar', label: '3. Lịch Dòng Tiền & Sổ Quỹ 🗓️', icon: Calendar, color: '#06B6D4' },
                { id: 'burnRate', label: '4. Radar Ngày Cháy Túi 🛡️', icon: SlidersHorizontal, color: '#F59E0B' },
                { id: 'parser', label: '5. AI Command Bar ⚡', icon: Zap, color: '#38BDF8' }
              ].map(tab => {
                const Icon = tab.icon;
                const isSelected = activeLabTab === tab.id;
                return (
                  <Button
                    key={tab.id}
                    variant={isSelected ? 'contained' : 'outlined'}
                    onClick={() => setActiveLabTab(tab.id as any)}
                    startIcon={<Icon size={16} color={isSelected ? '#09261E' : tab.color} />}
                    sx={{
                      borderRadius: '50px',
                      px: { xs: 1.8, sm: 2.5 },
                      py: 0.9,
                      fontWeight: 800,
                      fontSize: { xs: 12, sm: 13.5 },
                      textTransform: 'none',
                      bgcolor: isSelected ? tab.color : 'rgba(255,255,255,0.03)',
                      color: isSelected ? '#09261E' : '#E2E8F0',
                      borderColor: isSelected ? tab.color : 'rgba(255,255,255,0.15)',
                      boxShadow: isSelected ? `0 8px 24px ${tab.color}35` : 'none',
                      '&:hover': {
                        bgcolor: isSelected ? tab.color : 'rgba(255,255,255,0.08)',
                        borderColor: tab.color
                      }
                    }}
                  >
                    {tab.label}
                  </Button>
                );
              })}
            </Box>
          </Box>

          {/* Toast Notification Banner */}
          {recNotification && (
            <Box
              sx={{
                maxWidth: 960,
                mx: 'auto',
                mb: 2.5,
                p: 1.5,
                borderRadius: '12px',
                bgcolor: 'rgba(16, 185, 129, 0.18)',
                border: '1px solid rgba(52, 211, 153, 0.4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                color: '#34D399',
                fontWeight: 750,
                fontSize: 13.5
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CheckCircle2 size={18} />
                <span>{recNotification}</span>
              </Box>
              <IconButton size="small" onClick={() => setRecNotification(null)} sx={{ color: '#34D399' }}>
                <X size={15} />
              </IconButton>
            </Box>
          )}

          {/* TAB 1: AI FINANCIAL RECOMMENDATIONS & ADVISORY ENGINE */}
          {activeLabTab === 'recommendations' && (
            <SpotlightCard
              spotlightColor="rgba(16, 185, 129, 0.18)"
              borderColor="rgba(52, 211, 153, 0.35)"
              sx={{
                p: { xs: 2.5, sm: 4 },
                borderRadius: '24px',
                bgcolor: 'rgba(12, 22, 17, 0.95)',
                boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
                maxWidth: 980,
                mx: 'auto'
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 3 }}>
                <Box>
                  <Typography variant="caption" sx={{ color: '#34D399', fontWeight: 850, letterSpacing: 0.5, textTransform: 'uppercase' }}>
                    CỐ VẤN TÀI CHÍNH THÔNG MINH (AI FINANCIAL ADVISOR)
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: 900, color: '#FFFFFF', mt: 0.3 }}>
                    Chọn Hồ Sơ Giả Lập Để Xem Chẩn Đoán & Khuyến Nghị Thực Chiến
                  </Typography>
                </Box>
                <Chip
                  label="REALTIME DIAGNOSIS"
                  size="small"
                  sx={{ bgcolor: 'rgba(16, 185, 129, 0.15)', color: '#34D399', fontWeight: 800, fontSize: 11 }}
                />
              </Box>

              {/* Persona selector pills */}
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 1.5, mb: 3.5 }}>
                {DEMO_RECOMMENDATION_PROFILES.map((prof, idx) => {
                  const isCur = activeRecProfile === idx;
                  return (
                    <Box
                      key={prof.id}
                      onClick={() => {
                        setActiveRecProfile(idx);
                        setAppliedRecs([]);
                        setRecNotification(`Đã chuyển sang hồ sơ: ${prof.name}`);
                      }}
                      sx={{
                        p: 2,
                        borderRadius: '16px',
                        cursor: 'pointer',
                        bgcolor: isCur ? `${prof.color}15` : 'rgba(255,255,255,0.02)',
                        border: `1.5px solid ${isCur ? prof.color : 'rgba(255,255,255,0.08)'}`,
                        transition: 'all 0.2s ease',
                        '&:hover': { borderColor: prof.color, bgcolor: `${prof.color}10` }
                      }}
                    >
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.8 }}>
                        <Chip
                          label={prof.badge}
                          size="small"
                          sx={{ height: 20, fontSize: 10, fontWeight: 800, bgcolor: `${prof.color}25`, color: prof.color }}
                        />
                        <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 700 }}>
                          {prof.income}
                        </Typography>
                      </Box>
                      <Typography variant="subtitle2" sx={{ fontWeight: 850, color: '#FFFFFF', fontSize: 14 }}>
                        {prof.name}
                      </Typography>
                      <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block', mt: 0.3 }}>
                        {prof.subtitle}
                      </Typography>
                    </Box>
                  );
                })}
              </Box>

              {/* Diagnosis scorecard & Speedometer */}
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.15fr 0.85fr' }, gap: 3, mb: 3.5 }}>
                <Box sx={{ p: 2.5, borderRadius: '18px', bgcolor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
                  <Typography variant="caption" sx={{ color: '#A78BFA', fontWeight: 850, textTransform: 'uppercase' }}>
                    CHẨN ĐOÁN DÒNG TIỀN TỰ ĐỘNG
                  </Typography>
                  <Typography variant="body1" sx={{ color: '#FFFFFF', fontWeight: 700, mt: 0.8, mb: 2, lineHeight: 1.5 }}>
                    {currentRecProfile.diagnosis}
                  </Typography>

                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.5 }}>
                    <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 700 }}>Tỷ Lệ Tiết Kiệm</Typography>
                      <Typography variant="subtitle1" sx={{ color: '#34D399', fontWeight: 900 }}>{currentRecProfile.savingsRate}</Typography>
                      <Typography variant="caption" sx={{ color: '#64748B', fontSize: 10 }}>{currentRecProfile.savingsStatus}</Typography>
                    </Box>
                    <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 700 }}>Dòng Tiền Dôi Dư</Typography>
                      <Typography variant="subtitle1" sx={{ color: '#38BDF8', fontWeight: 900 }}>{currentRecProfile.freeCashflow}</Typography>
                      <Typography variant="caption" sx={{ color: '#64748B', fontSize: 10 }}>Khả dụng tháng</Typography>
                    </Box>
                    <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 700 }}>Tỷ Lệ Nợ/Thu</Typography>
                      <Typography variant="subtitle1" sx={{ color: currentRecProfile.debtRatio.includes('Báo động') ? '#EF4444' : '#F59E0B', fontWeight: 900 }}>
                        {currentRecProfile.debtRatio.split(' ')[0]}
                      </Typography>
                      <Typography variant="caption" sx={{ color: '#64748B', fontSize: 10 }}>Chỉ số đòn bẩy</Typography>
                    </Box>
                  </Box>
                </Box>

                <Box sx={{ p: 2, borderRadius: '18px', bgcolor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <Typography variant="caption" sx={{ color: '#CBD5E1', fontWeight: 800, mb: 1 }}>
                    ĐIỂM SỨC KHỎE TÀI CHÍNH TỰ ĐỘNG
                  </Typography>
                  <SemiCircleGauge score={dynamicHealthScore} size={isMobile ? 210 : 250} title="Health Score" />
                  <Typography variant="caption" sx={{ color: dynamicHealthScore >= 80 ? '#34D399' : '#F59E0B', fontWeight: 750, mt: 0.5 }}>
                    {appliedRecs.length > 0 ? `Đã cải thiện +${appliedScoreBoost} điểm sau khi áp dụng khuyến nghị!` : 'Bấm "Áp dụng khuyến nghị" bên dưới để tối ưu điểm số'}
                  </Typography>
                </Box>
              </Box>

              {/* Actionable Recommendations List */}
              <Typography variant="subtitle2" sx={{ color: '#34D399', fontWeight: 850, mb: 1.5, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                KHUYẾN NGHỊ HÀNH ĐỘNG CỤ THỂ TỪ AI CFO (BẤM ĐỂ ÁP DỤNG NGAY):
              </Typography>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.8 }}>
                {currentRecProfile.recommendations.map(rec => {
                  const isApplied = appliedRecs.includes(rec.id);
                  return (
                    <Box
                      key={rec.id}
                      sx={{
                        p: 2,
                        borderRadius: '16px',
                        bgcolor: isApplied ? 'rgba(16, 185, 129, 0.12)' : 'rgba(255,255,255,0.02)',
                        border: `1.5px solid ${isApplied ? '#10B981' : 'rgba(255,255,255,0.08)'}`,
                        display: 'flex',
                        flexDirection: { xs: 'column', sm: 'row' },
                        alignItems: { xs: 'flex-start', sm: 'center' },
                        justifyContent: 'space-between',
                        gap: 2,
                        transition: 'all 0.25s ease'
                      }}
                    >
                      <Box sx={{ flex: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5, flexWrap: 'wrap' }}>
                          <Chip
                            label={rec.tag}
                            size="small"
                            sx={{ height: 20, fontSize: 10, fontWeight: 850, bgcolor: `${rec.tagColor}25`, color: rec.tagColor }}
                          />
                          <Typography variant="subtitle1" sx={{ fontWeight: 850, color: '#FFFFFF', fontSize: 15 }}>
                            {rec.title}
                          </Typography>
                        </Box>
                        <Typography variant="body2" sx={{ color: '#94A3B8', fontSize: 13 }}>
                          {rec.action}
                        </Typography>
                      </Box>

                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, width: { xs: '100%', sm: 'auto' }, justifyContent: 'space-between' }}>
                        <Box sx={{ textAlign: { xs: 'left', sm: 'right' } }}>
                          <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block', fontSize: 11 }}>Tác động dòng tiền:</Typography>
                          <Typography variant="subtitle2" sx={{ fontWeight: 900, color: isApplied ? '#34D399' : '#FFFFFF' }}>
                            {rec.impact}
                          </Typography>
                        </Box>

                        <Button
                          variant={isApplied ? 'contained' : 'outlined'}
                          size="small"
                          onClick={() => {
                            if (isApplied) {
                              setAppliedRecs(appliedRecs.filter(id => id !== rec.id));
                              setRecNotification(`Đã hoàn tác: ${rec.title}`);
                            } else {
                              setAppliedRecs([...appliedRecs, rec.id]);
                              setRecNotification(`🎉 Đã áp dụng thành công: ${rec.title} (+${rec.scoreGain} Điểm Sức Khỏe)`);
                            }
                          }}
                          startIcon={isApplied ? <CheckCheck size={14} /> : <Zap size={14} />}
                          sx={{
                            borderRadius: '10px',
                            fontWeight: 800,
                            fontSize: 12.5,
                            textTransform: 'none',
                            px: 2,
                            py: 0.8,
                            bgcolor: isApplied ? '#10B981' : 'transparent',
                            borderColor: isApplied ? '#10B981' : 'rgba(52, 211, 153, 0.4)',
                            color: isApplied ? '#09261E' : '#34D399',
                            whiteSpace: 'nowrap',
                            '&:hover': {
                              bgcolor: isApplied ? '#059669' : 'rgba(16, 185, 129, 0.12)',
                              borderColor: '#34D399'
                            }
                          }}
                        >
                          {isApplied ? 'Đã Áp Dụng' : 'Áp Dụng Thử'}
                        </Button>
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            </SpotlightCard>
          )}

          {/* TAB 2: MULTI-ASSET PORTFOLIO & TÍM TRẦN INVESTMENT TRACKER */}
          {activeLabTab === 'investment' && (
            <SpotlightCard
              spotlightColor="rgba(124, 58, 237, 0.22)"
              borderColor="rgba(124, 58, 237, 0.35)"
              sx={{
                p: { xs: 2.5, sm: 4 },
                borderRadius: '24px',
                bgcolor: 'rgba(12, 22, 17, 0.95)',
                boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
                maxWidth: 980,
                mx: 'auto'
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 3 }}>
                <Box>
                  <Typography variant="caption" sx={{ color: '#A78BFA', fontWeight: 850, letterSpacing: 0.5, textTransform: 'uppercase' }}>
                    SMART LEDGER ĐA LỚP & TÍCH SẢN TÍM TRẦN 🟣
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: 900, color: '#FFFFFF', mt: 0.3 }}>
                    Đồng Bộ Bảng Giá HOSE, SJC & Bóc Tách Vốn Gốc Lãi Thực Tế
                  </Typography>
                </Box>
                <Chip
                  label="TÍM TRẦN REALTIME"
                  size="small"
                  sx={{ bgcolor: 'rgba(124, 58, 237, 0.2)', color: '#C4B5FD', fontWeight: 800, fontSize: 11 }}
                />
              </Box>

              {/* Portfolio summary bar */}
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2, mb: 3 }}>
                <Box sx={{ p: 2, borderRadius: '14px', bgcolor: 'rgba(124, 58, 237, 0.1)', border: '1.5px solid rgba(139, 92, 246, 0.35)' }}>
                  <Typography variant="caption" sx={{ color: '#C4B5FD', fontWeight: 800 }}>TỔNG GIÁ TRỊ DANH MỤC (NAV)</Typography>
                  <Typography variant="h5" sx={{ fontWeight: 950, color: '#FFFFFF', mt: 0.5 }}>
                    {totalPortfolioValue.toLocaleString('vi-VN')} ₫
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#A78BFA' }}>5 Vị thế đa tài sản đang sinh lời</Typography>
                </Box>
                <Box sx={{ p: 2, borderRadius: '14px', bgcolor: 'rgba(16, 185, 129, 0.08)', border: '1.5px solid rgba(16, 185, 129, 0.3)' }}>
                  <Typography variant="caption" sx={{ color: '#6EE7B7', fontWeight: 800 }}>LỢI NHUẬN THỰC TẾ (PNL)</Typography>
                  <Typography variant="h5" sx={{ fontWeight: 950, color: '#34D399', mt: 0.5 }}>
                    +{totalPortfolioPnL.toLocaleString('vi-VN')} ₫
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#34D399' }}>Tỷ suất sinh lời bình quân: +15.6%</Typography>
                </Box>
                <Box sx={{ p: 2, borderRadius: '14px', bgcolor: 'rgba(223, 186, 115, 0.08)', border: '1.5px solid rgba(223, 186, 115, 0.3)' }}>
                  <Typography variant="caption" sx={{ color: '#FCD34D', fontWeight: 800 }}>PHÒNG VỆ VÀNG SJC</Typography>
                  <Typography variant="h5" sx={{ fontWeight: 950, color: '#FCD34D', mt: 0.5 }}>
                    256.500.000 ₫
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#DFBA73' }}>3 Lượng vàng 9999 bảo toàn sức mua</Typography>
                </Box>
              </Box>

              {/* Asset Class Filter */}
              <Box sx={{ display: 'flex', gap: 1, mb: 2.5, flexWrap: 'wrap' }}>
                {[
                  { id: 'ALL', label: 'Tất cả danh mục (5)' },
                  { id: 'STOCK', label: 'Cổ phiếu HOSE (Tím trần 🟣)' },
                  { id: 'GOLD', label: 'Vàng SJC & Nhẫn 9999 🟡' },
                  { id: 'FUND', label: 'Quỹ mở DCDS 🟢' },
                  { id: 'SAVINGS', label: 'Tiết kiệm ngân hàng' }
                ].map(f => (
                  <Chip
                    key={f.id}
                    label={f.label}
                    onClick={() => setAssetFilter(f.id as any)}
                    sx={{
                      cursor: 'pointer',
                      fontWeight: 750,
                      fontSize: 12,
                      bgcolor: assetFilter === f.id ? 'rgba(124, 58, 237, 0.25)' : 'rgba(255,255,255,0.04)',
                      color: assetFilter === f.id ? '#FFFFFF' : '#94A3B8',
                      border: `1px solid ${assetFilter === f.id ? '#7C3AED' : 'rgba(255,255,255,0.08)'}`,
                      '&:hover': { bgcolor: 'rgba(124, 58, 237, 0.2)', borderColor: '#7C3AED' }
                    }}
                  />
                ))}
              </Box>

              {/* Assets Holdings Table */}
              <TableContainer sx={{ borderRadius: '14px', bgcolor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.08)', mb: 3.5 }}>
                <Table size="small">
                  <TableHead sx={{ bgcolor: 'rgba(255,255,255,0.04)' }}>
                    <TableRow>
                      <TableCell sx={{ color: '#CBD5E1', fontWeight: 800, fontSize: 12 }}>TÀI SẢN</TableCell>
                      <TableCell sx={{ color: '#CBD5E1', fontWeight: 800, fontSize: 12 }}>KHỐI LƯỢNG</TableCell>
                      <TableCell sx={{ color: '#CBD5E1', fontWeight: 800, fontSize: 12 }}>GIÁ VỐN</TableCell>
                      <TableCell sx={{ color: '#CBD5E1', fontWeight: 800, fontSize: 12 }}>THỊ GIÁ HIỆN TẠI</TableCell>
                      <TableCell sx={{ color: '#CBD5E1', fontWeight: 800, fontSize: 12 }}>ROI (%)</TableCell>
                      <TableCell sx={{ color: '#CBD5E1', fontWeight: 800, fontSize: 12, textAlign: 'right' }}>GIÁ TRỊ (NAV)</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredAssets.map(a => (
                      <TableRow key={a.code} sx={{ '&:hover': { bgcolor: 'rgba(255,255,255,0.03)' } }}>
                        <TableCell sx={{ color: '#FFFFFF', fontWeight: 850 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box sx={{ px: 1, py: 0.3, borderRadius: 1, bgcolor: `${a.color}20`, color: a.color, fontWeight: 900, fontSize: 11 }}>
                              {a.code}
                            </Box>
                            <Box>
                              <Typography variant="body2" sx={{ fontWeight: 800, color: '#FFFFFF', fontSize: 13 }}>{a.name}</Typography>
                              <Typography variant="caption" sx={{ color: '#64748B' }}>{a.category}</Typography>
                            </Box>
                          </Box>
                        </TableCell>
                        <TableCell sx={{ color: '#CBD5E1', fontWeight: 700, fontSize: 13 }}>{a.qty}</TableCell>
                        <TableCell sx={{ color: '#94A3B8', fontSize: 13 }}>{a.buyPrice.toLocaleString('vi-VN')} ₫</TableCell>
                        <TableCell sx={{ color: '#FFFFFF', fontWeight: 750, fontSize: 13 }}>{a.currentPrice.toLocaleString('vi-VN')} ₫</TableCell>
                        <TableCell>
                          <Chip
                            label={`+${a.pnlPct}%`}
                            size="small"
                            sx={{
                              height: 22,
                              fontWeight: 900,
                              fontSize: 11,
                              bgcolor: a.tag.includes('Tím') ? 'rgba(124, 58, 237, 0.25)' : 'rgba(16, 185, 129, 0.2)',
                              color: a.tag.includes('Tím') ? '#C4B5FD' : '#34D399',
                              border: `1px solid ${a.tag.includes('Tím') ? 'rgba(139, 92, 246, 0.4)' : 'rgba(16, 185, 129, 0.4)'}`
                            }}
                          />
                        </TableCell>
                        <TableCell sx={{ textAlign: 'right' }}>
                          <Typography variant="subtitle2" sx={{ fontWeight: 900, color: '#FFFFFF' }}>
                            {a.totalVal.toLocaleString('vi-VN')} ₫
                          </Typography>
                          <Typography variant="caption" sx={{ color: '#10B981', fontWeight: 700 }}>
                            +{a.pnlAmount.toLocaleString('vi-VN')} ₫
                          </Typography>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>

              {/* Compound Wealth Calculator Slider */}
              <Box sx={{ p: 2.5, borderRadius: '16px', bgcolor: 'rgba(124, 58, 237, 0.08)', border: '1px solid rgba(139, 92, 246, 0.3)' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1, flexWrap: 'wrap', gap: 1 }}>
                  <Typography variant="caption" sx={{ color: '#C4B5FD', fontWeight: 850, textTransform: 'uppercase' }}>
                    DỰ PHÓNG LÃI KÉP TÍCH SẢN ĐỊNH KỲ (DCA COMPOUND SIMULATOR)
                  </Typography>
                  <Typography variant="subtitle1" sx={{ color: '#FFFFFF', fontWeight: 900 }}>
                    Đóng góp: <span style={{ color: '#A78BFA' }}>{dcaAmount.toLocaleString('vi-VN')} ₫/tháng</span>
                  </Typography>
                </Box>

                <Slider
                  value={dcaAmount}
                  min={2000000}
                  max={30000000}
                  step={1000000}
                  onChange={(_, val) => setDcaAmount(val as number)}
                  sx={{ color: '#8B5CF6', mb: 2 }}
                />

                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2 }}>
                  <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                    <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 700 }}>Sau 1 Năm (+9%)</Typography>
                    <Typography variant="h6" sx={{ color: '#FFFFFF', fontWeight: 900, mt: 0.3 }}>{dcaYear1.toLocaleString('vi-VN')} ₫</Typography>
                    <Typography variant="caption" sx={{ color: '#A78BFA' }}>Vốn: {(dcaAmount * 12).toLocaleString('vi-VN')} ₫</Typography>
                  </Box>
                  <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                    <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 700 }}>Sau 3 Năm (+28% Lãi kép)</Typography>
                    <Typography variant="h6" sx={{ color: '#C4B5FD', fontWeight: 900, mt: 0.3 }}>{dcaYear3.toLocaleString('vi-VN')} ₫</Typography>
                    <Typography variant="caption" sx={{ color: '#A78BFA' }}>Vốn: {(dcaAmount * 36).toLocaleString('vi-VN')} ₫</Typography>
                  </Box>
                  <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                    <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 700 }}>Sau 5 Năm (+56% Lãi kép)</Typography>
                    <Typography variant="h6" sx={{ color: '#34D399', fontWeight: 900, mt: 0.3 }}>{dcaYear5.toLocaleString('vi-VN')} ₫</Typography>
                    <Typography variant="caption" sx={{ color: '#34D399' }}>Vốn: {(dcaAmount * 60).toLocaleString('vi-VN')} ₫</Typography>
                  </Box>
                </Box>
              </Box>
            </SpotlightCard>
          )}

          {/* TAB 3: SMART CASHFLOW CALENDAR & MULTI-ACCOUNT LEDGER */}
          {activeLabTab === 'calendar' && (
            <SpotlightCard
              spotlightColor="rgba(6, 182, 212, 0.2)"
              borderColor="rgba(6, 182, 212, 0.35)"
              sx={{
                p: { xs: 2.5, sm: 4 },
                borderRadius: '24px',
                bgcolor: 'rgba(12, 22, 17, 0.95)',
                boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
                maxWidth: 980,
                mx: 'auto'
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 3 }}>
                <Box>
                  <Typography variant="caption" sx={{ color: '#06B6D4', fontWeight: 850, letterSpacing: 0.5, textTransform: 'uppercase' }}>
                    LỊCH DÒNG TIỀN DỰ BÁO & SỔ QUỸ ĐA TÀI KHOẢN
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: 900, color: '#FFFFFF', mt: 0.3 }}>
                    Dự Báo Số Dư Sau Các Giao Dịch Tương Lai — Không Bao Giờ Bị Âm Tiền
                  </Typography>
                </Box>
                <Chip
                  label="DỰ BÁO 30 NGÀY"
                  size="small"
                  sx={{ bgcolor: 'rgba(6, 182, 212, 0.2)', color: '#67E8F9', fontWeight: 800, fontSize: 11 }}
                />
              </Box>

              {/* 4 Connected Accounts Grid */}
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(4, 1fr)' }, gap: 1.5, mb: 3 }}>
                {[
                  { name: 'Vietcombank', type: 'Tài khoản Lương', bal: '42.500.000 ₫', color: '#10B981' },
                  { name: 'Techcombank', type: 'Tài khoản Chi tiêu', bal: '18.200.000 ₫', color: '#EF4444' },
                  { name: 'Ví MoMo', type: 'Ví điện tử QR', bal: '3.850.000 ₫', color: '#EC4899' },
                  { name: 'Tiền Mặt Trong Ví', type: 'Thanh khoản nhanh', bal: '2.500.000 ₫', color: '#F59E0B' }
                ].map((acc, i) => (
                  <Box key={i} sx={{ p: 1.5, borderRadius: '12px', bgcolor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
                    <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 700, fontSize: 11 }}>{acc.type}</Typography>
                    <Typography variant="subtitle2" sx={{ color: '#FFFFFF', fontWeight: 850 }}>{acc.name}</Typography>
                    <Typography variant="body2" sx={{ color: acc.color, fontWeight: 900, mt: 0.4 }}>{acc.bal}</Typography>
                  </Box>
                ))}
              </Box>

              {/* Interactive Calendar Timeline */}
              <Box sx={{ p: 2.5, borderRadius: '16px', bgcolor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.08)', mb: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                  <Typography variant="subtitle2" sx={{ color: '#E2E8F0', fontWeight: 850 }}>
                    Kịch Bản Dòng Tiền Tháng 11/2026:
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#34D399', fontWeight: 800 }}>
                    Hạn mức chi tiêu an toàn hôm nay: 480.000 ₫/ngày
                  </Typography>
                </Box>

                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(4, 1fr)' }, gap: 1.5 }}>
                  {[
                    { day: '05 Th11', title: 'Nhận lương tháng', amount: '+35.000.000 ₫', type: 'income', note: 'Chuyển thẳng 6 hũ' },
                    { day: '10 Th11', title: 'Tiền thuê nhà & điện', amount: '-8.500.000 ₫', type: 'expense', note: 'Đã bảo toàn ngân sách' },
                    { day: '18 Th11', title: 'Hạn chốt sao kê thẻ VCB', amount: '-4.200.000 ₫', type: 'debt', note: 'Nhắc trước 3 ngày' },
                    { day: '25 Th11', title: 'Cổ tức FPT về tài khoản', amount: '+3.000.000 ₫', type: 'income', note: 'Tái đầu tư tự động' }
                  ].map((evt, idx) => (
                    <Box
                      key={idx}
                      sx={{
                        p: 1.8,
                        borderRadius: '12px',
                        bgcolor: evt.type === 'income' ? 'rgba(16, 185, 129, 0.1)' : evt.type === 'debt' ? 'rgba(245, 158, 11, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                        border: `1px solid ${evt.type === 'income' ? 'rgba(16, 185, 129, 0.3)' : evt.type === 'debt' ? 'rgba(245, 158, 11, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`
                      }}
                    >
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                        <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 800 }}>{evt.day}</Typography>
                        <Chip
                          label={evt.type === 'income' ? 'THU NHẬP' : evt.type === 'debt' ? 'THẺ TÍN DỤNG' : 'HÓA ĐƠN'}
                          size="small"
                          sx={{ height: 18, fontSize: 9.5, fontWeight: 850, bgcolor: 'rgba(255,255,255,0.1)', color: '#FFFFFF' }}
                        />
                      </Box>
                      <Typography variant="subtitle2" sx={{ color: '#FFFFFF', fontWeight: 850, fontSize: 13 }}>{evt.title}</Typography>
                      <Typography variant="h6" sx={{ color: evt.type === 'income' ? '#34D399' : '#F87171', fontWeight: 900, mt: 0.3 }}>
                        {evt.amount}
                      </Typography>
                      <Typography variant="caption" sx={{ color: '#94A3B8', fontSize: 11 }}>{evt.note}</Typography>
                    </Box>
                  ))}
                </Box>
              </Box>

              <Box sx={{ p: 2, borderRadius: '12px', bgcolor: 'rgba(6, 182, 212, 0.1)', border: '1px solid rgba(6, 182, 212, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                <Box>
                  <Typography variant="caption" sx={{ color: '#67E8F9', fontWeight: 800 }}>DỰ PHÓNG SỐ DƯ CUỐI THÁNG:</Typography>
                  <Typography variant="h6" sx={{ color: '#FFFFFF', fontWeight: 900 }}>
                    23.250.000 ₫ (Dòng tiền thặng dư an toàn tuyệt đối)
                  </Typography>
                </Box>
                <Chip
                  label="100% OFFLINE ZERO-TOUCH"
                  sx={{ bgcolor: 'rgba(6, 182, 212, 0.25)', color: '#67E8F9', fontWeight: 850 }}
                />
              </Box>
            </SpotlightCard>
          )}

          {/* TAB 4: TRUE SPENDABLE BALANCE SIMULATOR */}
          {activeLabTab === 'burnRate' && (
            <SpotlightCard
              spotlightColor="rgba(245, 158, 11, 0.2)"
              borderColor="rgba(245, 158, 11, 0.3)"
              sx={{
                p: { xs: 2.5, sm: 4 },
                borderRadius: '24px',
                bgcolor: 'rgba(12, 22, 17, 0.95)',
                boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
                maxWidth: 960,
                mx: 'auto'
              }}
            >
              <Typography variant="subtitle2" sx={{ color: '#F59E0B', fontWeight: 800, mb: 1, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                KÉO TRƯỢT ĐỂ XEM SỐ DƯ THỰC ĐƯỢC TIÊU & DỰ BÁO NGÀY CHÁY TÚI:
              </Typography>

              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.1fr 0.9fr' }, gap: 4, alignItems: 'center' }}>
                {/* Sliders column */}
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
                  <Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                      <Typography variant="caption" sx={{ color: '#CBD5E1', fontWeight: 750 }}>Thu nhập thanh khoản (Bank + Ví)</Typography>
                      <Typography variant="caption" sx={{ color: '#34D399', fontWeight: 850 }}>{monthlyIncome.toLocaleString('vi-VN')} ₫</Typography>
                    </Box>
                    <Slider
                      value={monthlyIncome}
                      min={10000000}
                      max={100000000}
                      step={1000000}
                      onChange={(_, v) => setMonthlyIncome(v as number)}
                      sx={{ color: '#34D399' }}
                    />
                  </Box>

                  <Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                      <Typography variant="caption" sx={{ color: '#CBD5E1', fontWeight: 750 }}>Hóa đơn cố định chưa thanh toán (Tiền nhà, điện, nước)</Typography>
                      <Typography variant="caption" sx={{ color: '#EF4444', fontWeight: 850 }}>-{fixedBills.toLocaleString('vi-VN')} ₫</Typography>
                    </Box>
                    <Slider
                      value={fixedBills}
                      min={3000000}
                      max={40000000}
                      step={500000}
                      onChange={(_, v) => setFixedBills(v as number)}
                      sx={{ color: '#EF4444' }}
                    />
                  </Box>

                  <Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                      <Typography variant="caption" sx={{ color: '#CBD5E1', fontWeight: 750 }}>Dư nợ thẻ tín dụng đến hạn thanh toán</Typography>
                      <Typography variant="caption" sx={{ color: '#F59E0B', fontWeight: 850 }}>-{creditDue.toLocaleString('vi-VN')} ₫</Typography>
                    </Box>
                    <Slider
                      value={creditDue}
                      min={0}
                      max={30000000}
                      step={500000}
                      onChange={(_, v) => setCreditDue(v as number)}
                      sx={{ color: '#F59E0B' }}
                    />
                  </Box>

                  <Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                      <Typography variant="caption" sx={{ color: '#CBD5E1', fontWeight: 750 }}>Tốc độ chi tiêu trung bình ngày (Burn Rate)</Typography>
                      <Typography variant="caption" sx={{ color: '#38BDF8', fontWeight: 850 }}>{dailyBurn.toLocaleString('vi-VN')} ₫/ngày</Typography>
                    </Box>
                    <Slider
                      value={dailyBurn}
                      min={100000}
                      max={2000000}
                      step={50000}
                      onChange={(_, v) => setDailyBurn(v as number)}
                      sx={{ color: '#38BDF8' }}
                    />
                  </Box>
                </Box>

                {/* Output indicator cards */}
                <Paper
                  elevation={0}
                  sx={{
                    p: 3,
                    borderRadius: '20px',
                    bgcolor: 'rgba(245, 158, 11, 0.08)',
                    border: '1.5px solid rgba(245, 158, 11, 0.35)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2
                  }}
                >
                  <Box>
                    <Typography variant="caption" sx={{ color: '#F59E0B', fontWeight: 800, letterSpacing: 0.5, textTransform: 'uppercase' }}>
                      SỐ DƯ THỰC ĐƯỢC TIÊU (TRUE BALANCE):
                    </Typography>
                    <Typography variant="h4" sx={{ fontWeight: 950, color: '#FFFFFF', letterSpacing: -0.5, mt: 0.5 }}>
                      {trueSpendable.toLocaleString('vi-VN')} ₫
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                      Đã bảo đảm tiền nợ thẻ & hóa đơn không bị thâm hụt
                    </Typography>
                  </Box>

                  <Box sx={{ pt: 2, borderTop: '1px solid rgba(255,255,255,0.08)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
                    <Box>
                      <Typography variant="caption" sx={{ color: '#34D399', fontWeight: 750 }}>An toàn mỗi ngày:</Typography>
                      <Typography variant="subtitle1" sx={{ fontWeight: 900, color: '#FFFFFF' }}>
                        {dailySafeSpend.toLocaleString('vi-VN')} ₫
                      </Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: burnDays < 15 ? '#EF4444' : '#38BDF8', fontWeight: 750 }}>
                        Duy trì được:
                      </Typography>
                      <Typography variant="subtitle1" sx={{ fontWeight: 900, color: burnDays < 15 ? '#EF4444' : '#38BDF8' }}>
                        {burnDays} Ngày {burnDays < 15 && '⚠️'}
                      </Typography>
                    </Box>
                  </Box>
                </Paper>
              </Box>
            </SpotlightCard>
          )}

          {/* TAB 5: AI COMMAND PARSER INTERACTION */}
          {activeLabTab === 'parser' && (
            <SpotlightCard
              spotlightColor="rgba(56, 189, 248, 0.2)"
              borderColor="rgba(52, 211, 153, 0.3)"
              sx={{
                p: { xs: 2.5, sm: 4 },
                borderRadius: '24px',
                bgcolor: 'rgba(12, 22, 17, 0.95)',
                boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
                maxWidth: 960,
                mx: 'auto'
              }}
            >
              <Typography variant="subtitle2" sx={{ color: '#34D399', fontWeight: 800, mb: 1, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                BẤM VÀO CÂU LỆNH MẪU ĐỂ XEM AI TỰ BÓC TÁCH TỨC THÌ:
              </Typography>

              {/* Preset chips */}
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 3 }}>
                {PRESET_NLP_COMMANDS.map((c, i) => (
                  <Chip
                    key={i}
                    label={c.label}
                    onClick={() => {
                      setActivePresetIndex(i);
                      setCustomCommand(c.text);
                    }}
                    sx={{
                      cursor: 'pointer',
                      fontWeight: 750,
                      fontSize: { xs: 11.5, sm: 13 },
                      py: 2,
                      px: 0.5,
                      borderRadius: '12px',
                      bgcolor: activePresetIndex === i ? `${c.tagColor}25` : 'rgba(255,255,255,0.05)',
                      color: activePresetIndex === i ? '#FFFFFF' : '#CBD5E1',
                      border: `1.5px solid ${activePresetIndex === i ? c.tagColor : 'rgba(255,255,255,0.1)'}`,
                      transition: 'all 0.2s',
                      '&:hover': { bgcolor: `${c.tagColor}30`, borderColor: c.tagColor }
                    }}
                  />
                ))}
              </Box>

              {/* Fake Command Bar Input */}
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.5,
                  p: 1.8,
                  borderRadius: '16px',
                  bgcolor: '#040B08',
                  border: '1.5px solid rgba(52, 211, 153, 0.5)',
                  boxShadow: '0 0 20px rgba(52, 211, 153, 0.15)',
                  mb: 3
                }}
              >
                <Bot size={22} color="#34D399" style={{ flexShrink: 0 }} />
                <Typography sx={{ flex: 1, color: '#FFFFFF', fontWeight: 700, fontSize: { xs: 14, sm: 16 } }}>
                  {customCommand || activePreset.text}
                </Typography>
                <Chip
                  label="Ctrl + K"
                  size="small"
                  sx={{ bgcolor: 'rgba(255,255,255,0.1)', color: '#94A3B8', fontWeight: 700, fontSize: 11 }}
                />
              </Box>

              {/* Result Breakdown Card */}
              <Paper
                elevation={0}
                sx={{
                  p: 3,
                  borderRadius: '16px',
                  bgcolor: 'rgba(255,255,255,0.02)',
                  border: '1px solid rgba(255,255,255,0.08)'
                }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <CheckCircle2 size={18} color={activePreset.tagColor} />
                    <Typography variant="subtitle1" sx={{ fontWeight: 850, color: '#FFFFFF', fontSize: 16 }}>
                      Ý định nhận diện: <span style={{ color: activePreset.tagColor }}>{activePreset.intent}</span>
                    </Typography>
                  </Box>
                  <Chip
                    label="XỬ LÝ 0.05S (LOCAL ENGINE)"
                    size="small"
                    sx={{ bgcolor: `${activePreset.tagColor}20`, color: activePreset.tagColor, fontWeight: 800, fontSize: 11 }}
                  />
                </Box>

                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2, mb: 2.5 }}>
                  <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                    <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 650 }}>Số tiền bóc tách</Typography>
                    <Typography variant="h6" sx={{ color: '#FFFFFF', fontWeight: 900, mt: 0.3 }}>{activePreset.amount}</Typography>
                  </Box>
                  <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                    <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 650 }}>Danh mục phân bổ</Typography>
                    <Typography variant="h6" sx={{ color: '#FFFFFF', fontWeight: 850, mt: 0.3 }}>{activePreset.category}</Typography>
                  </Box>
                  <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                    <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 650 }}>Tài khoản nguồn</Typography>
                    <Typography variant="h6" sx={{ color: '#FFFFFF', fontWeight: 850, mt: 0.3 }}>{activePreset.account}</Typography>
                  </Box>
                </Box>

                <Box sx={{ p: 1.8, borderRadius: 2, bgcolor: `${activePreset.tagColor}15`, border: `1px solid ${activePreset.tagColor}35` }}>
                  <Typography variant="caption" sx={{ color: activePreset.tagColor, fontWeight: 850, display: 'block', mb: 0.5 }}>
                    HÀNH ĐỘNG HỆ THỐNG TỰ ĐỘNG THỰC THI:
                  </Typography>
                  <Typography variant="body2" sx={{ color: '#FFFFFF', fontWeight: 600 }}>
                    {activePreset.impact}
                  </Typography>
                </Box>
              </Paper>
            </SpotlightCard>
          )}
        </Container>
      </Box>

      {/* 3B. APP UI SHOWCASE GALLERY (GIAO DIỆN ỨNG DỤNG THỰC TẾ) */}
      <Box
        id="app-showcase"
        className="reveal-section"
        sx={{
          py: { xs: 7, md: 11 },
          bgcolor: 'rgba(7, 14, 11, 0.95)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          position: 'relative',
          overflow: 'hidden',
          zIndex: 1
        }}
      >
        <Container maxWidth="lg">
          <Box sx={{ textAlign: 'center', mb: 5 }}>
            <Chip
              icon={<LayoutDashboard size={14} color="#A78BFA" />}
              label="GIAO DIỆN ỨNG DỤNG THỰC TẾ (APP EXPERIENCE)"
              sx={{
                bgcolor: 'rgba(124, 58, 237, 0.15)',
                color: '#C4B5FD',
                border: '1px solid rgba(139, 92, 246, 0.35)',
                fontWeight: 850,
                fontSize: 11,
                mb: 1.5
              }}
            />
            <Typography variant="h3" sx={{ fontWeight: 900, letterSpacing: -1, mb: 1.5, fontSize: { xs: '1.75rem', sm: '2.4rem', md: '2.8rem' } }}>
              Chiêm Ngưỡng Từng Khung Màn Hình Của Finora
            </Typography>
            <Typography variant="body1" sx={{ color: '#94A3B8', maxWidth: 720, mx: 'auto', fontSize: { xs: 14, sm: 16 } }}>
              Không sử dụng hình ảnh minh họa giả lập sơ sài. Đây là toàn bộ cấu trúc giao diện thực chiến được thiết kế theo chuẩn Fintech cao cấp nhất.
            </Typography>

            {/* Screen selector buttons */}
            <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1.2, mt: 3.5, flexWrap: 'wrap' }}>
              {DEMO_APP_SCREENS.map(sc => {
                const isSelected = activeAppScreen === sc.id;
                return (
                  <Button
                    key={sc.id}
                    variant={isSelected ? 'contained' : 'outlined'}
                    onClick={() => setActiveAppScreen(sc.id as any)}
                    sx={{
                      borderRadius: '12px',
                      px: { xs: 1.8, sm: 2.5 },
                      py: 0.9,
                      fontWeight: 800,
                      fontSize: { xs: 12, sm: 13 },
                      textTransform: 'none',
                      bgcolor: isSelected ? sc.color : 'rgba(255,255,255,0.03)',
                      color: isSelected ? (sc.id === 'investment' ? '#09261E' : '#FFFFFF') : '#CBD5E1',
                      borderColor: isSelected ? sc.color : 'rgba(255,255,255,0.12)',
                      boxShadow: isSelected ? `0 8px 24px ${sc.color}35` : 'none',
                      '&:hover': {
                        bgcolor: isSelected ? sc.color : 'rgba(255,255,255,0.08)',
                        borderColor: sc.color
                      }
                    }}
                  >
                    {sc.title}
                  </Button>
                );
              })}
            </Box>
          </Box>

          {/* Realistic Browser Window Mockup Frame */}
          <SpotlightCard
            spotlightColor="rgba(139, 92, 246, 0.22)"
            borderColor="rgba(255, 255, 255, 0.12)"
            sx={{
              borderRadius: '24px',
              overflow: 'hidden',
              bgcolor: '#0A120E',
              boxShadow: '0 30px 80px rgba(0, 0, 0, 0.75)'
            }}
          >
            {/* macOS Chrome Header Bar */}
            <Box
              sx={{
                px: 2.5,
                py: 1.4,
                bgcolor: 'rgba(255, 255, 255, 0.04)',
                borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ width: 11, height: 11, borderRadius: '50%', bgcolor: '#EF4444' }} />
                <Box sx={{ width: 11, height: 11, borderRadius: '50%', bgcolor: '#F59E0B' }} />
                <Box sx={{ width: 11, height: 11, borderRadius: '50%', bgcolor: '#10B981' }} />
              </Box>

              <Box
                sx={{
                  px: 2,
                  py: 0.4,
                  borderRadius: 50,
                  bgcolor: 'rgba(0,0,0,0.4)',
                  border: '1px solid rgba(255,255,255,0.06)',
                  color: '#94A3B8',
                  fontSize: 12,
                  fontWeight: 650,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.8
                }}
              >
                <Lock size={12} color="#34D399" />
                <span>finora.app/{activeAppScreen}</span>
              </Box>

              <Chip
                label="LIVE SYSTEM MOCKUP"
                size="small"
                sx={{ bgcolor: 'rgba(52, 211, 153, 0.12)', color: '#34D399', fontWeight: 800, fontSize: 10 }}
              />
            </Box>

            {/* SCREEN 1: CFO DASHBOARD */}
            {activeAppScreen === 'dashboard' && (
              <Box sx={{ p: { xs: 2.5, sm: 4 }, bgcolor: '#060D0A' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 1.5 }}>
                  <Box>
                    <Typography variant="h5" sx={{ fontWeight: 900, color: '#FFFFFF' }}>
                      Tổng Quan Tài Chính Cá Nhân (AI Personal CFO)
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                      Chào buổi sáng, Dương Nguyễn · Đã đồng bộ 4 tài khoản & ví ngân hàng
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Chip label="Đồng bộ tự động" size="small" sx={{ bgcolor: 'rgba(16, 185, 129, 0.15)', color: '#34D399', fontWeight: 800 }} />
                    <Chip label="Chế độ ngoại tuyến: Sẵn sàng" size="small" sx={{ bgcolor: 'rgba(56, 189, 248, 0.15)', color: '#38BDF8', fontWeight: 800 }} />
                  </Box>
                </Box>

                {/* 4 Quick Stat Cards */}
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(4, 1fr)' }, gap: 2, mb: 3.5 }}>
                  <Paper elevation={0} sx={{ p: 2, borderRadius: '14px', bgcolor: 'rgba(124, 58, 237, 0.1)', border: '1px solid rgba(139, 92, 246, 0.35)' }}>
                    <Typography variant="caption" sx={{ color: '#C4B5FD', fontWeight: 800 }}>TỔNG TÀI SẢN (NAV) 🟣</Typography>
                    <Typography variant="h5" sx={{ fontWeight: 950, color: '#FFFFFF', mt: 0.5 }}>542.800.000 ₫</Typography>
                    <Typography variant="caption" sx={{ color: '#A78BFA' }}>+14.8% Tím trần danh mục</Typography>
                  </Paper>
                  <Paper elevation={0} sx={{ p: 2, borderRadius: '14px', bgcolor: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.35)' }}>
                    <Typography variant="caption" sx={{ color: '#6EE7B7', fontWeight: 800 }}>THU NHẬP THÁNG 🟢</Typography>
                    <Typography variant="h5" sx={{ fontWeight: 950, color: '#FFFFFF', mt: 0.5 }}>45.000.000 ₫</Typography>
                    <Typography variant="caption" sx={{ color: '#34D399' }}>Đạt 100% chỉ tiêu</Typography>
                  </Paper>
                  <Paper elevation={0} sx={{ p: 2, borderRadius: '14px', bgcolor: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.35)' }}>
                    <Typography variant="caption" sx={{ color: '#FCA5A5', fontWeight: 800 }}>CHI TIÊU ĐÃ CHI 🔴</Typography>
                    <Typography variant="h5" sx={{ fontWeight: 950, color: '#FFFFFF', mt: 0.5 }}>18.250.000 ₫</Typography>
                    <Typography variant="caption" sx={{ color: '#F87171' }}>Chiếm 40.5% tổng thu</Typography>
                  </Paper>
                  <Paper elevation={0} sx={{ p: 2, borderRadius: '14px', bgcolor: 'rgba(6, 182, 212, 0.1)', border: '1px solid rgba(6, 182, 212, 0.35)' }}>
                    <Typography variant="caption" sx={{ color: '#67E8F9', fontWeight: 800 }}>DÒNG TIỀN THUẦN (NET)</Typography>
                    <Typography variant="h5" sx={{ fontWeight: 950, color: '#FFFFFF', mt: 0.5 }}>+26.750.000 ₫</Typography>
                    <Typography variant="caption" sx={{ color: '#38BDF8' }}>Thặng dư an toàn tuyệt đối</Typography>
                  </Paper>
                </Box>

                {/* Dashboard bottom split */}
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.2fr 0.8fr' }, gap: 2.5 }}>
                  <Paper elevation={0} sx={{ p: 2.5, borderRadius: '16px', bgcolor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.08)' }}>
                    <Typography variant="subtitle2" sx={{ color: '#E2E8F0', fontWeight: 800, mb: 1.5 }}>
                      Biến Động Dòng Tiền 6 Tháng Gần Nhất (Cashflow Growth)
                    </Typography>
                    <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 130, pt: 2, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                      {[
                        { m: 'Th6', inc: 70, exp: 40 },
                        { m: 'Th7', inc: 75, exp: 42 },
                        { m: 'Th8', inc: 85, exp: 45 },
                        { m: 'Th9', inc: 80, exp: 38 },
                        { m: 'Th10', inc: 92, exp: 44 },
                        { m: 'Th11', inc: 100, exp: 40 }
                      ].map((bar, i) => (
                        <Box key={i} sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5, height: '100%', justifyContent: 'flex-end' }}>
                          <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'flex-end', height: '100%' }}>
                            <Box sx={{ width: { xs: 8, sm: 14 }, height: `${bar.inc}%`, bgcolor: '#10B981', borderRadius: '4px 4px 0 0' }} />
                            <Box sx={{ width: { xs: 8, sm: 14 }, height: `${bar.exp}%`, bgcolor: '#EF4444', borderRadius: '4px 4px 0 0' }} />
                          </Box>
                          <Typography variant="caption" sx={{ color: '#94A3B8', fontSize: 10 }}>{bar.m}</Typography>
                        </Box>
                      ))}
                    </Box>
                  </Paper>

                  <Paper elevation={0} sx={{ p: 2.5, borderRadius: '16px', bgcolor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                    <Typography variant="subtitle2" sx={{ color: '#06B6D4', fontWeight: 850, mb: 1 }}>
                      Đồng Hồ Speedometer Sức Khỏe
                    </Typography>
                    <Typography variant="body2" sx={{ color: '#94A3B8', fontSize: 12.5, mb: 1.5 }}>
                      Đo lường 6 chỉ số: Tỷ lệ tiết kiệm, Runway an toàn, Áp lực nợ, Phân bổ 6 hũ và Tốc độ chi tiêu.
                    </Typography>
                    <Chip label="Điểm số: 88/100 (Tài chính Rất Tốt)" sx={{ bgcolor: 'rgba(16, 185, 129, 0.2)', color: '#34D399', fontWeight: 850 }} />
                  </Paper>
                </Box>
              </Box>
            )}

            {/* SCREEN 2: INVESTMENT PORTFOLIO */}
            {activeAppScreen === 'investment' && (
              <Box sx={{ p: { xs: 2.5, sm: 4 }, bgcolor: '#060D0A' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 1.5 }}>
                  <Box>
                    <Typography variant="h5" sx={{ fontWeight: 900, color: '#FFFFFF' }}>
                      Bảng Điều Khiển Danh Mục Đầu Tư Đa Tài Sản (Unified Portfolio)
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#A78BFA' }}>
                      Đồng bộ bảng điện HOSE, HNX, bảng giá Vàng SJC và tiền gửi ngân hàng
                    </Typography>
                  </Box>
                  <Chip label="Sắc thái Tím Trần 🟣" sx={{ bgcolor: 'rgba(124, 58, 237, 0.25)', color: '#C4B5FD', fontWeight: 850 }} />
                </Box>

                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2, mb: 3 }}>
                  <Box sx={{ p: 2, borderRadius: '14px', bgcolor: 'rgba(124, 58, 237, 0.1)', border: '1px solid rgba(139, 92, 246, 0.35)' }}>
                    <Typography variant="caption" sx={{ color: '#C4B5FD', fontWeight: 800 }}>CỔ PHIẾU FPT (HOSE)</Typography>
                    <Typography variant="h6" sx={{ color: '#FFFFFF', fontWeight: 900 }}>210.000.000 ₫</Typography>
                    <Typography variant="caption" sx={{ color: '#A78BFA', fontWeight: 800 }}>+24.4% (+41.25tr lãi thực tế) 🟣</Typography>
                  </Box>
                  <Box sx={{ p: 2, borderRadius: '14px', bgcolor: 'rgba(223, 186, 115, 0.1)', border: '1px solid rgba(223, 186, 115, 0.35)' }}>
                    <Typography variant="caption" sx={{ color: '#FCD34D', fontWeight: 800 }}>VÀNG MIẾNG SJC 9999</Typography>
                    <Typography variant="h6" sx={{ color: '#FFFFFF', fontWeight: 900 }}>256.500.000 ₫</Typography>
                    <Typography variant="caption" sx={{ color: '#FCD34D', fontWeight: 800 }}>+12.5% (+28.5tr lãi tích lũy) 🟡</Typography>
                  </Box>
                  <Box sx={{ p: 2, borderRadius: '14px', bgcolor: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.35)' }}>
                    <Typography variant="caption" sx={{ color: '#6EE7B7', fontWeight: 800 }}>QUỸ MỞ DRAGON CAPITAL</Typography>
                    <Typography variant="h6" sx={{ color: '#FFFFFF', fontWeight: 900 }}>82.000.000 ₫</Typography>
                    <Typography variant="caption" sx={{ color: '#34D399', fontWeight: 800 }}>+16.3% (+11.5tr lãi mở rộng) 🟢</Typography>
                  </Box>
                </Box>

                <Paper elevation={0} sx={{ p: 2.5, borderRadius: '16px', bgcolor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.08)' }}>
                  <Typography variant="subtitle2" sx={{ color: '#E2E8F0', fontWeight: 800, mb: 1 }}>
                    Bóc Tách Tỷ Trọng Danh Mục Đầu Tư (Asset Allocation):
                  </Typography>
                  <Box sx={{ display: 'flex', height: 14, borderRadius: 2, overflow: 'hidden', mb: 1.5 }}>
                    <Box sx={{ width: '45%', bgcolor: '#7C3AED' }} title="Cổ phiếu HOSE (45%)" />
                    <Box sx={{ width: '30%', bgcolor: '#DFBA73' }} title="Vàng SJC (30%)" />
                    <Box sx={{ width: '15%', bgcolor: '#10B981' }} title="Quỹ Mở (15%)" />
                    <Box sx={{ width: '10%', bgcolor: '#38BDF8' }} title="Tiền gửi (10%)" />
                  </Box>
                  <Box sx={{ display: 'flex', gap: 2.5, flexWrap: 'wrap', fontSize: 12, color: '#CBD5E1' }}>
                    <span style={{ color: '#A78BFA' }}>● Cổ phiếu HOSE: 45%</span>
                    <span style={{ color: '#FCD34D' }}>● Vàng SJC: 30%</span>
                    <span style={{ color: '#34D399' }}>● Quỹ Mở: 15%</span>
                    <span style={{ color: '#38BDF8' }}>● Tiền gửi KBNN: 10%</span>
                  </Box>
                </Paper>
              </Box>
            )}

            {/* SCREEN 3: AI ADVISOR & RECOMMENDATIONS */}
            {activeAppScreen === 'advisor' && (
              <Box sx={{ p: { xs: 2.5, sm: 4 }, bgcolor: '#060D0A' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 1.5 }}>
                  <Box>
                    <Typography variant="h5" sx={{ fontWeight: 900, color: '#FFFFFF' }}>
                      Trung Tâm Cố Vấn Khuyến Nghị AI & Tự Động 6 Hũ
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#34D399' }}>
                      Phân tích thông minh 2 chiều qua giao thức Model Context Protocol (WebMCP)
                    </Typography>
                  </Box>
                  <Chip label="Tự Động Cắt Giảm Chi Phí" sx={{ bgcolor: 'rgba(16, 185, 129, 0.2)', color: '#34D399', fontWeight: 850 }} />
                </Box>

                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2.5 }}>
                  <Paper elevation={0} sx={{ p: 2.5, borderRadius: '16px', bgcolor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.08)' }}>
                    <Typography variant="subtitle2" sx={{ color: '#10B981', fontWeight: 850, mb: 1 }}>
                      3 Khuyến Nghị Tiết Kiệm Tức Thì:
                    </Typography>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                      <Box sx={{ p: 1.2, borderRadius: 2, bgcolor: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.25)' }}>
                        <Typography variant="body2" sx={{ fontWeight: 800, color: '#FFFFFF' }}>1. Hủy 3 gói hội viên không dùng</Typography>
                        <Typography variant="caption" sx={{ color: '#34D399' }}>Tiết kiệm ngay: +450.000 ₫/tháng</Typography>
                      </Box>
                      <Box sx={{ p: 1.2, borderRadius: 2, bgcolor: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.25)' }}>
                        <Typography variant="body2" sx={{ fontWeight: 800, color: '#FFFFFF' }}>2. Chuyển dư nợ thẻ sang trả góp 0%</Typography>
                        <Typography variant="caption" sx={{ color: '#38BDF8' }}>Cắt giảm 100% nguy cơ phạt lãi 28%/năm</Typography>
                      </Box>
                      <Box sx={{ p: 1.2, borderRadius: 2, bgcolor: 'rgba(124, 58, 237, 0.08)', border: '1px solid rgba(139, 92, 246, 0.25)' }}>
                        <Typography variant="body2" sx={{ fontWeight: 800, color: '#FFFFFF' }}>3. DCA định kỳ Cổ phiếu FPT/SSI</Typography>
                        <Typography variant="caption" sx={{ color: '#A78BFA' }}>Kỳ vọng tăng trưởng +20.5%/năm</Typography>
                      </Box>
                    </Box>
                  </Paper>

                  <Paper elevation={0} sx={{ p: 2.5, borderRadius: '16px', bgcolor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.08)' }}>
                    <Typography variant="subtitle2" sx={{ color: '#DFBA73', fontWeight: 850, mb: 1 }}>
                      Phân Bổ Tự Động Quy Tắc 6 Hũ:
                    </Typography>
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1 }}>
                      <Box sx={{ p: 1, borderRadius: 1.5, bgcolor: 'rgba(255,255,255,0.03)' }}>
                        <Typography variant="caption" sx={{ color: '#94A3B8' }}>Thiết yếu (55%)</Typography>
                        <Typography variant="subtitle2" sx={{ color: '#FFFFFF', fontWeight: 850 }}>19.250.000 ₫</Typography>
                      </Box>
                      <Box sx={{ p: 1, borderRadius: 1.5, bgcolor: 'rgba(255,255,255,0.03)' }}>
                        <Typography variant="caption" sx={{ color: '#94A3B8' }}>Tự do tài chính (10%)</Typography>
                        <Typography variant="subtitle2" sx={{ color: '#34D399', fontWeight: 850 }}>3.500.000 ₫</Typography>
                      </Box>
                      <Box sx={{ p: 1, borderRadius: 1.5, bgcolor: 'rgba(255,255,255,0.03)' }}>
                        <Typography variant="caption" sx={{ color: '#94A3B8' }}>Tiết kiệm dài hạn (10%)</Typography>
                        <Typography variant="subtitle2" sx={{ color: '#38BDF8', fontWeight: 850 }}>3.500.000 ₫</Typography>
                      </Box>
                      <Box sx={{ p: 1, borderRadius: 1.5, bgcolor: 'rgba(255,255,255,0.03)' }}>
                        <Typography variant="caption" sx={{ color: '#94A3B8' }}>Hưởng thụ (10%)</Typography>
                        <Typography variant="subtitle2" sx={{ color: '#FCD34D', fontWeight: 850 }}>3.500.000 ₫</Typography>
                      </Box>
                    </Box>
                  </Paper>
                </Box>
              </Box>
            )}

            {/* SCREEN 4: ZERO-TOUCH LEDGER & CALENDAR */}
            {activeAppScreen === 'ledger' && (
              <Box sx={{ p: { xs: 2.5, sm: 4 }, bgcolor: '#060D0A' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 1.5 }}>
                  <Box>
                    <Typography variant="h5" sx={{ fontWeight: 900, color: '#FFFFFF' }}>
                      Sổ Cái Zero-Touch, Lịch Dòng Tiền & Quét VietQR OCR
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#06B6D4' }}>
                      Tự động hóa ghi chép từ camera quét mã QR ngân hàng và tin nhắn biến động số dư
                    </Typography>
                  </Box>
                  <Chip label="100% Offline IndexedDB" sx={{ bgcolor: 'rgba(6, 182, 212, 0.2)', color: '#67E8F9', fontWeight: 850 }} />
                </Box>

                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2 }}>
                  <Box sx={{ p: 2, borderRadius: '14px', bgcolor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
                    <Typography variant="caption" sx={{ color: '#34D399', fontWeight: 850 }}>1. NHẬP LIỆU BẰNG GIỌNG NÓI & NLP</Typography>
                    <Typography variant="body2" sx={{ color: '#FFFFFF', fontWeight: 700, mt: 0.5 }}>
                      "Ăn lẩu 960k chia 3 người ví Momo" → Tự động tách sổ nợ 640k & chi tiêu 320k.
                    </Typography>
                  </Box>
                  <Box sx={{ p: 2, borderRadius: '14px', bgcolor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
                    <Typography variant="caption" sx={{ color: '#38BDF8', fontWeight: 850 }}>2. CAMERA QUÉT BIÊN LAI VIETQR</Typography>
                    <Typography variant="body2" sx={{ color: '#FFFFFF', fontWeight: 700, mt: 0.5 }}>
                      Quét mã QR chuyển khoản, hệ thống tự trích xuất người nhận, số tiền và danh mục.
                    </Typography>
                  </Box>
                  <Box sx={{ p: 2, borderRadius: '14px', bgcolor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
                    <Typography variant="caption" sx={{ color: '#FCD34D', fontWeight: 850 }}>3. CÂN BẰNG SỐ DƯ 3 GIÂY</Typography>
                    <Typography variant="body2" sx={{ color: '#FFFFFF', fontWeight: 700, mt: 0.5 }}>
                      Nhập số tiền thực tế trong ví, hệ thống tự động bù trừ vào "Chi tiêu quên ghi".
                    </Typography>
                  </Box>
                </Box>
              </Box>
            )}
          </SpotlightCard>
        </Container>
      </Box>

      {/* 3C. AI INVESTMENT & ADVISORY ENGINE SHOWCASE */}
      <Box
        id="investment-advisory"
        className="reveal-section"
        sx={{
          py: { xs: 8, md: 12 },
          bgcolor: 'rgba(5, 11, 9, 0.96)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          position: 'relative',
          overflow: 'hidden',
          zIndex: 1
        }}
      >
        <Container maxWidth="lg">
          <Box sx={{ textAlign: 'center', mb: 6 }}>
            <Chip
              icon={<Sparkles size={14} color="#10B981" />}
              label="AI INVESTMENT & ADVISORY ENGINE"
              sx={{
                bgcolor: 'rgba(16, 185, 129, 0.12)',
                color: '#34D399',
                fontWeight: 800,
                fontSize: 11,
                border: '1px solid rgba(52, 211, 153, 0.25)',
                mb: 1.5
              }}
            />
            <Typography variant="h3" sx={{ fontWeight: 900, letterSpacing: -1, mb: 1.5, fontSize: { xs: '1.85rem', sm: '2.5rem', md: '2.85rem' } }}>
              Trợ Lý Đánh Giá Đầu Tư & Khuyến Nghị Dòng Tiền
            </Typography>
            <Typography variant="body1" sx={{ color: '#94A3B8', maxWidth: 720, mx: 'auto', fontSize: { xs: 14, sm: 16 } }}>
              Không chỉ đơn thuần ghi chép thu chi — Finora liên tục quét danh mục tài sản, đo lường độ phân bổ rủi ro và phát hiện cơ hội gia tăng dòng tiền ngay tức thì.
            </Typography>
          </Box>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' },
              gap: 2.5
            }}
          >
            {LANDING_ADVISORY_SHOWCASE.map((item) => (
              <Paper
                key={item.id}
                onClick={() => setSelectedLandingAdvisory(item)}
                sx={{
                  p: { xs: 2.5, sm: 3 },
                  borderRadius: '16px',
                  bgcolor: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  borderLeft: `5px solid ${item.badgeColor}`,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 2,
                  cursor: 'pointer',
                  transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
                  '&:hover': {
                    borderColor: item.badgeColor,
                    bgcolor: 'rgba(255, 255, 255, 0.05)',
                    transform: 'translateY(-3px)',
                    boxShadow: `0 12px 30px ${item.badgeColor}20`
                  }
                }}
              >
                <Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Chip
                        label={item.category}
                        size="small"
                        sx={{
                          height: 22,
                          fontSize: 10,
                          fontWeight: 800,
                          letterSpacing: '0.04em',
                          bgcolor: `${item.badgeColor}18`,
                          color: item.badgeColor
                        }}
                      />
                      <Chip
                        label={item.badge}
                        size="small"
                        sx={{
                          height: 22,
                          fontSize: 10.5,
                          fontWeight: 700,
                          bgcolor: 'rgba(255, 255, 255, 0.06)',
                          color: '#E2E8F0'
                        }}
                      />
                    </Box>
                    <Chip
                      label={item.impactMetric}
                      size="small"
                      sx={{
                        height: 24,
                        fontSize: 11,
                        fontWeight: 850,
                        bgcolor: `${item.impactColor}1A`,
                        color: item.impactColor,
                        border: `1px solid ${item.impactColor}4D`
                      }}
                    />
                  </Box>

                  <Typography variant="h6" sx={{ fontWeight: 850, color: '#FFFFFF', fontSize: { xs: 15.5, sm: 17.5 }, lineHeight: 1.35, mb: 1 }}>
                    {item.title}
                  </Typography>

                  <Typography variant="body2" sx={{ color: '#94A3B8', lineHeight: 1.55 }}>
                    {item.summary}
                  </Typography>
                </Box>

                <Box sx={{ pt: 1.5, borderTop: '1px solid rgba(255, 255, 255, 0.08)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 650 }}>
                    Nhấn để xem mô phỏng trước / sau
                  </Typography>
                  <Button
                    size="small"
                    variant="text"
                    endIcon={<ArrowRight size={14} />}
                    sx={{
                      p: 0,
                      fontWeight: 800,
                      fontSize: 12.5,
                      color: item.badgeColor,
                      textTransform: 'none',
                      '&:hover': { bgcolor: 'transparent', textDecoration: 'underline' }
                    }}
                  >
                    {item.actionText}
                  </Button>
                </Box>
              </Paper>
            ))}
          </Box>
        </Container>
      </Box>

      {/* 4. FIVE CORE FEATURE PILLARS (BÓC TÁCH CHI TIẾT 5 TRỤ CỘT TÍNH NĂNG) */}
      <Box
        id="feature-pillars"
        className="reveal-section"
        sx={{
          py: { xs: 7, md: 12 },
          position: 'relative',
          overflow: 'hidden',
          zIndex: 1
        }}
      >
        <Container maxWidth="lg">
          <Box sx={{ textAlign: 'center', mb: 6 }}>
            <Typography variant="overline" sx={{ color: '#A78BFA', fontWeight: 800, letterSpacing: 1.5 }}>
              KIẾN TRÚC TÍNH NĂNG TOÀN DIỆN
            </Typography>
            <Typography variant="h3" sx={{ fontWeight: 900, letterSpacing: -1, mt: 0.5, mb: 1.5, fontSize: { xs: '1.85rem', sm: '2.5rem', md: '3rem' } }}>
              5 Trụ Cột Nâng Tầm Tài Chính Của Bạn
            </Typography>
            <Typography variant="body1" sx={{ color: '#94A3B8', maxWidth: 720, mx: 'auto' }}>
              Finora không phải chỉ là sổ ghi chép đơn thuần. Đây là một hệ điều hành tài chính hoàn chỉnh bảo vệ bạn từ khâu kiểm soát chi tiêu đến tích sản vững bền.
            </Typography>

            {/* 5 Pillar Navigation Buttons */}
            <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1, mt: 4, flexWrap: 'wrap' }}>
              {FEATURE_PILLARS.map((p, idx) => {
                const isSelected = activePillarTab === idx;
                const Icon = p.icon;
                return (
                  <Button
                    key={idx}
                    variant={isSelected ? 'contained' : 'outlined'}
                    onClick={() => setActivePillarTab(idx)}
                    startIcon={<Icon size={16} color={isSelected ? '#09261E' : p.color} />}
                    sx={{
                      borderRadius: '12px',
                      px: { xs: 1.5, sm: 2.5 },
                      py: 1,
                      fontSize: { xs: 12, sm: 13.5 },
                      fontWeight: 800,
                      textTransform: 'none',
                      bgcolor: isSelected ? p.color : 'rgba(255,255,255,0.03)',
                      color: isSelected ? '#09261E' : '#E2E8F0',
                      borderColor: isSelected ? p.color : 'rgba(255,255,255,0.12)',
                      '&:hover': {
                        bgcolor: isSelected ? p.color : 'rgba(255,255,255,0.08)',
                        borderColor: p.color
                      }
                    }}
                  >
                    {p.title}
                  </Button>
                );
              })}
            </Box>
          </Box>

          {/* Active Pillar Showcase Card */}
          <Paper
            elevation={0}
            sx={{
              p: { xs: 3, sm: 5 },
              borderRadius: '28px',
              bgcolor: 'rgba(15, 23, 20, 0.9)',
              border: `1.5px solid ${activePillar.color}40`,
              boxShadow: `0 24px 60px ${activePillar.color}15`,
              backdropFilter: 'blur(20px)'
            }}
          >
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.25fr 0.95fr' }, gap: { xs: 4, md: 6 }, alignItems: 'center' }}>
              {/* Left Column: Details & Bullet Points */}
              <Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
                  <Box sx={{ width: 36, height: 36, borderRadius: '10px', bgcolor: `${activePillar.color}20`, border: `1px solid ${activePillar.color}40`, display: 'grid', placeItems: 'center', color: activePillar.color }}>
                    <activePillar.icon size={20} />
                  </Box>
                  <Chip
                    label={activePillar.badge}
                    size="small"
                    sx={{ bgcolor: `${activePillar.color}18`, color: activePillar.color, fontWeight: 850, fontSize: 11 }}
                  />
                </Box>

                <Typography variant="h4" sx={{ fontWeight: 900, color: '#FFFFFF', mb: 1, letterSpacing: -0.5, fontSize: { xs: '1.5rem', sm: '2rem' } }}>
                  {activePillar.title}
                </Typography>
                <Typography variant="subtitle1" sx={{ color: activePillar.color, fontWeight: 700, mb: 2 }}>
                  {activePillar.subtitle}
                </Typography>
                <Typography variant="body1" sx={{ color: '#CBD5E1', lineHeight: 1.7, mb: 3.5 }}>
                  {activePillar.description}
                </Typography>

                {/* 4 Feature Highlights */}
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                  {activePillar.highlights.map((h, i) => (
                    <Box key={i} sx={{ p: 2, borderRadius: 2.5, bgcolor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                        <CheckCircle size={15} color={activePillar.color} />
                        <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#FFFFFF', fontSize: 13.5 }}>
                          {h.title}
                        </Typography>
                      </Box>
                      <Typography variant="caption" sx={{ color: '#94A3B8', lineHeight: 1.5, display: 'block' }}>
                        {h.desc}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              </Box>

              {/* Right Column: Live Mockup Card */}
              <Paper
                elevation={0}
                sx={{
                  p: 3,
                  borderRadius: '20px',
                  bgcolor: '#060E0B',
                  border: `1.5px solid ${activePillar.color}50`,
                  boxShadow: '0 16px 40px rgba(0,0,0,0.5)'
                }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pb: 2, mb: 2, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                  <Typography variant="caption" sx={{ color: activePillar.color, fontWeight: 850 }}>
                    {activePillar.mockup.tag}
                  </Typography>
                  <Chip label="LIVE ENGINE" size="small" sx={{ bgcolor: 'rgba(255,255,255,0.08)', color: '#CBD5E1', fontSize: 10, fontWeight: 700 }} />
                </Box>

                <Typography variant="body2" sx={{ fontWeight: 750, color: '#FFFFFF', mb: 2.5, p: 1.5, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                  {activePillar.mockup.command}
                </Typography>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {activePillar.mockup.items.map((it, idx) => (
                    <Box key={idx} sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Box>
                        <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block' }}>{it.label}</Typography>
                        <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#FFFFFF' }}>{it.val}</Typography>
                      </Box>
                      <Chip label={it.note} size="small" sx={{ bgcolor: `${activePillar.color}15`, color: activePillar.color, fontWeight: 750, fontSize: 11 }} />
                    </Box>
                  ))}
                </Box>

                <Button
                  fullWidth
                  variant="contained"
                  onClick={() => navigateToAuth('register', navigate)}
                  sx={{
                    mt: 3,
                    bgcolor: activePillar.color,
                    color: '#09261E',
                    fontWeight: 850,
                    textTransform: 'none',
                    borderRadius: 2,
                    py: 1.1,
                    '&:hover': { filter: 'brightness(1.1)' }
                  }}
                >
                  Trải nghiệm tính năng này ngay
                </Button>
              </Paper>
            </Box>
          </Paper>
        </Container>
      </Box>

      {/* 5. FEATURE COMPARISON MATRIX (BẢNG ĐỐI CHIẾU MINH BẠCH) */}
      <Box
        id="comparison"
        className="reveal-section"
        sx={{
          py: { xs: 7, md: 11 },
          bgcolor: 'rgba(10, 17, 14, 0.75)',
          borderTop: '1px solid rgba(255,255,255,0.08)',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          position: 'relative',
          overflow: 'hidden',
          zIndex: 1
        }}
      >
        <Container maxWidth="lg">
          <Box sx={{ textAlign: 'center', mb: 6 }}>
            <Chip
              icon={<FileSpreadsheet size={14} color="#34D399" />}
              label="BẢNG ĐỐI CHIẾU TÍNH NĂNG"
              sx={{ bgcolor: 'rgba(16, 185, 129, 0.12)', color: '#34D399', fontWeight: 800, fontSize: 11, mb: 1.5 }}
            />
            <Typography variant="h3" sx={{ fontWeight: 900, letterSpacing: -1, mb: 1.5, fontSize: { xs: '1.75rem', sm: '2.4rem', md: '2.8rem' } }}>
              Tại Sao Finora Vượt Trội Hơn?
            </Typography>
            <Typography variant="body1" sx={{ color: '#94A3B8', maxWidth: 680, mx: 'auto' }}>
              Đối chiếu trực tiếp giữa Finora với Sổ tay/Excel truyền thống và các app quản lý chi tiêu thông thường trên thị trường.
            </Typography>
          </Box>

          <TableContainer
            component={Paper}
            elevation={0}
            sx={{
              borderRadius: '20px',
              bgcolor: 'rgba(15, 23, 20, 0.85)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              overflowX: 'auto'
            }}
          >
            <Table sx={{ minWidth: 700 }}>
              <TableHead>
                <TableRow sx={{ bgcolor: 'rgba(255, 255, 255, 0.04)' }}>
                  <TableCell sx={{ color: '#FFFFFF', fontWeight: 850, fontSize: 14, py: 2, width: '25%' }}>
                    TIÊU CHÍ SO SÁNH
                  </TableCell>
                  <TableCell sx={{ color: '#34D399', fontWeight: 900, fontSize: 15, py: 2, width: '35%', bgcolor: 'rgba(16, 185, 129, 0.12)' }}>
                    FINORA PERSONAL CFO 👑
                  </TableCell>
                  <TableCell sx={{ color: '#94A3B8', fontWeight: 750, fontSize: 13, py: 2, width: '20%' }}>
                    SỔ TAY / EXCEL
                  </TableCell>
                  <TableCell sx={{ color: '#94A3B8', fontWeight: 750, fontSize: 13, py: 2, width: '20%' }}>
                    APP CHI TIÊU THƯỜNG
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {COMPARISON_ROWS.map((row, idx) => (
                  <TableRow
                    key={idx}
                    sx={{
                      '&:hover': { bgcolor: 'rgba(255,255,255,0.02)' },
                      borderBottom: '1px solid rgba(255,255,255,0.06)'
                    }}
                  >
                    <TableCell sx={{ color: '#F8FAFC', fontWeight: 750, fontSize: 13.5 }}>
                      {row.feature}
                    </TableCell>
                    <TableCell sx={{ color: '#FFFFFF', fontWeight: 700, fontSize: 13.5, bgcolor: 'rgba(16, 185, 129, 0.05)' }}>
                      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                        <CheckCircle2 size={16} color="#34D399" style={{ flexShrink: 0, marginTop: 2 }} />
                        <span>{row.finora}</span>
                      </Box>
                    </TableCell>
                    <TableCell sx={{ color: '#94A3B8', fontSize: 13 }}>
                      {row.excel}
                    </TableCell>
                    <TableCell sx={{ color: '#94A3B8', fontSize: 13 }}>
                      {row.traditional}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Container>
      </Box>

      {/* 6. SOLUTIONS FOR LAZY USERS MATRIX */}
      <Box
        id="quick-solutions"
        className="reveal-section"
        sx={{
          py: { xs: 6, md: 10 },
          bgcolor: 'rgba(10, 17, 14, 0.75)',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          position: 'relative',
          overflow: 'hidden',
          zIndex: 1
        }}
      >
        <Container maxWidth="lg">
          <Box sx={{ textAlign: 'center', mb: 5 }}>
            <Chip
              icon={<Zap size={14} color="#A78BFA" />}
              label="DÀNH CHO BẠN BẬN RỘN & LƯỜI ĐỌC DÀI"
              sx={{
                bgcolor: 'rgba(124, 58, 237, 0.15)',
                color: '#C4B5FD',
                border: '1px solid rgba(124, 58, 237, 0.35)',
                fontWeight: 800,
                fontSize: 11,
                mb: 1.5
              }}
            />
            <Typography variant="h3" sx={{ fontWeight: 850, letterSpacing: -1, mb: 1.5, fontSize: { xs: '1.75rem', sm: '2.4rem' } }}>
              Bạn Cần Gì? — Tích Sản Đã Lo Hết Tự Động
            </Typography>
            <Typography variant="body1" sx={{ color: '#94A3B8', maxWidth: 680, mx: 'auto' }}>
              Không cần học kế toán phức tạp. Chọn đúng nhu cầu và xem cách Finora giải quyết triệt để chỉ trong 1 chạm.
            </Typography>

            <Box sx={{ display: 'flex', justifyContent: 'center', gap: { xs: 0.8, sm: 1.2 }, mt: 3, flexWrap: 'wrap' }}>
              {[
                { id: 'all', label: 'Tất cả 6 giải pháp' },
                { id: 'auto', label: 'Tự động hóa ghi chép' },
                { id: 'invest', label: 'Đầu tư & Sức khỏe tài sản' },
                { id: 'debt', label: 'Thẻ tín dụng & Không rủi ro' }
              ].map(tab => (
                <Button
                  key={tab.id}
                  size="small"
                  variant={activeFilterTab === tab.id ? 'contained' : 'outlined'}
                  onClick={() => setActiveFilterTab(tab.id)}
                  sx={{
                    fontSize: { xs: 11, sm: 12.5 },
                    fontWeight: 750,
                    borderRadius: 50,
                    px: { xs: 1.5, sm: 2 },
                    py: 0.6,
                    bgcolor: activeFilterTab === tab.id ? '#10B981' : 'rgba(255,255,255,0.04)',
                    color: activeFilterTab === tab.id ? '#FFFFFF' : '#CBD5E1',
                    borderColor: activeFilterTab === tab.id ? '#10B981' : 'rgba(255,255,255,0.12)',
                    '&:hover': {
                      bgcolor: activeFilterTab === tab.id ? '#059669' : 'rgba(255,255,255,0.08)'
                    }
                  }}
                >
                  {tab.label}
                </Button>
              ))}
            </Box>
          </Box>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' },
              gap: 2.5
            }}
          >
            {filteredSolutions.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Paper
                  key={idx}
                  elevation={0}
                  sx={{
                    p: 3,
                    borderRadius: 3,
                    bgcolor: 'rgba(15, 23, 20, 0.85)',
                    border: '1px solid rgba(255, 255, 255, 0.09)',
                    backdropFilter: 'blur(16px)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    transition: 'all 0.25s ease',
                    boxShadow: '0 12px 32px rgba(0,0,0,0.4)',
                    '&:hover': {
                      transform: 'translateY(-4px)',
                      borderColor: item.color,
                      boxShadow: `0 16px 40px ${item.color}25`
                    }
                  }}
                >
                  <Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                      <Box sx={{ width: 38, height: 38, borderRadius: 2, bgcolor: `${item.color}1F`, border: `1px solid ${item.color}40`, display: 'grid', placeItems: 'center', color: item.color }}>
                        <Icon size={20} />
                      </Box>
                      <Chip
                        label={item.tag}
                        size="small"
                        sx={{
                          height: 22,
                          fontSize: 10,
                          fontWeight: 850,
                          bgcolor: `${item.color}1A`,
                          color: item.color,
                          border: `1px solid ${item.color}40`
                        }}
                      />
                    </Box>

                    <Box sx={{ mb: 2 }}>
                      <Typography variant="caption" sx={{ color: '#EF4444', fontWeight: 800, fontSize: 11, display: 'block', mb: 0.5 }}>
                        VẤN ĐỀ CỦA BẠN:
                      </Typography>
                      <Typography variant="subtitle2" sx={{ fontWeight: 750, color: '#F1F5F9', fontSize: 14, lineHeight: 1.5 }}>
                        "{item.problem}"
                      </Typography>
                    </Box>
                  </Box>

                  <Box sx={{ pt: 2, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                    <Typography variant="caption" sx={{ color: '#34D399', fontWeight: 800, fontSize: 11, display: 'block', mb: 0.5 }}>
                      FINORA GIẢI QUYẾT:
                    </Typography>
                    <Typography variant="body2" sx={{ color: '#CBD5E1', fontSize: 13, lineHeight: 1.6, fontWeight: 550 }}>
                      {item.solution}
                    </Typography>
                  </Box>
                </Paper>
              );
            })}
          </Box>
        </Container>
      </Box>

      {/* 7. SHOWCASE: 7 FINANCIAL OVERVIEW CARDS */}
      <Box id="overview" className="reveal-section" sx={{ py: { xs: 7, md: 11 }, position: 'relative', overflow: 'hidden', zIndex: 1 }}>
        <Container maxWidth="lg">
          <Box sx={{ textAlign: 'center', mb: 6 }}>
            <Typography variant="overline" sx={{ color: '#A78BFA', fontWeight: 800, letterSpacing: 1.5 }}>
              TRỰC QUAN HÓA TOÀN BỘ DÒNG TIỀN
            </Typography>
            <Typography variant="h3" sx={{ fontWeight: 850, letterSpacing: -1, mt: 0.5, mb: 1.5 }}>
              7 Thẻ Tài Chính Độc Lập — Nhận diện trong 3 Giây
            </Typography>
            <Typography variant="body1" sx={{ color: '#94A3B8', maxWidth: 640, mx: 'auto' }}>
              Mỗi chỉ số đại diện cho một trụ cột tài chính với màu sắc riêng biệt, nổi bật nhất là vị thế Tài sản Tím trần chuẩn thị trường.
            </Typography>
          </Box>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' },
              gap: 2.5
            }}
          >
            {DEMO_CARDS.map((c, i) => (
              <Paper
                key={i}
                elevation={0}
                sx={{
                  p: 2.5,
                  borderRadius: 2.5,
                  bgcolor: c.bg,
                  border: `1.5px solid ${c.border}`,
                  color: '#FFFFFF',
                  transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                  '&:hover': { transform: 'translateY(-4px)', boxShadow: `0 12px 28px ${c.border}` }
                }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                  <Typography variant="caption" sx={{ fontWeight: 800, color: c.color, fontSize: 11.5, textTransform: 'uppercase', letterSpacing: 0.4 }}>
                    {c.title}
                  </Typography>
                  <Chip
                    label={c.badge}
                    size="small"
                    sx={{
                      height: 20,
                      fontSize: 10,
                      fontWeight: 800,
                      bgcolor: 'rgba(255,255,255,0.08)',
                      color: c.color,
                      border: `1px solid ${c.border}`
                    }}
                  />
                </Box>
                <Typography variant="h5" sx={{ fontWeight: 900, color: '#FFFFFF', letterSpacing: -0.5, mb: 0.5 }}>
                  {c.value}
                </Typography>
                <Typography variant="caption" sx={{ color: 'rgba(255, 255, 255, 0.7)', fontWeight: 600, display: 'block' }}>
                  {c.sub}
                </Typography>
              </Paper>
            ))}
          </Box>
        </Container>
      </Box>

      {/* 8. SPEEDOMETER GAUGES: FINANCIAL HEALTH */}
      <Box
        id="gauges"
        className="reveal-section"
        sx={{
          py: { xs: 8, md: 12 },
          bgcolor: 'rgba(10, 17, 14, 0.75)',
          borderTop: '1px solid rgba(255,255,255,0.08)',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          position: 'relative',
          overflow: 'hidden',
          zIndex: 1
        }}
      >
        <Container maxWidth="lg">
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: { xs: 4, md: 6 }, alignItems: 'center' }}>
            <Box sx={{ maxWidth: '100%', minWidth: 0 }}>
              <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, px: 1.5, py: 0.5, borderRadius: 50, bgcolor: 'rgba(6, 182, 212, 0.12)', color: '#06B6D4', mb: 2 }}>
                <Activity size={14} />
                <Typography variant="caption" sx={{ fontWeight: 800 }}>CHUẨN MỰC CHẨN ĐOÁN SỨC KHỎE TÀI CHÍNH</Typography>
              </Box>
              <Typography variant="h3" sx={{ fontWeight: 850, letterSpacing: -1, fontSize: { xs: '1.6rem', sm: '2.2rem', md: '2.5rem' }, mb: 2 }}>
                Speedometer Gauges — Kim Khóa Trục & Sáng Vùng Chỉ Định
              </Typography>
              <Typography variant="body1" sx={{ color: '#94A3B8', lineHeight: 1.8, fontSize: { xs: '0.9rem', sm: '1rem' }, mb: 3 }}>
                Kim chỉ được khóa trục toán học chính xác 100% tại tâm xoay SVG. Đặc biệt: <strong>kim trỏ đến phân vùng nào thì màu phân vùng đó sẽ rực sáng và tỏa vầng hào quang</strong>, các vùng còn lại tự động dịu xuống để tạo độ tương phản vượt trội.
              </Typography>

              <Box sx={{ display: 'grid', gap: 1.5, mb: 4 }}>
                {[
                  { label: 'Kim và trục đồng tâm tuyệt đối (Zero Deviation)', desc: 'Cố định trực tiếp qua SVG rotate(deg, cx, cy), không lệch góc trên mọi trình duyệt' },
                  { label: 'Active Zone Glow (Chiếu sáng phân vùng trỏ đến)', desc: 'Tự động kích hoạt hiệu ứng feGaussianBlur và tăng độ sáng cho vùng kim đang chỉ' },
                  { label: '5 phân vùng trạng thái sắc nét quốc tế', desc: 'Nguy cấp (#EF4444) -> Yếu -> Trung bình -> Khá (#10B981) -> Xuất sắc (#06B6D4)' }
                ].map((item, idx) => (
                  <Box key={idx} sx={{ display: 'flex', gap: 1.5 }}>
                    <CheckCircle2 size={18} color="#06B6D4" style={{ flexShrink: 0, marginTop: 2 }} />
                    <Box>
                      <Typography variant="subtitle2" sx={{ fontWeight: 750, color: '#F1F5F9', fontSize: '0.9rem' }}>
                        {item.label}
                      </Typography>
                      <Typography variant="caption" sx={{ color: '#94A3B8', fontSize: '0.8rem' }}>
                        {item.desc}
                      </Typography>
                    </Box>
                  </Box>
                ))}
              </Box>
            </Box>

            <Paper
              elevation={0}
              sx={{
                p: { xs: 2.5, sm: 4 },
                borderRadius: 4,
                bgcolor: '#091310',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                boxShadow: '0 24px 60px rgba(0,0,0,0.6)',
                maxWidth: '100%',
                overflow: 'hidden'
              }}
            >
              <Typography variant="subtitle1" sx={{ fontWeight: 800, color: '#FFFFFF', mb: 1, textAlign: 'center', fontSize: { xs: '0.95rem', sm: '1.05rem' } }}>
                Chỉ Số Sức Khỏe Toàn Diện (Tích Sản Health)
              </Typography>
              <SemiCircleGauge score={gaugeDemoScore} size={isMobile ? 240 : 310} title="Sức Khỏe Tài Chính" />
            </Paper>
          </Box>
        </Container>
      </Box>

      {/* 9. AI COPILOT SECTION (WEBMCP INTEGRATION) */}
      <Box id="copilot" className="reveal-section" sx={{ py: { xs: 7, md: 12 }, position: 'relative', overflow: 'hidden', zIndex: 1 }}>
        <Container maxWidth="lg">
          <Box sx={{ textAlign: 'center', mb: 8 }}>
            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, px: 1.5, py: 0.5, borderRadius: 50, bgcolor: 'rgba(197, 160, 89, 0.15)', color: GOLD_COLOR_TOKENS.goldLight, mb: 2 }}>
              <Bot size={15} color={GOLD_COLOR_TOKENS.goldMetallic} />
              <Typography variant="caption" sx={{ fontWeight: 800 }}>TRỢ LÝ TÀI CHÍNH WEBMCP CHUẨN MỰC</Typography>
            </Box>
            <Typography variant="h3" sx={{ fontWeight: 850, letterSpacing: -1, mb: 1.5 }}>
              Hỏi đáp Dòng tiền bằng Ngôn ngữ Tự nhiên
            </Typography>
            <Typography variant="body1" sx={{ color: '#94A3B8', maxWidth: 640, mx: 'auto' }}>
              Giao thức Model Context Protocol cho phép AI đọc số dư hiện tại và ghi chép giao dịch ngay lập tức khi bạn trò chuyện.
            </Typography>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 3 }}>
            {[
              {
                prompt: 'Tháng này tôi còn bao nhiêu ngân sách cho Ăn uống ngoài?',
                answer: 'Bạn đã chi 4.250.000 ₫ / 6.000.000 ₫ ngân sách Ăn uống (70.8%). Bạn còn 1.750.000 ₫ cho 12 ngày tới (khoảng 145.000 ₫/ngày).'
              },
              {
                prompt: 'Tạo nhanh giao dịch: Vừa uống cà phê 45k tại Highlands',
                answer: 'Đã tự động tạo giao dịch chi tiêu 45.000 ₫ vào danh mục Ăn uống, trừ vào Ví tiền mặt. Số dư đã cập nhật tức thì!'
              },
              {
                prompt: 'Tốc độ tích lũy của tôi có kịp mua nhà trong 3 năm tới không?',
                answer: 'Với tỷ lệ tiết kiệm 33.3% hiện tại (~15 triệu/tháng), sau 3 năm bạn sẽ tích lũy được ~620 triệu (gồm lãi suất kỳ vọng 6.5%/năm).'
              }
            ].map((ex, idx) => (
              <Box key={idx}>
                <Paper
                  elevation={0}
                  sx={{
                    p: 3,
                    height: '100%',
                    borderRadius: 3,
                    bgcolor: 'rgba(15, 23, 20, 0.85)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2
                  }}
                >
                  <Box sx={{ display: 'flex', gap: 1.5 }}>
                    <Box sx={{ width: 28, height: 28, borderRadius: 50, bgcolor: 'rgba(255,255,255,0.1)', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 800, color: '#A7F3D0' }}>
                      Bạn
                    </Box>
                    <Typography variant="body2" sx={{ fontWeight: 650, color: '#FFFFFF', lineHeight: 1.6 }}>
                      "{ex.prompt}"
                    </Typography>
                  </Box>

                  <Box sx={{ display: 'flex', gap: 1.5, pt: 1.5, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                    <Box sx={{ width: 28, height: 28, borderRadius: 50, bgcolor: 'rgba(197, 160, 89, 0.2)', display: 'grid', placeItems: 'center' }}>
                      <Bot size={15} color={GOLD_COLOR_TOKENS.goldMetallic} />
                    </Box>
                    <Typography variant="caption" sx={{ color: '#CBD5E1', lineHeight: 1.7, fontSize: 13 }}>
                      {ex.answer}
                    </Typography>
                  </Box>
                </Paper>
              </Box>
            ))}
          </Box>
        </Container>
      </Box>

      {/* 10. REAL CUSTOMER REVIEWS & CASE STUDIES */}
      <Box id="reviews" className="reveal-section" sx={{ py: { xs: 7, md: 12 }, position: 'relative', overflow: 'hidden', zIndex: 1 }}>
        <Container maxWidth="lg">
          <Box sx={{ textAlign: 'center', mb: 8 }}>
            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, px: 1.5, py: 0.5, borderRadius: 50, bgcolor: 'rgba(139, 92, 246, 0.15)', color: '#A78BFA', mb: 2 }}>
              <Users size={15} />
              <Typography variant="caption" sx={{ fontWeight: 800 }}>PHỎNG VẤN & TRẢI NGHIỆM THỰC TẾ</Typography>
            </Box>
            <Typography variant="h3" sx={{ fontWeight: 850, letterSpacing: -1, mb: 1.5 }}>
              Khách hàng Nói gì về Finora?
            </Typography>
            <Typography variant="body1" sx={{ color: '#94A3B8', maxWidth: 640, mx: 'auto' }}>
              Chúng tôi đã phỏng vấn trực tiếp các cá nhân và chủ doanh nghiệp nhỏ để tháo gỡ từng nút thắt tài chính gây đau đầu nhất.
            </Typography>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 3 }}>
            {[
              {
                name: 'Hoàng Minh Tuấn',
                role: 'Senior Tech Lead, 32 tuổi (Hà Nội)',
                problem: 'Lương cao nhưng cuối tháng không thấy tiền dư',
                solution: 'Quy tắc 6 Hũ tự động chia tỷ lệ & Speedometer đo tỷ lệ tiết kiệm',
                result: 'Tăng tỷ lệ tiết kiệm từ 12% lên 38%, mua được gói bảo hiểm nhân thọ cho cả gia đình',
                quote: 'Trước đây mỗi lần nhận thưởng quý là tôi tiêu bạt mạng vì không có phân vùng tiền rõ ràng. Finora giúp tôi bóc tách rạch ròi giữa quỹ tiêu xài và quỹ dự phòng khẩn cấp.'
              },
              {
                name: 'Lê Thùy Dương',
                role: 'Chủ Studio Thời Trang & Nhà đầu tư F0 (TP.HCM)',
                problem: 'Đầu tư cổ phiếu, vàng, bất động sản lung tung không biết lãi thật hay lỗ',
                solution: 'Smart Ledger bóc tách vốn chưa thu hồi và danh mục rủi ro cao',
                result: 'Quản lý minh bạch 1.2 tỷ vốn đầu tư, cắt lỗ kịp thời 2 mã cổ phiếu kém thanh khoản',
                quote: 'Tính năng phân tách Vốn chưa thu hồi và Tài sản rủi ro là thứ tôi chưa từng thấy ở app nào khác. Nó giúp tôi nhìn thẳng vào sự thật thay vì tự an ủi bằng số dư ảo!'
              },
              {
                name: 'Nguyễn Văn Đạt',
                role: 'Freelance Designer & Sáng lập Agency (Đà Nẵng)',
                problem: 'Sợ các app bắt nhập thẻ tín dụng rồi âm thầm tự gia hạn trừ tiền',
                solution: 'VIP Gold 30 Ngày 0đ rủi ro, Local-First không cần nhập thẻ',
                result: 'Yên tâm sử dụng toàn bộ tính năng cao cấp suốt 6 tháng nay',
                quote: 'Tôi ghét nhất các app fintech bắt nhập số CVV thẻ tín dụng. Ở Finora, gói VIP Gold 30 ngày hoàn toàn không hỏi thẻ, dữ liệu lưu trên máy cá nhân an toàn 100%.'
              }
            ].map((interview, idx) => (
              <Paper
                key={idx}
                elevation={0}
                sx={{
                  p: 3.5,
                  borderRadius: 3,
                  bgcolor: 'rgba(15, 23, 20, 0.85)',
                  border: '1px solid rgba(255, 255, 255, 0.09)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 2.5,
                  transition: 'all 0.25s ease',
                  '&:hover': {
                    borderColor: 'rgba(139, 92, 246, 0.4)',
                    boxShadow: '0 12px 30px rgba(0, 0, 0, 0.5)',
                    transform: 'translateY(-3px)'
                  }
                }}
              >
                <Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                    <Box sx={{ display: 'flex', gap: 0.5, color: '#FBBF24' }}>
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} size={14} fill="#FBBF24" />
                      ))}
                    </Box>
                    <Quote size={20} color="rgba(255,255,255,0.2)" />
                  </Box>

                  <Typography variant="body2" sx={{ color: '#E2E8F0', fontStyle: 'italic', lineHeight: 1.7, mb: 3 }}>
                    "{interview.quote}"
                  </Typography>

                  <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', mb: 2.5, display: 'grid', gap: 1 }}>
                    <Box sx={{ fontSize: 11.5 }}>
                      <strong style={{ color: '#EF4444' }}>Vấn đề đã tháo gỡ:</strong>{' '}
                      <span style={{ color: '#CBD5E1' }}>{interview.problem}</span>
                    </Box>
                    <Box sx={{ fontSize: 11.5 }}>
                      <strong style={{ color: '#10B981' }}>Kết quả đạt được:</strong>{' '}
                      <span style={{ color: '#CBD5E1' }}>{interview.result}</span>
                    </Box>
                  </Box>
                </Box>

                <Box sx={{ pt: 2, borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#FFFFFF' }}>
                    {interview.name}
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                    {interview.role}
                  </Typography>
                </Box>
              </Paper>
            ))}
          </Box>
        </Container>
      </Box>

      {/* 11. DEDICATED APP DOWNLOAD SHOWCASE */}
      <Box
        id="app-download"
        className="reveal-section"
        sx={{
          py: { xs: 6, md: 10 },
          position: 'relative',
          overflow: 'hidden',
          background: 'linear-gradient(180deg, rgba(3, 7, 6, 0.98) 0%, rgba(6, 26, 18, 0.75) 50%, rgba(3, 7, 6, 0.98) 100%)',
          borderTop: '1px solid rgba(16, 185, 129, 0.15)',
          borderBottom: '1px solid rgba(16, 185, 129, 0.15)'
        }}
      >
        <Box
          sx={{
            position: 'absolute',
            top: '20%',
            left: '50%',
            transform: 'translateX(-50%)',
            width: { xs: '90%', md: 650 },
            height: { xs: 250, md: 450 },
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(16, 185, 129, 0.1) 0%, rgba(0,0,0,0) 70%)',
            filter: 'blur(40px)',
            pointerEvents: 'none'
          }}
        />

        <Container maxWidth="lg" sx={{ position: 'relative', zIndex: 1, px: { xs: 2, sm: 3 } }}>
          <Box sx={{ textAlign: 'center', mb: { xs: 3.5, md: 6 } }}>
            <Box sx={{ display: 'flex', justifyContent: 'center', mb: 1.5 }}>
              <Chip
                icon={<Smartphone size={15} color="#34D399" />}
                label="ỨNG DỤNG DI ĐỘNG FINORA · v1.0.1"
                sx={{
                  bgcolor: 'rgba(16, 185, 129, 0.12)',
                  color: '#34D399',
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                  fontWeight: 750,
                  fontSize: { xs: '11px', sm: '12px' },
                  letterSpacing: 0.5,
                  px: 1,
                  py: 1.8,
                  borderRadius: '999px'
                }}
              />
            </Box>

            <Typography
              variant="h2"
              sx={{
                fontSize: { xs: '1.65rem', sm: '2.4rem', md: '3rem' },
                fontWeight: 900,
                lineHeight: 1.2,
                color: '#FFFFFF',
                mb: 1.5,
                letterSpacing: '-0.02em'
              }}
            >
              Tải Finora Về{' '}
              <Box
                component="span"
                sx={{
                  background: 'linear-gradient(135deg, #34D399 0%, #10B981 50%, #F59E0B 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent'
                }}
              >
                Điện Thoại
              </Box>
            </Typography>

            <Typography
              variant="body1"
              sx={{
                color: '#94A3B8',
                maxWidth: 600,
                mx: 'auto',
                fontSize: { xs: '0.88rem', sm: '1rem' },
                lineHeight: 1.5,
                mb: 2.5
              }}
            >
              Ghi chép nhanh không độ trễ, lưu trữ bảo mật 100% trên thiết bị. Hoạt động trơn tru kể cả khi không có mạng.
            </Typography>
          </Box>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', lg: '1.35fr 0.95fr' },
              gap: { xs: 3, md: 4 },
              alignItems: 'stretch'
            }}
          >
            {/* Primary Action Card */}
            <Paper
              elevation={0}
              sx={{
                p: { xs: 2.5, sm: 3.5, md: 4 },
                borderRadius: { xs: '20px', md: '24px' },
                background: 'rgba(12, 20, 16, 0.9)',
                border: '1px solid rgba(16, 185, 129, 0.25)',
                backdropFilter: 'blur(20px)',
                boxShadow: '0 16px 40px rgba(0, 0, 0, 0.5)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                maxWidth: '100%',
                overflow: 'hidden'
              }}
            >
              <Box>
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: { xs: 1.8, sm: 2.5 },
                    pb: 2.5,
                    mb: 2.5,
                    borderBottom: '1px solid rgba(255, 255, 255, 0.08)'
                  }}
                >
                  <Box
                    component="img"
                    src="/logo.png"
                    alt="Finora Logo"
                    sx={{
                      width: { xs: 54, sm: 64 },
                      height: { xs: 54, sm: 64 },
                      borderRadius: '16px',
                      p: 0.8,
                      background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.25) 0%, rgba(6, 78, 59, 0.4) 100%)',
                      border: '1.5px solid rgba(52, 211, 153, 0.4)',
                      boxShadow: '0 6px 18px rgba(5, 150, 105, 0.35)',
                      objectFit: 'contain',
                      flexShrink: 0
                    }}
                  />
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 0.4 }}>
                      <Typography variant="h5" sx={{ fontWeight: 900, color: '#FFFFFF', fontSize: { xs: '1.25rem', sm: '1.45rem' } }}>
                        Finora - Tích Sản
                      </Typography>
                      <Chip
                        size="small"
                        label="v1.0.1 Mới Nhất"
                        sx={{
                          bgcolor: 'rgba(52, 211, 153, 0.15)',
                          color: '#34D399',
                          fontWeight: 750,
                          fontSize: '0.72rem',
                          height: 22,
                          border: '1px solid rgba(52, 211, 153, 0.3)'
                        }}
                      />
                    </Box>
                    <Typography variant="caption" sx={{ color: '#94A3B8', display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', fontSize: { xs: '0.78rem', sm: '0.85rem' } }}>
                      <span>Dung lượng: <strong style={{ color: '#34D399' }}>{apkSizeMb}</strong></span>
                      <span>•</span>
                      <span>Hỗ trợ: <strong>Android 7.0+ & iOS 15+</strong></span>
                      <span>•</span>
                      <span style={{ color: '#F59E0B', fontWeight: 700 }}>Miễn phí 100%</span>
                    </Typography>
                  </Box>
                </Box>

                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                    gap: 1.75,
                    mb: 2.5
                  }}
                >
                  <Button
                    component="a"
                    href="/downloads/finora-latest.apk"
                    download="Finora-TichSan.apk"
                    variant="outlined"
                    startIcon={<AndroidSvgIcon size={22} color="#34D399" />}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      textAlign: 'left',
                      py: 1.5,
                      px: 2,
                      borderRadius: '12px',
                      borderColor: 'rgba(52, 211, 153, 0.35)',
                      bgcolor: 'rgba(16, 185, 129, 0.08)',
                      color: '#FFFFFF',
                      textTransform: 'none',
                      transition: 'all 0.2s ease',
                      '&:hover': {
                        borderColor: '#34D399',
                        bgcolor: 'rgba(16, 185, 129, 0.16)',
                        transform: 'translateY(-1px)'
                      }
                    }}
                  >
                    <Box sx={{ minWidth: 0, flex: 1, pr: 1 }}>
                      <Typography sx={{ fontWeight: 800, fontSize: '0.95rem', lineHeight: 1.25, color: '#FFFFFF' }}>
                        Tải cho Android
                      </Typography>
                      <Typography sx={{ fontSize: '0.78rem', color: '#94A3B8', mt: 0.2 }}>
                        Bản APK • <strong style={{ color: '#34D399' }}>{apkSizeMb}</strong>
                      </Typography>
                    </Box>
                    <DownloadCloud size={20} color="#34D399" style={{ flexShrink: 0 }} />
                  </Button>

                  <Button
                    variant="outlined"
                    onClick={() => {
                      setGuideModalPlatform('ios');
                      setInstallGuideOpen(true);
                    }}
                    startIcon={<AppleSvgIcon size={22} color="#E2E8F0" />}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      textAlign: 'left',
                      py: 1.5,
                      px: 2,
                      borderRadius: '12px',
                      borderColor: 'rgba(255, 255, 255, 0.2)',
                      bgcolor: 'rgba(255, 255, 255, 0.05)',
                      color: '#FFFFFF',
                      textTransform: 'none',
                      transition: 'all 0.2s ease',
                      '&:hover': {
                        borderColor: '#FFFFFF',
                        bgcolor: 'rgba(255, 255, 255, 0.1)',
                        transform: 'translateY(-1px)'
                      }
                    }}
                  >
                    <Box sx={{ minWidth: 0, flex: 1, pr: 1 }}>
                      <Typography sx={{ fontWeight: 800, fontSize: '0.95rem', lineHeight: 1.25, color: '#FFFFFF' }}>
                        Cài đặt cho iOS
                      </Typography>
                      <Typography sx={{ fontSize: '0.78rem', color: '#94A3B8', mt: 0.2 }}>
                        PWA Safari • <strong style={{ color: '#38BDF8' }}>0 MB (Web)</strong>
                      </Typography>
                    </Box>
                    <ExternalLink size={18} color="#94A3B8" style={{ flexShrink: 0 }} />
                  </Button>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.8, px: 0.5, mb: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <CheckCircle2 size={14} color="#10B981" />
                    <Typography variant="caption" sx={{ color: '#CBD5E1', fontSize: '0.78rem' }}>
                      File APK chính thức {apkSizeMb}, ký số sạch, không quảng cáo hay mã theo dõi.
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <CheckCircle2 size={14} color="#10B981" />
                    <Typography variant="caption" sx={{ color: '#CBD5E1', fontSize: '0.78rem' }}>
                      Khởi chạy ngoại tuyến 100% với SQLite/IndexedDB an toàn trên điện thoại.
                    </Typography>
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mb: 2, px: 0.5 }}>
                  <Button
                    variant="text"
                    size="small"
                    onClick={() => {
                      setGuideModalPlatform('android');
                      setInstallGuideOpen(true);
                    }}
                    startIcon={<HelpCircle size={14} color="#34D399" />}
                    endIcon={<ArrowRight size={13} />}
                    sx={{
                      color: '#34D399',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      textTransform: 'none',
                      p: 0,
                      '&:hover': { bgcolor: 'transparent', textDecoration: 'underline' }
                    }}
                  >
                    Hướng dẫn cài đặt file APK trên Android (30s)
                  </Button>
                  <Button
                    variant="text"
                    size="small"
                    onClick={() => {
                      setGuideModalPlatform('ios');
                      setInstallGuideOpen(true);
                    }}
                    startIcon={<HelpCircle size={14} color="#38BDF8" />}
                    endIcon={<ArrowRight size={13} />}
                    sx={{
                      color: '#38BDF8',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      textTransform: 'none',
                      p: 0,
                      '&:hover': { bgcolor: 'transparent', textDecoration: 'underline' }
                    }}
                  >
                    Hướng dẫn ghim ra MH chính iPhone (iOS)
                  </Button>
                </Box>

                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: '1fr 1fr' }, gap: 1.5, pt: 2, borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
                  {[
                    { icon: Zap, label: 'Khởi động 0.2s', desc: 'Mở app ghi chép ngay', color: '#F59E0B' },
                    { icon: ShieldCheck, label: 'Bảo mật Offline', desc: 'Dữ liệu lưu trên máy', color: '#10B981' },
                    { icon: Activity, label: 'Đồng Hồ GSAP', desc: 'Đo 6 chỉ số dòng tiền', color: '#38BDF8' },
                    { icon: EyeOff, label: 'Zero-Telemetry', desc: '100% không quảng cáo', color: '#A78BFA' }
                  ].map((feat, idx) => {
                    const FeatIcon = feat.icon;
                    return (
                      <Box
                        key={idx}
                        sx={{
                          p: 1.25,
                          borderRadius: '12px',
                          bgcolor: 'rgba(255, 255, 255, 0.02)',
                          border: '1px solid rgba(255, 255, 255, 0.05)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 1
                        }}
                      >
                        <Box
                          sx={{
                            width: 28,
                            height: 28,
                            borderRadius: '6px',
                            bgcolor: `${feat.color}15`,
                            color: feat.color,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}
                        >
                          <FeatIcon size={15} />
                        </Box>
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Typography variant="subtitle2" sx={{ fontWeight: 750, color: '#FFFFFF', fontSize: '0.78rem', lineHeight: 1.2 }}>
                            {feat.label}
                          </Typography>
                          <Typography variant="caption" sx={{ color: '#94A3B8', fontSize: '0.68rem', display: 'block', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                            {feat.desc}
                          </Typography>
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
              </Box>
            </Paper>

            {/* Right Card: QR Code */}
            <Paper
              elevation={0}
              sx={{
                p: 3.5,
                borderRadius: '24px',
                background: 'rgba(12, 20, 16, 0.75)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                backdropFilter: 'blur(20px)',
                display: { xs: 'none', lg: 'flex' },
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                justifyContent: 'center'
              }}
            >
              <Box
                sx={{
                  p: 2,
                  borderRadius: '16px',
                  bgcolor: '#FFFFFF',
                  boxShadow: '0 10px 30px rgba(0, 0, 0, 0.4)',
                  mb: 2.5,
                  position: 'relative'
                }}
              >
                <Box
                  component="img"
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
                    typeof window !== 'undefined'
                      ? window.location.origin + '/downloads/finora-latest.apk'
                      : 'https://finora.app/downloads/finora-latest.apk'
                  )}&color=064e3b&margin=4`}
                  alt="QR Code Tải Finora APK"
                  onError={(e: any) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  sx={{
                    width: 160,
                    height: 160,
                    display: 'block'
                  }}
                />
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.8 }}>
                <QrCode size={18} color="#34D399" />
                <Typography variant="h6" sx={{ fontWeight: 800, color: '#FFFFFF', fontSize: '1rem' }}>
                  Quét Mã Tải Trên Điện Thoại
                </Typography>
              </Box>

              <Typography variant="body2" sx={{ color: '#94A3B8', mb: 2.5, maxWidth: 260, fontSize: '0.82rem', lineHeight: 1.4 }}>
                Dùng camera điện thoại Android để quét mã QR và tải nhanh file APK về máy.
              </Typography>

              <Box sx={{ width: '100%', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 1 }}>
                {[
                  { step: '1', title: 'Quét mã QR', desc: 'Mở camera điện thoại quét mã' },
                  { step: '2', title: `Tải file APK (${apkSizeMb})`, desc: 'Chọn "Vẫn tải xuống"' },
                  { step: '3', title: 'Cài đặt và sử dụng', desc: 'Mở app và bắt đầu quản lý' }
                ].map((s, idx) => (
                  <Box
                    key={idx}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.2,
                      p: 0.8,
                      px: 1.5,
                      borderRadius: '10px',
                      bgcolor: 'rgba(255, 255, 255, 0.03)',
                      border: '1px solid rgba(255, 255, 255, 0.05)'
                    }}
                  >
                    <Box
                      sx={{
                        width: 20,
                        height: 20,
                        borderRadius: '50%',
                        bgcolor: 'rgba(16, 185, 129, 0.2)',
                        color: '#34D399',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.72rem',
                        fontWeight: 800,
                        flexShrink: 0
                      }}
                    >
                      {s.step}
                    </Box>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography variant="subtitle2" sx={{ color: '#FFFFFF', fontWeight: 700, fontSize: '0.78rem', lineHeight: 1.2 }}>
                        {s.title}
                      </Typography>
                      <Typography variant="caption" noWrap sx={{ color: '#94A3B8', fontSize: '0.7rem', display: 'block' }}>
                        {s.desc}
                      </Typography>
                    </Box>
                  </Box>
                ))}
              </Box>
            </Paper>
          </Box>
        </Container>
      </Box>

      {/* 12. PRICING & 30-DAY TRIAL SECTION */}
      <Box
        id="pricing"
        className="reveal-section"
        sx={{
          py: { xs: 8, md: 12 },
          bgcolor: 'rgba(10, 17, 14, 0.75)',
          borderTop: '1px solid rgba(255,255,255,0.08)',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          position: 'relative',
          overflow: 'hidden',
          zIndex: 1
        }}
      >
        <Container maxWidth="lg">
          <Box sx={{ textAlign: 'center', mb: 8 }}>
            <Typography variant="overline" sx={{ color: GOLD_COLOR_TOKENS.goldLight, fontWeight: 800, letterSpacing: 1.5 }}>
              GÓI CƯỚC MINH BẠCH & CÔNG BẰNG
            </Typography>
            <Typography variant="h3" sx={{ fontWeight: 850, letterSpacing: -1, mb: 1.5 }}>
              Khởi đầu Miễn phí, Nâng tầm với VIP Gold
            </Typography>
            <Typography variant="body1" sx={{ color: '#94A3B8', maxWidth: 640, mx: 'auto' }}>
              Mọi tài khoản đăng ký mới đều được tặng trọn vẹn 30 ngày trải nghiệm gói VIP Gold cao cấp nhất.
            </Typography>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 3.5, alignItems: 'stretch' }}>
            {/* Free Plan */}
            <Box>
              <Paper
                elevation={0}
                sx={{
                  p: { xs: 2.5, sm: 4 },
                  height: '100%',
                  borderRadius: 3,
                  bgcolor: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  display: 'flex',
                  flexDirection: 'column'
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
                  <TierBadgeIcon tier="free" size={34} iconSize={18} showTooltip={false} />
                  <Typography variant="h6" sx={{ fontWeight: 800 }}>
                    Starter Miễn Phí
                  </Typography>
                </Box>
                <Typography variant="caption" sx={{ color: '#94A3B8', mb: 2.5 }}>
                  Cho nhu cầu ghi chép thu chi cá nhân cơ bản
                </Typography>
                <Typography variant="h4" sx={{ fontWeight: 900, mb: 3 }}>
                  0 ₫ <span style={{ fontSize: 13, fontWeight: 500, color: '#94A3B8' }}>/vĩnh viễn</span>
                </Typography>

                <Box sx={{ display: 'grid', gap: 1.5, mb: 4, flex: 1 }}>
                  {['Quản lý 2 tài khoản/ví', '3 ngân sách chi tiêu', '1 mục tiêu tài chính', 'Ghi chép giao dịch thủ công', 'Lưu trữ cục bộ trên máy'].map((f, i) => (
                    <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 1.2, fontSize: 13, color: '#CBD5E1' }}>
                      <Check size={16} color="#34D399" />
                      <span>{f}</span>
                    </Box>
                  ))}
                </Box>

                <Button
                  fullWidth
                  variant="outlined"
                  onClick={() => navigateToAuth('register', navigate)}
                  sx={{ borderColor: 'rgba(255,255,255,0.3)', color: '#FFFFFF', fontWeight: 700 }}
                >
                  Tạo tài khoản Free
                </Button>
              </Paper>
            </Box>

            {/* 30-Day VIP Gold Trial (Featured) */}
            <Box>
              <Paper
                elevation={0}
                sx={{
                  p: { xs: 2.5, sm: 4 },
                  height: '100%',
                  borderRadius: 3,
                  bgcolor: 'rgba(197, 160, 89, 0.12)',
                  border: `2px solid ${GOLD_COLOR_TOKENS.goldBorder}`,
                  display: 'flex',
                  flexDirection: 'column',
                  position: 'relative',
                  boxShadow: '0 16px 40px rgba(197, 160, 89, 0.15)'
                }}
              >
                <Chip
                  icon={<Sparkles size={13} color="#FFFFFF" />}
                  label="KHUYẾN NGHỊ TRẢI NGHIỆM"
                  sx={{
                    position: 'absolute',
                    top: -14,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    bgcolor: GOLD_COLOR_TOKENS.goldMetallic,
                    color: '#09261E',
                    fontWeight: 850,
                    fontSize: 10.5
                  }}
                />

                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
                  <TierBadgeIcon tier="gold" isTrial={true} size={34} iconSize={18} showTooltip={false} />
                  <Typography variant="h6" sx={{ fontWeight: 900, color: GOLD_COLOR_TOKENS.goldLight }}>
                    VIP Gold 30 Ngày
                  </Typography>
                </Box>
                <Typography variant="caption" sx={{ color: '#E2E8F0', mb: 2.5 }}>
                  Tự động cấp toàn quyền ngay khi đăng ký
                </Typography>
                <Typography variant="h4" sx={{ fontWeight: 900, color: '#FFFFFF', mb: 3 }}>
                  0 ₫ <span style={{ fontSize: 13, fontWeight: 500, color: GOLD_COLOR_TOKENS.goldLight }}>/30 ngày dùng thử</span>
                </Typography>

                <Box sx={{ display: 'grid', gap: 1.5, mb: 4, flex: 1 }}>
                  {[
                    'Toàn bộ đặc quyền gói Gold VIP cao cấp',
                    'Định giá danh mục đầu tư VN (HOSE, Vàng, Tiết kiệm)',
                    'Trợ lý WebMCP AI Assistant tương tác 2 chiều',
                    'Không cần thẻ tín dụng, không tự trừ tiền',
                    'Hết 30 ngày về Free an toàn, giữ nguyên dữ liệu'
                  ].map((f, i) => (
                    <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 1.2, fontSize: 13, color: '#FFFFFF', fontWeight: 600 }}>
                      <CheckCircle2 size={16} color={GOLD_COLOR_TOKENS.goldLight} />
                      <span>{f}</span>
                    </Box>
                  ))}
                </Box>

                <Button
                  fullWidth
                  variant="contained"
                  onClick={() => navigateToAuth('register', navigate)}
                  sx={{
                    bgcolor: GOLD_COLOR_TOKENS.goldMetallic,
                    color: '#09261E',
                    fontWeight: 850,
                    py: 1.2,
                    '&:hover': { bgcolor: GOLD_COLOR_TOKENS.goldLight }
                  }}
                >
                  Đăng ký Nhận 30 Ngày VIP Gold
                </Button>
              </Paper>
            </Box>

            {/* Gold Annual Plan */}
            <Box>
              <Paper
                elevation={0}
                sx={{
                  p: { xs: 2.5, sm: 4 },
                  height: '100%',
                  borderRadius: 3,
                  bgcolor: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  display: 'flex',
                  flexDirection: 'column'
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
                  <TierBadgeIcon tier="gold" size={34} iconSize={18} showTooltip={false} />
                  <Typography variant="h6" sx={{ fontWeight: 800 }}>
                    Tích Sản VIP Gold (Năm)
                  </Typography>
                </Box>
                <Typography variant="caption" sx={{ color: '#94A3B8', mb: 2.5 }}>
                  Dành cho nhà đầu tư cá nhân & gia đình
                </Typography>
                <Typography variant="h4" sx={{ fontWeight: 900, mb: 3 }}>
                  999.000 ₫ <span style={{ fontSize: 13, fontWeight: 500, color: '#94A3B8' }}>/năm (83k/tháng)</span>
                </Typography>

                <Box sx={{ display: 'grid', gap: 1.5, mb: 4, flex: 1 }}>
                  {[
                    'Không giới hạn tài khoản & danh mục',
                    'Theo dõi vốn đầu tư chưa thu hồi & rủi ro',
                    'Speedometer Gauges phân tích chuyên sâu',
                    'Xuất báo cáo tài chính PDF & Excel/CSV',
                    'Hỗ trợ ưu tiên 24/7 từ chuyên viên Tích Sản'
                  ].map((f, i) => (
                    <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 1.2, fontSize: 13, color: '#CBD5E1' }}>
                      <Check size={16} color="#34D399" />
                      <span>{f}</span>
                    </Box>
                  ))}
                </Box>

                <Button
                  fullWidth
                  variant="outlined"
                  onClick={() => navigateToApp('/pricing', navigate)}
                  sx={{ borderColor: 'rgba(255,255,255,0.3)', color: '#FFFFFF', fontWeight: 700 }}
                >
                  Xem chi tiết bảng giá
                </Button>
              </Paper>
            </Box>
          </Box>
        </Container>
      </Box>

      {/* 13. SECURITY & ZERO-ACCESS GUARANTEE */}
      <Box id="security" className="reveal-section" sx={{ py: { xs: 6, md: 10 }, position: 'relative', overflow: 'hidden', zIndex: 1 }}>
        <Container maxWidth="md" sx={{ textAlign: 'center', px: { xs: 2, sm: 3 } }}>
          <Box sx={{ width: 56, height: 56, borderRadius: 3, bgcolor: 'rgba(16, 185, 129, 0.15)', display: 'grid', placeItems: 'center', mx: 'auto', mb: 2.5 }}>
            <Lock size={28} color="#34D399" />
          </Box>
          <Typography variant="h4" sx={{ fontWeight: 850, fontSize: { xs: '1.4rem', sm: '1.8rem', md: '2.1rem' }, mb: 2 }}>
            Triết lý Bảo mật Local-First & Zero-Knowledge
          </Typography>
          <Typography variant="body1" sx={{ color: '#94A3B8', lineHeight: 1.8, fontSize: { xs: '0.88rem', sm: '1rem' }, mb: 4 }}>
            Finora không bao giờ lưu trữ mật khẩu ngân hàng, mã OTP hay thông tin thẻ tín dụng của bạn. Toàn bộ sổ ghi chép, tài sản và danh mục được lưu trữ trực tiếp trên thiết bị của bạn với chuẩn mã hóa cao nhất. Ngay cả đội ngũ quản trị viên Finora cũng không thể truy cập vào sổ sách của bạn.
          </Typography>
        </Container>
      </Box>

      {/* 14. FAQ ACCORDION */}
      <Box className="reveal-section" sx={{ py: { xs: 6, md: 10 }, bgcolor: 'rgba(10, 17, 14, 0.75)', borderTop: '1px solid rgba(255,255,255,0.08)', position: 'relative', overflow: 'hidden', zIndex: 1 }}>
        <Container maxWidth="md" sx={{ px: { xs: 2, sm: 3 } }}>
          <Typography variant="h4" sx={{ fontWeight: 850, textAlign: 'center', mb: 6 }}>
            Câu hỏi Thường gặp
          </Typography>

          <Box sx={{ display: 'grid', gap: 2 }}>
            {[
              {
                q: 'Gói dùng thử VIP Gold 30 ngày có yêu cầu thẻ tín dụng không?',
                a: 'Tuyệt đối không! Finora không yêu cầu bạn nhập bất kỳ thông tin thanh toán nào. Khi bạn đăng ký tài khoản, hệ thống sẽ tự động kích hoạt 30 ngày trải nghiệm gói VIP Gold.'
              },
              {
                q: 'Hết 30 ngày dùng thử thì tài khoản của tôi sẽ như thế nào?',
                a: 'Sau 30 ngày, tài khoản sẽ tự động chuyển về gói Miễn Phí (Free). Toàn bộ dữ liệu bạn đã ghi chép, tài khoản, danh mục và lịch sử sẽ được bảo toàn nguyên vẹn 100%. Không có bất kỳ khoản phí ngầm nào phát sinh.'
              },
              {
                q: 'Finora có chức năng nạp tiền hay giữ tiền của người dùng không?',
                a: 'Không. Finora là công cụ quản lý tài sản và dòng tiền cá nhân, không phải là ví điện tử hay ngân hàng trung gian. Chúng tôi không bao giờ yêu cầu bạn nạp tiền vào hệ thống.'
              },
              {
                q: 'Làm thế nào để xuất dữ liệu khi tôi muốn sao lưu?',
                a: 'Bạn có thể xuất toàn bộ dữ liệu ra định dạng JSON, CSV hoặc Excel bất cứ lúc nào trong mục Cài đặt hệ thống chỉ với một cú nhấp chuột.'
              }
            ].map((item, idx) => (
              <Accordion
                key={idx}
                elevation={0}
                sx={{
                  bgcolor: '#0E1715',
                  color: '#FFFFFF',
                  borderRadius: '10px !important',
                  border: '1px solid rgba(255,255,255,0.08)',
                  '&:before': { display: 'none' }
                }}
              >
                <AccordionSummary expandIcon={<ChevronDown color="#FFFFFF" size={18} />}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 750 }}>
                    {item.q}
                  </Typography>
                </AccordionSummary>
                <AccordionDetails sx={{ pt: 0, pb: 2.5 }}>
                  <Typography variant="body2" sx={{ color: '#CBD5E1', lineHeight: 1.7 }}>
                    {item.a}
                  </Typography>
                </AccordionDetails>
              </Accordion>
            ))}
          </Box>
        </Container>
      </Box>

      {/* 15. FOOTER & FINAL CTA */}
      <Box sx={{ py: { xs: 6, md: 10 }, bgcolor: '#020504', borderTop: '1px solid rgba(255,255,255,0.08)', textAlign: 'center', position: 'relative', overflow: 'hidden', zIndex: 1 }}>
        <Container maxWidth="md" sx={{ px: { xs: 2, sm: 3 } }}>
          <Typography variant="h3" sx={{ fontWeight: 900, fontSize: { xs: '1.5rem', sm: '2rem', md: '2.5rem' }, mb: 2 }}>
            Sẵn sàng làm chủ dòng tiền hôm nay?
          </Typography>
          <Typography variant="body1" sx={{ color: '#94A3B8', fontSize: { xs: '0.9rem', sm: '1rem' }, mb: 4 }}>
            Đăng ký chỉ mất 30 giây. Bắt đầu ngay với 30 ngày VIP Gold hoàn toàn miễn phí.
          </Typography>
          <Button
            variant="contained"
            size="large"
            onClick={() => navigateToAuth('register', navigate)}
            startIcon={<Crown size={18} color="#09261E" />}
            sx={{
              bgcolor: GOLD_COLOR_TOKENS.goldMetallic,
              color: '#09261E',
              fontWeight: 850,
              fontSize: { xs: 14, sm: 15 },
              px: { xs: 3, sm: 4 },
              py: 1.5,
              borderRadius: 2.5,
              maxWidth: '100%',
              '&:hover': { bgcolor: GOLD_COLOR_TOKENS.goldLight }
            }}
          >
            Đăng Ký & Trải Nghiệm VIP Gold Ngay
          </Button>

          <Box sx={{ mt: 8, pt: 4, borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', gap: 2.5, textAlign: 'left' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 3 }}>
              <Box sx={{ maxWidth: 460 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#F8FAFC', mb: 0.5 }}>
                  FINORA — Nền Tảng Quản Lý Tài Chính & Tích Lũy Cá Nhân
                </Typography>
                <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block', lineHeight: 1.6 }}>
                  Ứng dụng tài chính thông minh theo chuẩn kiến trúc Zero-Knowledge và bảo vệ dữ liệu cá nhân theo Luật 91/2025/QH15, Nghị định 356/2025/NĐ-CP và Luật Trí tuệ nhân tạo 134/2025/QH15.
                </Typography>
                <Typography variant="caption" sx={{ color: '#64748B', display: 'block', mt: 0.5 }}>
                  Liên hệ & Tiếp nhận hỗ trợ DPO: <span style={{ color: '#34D399' }}>hotro@tichsan.site</span>
                </Typography>
              </Box>

              <Box sx={{ display: 'flex', gap: 3, fontSize: 13, alignItems: 'center', flexWrap: 'wrap' }}>
                <a
                  href="/downloads/finora-latest.apk"
                  download="Finora.apk"
                  style={{
                    color: '#34D399',
                    textDecoration: 'none',
                    fontWeight: 750,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px'
                  }}
                >
                  <Smartphone size={14} /> Tải App Android (APK)
                </a>
                <Link to="/legal" style={{ color: '#94A3B8', textDecoration: 'none' }}>
                  Chính sách bảo mật & Pháp lý
                </Link>
                <Link to="/pricing" style={{ color: '#94A3B8', textDecoration: 'none' }}>
                  Bảng giá chi tiết
                </Link>
              </Box>
            </Box>

            <Box sx={{ pt: 2, borderTop: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
              <Typography variant="caption" sx={{ color: '#64748B' }}>
                © {new Date().getFullYear()} Finora Platform. Toàn bộ quyền được bảo lưu.
              </Typography>
              <Typography variant="caption" sx={{ color: '#475569' }}>
                Phiên bản v2.0-Legal-Compliant
              </Typography>
            </Box>
          </Box>
        </Container>
      </Box>

      {/* 16. APK & iOS INSTALLATION GUIDE DIALOG */}
      <Dialog
        open={installGuideOpen}
        onClose={() => setInstallGuideOpen(false)}
        maxWidth="sm"
        fullWidth
        slotProps={{
          paper: {
            sx: {
              bgcolor: '#091511',
              color: '#F8FAFC',
              borderRadius: '24px',
              border: '1px solid rgba(16, 185, 129, 0.3)',
              boxShadow: '0 25px 60px rgba(0,0,0,0.8)',
              p: { xs: 1, sm: 2 }
            }
          }
        }}
      >
        <DialogTitle sx={{ pb: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Box
                sx={{
                  width: 38,
                  height: 38,
                  borderRadius: '10px',
                  bgcolor: guideModalPlatform === 'android' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(255, 255, 255, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: guideModalPlatform === 'android' ? '#34D399' : '#FFFFFF'
                }}
              >
                {guideModalPlatform === 'android' ? <AndroidSvgIcon size={22} color="#34D399" /> : <AppleSvgIcon size={22} color="#FFFFFF" />}
              </Box>
              <Typography variant="h6" sx={{ fontWeight: 800, color: '#FFFFFF', fontSize: { xs: '1.05rem', sm: '1.2rem' } }}>
                {guideModalPlatform === 'android' ? 'Hướng Dẫn Cài Đặt Finora APK' : 'Hướng Dẫn Ghim Finora Trên iPhone (iOS)'}
              </Typography>
            </Box>
            <IconButton onClick={() => setInstallGuideOpen(false)} sx={{ color: '#94A3B8' }}>
              <X size={20} />
            </IconButton>
          </Box>

          <Box sx={{ display: 'flex', gap: 1, bgcolor: 'rgba(255,255,255,0.05)', p: 0.5, borderRadius: '12px' }}>
            <Button
              fullWidth
              size="small"
              onClick={() => setGuideModalPlatform('android')}
              startIcon={<AndroidSvgIcon size={16} color={guideModalPlatform === 'android' ? '#FFFFFF' : '#34D399'} />}
              sx={{
                borderRadius: '8px',
                py: 0.7,
                fontWeight: 750,
                fontSize: '0.8rem',
                textTransform: 'none',
                bgcolor: guideModalPlatform === 'android' ? '#059669' : 'transparent',
                color: guideModalPlatform === 'android' ? '#FFFFFF' : '#94A3B8'
              }}
            >
              Android (APK)
            </Button>
            <Button
              fullWidth
              size="small"
              onClick={() => setGuideModalPlatform('ios')}
              startIcon={<AppleSvgIcon size={16} color={guideModalPlatform === 'ios' ? '#FFFFFF' : '#CBD5E1'} />}
              sx={{
                borderRadius: '8px',
                py: 0.7,
                fontWeight: 750,
                fontSize: '0.8rem',
                textTransform: 'none',
                bgcolor: guideModalPlatform === 'ios' ? '#334155' : 'transparent',
                color: guideModalPlatform === 'ios' ? '#FFFFFF' : '#94A3B8'
              }}
            >
              Apple iOS (Safari)
            </Button>
          </Box>
        </DialogTitle>

        <DialogContent sx={{ pt: 2 }}>
          {guideModalPlatform === 'android' ? (
            <>
              <Paper
                elevation={0}
                sx={{
                  p: 2,
                  mb: 3,
                  borderRadius: '14px',
                  bgcolor: 'rgba(245, 158, 11, 0.1)',
                  border: '1px solid rgba(245, 158, 11, 0.25)',
                  display: 'flex',
                  gap: 1.5
                }}
              >
                <ShieldCheck size={20} color="#F59E0B" style={{ flexShrink: 0, marginTop: '2px' }} />
                <Typography variant="body2" sx={{ color: '#FCD34D', fontSize: '0.85rem', lineHeight: 1.5 }}>
                  <strong>Lưu ý bảo mật:</strong> Do Finora được phân phối trực tiếp dưới dạng file APK nội bộ sạch, Android sẽ hiển thị cảnh báo tiêu chuẩn đối với nguồn ngoài Google Play. Ứng dụng an toàn 100% và không chứa mã độc.
                </Typography>
              </Paper>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
                {[
                  {
                    num: '1',
                    title: 'Tải file Finora-TichSan.apk',
                    desc: 'Nhấn nút "Tải APK" trên trang web hoặc quét mã QR bằng camera. Trình duyệt sẽ lưu file vào thư mục Tải về (Downloads).'
                  },
                  {
                    num: '2',
                    title: 'Xác nhận tải file ("Vẫn tải xuống")',
                    desc: 'Nếu trình duyệt Chrome hiển thị thông báo "Tệp có thể gây hại", hãy chọn "Vẫn tải xuống" (Download anyway) để tiếp tục.'
                  },
                  {
                    num: '3',
                    title: 'Cho phép cài đặt từ nguồn này',
                    desc: 'Khi mở file, nếu điện thoại yêu cầu quyền cài đặt ứng dụng không rõ nguồn gốc, hãy nhấn "Cài đặt" (Settings) và gạt bật "Cho phép từ nguồn này".'
                  },
                  {
                    num: '4',
                    title: 'Nhấn Cài Đặt & Trải nghiệm',
                    desc: 'Hệ điều hành sẽ tiến hành cài đặt trong vài giây. Biểu tượng Finora sẽ xuất hiện ngay trên màn hình chính!'
                  }
                ].map((step, idx) => (
                  <Box key={idx} sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                    <Box
                      sx={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        bgcolor: 'rgba(16, 185, 129, 0.25)',
                        color: '#34D399',
                        border: '1px solid rgba(16, 185, 129, 0.4)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 800,
                        fontSize: '0.85rem',
                        flexShrink: 0
                      }}
                    >
                      {step.num}
                    </Box>
                    <Box>
                      <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#FFFFFF', fontSize: '0.95rem', mb: 0.3 }}>
                        {step.title}
                      </Typography>
                      <Typography variant="body2" sx={{ color: '#94A3B8', fontSize: '0.85rem', lineHeight: 1.5 }}>
                        {step.desc}
                      </Typography>
                    </Box>
                  </Box>
                ))}
              </Box>
            </>
          ) : (
            <>
              <Paper
                elevation={0}
                sx={{
                  p: 2,
                  mb: 3,
                  borderRadius: '14px',
                  bgcolor: 'rgba(56, 189, 248, 0.1)',
                  border: '1px solid rgba(56, 189, 248, 0.25)',
                  display: 'flex',
                  gap: 1.5
                }}
              >
                <AppleSvgIcon size={20} color="#38BDF8" className="flex-shrink-0 mt-0.5" />
                <Typography variant="body2" sx={{ color: '#BAE6FD', fontSize: '0.85rem', lineHeight: 1.5 }}>
                  <strong>Chuẩn Apple PWA:</strong> Trên iOS (iPhone/iPad), Apple hỗ trợ cài đặt trực tiếp từ trình duyệt Safari vào Màn hình chính mà không cần qua App Store, chạy mượt toàn màn hình và tự động đồng bộ.
                </Typography>
              </Paper>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
                {[
                  {
                    num: '1',
                    title: 'Mở bằng trình duyệt Safari',
                    desc: 'Hãy chắc chắn rằng bạn đang mở Finora bằng trình duyệt Safari mặc định trên iPhone/iPad.'
                  },
                  {
                    num: '2',
                    title: 'Nhấn nút Chia sẻ (Share)',
                    desc: (
                      <span>
                        Nhấn vào biểu tượng Chia sẻ <Share size={14} style={{ display: 'inline', verticalAlign: 'middle', color: '#38BDF8' }} /> (hình vuông có mũi tên chỉ lên) ở thanh công cụ dưới cùng Safari.
                      </span>
                    )
                  },
                  {
                    num: '3',
                    title: 'Chọn "Thêm vào MH chính" (Add to Home Screen)',
                    desc: 'Cuộn xuống menu các tùy chọn và bấm vào "Thêm vào MH chính" (biểu tượng hình vuông có dấu cộng).'
                  },
                  {
                    num: '4',
                    title: 'Nhấn "Thêm" (Add) ở góc phải trên',
                    desc: 'Biểu tượng Finora sẽ xuất hiện ngay trên Màn hình chính. Nhấn vào để mở ứng dụng toàn màn hình không có thanh địa chỉ Safari!'
                  }
                ].map((step, idx) => (
                  <Box key={idx} sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                    <Box
                      sx={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        bgcolor: 'rgba(56, 189, 248, 0.2)',
                        color: '#38BDF8',
                        border: '1px solid rgba(56, 189, 248, 0.4)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 800,
                        fontSize: '0.85rem',
                        flexShrink: 0
                      }}
                    >
                      {step.num}
                    </Box>
                    <Box>
                      <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#FFFFFF', fontSize: '0.95rem', mb: 0.3 }}>
                        {step.title}
                      </Typography>
                      <Typography variant="body2" sx={{ color: '#94A3B8', fontSize: '0.85rem', lineHeight: 1.5 }}>
                        {step.desc}
                      </Typography>
                    </Box>
                  </Box>
                ))}
              </Box>
            </>
          )}
        </DialogContent>

        <DialogActions sx={{ p: 2.5, borderTop: '1px solid rgba(255, 255, 255, 0.08)', gap: 1 }}>
          <Button
            variant="text"
            onClick={() => setInstallGuideOpen(false)}
            sx={{ color: '#94A3B8', fontWeight: 600, textTransform: 'none' }}
          >
            Đóng
          </Button>
          {guideModalPlatform === 'android' ? (
            <Button
              component="a"
              href="/downloads/finora-latest.apk"
              download="Finora-TichSan.apk"
              variant="contained"
              startIcon={<DownloadCloud size={18} />}
              onClick={() => setInstallGuideOpen(false)}
              sx={{
                bgcolor: '#10B981',
                color: '#FFFFFF',
                fontWeight: 800,
                textTransform: 'none',
                px: 3,
                borderRadius: '12px',
                '&:hover': { bgcolor: '#059669' }
              }}
            >
              Tải Bản APK ({apkSizeMb})
            </Button>
          ) : (
            <Button
              variant="contained"
              startIcon={<ExternalLink size={18} />}
              onClick={() => {
                setInstallGuideOpen(false);
                navigateToAuth('register', navigate);
              }}
              sx={{
                bgcolor: '#0284C7',
                color: '#FFFFFF',
                fontWeight: 800,
                textTransform: 'none',
                px: 3,
                borderRadius: '12px',
                '&:hover': { bgcolor: '#0369A1' }
              }}
            >
              Mở Ứng Dụng Ngay
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* INTERACTIVE ADVISORY PREVIEW MODAL */}
      <Dialog
        open={Boolean(selectedLandingAdvisory)}
        onClose={() => setSelectedLandingAdvisory(null)}
        maxWidth="sm"
        fullWidth
        slotProps={{
          paper: {
            sx: {
              borderRadius: '20px',
              bgcolor: '#091310',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              boxShadow: '0 25px 60px rgba(0,0,0,0.6)',
              color: '#FFFFFF',
              overflow: 'hidden'
            }
          }
        }}
      >
        {selectedLandingAdvisory && (
          <>
            <Box
              sx={{
                px: 3,
                pt: 2.5,
                pb: 2,
                borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                bgcolor: 'rgba(255, 255, 255, 0.02)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                <Box
                  sx={{
                    width: 36,
                    height: 36,
                    borderRadius: '10px',
                    bgcolor: `${selectedLandingAdvisory.badgeColor}22`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: selectedLandingAdvisory.badgeColor
                  }}
                >
                  <Sparkles size={18} />
                </Box>
                <Box>
                  <Chip
                    label={selectedLandingAdvisory.category}
                    size="small"
                    sx={{
                      height: 20,
                      fontSize: 10,
                      fontWeight: 800,
                      bgcolor: `${selectedLandingAdvisory.badgeColor}20`,
                      color: selectedLandingAdvisory.badgeColor,
                      mb: 0.25
                    }}
                  />
                  <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block', fontWeight: 600 }}>
                    Mô phỏng khuyến nghị AI Personal CFO
                  </Typography>
                </Box>
              </Box>

              <IconButton size="small" onClick={() => setSelectedLandingAdvisory(null)} sx={{ color: '#94A3B8' }}>
                <X size={18} />
              </IconButton>
            </Box>

            <DialogContent sx={{ p: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 850, fontSize: 17, lineHeight: 1.4, mb: 1.5, color: '#FFFFFF' }}>
                {selectedLandingAdvisory.title}
              </Typography>

              <Box sx={{ p: 2, borderRadius: '12px', bgcolor: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.08)', mb: 2.5 }}>
                <Typography variant="body2" sx={{ color: '#CBD5E1', lineHeight: 1.55 }}>
                  {selectedLandingAdvisory.summary}
                </Typography>
              </Box>

              {/* BEFORE VS AFTER PROJECTION */}
              <Box sx={{ p: 2, borderRadius: '14px', bgcolor: 'rgba(0, 0, 0, 0.3)', border: '1px solid rgba(255, 255, 255, 0.08)', mb: 2.5 }}>
                <Typography variant="caption" sx={{ color: '#34D399', fontWeight: 800, textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', mb: 1.5 }}>
                  Dự phóng trước & sau khi thực hiện
                </Typography>

                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
                  <Box sx={{ p: 1.5, borderRadius: '10px', bgcolor: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                    <Typography variant="caption" sx={{ color: '#94A3B8', fontSize: 11, display: 'block' }}>
                      {selectedLandingAdvisory.beforeLabel}
                    </Typography>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#EF4444', mt: 0.5 }}>
                      {selectedLandingAdvisory.beforeValue}
                    </Typography>
                  </Box>

                  <Box sx={{ p: 1.5, borderRadius: '10px', bgcolor: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                    <Typography variant="caption" sx={{ color: '#34D399', fontSize: 11, display: 'block', fontWeight: 700 }}>
                      {selectedLandingAdvisory.afterLabel}
                    </Typography>
                    <Typography variant="subtitle2" sx={{ fontWeight: 900, color: '#34D399', mt: 0.5 }}>
                      {selectedLandingAdvisory.afterValue}
                    </Typography>
                  </Box>
                </Box>
              </Box>

              <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block', lineHeight: 1.6 }}>
                💡 <strong>Phân tích chuyên sâu:</strong> {selectedLandingAdvisory.details}
              </Typography>
            </DialogContent>

            <DialogActions sx={{ px: 3, py: 2, bgcolor: 'rgba(255, 255, 255, 0.02)', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
              <Button onClick={() => setSelectedLandingAdvisory(null)} sx={{ color: '#94A3B8', textTransform: 'none', fontWeight: 700 }}>
                Đóng
              </Button>
              <Button
                variant="contained"
                onClick={() => {
                  setSelectedLandingAdvisory(null);
                  navigateToAuth('register', navigate);
                }}
                endIcon={<ArrowRight size={16} />}
                sx={{
                  bgcolor: '#10B981',
                  color: '#FFFFFF',
                  fontWeight: 800,
                  textTransform: 'none',
                  px: 2.5,
                  borderRadius: '8px',
                  '&:hover': { bgcolor: '#059669' }
                }}
              >
                Trải nghiệm thực tế trong App
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  );
}
