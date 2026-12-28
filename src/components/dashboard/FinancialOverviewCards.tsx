import { InfoButton } from '../common/InfoButton';
import { Box, Paper, Typography, useTheme } from '@mui/material';
import {
  Landmark,
  TrendingUp,
  TrendingDown,
  ArrowRightLeft,
  PiggyBank,
  PieChart,
  ShieldAlert,
  ArrowUpRight,
  ArrowDownRight
} from 'lucide-react';
import { money, shortMoney, formatPercent, getPercentChangeColor } from '../../lib/finance';
import { FINORA_TOKENS } from '../../theme/designTokens';
import type { NetWorthSummary } from '../../types/smartLedger';

interface FinancialOverviewCardsProps {
  netWorthSummary: NetWorthSummary;
  accountCount: number;
  income: number;
  incomeChange: number;
  expense: number;
  expenseChange: number;
  avgDailyExpense: number;
  topExpenseCategoryName?: string;
  netCashflow: number;
  savingsRate: number;
  totalSavings: number;
  budgetTotal: number;
  budgetSpent: number;
  budgetRemaining: number;
  budgetUsagePct: number;
  overBudgetCount: number;
  totalDebtOwed: number;
  upcomingDebtPayment: number;
  nextDueDebtDate?: string;
  showBalance: boolean;
  hideRiskyAssets: boolean;
}

function MetricInfo({ title, color, label }: { title: string; color: string; label: string }) {
  return <InfoButton title={label} content={title} color={color} />;
}

export function FinancialOverviewCards({
  netWorthSummary,
  accountCount,
  income,
  incomeChange,
  expense,
  expenseChange,
  avgDailyExpense,
  topExpenseCategoryName,
  netCashflow,
  savingsRate,
  totalSavings,
  budgetTotal,
  budgetSpent,
  budgetRemaining,
  budgetUsagePct,
  overBudgetCount,
  totalDebtOwed,
  upcomingDebtPayment,
  nextDueDebtDate,
  showBalance,
  hideRiskyAssets
}: FinancialOverviewCardsProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const tokens = FINORA_TOKENS.overviewCards;
  const modeKey = isDark ? 'dark' : 'light';

  const mask = (val: string) => (showBalance ? val : '••••••••');

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.25, sm: 2 }, mb: { xs: 2, sm: 3 }, width: '100%', maxWidth: '100%', minWidth: 0 }}>
      {/* ROW 1: 4 Core Financial Metrics (Tài sản, Thu nhập, Chi tiêu, Dòng tiền) */}
      <Box
        className="primary-financial-summary"
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))', xl: 'repeat(5, minmax(0, 1fr))' },
          gap: { xs: 1, sm: 2 },
          width: '100%',
          maxWidth: '100%',
          minWidth: 0
        }}
      >
        {/* Card 1: Tổng tài sản / Số dư (Blue) */}
        <Paper
          data-overview-tone="assets"
          elevation={0}
          sx={{
            gridColumn: { xl: 'span 2' },
            p: 2,
            borderRadius: { xs: '12px', sm: '16px' },
            bgcolor: tokens.assets[modeKey].bg,
            border: '1px solid',
            borderColor: tokens.assets[modeKey].border,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minHeight: { xs: 88, sm: 110 },
            minWidth: 0,
            width: '100%',
            maxWidth: '100%',
            boxSizing: 'border-box',
            transition: 'border-color 140ms ease, box-shadow 140ms ease, background-color 140ms ease',
            '&:hover': {
              borderColor: tokens.assets[modeKey].accent,
              boxShadow: isDark ? '0 8px 24px rgba(0,0,0,.18)' : '0 8px 22px rgba(39,69,76,.10)'
            }
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', minWidth: 0, gap: 0.75 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, color: tokens.assets[modeKey].text, fontSize: { xs: '0.875rem', sm: '0.78rem' }, letterSpacing: 0 }}>
                Tổng tài sản & số dư
              </Typography>
              <MetricInfo label="Tổng tài sản và số dư" title="Tổng giá trị tài sản ròng đang theo dõi, gồm tiền trong tài khoản và tài sản được tính vào tổng tài sản." color={isDark ? tokens.assets[modeKey].accent : 'var(--text-secondary)'} />
            </Box>
            <Box sx={{ width: 28, height: 28, borderRadius: '7px', bgcolor: tokens.assets[modeKey].iconBg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: tokens.assets[modeKey].accent }}>
              <Landmark size={15} />
            </Box>
          </Box>

          <Box sx={{ mt: 1 }}>
            <Typography
              variant="h5"
              sx={{
                fontWeight: 600,
                color: tokens.assets[modeKey].accent,
                letterSpacing: '-0.02em',
                fontFeatureSettings: '"tnum"',
                fontSize: '1.4rem'
              }}
            >
              {mask(money(netWorthSummary.headlineNetWorth))}
            </Typography>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 0.5, flexWrap: 'wrap', gap: 0.5 }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}>
                {accountCount} tài khoản · Tiền mặt: {mask(shortMoney(netWorthSummary.cashBalance))}
              </Typography>
              {hideRiskyAssets && (
                <Typography variant="caption" sx={{ color: tokens.income[modeKey].text, fontWeight: 600, fontSize: '0.8125rem' }}>
                  Thận trọng
                </Typography>
              )}
            </Box>
          </Box>
        </Paper>

        {/* Card 2: Tổng thu nhập (Emerald) */}
        <Paper
          data-overview-tone="income"
          elevation={0}
          sx={{
            p: 2,
            borderRadius: { xs: '12px', sm: '16px' },
            bgcolor: tokens.income[modeKey].bg,
            border: '1px solid',
            borderColor: tokens.income[modeKey].border,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minHeight: { xs: 88, sm: 110 },
            minWidth: 0,
            width: '100%',
            maxWidth: '100%',
            boxSizing: 'border-box',
            transition: 'border-color 140ms ease, box-shadow 140ms ease, background-color 140ms ease',
            '&:hover': {
              borderColor: tokens.income[modeKey].accent,
              boxShadow: isDark ? '0 8px 24px rgba(0,0,0,.18)' : '0 8px 22px rgba(37,88,53,.10)'
            }
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', minWidth: 0, gap: 0.75 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, color: tokens.income[modeKey].text, fontSize: { xs: '0.875rem', sm: '0.78rem' }, letterSpacing: 0 }}>
                Tổng thu nhập
              </Typography>
              <MetricInfo label="Tổng thu nhập" title="Tổng thu nhập đã ghi nhận trong tháng đang chọn trên bảng điều khiển." color={isDark ? tokens.income[modeKey].accent : 'var(--text-secondary)'} />
            </Box>
            <Box sx={{ width: 28, height: 28, borderRadius: '7px', bgcolor: tokens.income[modeKey].iconBg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: tokens.income[modeKey].accent }}>
              <TrendingUp size={15} />
            </Box>
          </Box>

          <Box sx={{ mt: 1 }}>
            <Typography
              variant="h5"
              sx={{
                fontWeight: 600,
                color: tokens.income[modeKey].accent,
                letterSpacing: '-0.02em',
                fontFeatureSettings: '"tnum"',
                fontSize: '1.4rem'
              }}
            >
              {mask(`+${money(income)}`)}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', minWidth: 0, gap: 0.75, mt: 0.5 }}>
              {(() => {
                const colors = getPercentChangeColor(incomeChange, isDark);
                return (
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 0.25,
                      color: colors.color,
                      bgcolor: colors.bgColor,
                      border: isDark ? '1px solid' : 0,
                      borderColor: colors.borderColor,
                      px: 0.75,
                      py: 0.15,
                      borderRadius: '8px',
                      fontWeight: 600,
                      fontSize: '0.72rem'
                    }}
                  >
                    {incomeChange > 0 ? <ArrowUpRight size={13} /> : incomeChange < 0 ? <ArrowDownRight size={13} /> : null}
                    <span>{formatPercent(incomeChange, true)}</span>
                  </Box>
                );
              })()}
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}>
                so với tháng trước
              </Typography>
            </Box>
          </Box>
        </Paper>

        {/* Card 3: Tổng chi tiêu (Coral) */}
        <Paper
          data-overview-tone="expense"
          elevation={0}
          sx={{
            p: 2,
            borderRadius: { xs: '12px', sm: '16px' },
            bgcolor: tokens.expense[modeKey].bg,
            border: '1px solid',
            borderColor: tokens.expense[modeKey].border,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minHeight: { xs: 88, sm: 110 },
            minWidth: 0,
            width: '100%',
            maxWidth: '100%',
            boxSizing: 'border-box',
            transition: 'border-color 140ms ease, box-shadow 140ms ease, background-color 140ms ease',
            '&:hover': {
              borderColor: tokens.expense[modeKey].accent,
              boxShadow: isDark ? '0 8px 24px rgba(0,0,0,.18)' : '0 8px 22px rgba(115,35,44,.10)'
            }
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', minWidth: 0, gap: 0.75 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, color: tokens.expense[modeKey].text, fontSize: { xs: '0.875rem', sm: '0.78rem' }, letterSpacing: 0 }}>
                Tổng chi tiêu
              </Typography>
              <MetricInfo label="Tổng chi tiêu" title="Tổng chi tiêu đã ghi nhận trong tháng đang chọn trên bảng điều khiển." color={isDark ? tokens.expense[modeKey].accent : 'var(--text-secondary)'} />
            </Box>
            <Box sx={{ width: 28, height: 28, borderRadius: '7px', bgcolor: tokens.expense[modeKey].iconBg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: tokens.expense[modeKey].accent }}>
              <TrendingDown size={15} />
            </Box>
          </Box>

          <Box sx={{ mt: 1 }}>
            <Typography
              variant="h5"
              sx={{
                fontWeight: 600,
                color: tokens.expense[modeKey].accent,
                letterSpacing: '-0.02em',
                fontFeatureSettings: '"tnum"',
                fontSize: '1.4rem'
              }}
            >
              {mask(`-${money(expense)}`)}
            </Typography>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 0.5, flexWrap: 'wrap', gap: 0.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', minWidth: 0, gap: 0.75 }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}>
                  TB: {mask(shortMoney(avgDailyExpense))}/ngày
                </Typography>
                {(() => {
                  const colors = getPercentChangeColor(expenseChange, isDark, true);
                  return (
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.25,
                        color: colors.color,
                        bgcolor: colors.bgColor,
                        border: isDark ? '1px solid' : 0,
                        borderColor: colors.borderColor,
                        px: 0.65,
                        py: 0.1,
                        borderRadius: '8px',
                        fontWeight: 600,
                        fontSize: '0.8125rem'
                      }}
                    >
                      {expenseChange > 0 ? <ArrowUpRight size={12} /> : expenseChange < 0 ? <ArrowDownRight size={12} /> : null}
                      <span>{formatPercent(expenseChange, true)}</span>
                    </Box>
                  );
                })()}
              </Box>
              {topExpenseCategoryName && (
                <Typography variant="caption" sx={{ color: tokens.expense[modeKey].text, fontWeight: 600, fontSize: '0.8125rem' }}>
                  Lớn nhất: {topExpenseCategoryName}
                </Typography>
              )}
            </Box>
          </Box>
        </Paper>

        {/* Card 4: Dòng tiền ròng (Teal) */}
        <Paper
          data-overview-tone="cashflow"
          elevation={0}
          sx={{
            p: 2,
            borderRadius: { xs: '12px', sm: '16px' },
            bgcolor: tokens.cashflow[modeKey].bg,
            border: '1px solid',
            borderColor: tokens.cashflow[modeKey].border,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minHeight: { xs: 88, sm: 110 },
            minWidth: 0,
            width: '100%',
            maxWidth: '100%',
            boxSizing: 'border-box',
            transition: 'border-color 140ms ease, box-shadow 140ms ease, background-color 140ms ease',
            '&:hover': {
              borderColor: tokens.cashflow[modeKey].accent,
              boxShadow: isDark ? '0 8px 24px rgba(0,0,0,.18)' : '0 8px 22px rgba(29,83,96,.10)'
            }
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', minWidth: 0, gap: 0.75 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, color: tokens.cashflow[modeKey].text, fontSize: { xs: '0.875rem', sm: '0.78rem' }, letterSpacing: 0 }}>
                Dòng tiền ròng
              </Typography>
              <MetricInfo label="Dòng tiền ròng" title="Dòng tiền ròng = thu nhập − chi tiêu trong tháng đang chọn. Số dương là thặng dư; số âm là thâm hụt." color={isDark ? tokens.cashflow[modeKey].accent : 'var(--text-secondary)'} />
            </Box>
            <Box sx={{ width: 28, height: 28, borderRadius: '7px', bgcolor: tokens.cashflow[modeKey].iconBg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: tokens.cashflow[modeKey].accent }}>
              <ArrowRightLeft size={15} />
            </Box>
          </Box>

          <Box sx={{ mt: 1 }}>
            <Typography
              variant="h5"
              sx={{
                fontWeight: 600,
                color: netCashflow >= 0 ? tokens.cashflow[modeKey].accent : tokens.expense[modeKey].accent,
                letterSpacing: '-0.02em',
                fontFeatureSettings: '"tnum"',
                fontSize: { xs: '1.3rem', sm: '1.55rem' }
              }}
            >
              {mask(`${netCashflow >= 0 ? '+' : ''}${money(netCashflow)}`)}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 0.5, flexWrap: 'wrap', gap: 0.5 }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}>
                {netCashflow >= 0 ? 'Thặng dư tích lũy' : 'Thâm hụt cần bù'}
              </Typography>
              <Typography variant="caption" sx={{ color: tokens.cashflow[modeKey].text, fontWeight: 600, fontSize: '0.8125rem' }}>
                {income > 0 ? `Còn ${Math.max(0, Math.round((netCashflow / income) * 100))}% thu nhập` : '0%'}
              </Typography>
            </Box>
          </Box>
        </Paper>
      </Box>

      {/* ROW 2: 3 Operational & Safety Metrics (Tiết kiệm, Ngân sách, Nghĩa vụ nợ) */}
      <Box
        className="secondary-financial-summary"
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' },
          gap: 2,
          p: 0,
          bgcolor: 'transparent',
          border: 0,
          borderRadius: 'var(--radius-card)',
          width: '100%',
          maxWidth: '100%',
          minWidth: 0
        }}
      >
        {/* Card 5: Tỷ lệ tiết kiệm (Purple) */}
        <Paper
          data-overview-tone="savings"
          elevation={0}
          sx={{
            p: 2,
            borderRadius: { xs: '12px', sm: '16px' },
            bgcolor: tokens.savings[modeKey].bg,
            border: '1px solid',
            borderColor: tokens.savings[modeKey].border,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minHeight: { xs: 92, sm: 104 },
            minWidth: 0,
            width: '100%',
            maxWidth: '100%',
            boxSizing: 'border-box',
            transition: 'border-color 140ms ease, box-shadow 140ms ease, background-color 140ms ease',
            '&:hover': {
              borderColor: tokens.savings[modeKey].accent,
              boxShadow: isDark ? '0 8px 24px rgba(0,0,0,.18)' : '0 8px 22px rgba(82,50,115,.10)'
            }
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', minWidth: 0, gap: 0.75 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, color: tokens.savings[modeKey].text, fontSize: { xs: '0.875rem', sm: '0.78rem' }, letterSpacing: 0 }}>
                Tỷ lệ tiết kiệm
              </Typography>
              <MetricInfo label="Tỷ lệ tiết kiệm" title="Tỷ lệ tiết kiệm = (thu nhập − chi tiêu) ÷ thu nhập trong tháng đang chọn. Mốc 20% chỉ mang tính tham khảo." color={isDark ? tokens.savings[modeKey].accent : 'var(--text-secondary)'} />
            </Box>
            <Box sx={{ width: 28, height: 28, borderRadius: '7px', bgcolor: tokens.savings[modeKey].iconBg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: tokens.savings[modeKey].accent }}>
              <PiggyBank size={15} />
            </Box>
          </Box>

          <Box sx={{ mt: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75 }}>
              <Typography
                variant="h5"
                sx={{
                  fontWeight: 600,
                  color: tokens.savings[modeKey].accent,
                  letterSpacing: '-0.02em',
                  fontFeatureSettings: '"tnum"',
                  fontSize: '1.4rem'
                }}
              >
                {formatPercent(savingsRate)}
              </Typography>
              <Typography variant="caption" sx={{ color: tokens.savings[modeKey].accent, fontWeight: 600, fontSize: '0.75rem' }}>
                ({mask(money(totalSavings))})
              </Typography>
            </Box>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.8125rem', display: 'block', mt: 0.5 }}>
              {savingsRate >= 20 ? 'Đạt chuẩn 20% tích lũy vững mạnh' : 'Khuyến nghị nâng tỷ lệ lên >= 20%'}
            </Typography>
          </Box>
        </Paper>

        {/* Card 6: Ngân sách tháng (Amber) */}
        <Paper
          data-overview-tone="budget"
          elevation={0}
          sx={{
            p: 2,
            borderRadius: { xs: '12px', sm: '16px' },
            bgcolor: tokens.budget[modeKey].bg,
            border: '1px solid',
            borderColor: tokens.budget[modeKey].border,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minHeight: { xs: 92, sm: 104 },
            minWidth: 0,
            width: '100%',
            maxWidth: '100%',
            boxSizing: 'border-box',
            transition: 'border-color 140ms ease, box-shadow 140ms ease, background-color 140ms ease',
            '&:hover': {
              borderColor: tokens.budget[modeKey].accent,
              boxShadow: isDark ? '0 8px 24px rgba(0,0,0,.18)' : '0 8px 22px rgba(94,71,16,.10)'
            }
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', minWidth: 0, gap: 0.75 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, color: tokens.budget[modeKey].text, fontSize: { xs: '0.875rem', sm: '0.78rem' }, letterSpacing: 0 }}>
                Tiến độ ngân sách
              </Typography>
              <MetricInfo label="Tiến độ ngân sách" title="Tỷ lệ ngân sách đã dùng = chi tiêu được tính vào ngân sách ÷ tổng hạn mức ngân sách." color={isDark ? tokens.budget[modeKey].accent : 'var(--text-secondary)'} />
            </Box>
            <Box sx={{ width: 28, height: 28, borderRadius: '7px', bgcolor: tokens.budget[modeKey].iconBg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: tokens.budget[modeKey].accent }}>
              <PieChart size={15} />
            </Box>
          </Box>

          <Box sx={{ mt: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75 }}>
              <Typography
                variant="h5"
                sx={{
                  fontWeight: 600,
                  color: budgetUsagePct >= 100 ? tokens.expense[modeKey].accent : tokens.budget[modeKey].accent,
                  letterSpacing: '-0.02em',
                  fontFeatureSettings: '"tnum"',
                  fontSize: '1.4rem'
                }}
              >
                {formatPercent(budgetUsagePct)}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem' }}>
                (Còn {mask(shortMoney(budgetRemaining))})
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 0.5, flexWrap: 'wrap', gap: 0.5 }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}>
                Đã chi {mask(shortMoney(budgetSpent))} / {mask(shortMoney(budgetTotal))}
              </Typography>
              {overBudgetCount > 0 ? (
                <Typography variant="caption" sx={{ color: 'var(--accent-expense)', fontWeight: 600, fontSize: '0.8125rem' }}>
                  {overBudgetCount} mục vượt mức
                </Typography>
              ) : (
                <Typography variant="caption" sx={{ color: tokens.income[modeKey].text, fontWeight: 600, fontSize: '0.8125rem' }}>
                  Kiểm soát an toàn
                </Typography>
              )}
            </Box>
          </Box>
        </Paper>

        {/* Card 7: Nghĩa vụ tài chính & Nợ (Rose / Orange) */}
        <Paper
          data-overview-tone="debt"
          elevation={0}
          sx={{
            p: 2,
            borderRadius: { xs: '12px', sm: '16px' },
            bgcolor: tokens.debt[modeKey].bg,
            border: '1px solid',
            borderColor: tokens.debt[modeKey].border,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minHeight: { xs: 92, sm: 104 },
            minWidth: 0,
            width: '100%',
            maxWidth: '100%',
            boxSizing: 'border-box',
            transition: 'border-color 140ms ease, box-shadow 140ms ease, background-color 140ms ease',
            '&:hover': {
              borderColor: tokens.debt[modeKey].accent,
              boxShadow: isDark ? '0 8px 24px rgba(0,0,0,.18)' : '0 8px 22px rgba(117,52,43,.10)'
            }
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', minWidth: 0, gap: 0.75 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, color: tokens.debt[modeKey].text, fontSize: { xs: '0.875rem', sm: '0.78rem' }, letterSpacing: 0 }}>
                Nghĩa vụ nợ & trả góp
              </Typography>
              <MetricInfo label="Nghĩa vụ nợ và trả góp" title="Tổng dư nợ còn phải trả; các khoản cho vay người khác không được tính vào đây." color={isDark ? tokens.debt[modeKey].accent : 'var(--text-secondary)'} />
            </Box>
            <Box sx={{ width: 28, height: 28, borderRadius: '7px', bgcolor: tokens.debt[modeKey].iconBg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: tokens.debt[modeKey].accent }}>
              <ShieldAlert size={15} />
            </Box>
          </Box>

          <Box sx={{ mt: 1 }}>
            <Typography
              variant="h5"
              sx={{
                fontWeight: 600,
                color: totalDebtOwed > 0 ? tokens.debt[modeKey].text : tokens.income[modeKey].text,
                letterSpacing: '-0.02em',
                fontFeatureSettings: '"tnum"',
                fontSize: '1.4rem'
              }}
            >
              {mask(money(totalDebtOwed))}
            </Typography>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 0.5, flexWrap: 'wrap', gap: 0.5 }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}>
                {totalDebtOwed === 0 ? 'Không có áp lực nợ' : `Sắp đến hạn: ${mask(shortMoney(upcomingDebtPayment))}`}
              </Typography>
              {nextDueDebtDate && (
                <Typography variant="caption" sx={{ color: tokens.debt[modeKey].text, fontWeight: 600, fontSize: '0.8125rem' }}>
                  Hạn: {nextDueDebtDate}
                </Typography>
              )}
            </Box>
          </Box>
        </Paper>
      </Box>
    </Box>
  );
}

