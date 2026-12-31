import { MoneyComparison } from '../../components/common/MoneyComparison';
import { ResponsiveFilterPanel } from '../../components/ui/ResponsiveFilterPanel';
import { useMemo, useState } from 'react';
import { PrivateAmount } from '../../components/common/PrivateAmount';
import {
  Box,
  Paper,
  Typography,
  Chip,
  IconButton,
  Collapse,
  LinearProgress,
  Button
} from '@mui/material';
import {
  ShieldAlert,
  Zap,
  TrendingUp,
  AlertTriangle,
  Info,
  CheckCircle2,
  Compass,
  Flame,
  Trophy,
  ChevronDown,
  ChevronUp,
  ArrowRight
} from 'lucide-react';

import { useFinance } from '../../store';
import { money, goalSaved } from '../../lib/finance';
import {
  calculateTrueSpendableBalance,
  analyzeFinancialRisks,
  calculateFinancialFreedom,
  type RiskAlert,
  type TrueSpendableResult,
  type FinancialFreedomProgress
} from '../../lib/riskAndInsightEngine';
import {
  evaluateInvestmentAndFinances,
  type AdvisoryRecommendation,
  type AdvisoryCategory
} from '../../lib/investmentAdvisoryEngine';
import { RecommendationActionModal } from '../../components/investment/RecommendationActionModal';
import { FinancialHealthGaugeCluster } from '../../components/gauges/FinancialHealthGaugeCluster';

const advisoryCategoryLabels = {
  investment: 'Đầu tư',
  budget: 'Ngân sách',
  defense: 'Dự phòng & nợ'
} as const;

export function FinancialHealthFutureSection() {
  const data = useFinance(s => s.data);
  if (!data) return null;

  const [expandedAlerts, setExpandedAlerts] = useState(true);
  const [expandedFuture, setExpandedFuture] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<AdvisoryCategory>('all');
  const [selectedRec, setSelectedRec] = useState<AdvisoryRecommendation | null>(null);

  // 0. INVESTMENT & FINANCIAL ADVISORY EVALUATION
  const { healthScore, recommendations: advisoryRecs } = useMemo(() => {
    return evaluateInvestmentAndFinances(data);
  }, [data]);

  const filteredRecs = useMemo(() => {
    if (selectedCategory === 'all') return advisoryRecs;
    return advisoryRecs.filter(r => r.category === selectedCategory);
  }, [advisoryRecs, selectedCategory]);

  // 1. TRUE SPENDABLE BALANCE ANALYSIS
  const spendable: TrueSpendableResult = useMemo(() => {
    return calculateTrueSpendableBalance(data);
  }, [data]);

  // 2. RISK ALERTS
  const riskAlerts: RiskAlert[] = useMemo(() => {
    return analyzeFinancialRisks(data);
  }, [data]);

  // 3. FINANCIAL FREEDOM PROGRESS
  const freedom: FinancialFreedomProgress = useMemo(() => {
    return calculateFinancialFreedom(data);
  }, [data]);

  // 4. GOALS ACHIEVED & IN-PROGRESS EVALUATION
  const { completedGoals, inProgressGoals } = useMemo(() => {
    const goals = data.goals || [];
    const completed = goals.filter(g => goalSaved(g) >= g.target);
    const inProgress = goals.filter(g => goalSaved(g) < g.target);
    return { completedGoals: completed, inProgressGoals: inProgress };
  }, [data.goals]);

  // Status Color Helper
  const getStatusColor = (status: 'safe' | 'warning' | 'danger') => {
    if (status === 'safe') return 'var(--accent-income)';
    if (status === 'warning') return 'var(--finance-orange)';
    return 'var(--accent-expense)';
  };

  return (
    <Box sx={{
      width: '100%', minWidth: 0, mb: { xs: 2, sm: 4 }, display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 2.5 },
      '& svg': { flexShrink: 0 },
      '& > .MuiPaper-root': { borderRadius: 0, boxShadow: 'none' },
      '& .MuiChip-root:not(.MuiChip-clickable)': {
        borderRadius: '8px !important', height: 'auto', minHeight: 24, maxWidth: '100%', fontSize: 12
      },
      '& .MuiChip-root:not(.MuiChip-clickable) .MuiChip-label': {
        whiteSpace: 'normal', overflowWrap: 'anywhere', py: 0.375, lineHeight: 1.25
      }
    }}>
      {/* 1. SPEEDOMETER GAUGES CLUSTER */}
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 1.5, sm: 2.5 },
          borderRadius: '8px',
          bgcolor: 'background.paper',
          borderColor: 'var(--border-subtle)',
          boxShadow: '0 2px 10px rgba(0,0,0,0.04)'
        }}
      >
        <FinancialHealthGaugeCluster />
      </Paper>

      {/* 2. TRUE SPENDABLE CASH DIAGNOSTIC & BURN RATE */}
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 1.5, sm: 2.5 },
          borderRadius: '8px',
          bgcolor: 'background.paper',
          borderColor: 'var(--border-subtle)',
          boxShadow: '0 2px 10px rgba(0,0,0,0.04)'
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, flexWrap: 'wrap', gap: 1.5, mb: 2.5 }}>
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Zap size={20} color="var(--brand-primary)" />
              <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: { xs: 15, sm: 16.5 } }}>
                Số tiền có thể chi
              </Typography>
            </Box>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12 }}>
              Số dư sau khi trừ các khoản sắp đến hạn.
            </Typography>
          </Box>
          <Chip
            label={spendable.status === 'safe' ? "Thanh khoản an toàn" : spendable.status === 'warning' ? "Cảnh báo thắt chặt" : "Nguy cơ thâm hụt"}
            size="small"
            sx={{
              bgcolor: `${getStatusColor(spendable.status)}1A`,
              color: getStatusColor(spendable.status),
              fontWeight: 600,
              border: `1px solid ${getStatusColor(spendable.status)}4D`
            }}
          />
        </Box>

        {/* 4 CARDS: LIQUIDITY -> DEDUCTIONS -> TRUE BALANCE -> DAILY LIMIT (2/2 GRID ON MOBILE) */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, 1fr)' },
            gap: { xs: 1.25, sm: 2 },
            mb: { xs: 2, sm: 3 }
          }}
        >
          {/* Card 1: Total Liquid */}
          <Paper variant="outlined" sx={{ p: { xs: 1.25, sm: 2 }, borderRadius: '8px', bgcolor: 'var(--finance-cash-surface)', borderLeft: '4px solid var(--finance-cash)' }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: { xs: '0.68rem', sm: '0.75rem' }, lineHeight: 1.2, display: 'block' }}>
              1. TỔNG THANH KHOẢN
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 600, mt: 0.5, color: 'var(--finance-cash)', fontSize: { xs: '0.95rem', sm: '1.25rem' } }}>
              {<PrivateAmount>{money(spendable.liquidity)}</PrivateAmount>}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.35, fontSize: { xs: '0.65rem', sm: '0.75rem' } }}>
              Tiền mặt + Ngân hàng
            </Typography>
          </Paper>

          {/* Card 2: Committed Obligations */}
          <Paper variant="outlined" sx={{ p: { xs: 1.25, sm: 2 }, borderRadius: '8px', bgcolor: 'var(--finance-expense-surface)', borderLeft: '4px solid var(--finance-expense)' }}>
            <Typography variant="caption" sx={{ color: 'var(--finance-expense)', fontWeight: 600, fontSize: { xs: '0.68rem', sm: '0.75rem' }, lineHeight: 1.2, display: 'block' }}>
              2. (-) NGHĨA VỤ ĐÃ CAM KẾT
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 600, mt: 0.5, color: 'var(--finance-expense)', fontSize: { xs: '0.95rem', sm: '1.25rem' } }}>
              -{<PrivateAmount>{money(spendable.upcomingRecurringBills + spendable.creditCardDueBalance + spendable.debtsDueThisMonth)}</PrivateAmount>}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.35, fontSize: { xs: '0.65rem', sm: '0.75rem' } }}>
              Hóa đơn & Nợ đến hạn
            </Typography>
          </Paper>

          {/* Card 3: True Balance */}
          <Paper variant="outlined" sx={{ p: { xs: 1.25, sm: 2 }, borderRadius: '8px', bgcolor: spendable.status === 'safe' ? 'var(--finance-green-surface)' : spendable.status === 'warning' ? 'var(--finance-orange-surface)' : 'var(--finance-expense-surface)', borderLeft: `4px solid ${getStatusColor(spendable.status)}` }}>
            <Typography variant="caption" sx={{ color: getStatusColor(spendable.status), fontWeight: 600, fontSize: { xs: '0.68rem', sm: '0.75rem' }, lineHeight: 1.2, display: 'block' }}>
              3. (=) SỐ DƯ THỰC AN TOÀN
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 600, mt: 0.5, color: getStatusColor(spendable.status), fontSize: { xs: '0.95rem', sm: '1.25rem' } }}>
              {<PrivateAmount>{money(spendable.trueBalance)}</PrivateAmount>}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.35, fontSize: { xs: '0.65rem', sm: '0.75rem' } }}>
              Thực chi không sợ hụt
            </Typography>
          </Paper>

          {/* Card 4: Daily Limit & Burn Rate */}
          <Paper variant="outlined" sx={{ p: { xs: 1.25, sm: 2 }, borderRadius: '8px', bgcolor: 'var(--finance-purple-surface)', borderLeft: '4px solid var(--finance-purple)' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="caption" sx={{ color: 'var(--finance-purple)', fontWeight: 600, fontSize: { xs: '0.68rem', sm: '0.75rem' }, lineHeight: 1.2 }}>
                4. HẠN MỨC TIÊU/NGÀY
              </Typography>
              <Flame size={14} color="var(--finance-purple)" />
            </Box>
            <Typography variant="h6" sx={{ fontWeight: 600, mt: 0.5, color: 'var(--finance-purple)', fontSize: { xs: '0.95rem', sm: '1.25rem' } }}>
              {<PrivateAmount>{money(spendable.dailySafeToSpend)}</PrivateAmount>}<span style={{ fontSize: '0.7rem', fontWeight: 600 }}>/ngày</span>
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.35, fontSize: { xs: '0.65rem', sm: '0.75rem' } }}>
              Còn {spendable.daysRemainingInMonth} ngày trong tháng
            </Typography>
          </Paper>
        </Box>

        {/* BURN RATE STRIP */}
        <Box sx={{ p: 1.75, borderRadius: '8px', bgcolor: 'action.hover', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Flame size={17} color="#F59E0B" />
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              Tốc độ đốt tiền 7 ngày gần nhất: <strong>{<PrivateAmount>{money(spendable.burnRate7Days)}</PrivateAmount>}/ngày</strong>
            </Typography>
          </Box>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
            {spendable.burnRateDaysLeft < 999 ? (
              <span>Dự kiến cạn kiệt thanh khoản sau: <strong style={{ color: spendable.burnRateDaysLeft < 30 ? '#EF4444' : '#F59E0B' }}>{spendable.burnRateDaysLeft} ngày</strong> ({spendable.burnRateExhaustionDate})</span>
            ) : (
              <span>Thanh khoản dồi dào vững vàng (&gt;999 ngày)</span>
            )}
          </Typography>
        </Box>
      </Paper>

      {/* 3. ACTIVE RISK ALERTS & WARNINGS (DISTINCT RED/AMBER PALETTE) */}
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 1.5, sm: 2.5 },
          borderRadius: '8px',
          bgcolor: 'background.paper',
          borderColor: riskAlerts.length ? 'rgba(239, 68, 68, 0.35)' : 'var(--border-subtle)',
          borderLeft: riskAlerts.length ? '5px solid #EF4444' : '5px solid var(--accent-income)',
          boxShadow: '0 2px 10px rgba(0,0,0,0.04)'
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <Box
              sx={{
                width: 32,
                height: 32,
                borderRadius: '8px',
                bgcolor: riskAlerts.length ? 'rgba(239, 68, 68, 0.12)' : 'rgba(16, 185, 129, 0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <ShieldAlert size={18} color={riskAlerts.length ? "#EF4444" : "var(--accent-income)"} />
            </Box>
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: { xs: 15, sm: 16.5 }, color: riskAlerts.length ? '#DC2626' : 'var(--accent-income)' }}>
                Cảnh báo rủi ro ({riskAlerts.length})
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11.5 }}>
                Thiếu hụt dòng tiền và khoản quá hạn.
              </Typography>
            </Box>
          </Box>
          <IconButton size="small" aria-label="Cảnh báo rủi ro" aria-expanded={expandedAlerts} onClick={() => setExpandedAlerts(prev => !prev)}>
            {expandedAlerts ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </IconButton>
        </Box>

        <Collapse in={expandedAlerts}>
          {riskAlerts.length ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {riskAlerts.map(alert => {
                const isCritical = alert.level === 'critical';
                const isWarning = alert.level === 'warning';
                const color = isCritical ? 'var(--finance-expense)' : isWarning ? 'var(--finance-orange)' : 'var(--finance-cash)';
                const titleColor = color;
                return (
                  <Box
                    key={alert.id}
                    sx={{
                      p: 1.75,
                      borderRadius: '8px',
                      bgcolor: `${color}0D`,
                      border: `1px solid ${color}33`,
                      borderLeft: `4px solid ${color}`,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: { xs: 'flex-start', sm: 'center' },
                      flexDirection: { xs: 'column', sm: 'row' },
                      gap: 1.5
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.25 }}>
                      {isCritical ? (
                        <AlertTriangle size={18} color={color} style={{ marginTop: 2, flexShrink: 0 }} />
                      ) : (
                        <Info size={18} color={color} style={{ marginTop: 2, flexShrink: 0 }} />
                      )}
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: titleColor }}>
                          {alert.title}
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'text.secondary', mt: 0.25, display: 'block' }}>
                          {alert.description}
                        </Typography>
                      </Box>
                    </Box>

                    {alert.actionLabel && (
                      <Chip
                        label={alert.actionLabel}
                        size="small"
                        sx={{
                          fontWeight: 600,
                          fontSize: 11,
                          bgcolor: `${color}1A`,
                          color,
                          alignSelf: { xs: 'flex-end', sm: 'center' },
                          flexShrink: 0
                        }}
                      />
                    )}
                  </Box>
                );
              })}
            </Box>
          ) : (
            <Box sx={{ p: 2, textAlign: 'center', bgcolor: 'rgba(16, 185, 129, 0.06)', border: '1px solid rgba(16, 185, 129, 0.2)', borderRadius: '8px' }}>
              <CheckCircle2 size={24} color="var(--accent-income)" style={{ margin: '0 auto 8px auto' }} />
              <Typography variant="body2" sx={{ fontWeight: 600, color: 'var(--accent-income)' }}>
                Hệ thống ổn định: Chưa phát hiện rủi ro nợ xấu hoặc thâm hụt ngân sách
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.5 }}>
                Tất cả các chỉ số an toàn thanh khoản và danh mục đều nằm trong ngưỡng kiểm soát an toàn.
              </Typography>
            </Box>
          )}
        </Collapse>
      </Paper>

      {/* 4. SMART AI RECOMMENDATIONS & INVESTMENT ADVISORY */}
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 1.5, sm: 2.5 },
          borderRadius: '8px',
          bgcolor: 'background.paper',
          borderColor: 'rgba(16, 185, 129, 0.35)',
          borderLeft: '5px solid var(--accent-income)',
          boxShadow: '0 4px 20px rgba(0,0,0,0.03)'
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 0.75, mb: 1.5 }}>
          <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 600, fontSize: { xs: 15, sm: 17 } }}>
            Khuyến nghị tài chính
          </Typography>
          <Typography variant="body2" sx={{ color: 'var(--accent-income)', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
            Điểm cơ cấu {healthScore.totalScore}/100
          </Typography>
          <Typography variant="caption" sx={{ width: '100%', color: 'text.secondary' }}>
            {healthScore.evaluationText}
          </Typography>
        </Box>

        <ResponsiveFilterPanel title="Bộ lọc khuyến nghị" summary={`${selectedCategory === 'all' ? 'Tất cả khuyến nghị' : advisoryCategoryLabels[selectedCategory]} · ${filteredRecs.length} kết quả`} activeCount={Number(selectedCategory !== 'all')} onReset={() => setSelectedCategory('all')} inlineOnMobile>
        <Box role="group" aria-label="Lọc khuyến nghị" sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mb: 1.5 }}>
          {([
            ['all', `Tất cả (${advisoryRecs.length})`],
            ['investment', advisoryCategoryLabels.investment],
            ['budget', advisoryCategoryLabels.budget],
            ['defense', advisoryCategoryLabels.defense]
          ] as const).map(([id, label]) => (
            <Button
              key={id}
              size="small"
              aria-pressed={selectedCategory === id}
              onClick={() => setSelectedCategory(id)}
              sx={{
                minWidth: 0, minHeight: '8px !important', px: '8px !important', borderRadius: '0 !important', textTransform: 'none',
                fontSize: 12, borderBottom: '2px solid',
                borderColor: selectedCategory === id ? 'primary.main' : 'transparent',
                color: selectedCategory === id ? 'primary.main' : 'text.secondary'
              }}
            >
              {label}
            </Button>
          ))}
        </Box>

        </ResponsiveFilterPanel>
        {filteredRecs.length === 0 && (
          <Typography variant="body2" sx={{ color: 'text.secondary', py: 1 }}>Chưa có khuyến nghị trong mục này.</Typography>
        )}
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' }, gap: { xs: 1.5, sm: 2 } }}>
          {filteredRecs.map(rec => (
            <Paper
              key={rec.id}
              variant="outlined"
              onClick={() => setSelectedRec(rec)}
              sx={{
                p: { xs: 1.75, sm: 2.25 },
                borderRadius: 0,
                minWidth: 0,
                overflowWrap: 'anywhere',
                bgcolor: 'background.paper',
                border: '1px solid var(--border-subtle)',
                borderLeft: `4px solid ${rec.badgeColor}`,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 1.5,
                cursor: 'pointer',
                transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                '&:hover': {
                  borderColor: rec.badgeColor
                }
              }}
            >
              <Box>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 8px', mb: 1 }}>
                  <Chip label={advisoryCategoryLabels[rec.category]} size="small" sx={{ bgcolor: 'action.hover', color: 'text.secondary' }} />
                  <Chip label={rec.badge} size="small" sx={{ bgcolor: 'action.hover', color: 'text.primary' }} />
                  <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.primary', overflowWrap: 'anywhere' }}>
                    {rec.impactMetric}
                  </Typography>
                </Box>

                {/* Title */}
                <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary', fontSize: { xs: '0.85rem', sm: '0.925rem' }, lineHeight: 1.35, mb: 0.75 }}>
                  {rec.title}
                </Typography>

                {/* Summary */}
                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: { xs: '0.74rem', sm: '0.79rem' }, lineHeight: 1.45 }}>
                  {rec.summary}
                </Typography>
              </Box>

              {/* Action Button */}
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', borderTop: '1px solid var(--border-subtle)' }}>
                <Button
                  size="small"
                  variant="text"
                  endIcon={<ArrowRight size={14} />}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedRec(rec);
                  }}
                  sx={{
                    px: 0.5,
                    minHeight: '44px !important',
                    minWidth: 'auto',
                    fontWeight: 600,
                    fontSize: 12,
                    color: rec.badgeColor,
                    textTransform: 'none',
                    '&:hover': { bgcolor: 'transparent', textDecoration: 'underline' }
                  }}
                >
                  {rec.actionLabel}
                </Button>
              </Box>
            </Paper>
          ))}
        </Box>
      </Paper>

      {/* INTERACTIVE RECOMMENDATION ACTION MODAL */}
      <RecommendationActionModal
        open={Boolean(selectedRec)}
        recommendation={selectedRec}
        onClose={() => setSelectedRec(null)}
      />

      {/* 5. GOAL ACHIEVEMENTS & IN-PROGRESS MILESTONES (DISTINCT EMERALD & CYAN PALETTE) */}
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 1.5, sm: 2.5 },
          borderRadius: '8px',
          bgcolor: 'background.paper',
          borderColor: 'rgba(16, 185, 129, 0.35)',
          borderLeft: '5px solid var(--accent-income)',
          boxShadow: '0 2px 10px rgba(0,0,0,0.04)'
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 2 }}>
          <Box
            sx={{
              width: 32,
              height: 32,
              borderRadius: '8px',
              bgcolor: 'rgba(16, 185, 129, 0.12)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Trophy size={18} color="var(--accent-income)" />
          </Box>
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: { xs: 15, sm: 16.5 }, color: 'var(--accent-income)' }}>
              Mục tiêu tiết kiệm
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11.5 }}>
              Theo dõi các mục tiêu tài chính đã hoàn thành và tiến độ các mục tiêu đang bám đuổi
            </Typography>
          </Box>
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
          {/* Card: Đã đạt mục tiêu */}
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              borderRadius: '8px',
              bgcolor: 'rgba(16, 185, 129, 0.04)',
              border: '1px solid rgba(16, 185, 129, 0.25)'
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CheckCircle2 size={16} color="var(--accent-income)" />
                <Typography variant="body2" sx={{ fontWeight: 600, color: 'var(--accent-income)' }}>
                  Đã hoàn thành ({completedGoals.length})
                </Typography>
              </Box>
            </Box>
            {completedGoals.length > 0 ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 1 }}>
                {completedGoals.slice(0, 3).map(g => (
                  <Box key={g.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.primary' }}>
                      {g.name}
                    </Typography>
                    <Typography variant="caption" sx={{ fontWeight: 600, color: 'var(--accent-income)' }}>
                      <MoneyComparison actual={<PrivateAmount>{money(goalSaved(g))}</PrivateAmount>} reference={<PrivateAmount>{money(g.target)}</PrivateAmount>} color="var(--money-savings-accent)" /> (100%)
                    </Typography>
                  </Box>
                ))}
              </Box>
            ) : (
              <Typography variant="caption" sx={{ color: 'text.secondary', mt: 0.5, display: 'block' }}>
                Tiếp tục tích lũy kiên trì để chinh phục cột mốc mục tiêu đầu tiên!
              </Typography>
            )}
          </Paper>

          {/* Card: Đang thực hiện */}
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              borderRadius: '8px',
              bgcolor: 'transparent',
              border: '1px solid var(--border-subtle)'
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <TrendingUp size={16} color="var(--finance-cash)" />
                <Typography variant="body2" sx={{ fontWeight: 600, color: 'var(--finance-cash)' }}>
                  Đang thực hiện ({inProgressGoals.length})
                </Typography>
              </Box>
            </Box>
            {inProgressGoals.length > 0 ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25, mt: 1 }}>
                {inProgressGoals.slice(0, 2).map(g => {
                  const saved = goalSaved(g);
                  const pct = Math.min(100, Math.round((saved / (g.target || 1)) * 100));
                  return (
                    <Box key={g.id}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                        <Typography variant="caption" sx={{ fontWeight: 600 }}>
                          {g.name}
                        </Typography>
                        <Typography variant="caption" sx={{ fontWeight: 600, color: 'var(--money-savings-accent)' }}>
                          <MoneyComparison actual={<PrivateAmount>{money(saved)}</PrivateAmount>} reference={<PrivateAmount>{money(g.target)}</PrivateAmount>} color="var(--money-savings-accent)" /> ({pct}%)
                        </Typography>
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={pct}
                        aria-label={`Tiến độ mục tiêu ${g.name}`}
                        sx={{
                          height: 6,
                          borderRadius: 3,
                          bgcolor: 'var(--progress-track)',
                          '& .MuiLinearProgress-bar': { bgcolor: 'var(--money-savings-accent)', borderRadius: 3 }
                        }}
                      />
                    </Box>
                  );
                })}
              </Box>
            ) : (
              <Typography variant="caption" sx={{ color: 'text.secondary', mt: 0.5, display: 'block' }}>
                Chưa có mục tiêu đang thực hiện. Hãy tạo mục tiêu mới trong Sổ Tiết Kiệm!
              </Typography>
            )}
          </Paper>
        </Box>
      </Paper>

      {/* 6. FUTURE OUTLOOK & FINANCIAL FREEDOM ROADMAP */}
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 1.5, sm: 2.5 },
          borderRadius: '8px',
          bgcolor: 'background.paper',
          borderColor: 'var(--border-subtle)',
          borderLeft: '5px solid var(--finance-cash)',
          boxShadow: '0 2px 10px rgba(0,0,0,0.04)'
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <Box
              sx={{
                width: 32,
                height: 32,
                borderRadius: '8px',
                bgcolor: 'var(--finance-cash-surface)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Compass size={18} color="var(--finance-cash)" />
            </Box>
            <Box sx={{ p: 1.25, borderRadius: '8px', bgcolor: 'var(--finance-cash-surface)' }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: { xs: 15, sm: 16.5 }, color: 'var(--finance-cash)' }}>
                Lộ trình tự do tài chính
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11.5 }}>
                Ước tính thời gian có thể trang trải chi phí.
              </Typography>
            </Box>
          </Box>
          <IconButton size="small" aria-label="Lộ trình tự do tài chính" aria-expanded={expandedFuture} onClick={() => setExpandedFuture(prev => !prev)}>
            {expandedFuture ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </IconButton>
        </Box>

        <Collapse in={expandedFuture}>
          {/* Freedom Metrics Strip */}
          <Box
            sx={{
              p: 2,
              borderRadius: '8px',
              bgcolor: 'transparent',
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' },
              gap: 2,
              mb: 3
            }}
          >
            <Box sx={{ p: 1.25, borderRadius: '8px', bgcolor: 'var(--finance-cash-surface)' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                TỶ LỆ TỰ DO TÀI CHÍNH
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 600, color: 'var(--finance-cash)', mt: 0.5 }}>
                {freedom.freedomRatio}%
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                Thu nhập thụ động / Chi phí thiết yếu
              </Typography>
            </Box>

            <Box sx={{ p: 1.25, borderRadius: '8px', bgcolor: 'var(--finance-green-surface)' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                THU NHẬP THỤ ĐỘNG/THÁNG
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 600, color: 'var(--accent-income)', mt: 0.5 }}>
                {<PrivateAmount>{money(freedom.monthlyPassiveIncome)}</PrivateAmount>}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                Từ cổ tức, lãi tiền gửi, tiền thuê
              </Typography>
            </Box>

            <Box sx={{ p: 1.25, borderRadius: '8px', bgcolor: 'var(--finance-purple-surface)' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                SỐ THÁNG TỰ DO DỰ KIẾN
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 600, color: 'var(--finance-purple)', mt: 0.5 }}>
                {freedom.freedomRunwayMonths > 999 ? '∞ Vô hạn' : `${freedom.freedomRunwayMonths} tháng`}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                Duy trì sống tự do không cần làm việc
              </Typography>
            </Box>
          </Box>

          {/* 4 STAGES ROADMAP */}
          <Typography variant="body2" sx={{ fontWeight: 600, mb: 1.5, color: 'text.primary' }}>
            Hành trình 4 Cột mốc Vững bền:
          </Typography>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, 1fr)' },
              gap: { xs: 1, sm: 1.5 }
            }}
          >
            {/* Stage 1 */}
            <Box sx={{ p: { xs: 1.1, sm: 1.5 }, borderRadius: '8px', border: '1px solid var(--border-subtle)', bgcolor: 'var(--finance-cash-surface)', borderLeft: '3px solid var(--finance-cash)' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5, flexWrap: 'wrap' }}>
                <Chip label="Cột mốc 1" size="small" sx={{ height: 18, fontSize: 9.5, fontWeight: 600, bgcolor: 'var(--finance-cash-surface)', color: 'var(--finance-cash)' }} />
                <Typography variant="body2" sx={{ fontWeight: 600, color: 'var(--finance-cash)', fontSize: { xs: '0.78rem', sm: '0.875rem' } }}>
                  Phòng thủ an toàn
                </Typography>
              </Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: { xs: '0.68rem', sm: '0.75rem' } }}>
                Xây dựng quỹ khẩn cấp đủ 3–6 tháng chi phí sinh hoạt.
              </Typography>
            </Box>

            {/* Stage 2 */}
            <Box sx={{ p: { xs: 1.1, sm: 1.5 }, borderRadius: '8px', border: '1px solid var(--border-subtle)', bgcolor: 'var(--finance-yellow-surface)', borderLeft: '3px solid var(--finance-yellow)' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5, flexWrap: 'wrap' }}>
                <Chip label="Cột mốc 2" size="small" sx={{ height: 18, fontSize: 9.5, fontWeight: 600, bgcolor: 'var(--finance-yellow-surface)', color: 'var(--finance-yellow)' }} />
                <Typography variant="body2" sx={{ fontWeight: 600, color: 'var(--finance-yellow)', fontSize: { xs: '0.78rem', sm: '0.875rem' } }}>
                  Sạch nợ tiêu dùng
                </Typography>
              </Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: { xs: '0.68rem', sm: '0.75rem' } }}>
                Xóa sạch dư nợ thẻ tín dụng và các khoản nợ lãi suất cao.
              </Typography>
            </Box>

            {/* Stage 3 */}
            <Box sx={{ p: { xs: 1.1, sm: 1.5 }, borderRadius: '8px', border: '1px solid var(--border-subtle)', bgcolor: 'var(--finance-purple-surface)', borderLeft: '3px solid var(--finance-purple)' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5, flexWrap: 'wrap' }}>
                <Chip label="Cột mốc 3" size="small" sx={{ height: 18, fontSize: 9.5, fontWeight: 600, bgcolor: 'var(--finance-purple-surface)', color: 'var(--finance-purple)' }} />
                <Typography variant="body2" sx={{ fontWeight: 600, color: 'var(--finance-purple)', fontSize: { xs: '0.78rem', sm: '0.875rem' } }}>
                  Tăng tốc tích sản
                </Typography>
              </Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: { xs: '0.68rem', sm: '0.75rem' } }}>
                Đạt tỷ lệ tiết kiệm &gt; 30%, dòng tiền thụ động bù đắp 50% chi phí.
              </Typography>
            </Box>

            {/* Stage 4 */}
            <Box sx={{ p: { xs: 1.1, sm: 1.5 }, borderRadius: '8px', border: '1px solid var(--border-subtle)', bgcolor: 'var(--finance-green-surface)', borderLeft: '3px solid var(--finance-green)' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5, flexWrap: 'wrap' }}>
                <Chip label="Cột mốc 4" size="small" sx={{ height: 18, fontSize: 9.5, fontWeight: 600, bgcolor: 'var(--finance-green-surface)', color: 'var(--finance-green)' }} />
                <Typography variant="body2" sx={{ fontWeight: 600, color: 'var(--finance-green)', fontSize: { xs: '0.78rem', sm: '0.875rem' } }}>
                  Tự do tài chính
                </Typography>
              </Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: { xs: '0.68rem', sm: '0.75rem' } }}>
                Dòng tiền thụ động &gt; 100% tổng chi tiêu tối thiểu hàng tháng.
              </Typography>
            </Box>
          </Box>
        </Collapse>
      </Paper>
    </Box>
  );
}
