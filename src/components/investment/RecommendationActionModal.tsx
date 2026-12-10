import {
  Dialog,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  Chip,
  IconButton,
  LinearProgress
} from '@mui/material';
import {
  Sparkles,
  ArrowRight,
  X,
  TrendingUp,
  Lightbulb
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { AdvisoryRecommendation } from '../../lib/investmentAdvisoryEngine';

interface RecommendationActionModalProps {
  open: boolean;
  recommendation: AdvisoryRecommendation | null;
  onClose: () => void;
  onActionComplete?: (recId: string) => void;
}

export function RecommendationActionModal({
  open,
  recommendation,
  onClose,
  onActionComplete
}: RecommendationActionModalProps) {
  const navigate = useNavigate();

  if (!recommendation) return null;

  const handleExecuteAction = () => {
    if (onActionComplete) {
      onActionComplete(recommendation.id);
    }
    onClose();
    if (recommendation.targetPath) {
      navigate(recommendation.targetPath);
    }
  };

  const sim = recommendation.simulationData;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: '8px',
            bgcolor: 'background.paper',
            border: '1px solid var(--border-subtle)',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.25)',
            overflow: 'hidden'
          }
        }
      }}
    >
      {/* HEADER STRIP */}
      <Box
        sx={{
          px: 3,
          pt: 2.5,
          pb: 2,
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 1.5,
          bgcolor: 'action.hover'
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
          <Box
            sx={{
              width: 38,
              height: 38,
              borderRadius: '8px',
              bgcolor: `${recommendation.badgeColor}1A`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: recommendation.badgeColor,
              flexShrink: 0
            }}
          >
            <Sparkles size={20} />
          </Box>
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.25 }}>
              <Chip
                label={recommendation.categoryLabel}
                size="small"
                sx={{
                  height: 20,
                  fontSize: 10,
                  fontWeight: 600,
                  letterSpacing: '0.04em',
                  bgcolor: `${recommendation.badgeColor}15`,
                  color: recommendation.badgeColor
                }}
              />
              <Chip
                label={recommendation.badge}
                size="small"
                sx={{
                  height: 20,
                  fontSize: 10.5,
                  fontWeight: 600,
                  bgcolor: 'action.selected'
                }}
              />
            </Box>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
              AI Personal CFO · Đề xuất chiến lược tối ưu
            </Typography>
          </Box>
        </Box>

        <IconButton size="small" onClick={onClose} sx={{ color: 'text.secondary' }}>
          <X size={18} />
        </IconButton>
      </Box>

      <DialogContent sx={{ p: { xs: 2.5, sm: 3 } }}>
        {/* TITLE */}
        <Typography variant="h6" sx={{ fontWeight: 600, fontSize: { xs: 16, sm: 18 }, lineHeight: 1.35, mb: 1.5 }}>
          {recommendation.title}
        </Typography>

        {/* SUMMARY CALLOUT */}
        <Box
          sx={{
            p: 2,
            borderRadius: '8px',
            bgcolor: `${recommendation.badgeColor}0D`,
            borderLeft: `4px solid ${recommendation.badgeColor}`,
            mb: 2.5
          }}
        >
          <Typography variant="body2" sx={{ color: 'text.primary', fontWeight: 600, lineHeight: 1.5 }}>
            {recommendation.summary}
          </Typography>
        </Box>

        {/* DETAILED INSIGHT */}
        <Box sx={{ mb: 2.5 }}>
          <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.75 }}>
            <Lightbulb size={13} color={recommendation.badgeColor} />
            Phân tích & Lý do khuyến nghị
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', lineHeight: 1.6 }}>
            {recommendation.detailedInsight}
          </Typography>
        </Box>

        {/* SIMULATION BEFORE VS AFTER (IF AVAILABLE) */}
        {sim && (
          <Box
            sx={{
              p: 2,
              borderRadius: '8px',
              bgcolor: 'action.hover',
              border: '1px solid var(--border-subtle)',
              mb: 2.5
            }}
          >
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.primary', display: 'block', mb: 1.5 }}>
              📊 Dự phóng tác động tài chính (Mô phỏng tự động)
            </Typography>

            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5, mb: sim.recommendedAllocation ? 2 : 0 }}>
              <Box sx={{ p: 1.5, borderRadius: '8px', bgcolor: 'background.paper', border: '1px solid var(--border-subtle)' }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: 11 }}>
                  {sim.beforeLabel}
                </Typography>
                <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.secondary', mt: 0.25 }}>
                  {sim.beforeValue}
                </Typography>
              </Box>

              <Box sx={{ p: 1.5, borderRadius: '8px', bgcolor: 'background.paper', border: '1px solid #10B981', borderLeft: '3px solid #10B981' }}>
                <Typography variant="caption" sx={{ color: '#059669', display: 'block', fontSize: 11, fontWeight: 600 }}>
                  {sim.afterLabel}
                </Typography>
                <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#10B981', mt: 0.25 }}>
                  {sim.afterValue}
                </Typography>
              </Box>
            </Box>

            {/* Allocation bars if available */}
            {sim.recommendedAllocation && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 1 }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11.5 }}>
                  Cơ cấu danh mục đề xuất:
                </Typography>
                {sim.recommendedAllocation.map((item, idx) => (
                  <Box key={idx}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.25, fontSize: 11 }}>
                      <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.primary' }}>
                        {item.label}
                      </Typography>
                      <Typography variant="caption" sx={{ fontWeight: 600, color: item.color }}>
                        Hiện tại {item.currentPct}% → Mục tiêu {item.targetPct}%
                      </Typography>
                    </Box>
                    <LinearProgress
                      variant="determinate"
                      value={item.targetPct}
                      sx={{
                        height: 5,
                        borderRadius: 3,
                        bgcolor: 'action.selected',
                        '& .MuiLinearProgress-bar': { bgcolor: item.color, borderRadius: 3 }
                      }}
                    />
                  </Box>
                ))}
              </Box>
            )}
          </Box>
        )}

        {/* IMPACT BANNER */}
        <Box
          sx={{
            p: 1.5,
            borderRadius: '8px',
            bgcolor: `${recommendation.impactColor}12`,
            border: `1px solid ${recommendation.impactColor}33`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <TrendingUp size={18} color={recommendation.impactColor} />
            <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>
              Ước tính giá trị mang lại:
            </Typography>
          </Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 600, color: recommendation.impactColor }}>
            {recommendation.impactMetric}
          </Typography>
        </Box>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2, bgcolor: 'action.hover', borderTop: '1px solid var(--border-subtle)', gap: 1 }}>
        <Button variant="outlined" onClick={onClose} sx={{ textTransform: 'none', fontWeight: 600, color: 'text.secondary' }}>
          Để sau
        </Button>
        <Button
          variant="contained"
          onClick={handleExecuteAction}
          endIcon={<ArrowRight size={16} />}
          sx={{
            bgcolor: '#10B981',
            color: '#FFFFFF',
            fontWeight: 600,
            textTransform: 'none',
            px: 2.5,
            '&:hover': { bgcolor: '#059669' }
          }}
        >
          {recommendation.actionLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
