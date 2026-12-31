import { MoneyComparison } from '../common/MoneyComparison';
import {
  Box,
  Paper,
  Typography,
  Chip,
  Button,
  useTheme
} from '@mui/material';
import { PrivateAmount } from '../common/PrivateAmount';
import ShieldRounded from '@mui/icons-material/ShieldRounded';
import { MoneyMetrics } from '../common/MoneyMetrics';

import { money } from '../../lib/finance';
import type { NetWorthSummary } from '../../types/smartLedger';

interface NetWorthControlHeaderProps {
  summary: NetWorthSummary;
  hideRiskyAssets: boolean;
  receivablesBalance: number;
  investmentCount: number;
  onToggleHideRiskyAssets: (hide: boolean) => void;
}

export function NetWorthControlHeader({
  summary,
  receivablesBalance,
  investmentCount,
  hideRiskyAssets,
  onToggleHideRiskyAssets
}: NetWorthControlHeaderProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
      {/* 1. Header Toolbar: Mode Toggle (Toàn bộ vs Thận trọng) & Quick Stat */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', sm: 'center' },
          gap: 1.25
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Box
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.5,
              color: hideRiskyAssets ? (isDark ? '#34D399' : 'var(--accent-income)') : 'text.primary',
              fontWeight: 600,
              fontSize: '0.82rem'
            }}
          >
            <ShieldRounded sx={{ fontSize: 18 }} />
            <span>Chế độ tính tài sản:</span>
          </Box>

          <Box
            sx={{
              display: 'inline-flex',
              p: '2px',
              borderRadius: '6px',
              bgcolor: isDark ? '#1C2430' : '#F1F5F9',
              border: '1px solid',
              borderColor: 'divider'
            }}
          >
            <Button
              size="small"
              aria-pressed={!hideRiskyAssets}
              onClick={() => onToggleHideRiskyAssets(false)}
              sx={{
                py: 0.25,
                px: 1.25,
                fontSize: '0.75rem',
                fontWeight: !hideRiskyAssets ? 700 : 500,
                color: !hideRiskyAssets ? (isDark ? '#F8FAFC' : '#0F172A') : 'text.secondary',
                bgcolor: !hideRiskyAssets ? (isDark ? '#2D3748' : '#FFFFFF') : 'transparent',
                borderRadius: '4px',
                boxShadow: !hideRiskyAssets ? '0 1px 2px rgba(0,0,0,0.1)' : 'none',
                textTransform: 'none',
                minWidth: 'auto',
                '&:hover': { bgcolor: !hideRiskyAssets ? (isDark ? '#374151' : '#FFFFFF') : 'action.hover' }
              }}
            >
              Toàn bộ danh mục
            </Button>
            <Button
              size="small"
              aria-pressed={hideRiskyAssets}
              onClick={() => onToggleHideRiskyAssets(true)}
              sx={{
                py: 0.25,
                px: 1.25,
                fontSize: '0.75rem',
                fontWeight: hideRiskyAssets ? 700 : 500,
                color: hideRiskyAssets ? (isDark ? '#34D399' : 'var(--accent-income)') : 'text.secondary',
                bgcolor: hideRiskyAssets ? (isDark ? '#064E3B' : '#FFFFFF') : 'transparent',
                borderRadius: '4px',
                boxShadow: hideRiskyAssets ? '0 1px 2px rgba(0,0,0,0.1)' : 'none',
                textTransform: 'none',
                minWidth: 'auto',
                '&:hover': { bgcolor: hideRiskyAssets ? (isDark ? '#065F46' : '#FFFFFF') : 'action.hover' }
              }}
            >
              Thận trọng (Bảo toàn)
            </Button>
          </Box>
        </Box>

        <Chip
          size="small"
          label={`Thanh khoản ngay: ${summary.highLiquidityRatio}%`}
          sx={{
            height: 24,
            fontSize: '0.72rem',
            fontWeight: 600,
            borderRadius: '4px',
            bgcolor: isDark ? '#1E2633' : '#F8FAFC',
            color: 'text.primary',
            border: '1px solid',
            borderColor: 'divider'
          }}
        />
      </Box>

      <MoneyMetrics className="asset-money-summary" items={[
        { label: 'Tài sản ròng', value: summary.headlineNetWorth, tone: 'assets', info: 'Tiền thực có + giá trị đầu tư + khoản cho vay cần thu − nợ phải trả. Chế độ thận trọng loại trừ các khoản rủi ro cao và bị ẩn.', rows: [
          { label: 'Cho vay cần thu', value: <PrivateAmount>{money(receivablesBalance)}</PrivateAmount> },
          { label: 'Nợ phải trả', value: <PrivateAmount>{money(summary.totalLiabilities)}</PrivateAmount> }
        ], detail: hideRiskyAssets ? 'Đang tính theo chế độ thận trọng' : 'Đang tính toàn bộ danh mục' },
        { label: 'Tiền thực có', value: summary.cashBalance, tone: 'income', rows: [
          { label: 'Nguồn tiền', value: 'Tiền mặt & ngân hàng' },
          { label: 'Thanh khoản danh mục', value: `${summary.highLiquidityRatio}%` }
        ], detail: 'Số dư hiện tại của các tài khoản' },
        { label: 'Vốn chưa thu hồi', value: summary.unrecoveredCapital, tone: 'budget', rows: [
          {
            label: 'Vốn thu hồi / vốn đã góp',
            value: <MoneyComparison actual={<PrivateAmount>{money(summary.totalRecoveredCapital)}</PrivateAmount>}
              reference={<PrivateAmount>{money(summary.totalInvestedCapital)}</PrivateAmount>} color="var(--money-budget-accent)" />
          }
        ], progress: summary.totalInvestedCapital > 0 ? summary.totalRecoveredCapital / summary.totalInvestedCapital * 100 : undefined, progressLabel: 'Đã thu hồi vốn', detail: summary.totalInvestedCapital > 0 ? 'Phần vốn còn nằm trong các khoản đầu tư' : 'Chưa ghi nhận vốn đầu tư' },
        { label: 'Giá trị đầu tư', value: summary.totalInvestmentValue, tone: 'cashflow', rows: [
          { label: 'Lãi / lỗ toàn danh mục', value: <PrivateAmount>{money(summary.unrealizedPnL)}</PrivateAmount> },
          { label: 'Khoản đang theo dõi', value: investmentCount }
        ], detail: hideRiskyAssets ? 'Giá trị được tính trong chế độ thận trọng' : 'Giá trị hiện tại của toàn danh mục' }
      ]} />

      {/* 3. Streamlined Risk Breakdown Bar */}
      <Paper
        elevation={0}
        sx={{
          py: 1.25,
          px: 2,
          borderRadius: '8px',
          border: '1px solid',
          borderColor: isDark ? 'rgba(255, 255, 255, 0.16)' : '#E2E8F0',
          bgcolor: isDark ? '#161B22' : '#FFFFFF',
          display: 'flex',
          flexDirection: 'column',
          gap: 1
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.76rem', color: 'text.primary' }}>
            Cơ cấu rủi ro danh mục
          </Typography>
          {summary.riskBreakdown.high.percentage > 30 && (
            <Chip
              size="small"
              label={`Cảnh báo: Rủi ro cao chiếm ${summary.riskBreakdown.high.percentage}%`}
              sx={{
                borderRadius: '4px',
                fontWeight: 600,
                fontSize: '0.68rem',
                height: 18,
                bgcolor: isDark ? 'rgba(239, 68, 68, 0.2)' : '#FEE2E2',
                color: isDark ? '#F87171' : '#B91C1C'
              }}
            />
          )}
        </Box>

        {/* High-Contrast Progress Bar */}
        <Box
          sx={{
            display: 'flex',
            height: 8,
            borderRadius: '4px',
            overflow: 'hidden',
            bgcolor: 'var(--progress-track)',
            gap: '2px'
          }}
        >
          <Box sx={{ width: `${summary.riskBreakdown.safe.percentage}%`, bgcolor: 'var(--money-assets-accent)' }} />
          <Box sx={{ width: `${summary.riskBreakdown.low.percentage}%`, bgcolor: 'var(--money-income-accent)' }} />
          <Box sx={{ width: `${summary.riskBreakdown.medium.percentage}%`, bgcolor: 'var(--money-budget-accent)' }} />
          <Box sx={{ width: `${summary.riskBreakdown.high.percentage}%`, bgcolor: 'var(--money-expense-accent)' }} />
        </Box>

        {/* Clean Inline Legend */}
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 1.5,
            pt: 0.25
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'var(--money-assets-accent)' }} />
            <Typography variant="caption" sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>
              An toàn: <strong style={{ color: isDark ? '#F8FAFC' : '#0F172A' }}>{<PrivateAmount>{money(summary.riskBreakdown.safe.amount)}</PrivateAmount>}</strong> ({summary.riskBreakdown.safe.percentage}%)
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'var(--money-income-accent)' }} />
            <Typography variant="caption" sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>
              Thấp: <strong style={{ color: isDark ? '#F8FAFC' : '#0F172A' }}>{<PrivateAmount>{money(summary.riskBreakdown.low.amount)}</PrivateAmount>}</strong> ({summary.riskBreakdown.low.percentage}%)
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'var(--money-budget-accent)' }} />
            <Typography variant="caption" sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>
              Trung bình: <strong style={{ color: isDark ? '#F8FAFC' : '#0F172A' }}>{<PrivateAmount>{money(summary.riskBreakdown.medium.amount)}</PrivateAmount>}</strong> ({summary.riskBreakdown.medium.percentage}%)
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'var(--money-expense-accent)' }} />
            <Typography variant="caption" sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>
              Cao: <strong style={{ color: isDark ? '#F8FAFC' : '#0F172A' }}>{<PrivateAmount>{money(summary.riskBreakdown.high.amount)}</PrivateAmount>}</strong> ({summary.riskBreakdown.high.percentage}%)
            </Typography>
          </Box>
        </Box>
      </Paper>
    </Box>
  );
}
