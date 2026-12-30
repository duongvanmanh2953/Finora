import { useEffect, useRef, useState } from 'react';
import { Box, Typography, Paper, useTheme } from '@mui/material';
import { InfoButton } from '../common/InfoButton';
import gsap from 'gsap';
import { FINORA_TOKENS } from '../../theme/designTokens';

export interface GaugeZone {
  min: number;
  max: number;
  color: string;
  label: string;
  darkColor: string;
  contrastLight: string;
  contrastDark: string;
  surfaceLight: string;
  surfaceDark: string;
}

export interface SemiCircleGaugeProps {
  compact?: boolean;
  score: number; // 0 to 100
  targetScore?: number; // target benchmark, e.g. 80
  title: string;
  subtitle?: string;
  formulaExplanation?: string;
  factors?: { label: string; impact: string; isPositive?: boolean }[];
  recommendation?: string;
  size?: number; // default width 220
  inverted?: boolean;
  unitLabel?: string; // default '/100'
}

const HEALTH_ZONES: GaugeZone[] = FINORA_TOKENS.financialHealth.zones.map(zone => ({
  min: zone.min,
  max: zone.max,
  label: zone.label,
  color: zone.light,
  darkColor: zone.dark,
  contrastLight: zone.contrastLight,
  contrastDark: zone.contrastDark,
  surfaceLight: zone.surfaceLight,
  surfaceDark: zone.surfaceDark
}));

const RISK_ZONES: GaugeZone[] = [
  ...HEALTH_ZONES.map((zone, index) => {
    const riskZone = HEALTH_ZONES[HEALTH_ZONES.length - 1 - index];
    const riskLabels = ['Rất an toàn', 'An toàn', 'Ổn định', 'Cần chú ý', 'Rủi ro cao', 'Báo động'];
    return { ...riskZone, min: zone.min, max: zone.max, label: riskLabels[index] };
  })
];

export function SemiCircleGauge({
  compact = false,
  score,
  targetScore = 80,
  title,
  subtitle,
  formulaExplanation,
  factors = [],
  recommendation,
  size = 220,
  inverted = false,
  unitLabel = '/100'
}: SemiCircleGaugeProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));
  const zones = inverted ? RISK_ZONES : HEALTH_ZONES;

  // Geometry
  const strokeWidth = 14;
  const pad = 12;
  const radius = (size - strokeWidth * 2) / 2;
  const centerX = size / 2;
  const centerY = size / 2;

  // Mathematical target angle:
  // At score 0 -> -90deg from North (points West / 9 o'clock)
  // At score 50 -> 0deg from North (points North / 12 o'clock)
  // At score 100 -> +90deg from North (points East / 3 o'clock)
  const targetAngle = -90 + (clampedScore / 100) * 180;

  // Animated display score for count-up
  const [displayScore, setDisplayScore] = useState(0);

  // Refs for GSAP
  const needleRef = useRef<SVGGElement | null>(null);
  const tweenRef = useRef<gsap.core.Tween | null>(null);
  const animObj = useRef({ scoreVal: 0, angleVal: -90 });

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setDisplayScore(clampedScore);
      if (needleRef.current) {
        needleRef.current.setAttribute('transform', `rotate(${targetAngle}, ${centerX}, ${centerY})`);
      }
      return;
    }

    if (tweenRef.current) tweenRef.current.kill();

    // GSAP Tween on SVG rotate attribute with mathematically locked (centerX, centerY) pivot
    tweenRef.current = gsap.to(animObj.current, {
      scoreVal: clampedScore,
      angleVal: targetAngle,
      duration: 1.15,
      ease: 'power2.out',
      onUpdate: () => {
        const curAngle = animObj.current.angleVal;
        const curScore = Math.round(animObj.current.scoreVal);
        setDisplayScore(curScore);

        if (needleRef.current) {
          // Native SVG attribute: 100% immune to CSS transform-box/transform-origin browser deviations
          needleRef.current.setAttribute('transform', `rotate(${curAngle}, ${centerX}, ${centerY})`);
        }
      }
    });

    return () => {
      if (tweenRef.current) tweenRef.current.kill();
    };
  }, [clampedScore, targetAngle, centerX, centerY]);

  // Determine active zone based on current animated displayScore
  const activeIndex = zones.findIndex(
    z => displayScore >= z.min && (displayScore < z.max || (displayScore === 100 && z.max === 100))
  );
  const currentActiveZone = zones[activeIndex >= 0 ? activeIndex : 0];
  const activeDisplayColor = isDark ? currentActiveZone.darkColor : currentActiveZone.color;

  const polarToCartesian = (cx: number, cy: number, r: number, angleInDegrees: number) => {
    const angleInRadians = (angleInDegrees * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(angleInRadians),
      y: cy + r * Math.sin(angleInRadians)
    };
  };

  const describeArc = (cx: number, cy: number, r: number, startAngle: number, endAngle: number) => {
    const start = polarToCartesian(cx, cy, r, endAngle);
    const end = polarToCartesian(cx, cy, r, startAngle);
    const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
    return ['M', start.x, start.y, 'A', r, r, 0, largeArcFlag, 0, end.x, end.y].join(' ');
  };

  // 5 equal contiguous segments (36 degrees each: -180deg to 0deg)
  const zoneArcs = zones.map((z, idx) => {
    const segmentSize = 180 / zones.length;
    const seamGap = 1.7;
    const startAngle = -180 + idx * segmentSize + seamGap;
    const endAngle = -180 + (idx + 1) * segmentSize - seamGap;
    return {
      ...z,
      d: describeArc(centerX, centerY, radius, startAngle, endAngle)
    };
  });

  return (
    <Paper
      data-health-tone="true"
      elevation={0}
      sx={{
        p: compact ? { xs: 1.5, sm: 2 } : { xs: 2, sm: 2.5 },
        borderRadius: { xs: '12px', sm: '14px' },
        border: '1px solid',
        borderColor: 'var(--border-subtle)',
        '--health-tone-border': 'var(--border-subtle)',
        '--health-tone-surface': 'var(--bg-surface)',
        bgcolor: 'var(--bg-surface)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-start',
        gap: compact ? { xs: 1, sm: 1.5 } : { xs: 1.5, sm: 2 },
        minWidth: 0,
        width: '100%',
        maxWidth: '100%',
        boxSizing: 'border-box',
        transition: 'border-color 160ms ease, box-shadow 160ms ease, background-color 160ms ease',
        '&:hover': {
          borderColor: activeDisplayColor,
          boxShadow: isDark
            ? `0 1px 0 rgba(255,255,255,.07) inset, 0 0 0 1px ${activeDisplayColor}40, 0 10px 24px -14px ${activeDisplayColor}70`
            : `0 1px 0 rgba(255,255,255,.92) inset, 0 0 0 1px ${activeDisplayColor}45, 0 10px 22px -14px ${activeDisplayColor}80`
        }
      }}
    >
      {/* Header: Title, Subtitle & Info Tooltip */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', minWidth: 0 }}>
        <Box sx={{ minWidth: 0, mr: 0.5 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.primary', fontSize: compact ? '0.875rem' : '0.9rem', lineHeight: 1.25, display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden' }}>
            {title}
          </Typography>
          {subtitle && (
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: compact ? '0.75rem' : '0.8125rem', lineHeight: 1.25, display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden' }}>
              {subtitle}
            </Typography>
          )}
        </Box>

        {formulaExplanation && (
          <InfoButton title={title} content={formulaExplanation} />
        )}
      </Box>

      {/* Speedometer Gauge Visual with Locked Axis and Vivid Active Zone Illumination */}
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', my: 0.5, width: '100%', maxWidth: '100%', minWidth: 0 }}>
        <svg
          width="100%"
          height={size / 2 + 18 + pad * 2}
          viewBox={`-${pad} -${pad} ${size + pad * 2} ${size / 2 + 18 + pad * 2}`}
          style={{ width: '100%', maxWidth: size, height: 'auto', display: 'block', overflow: 'visible' }}
        >
      {/* Fixed color stops with physical gaps keep neighboring hues crisp on every display. */}
          {zoneArcs.map((arc, i) => {
            const isActive = i === (activeIndex >= 0 ? activeIndex : 0);
            return (
              <g key={i}>
                {/* Sharp arc segment */}
                <path
                  d={arc.d}
                  fill="none"
                  stroke={isActive ? activeDisplayColor : arc.color}
                  strokeWidth={isActive ? strokeWidth + 2.5 : strokeWidth - 2}
                  strokeLinecap="butt"
                  opacity={isActive ? 1 : isDark ? 0.72 : 0.78}
                  style={{
                    transition: 'stroke-width 0.2s ease, opacity 0.2s ease'
                  }}
                />
              </g>
            );
          })}

          {/* 2. LAYER 2: Rotating Needle (Strictly positioned UNDER pivot cap, locked on cx/cy) */}
          <g ref={needleRef} transform={`rotate(${targetAngle}, ${centerX}, ${centerY})`}>
            {/* Needle Body Shadow */}
            <polygon
              points={`${centerX - 3.5},${centerY} ${centerX + 3.5},${centerY} ${centerX},${centerY - radius + 4}`}
              fill="rgba(0,0,0,0.3)"
              transform="translate(1, 1)"
            />
            {/* Needle Body colored to match active zone */}
            <polygon
              points={`${centerX - 3},${centerY} ${centerX + 3},${centerY} ${centerX},${centerY - radius + 4}`}
              fill={activeDisplayColor}
            />
            {/* Needle Center Anchor Extension */}
            <circle cx={centerX} cy={centerY} r={6} fill={activeDisplayColor} />
          </g>

          {/* 3. LAYER 3: Center Pivot Cap (Rendered strictly on TOP of the needle) */}
          <circle
            cx={centerX}
            cy={centerY}
            r={8.5}
            fill={isDark ? '#0F172A' : '#20373E'}
            stroke={activeDisplayColor}
            strokeWidth={1.5}
          />
          <circle cx={centerX} cy={centerY} r={4} fill={activeDisplayColor} />
        </svg>

        {/* Value and Zone Badge sitting cleanly under the speedometer */}
        <Box sx={{ textAlign: 'center', mt: compact ? 0.75 : 1.25 }}>
          <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 0.5 }}>
            <Typography
              variant="h4"
              sx={{
                fontWeight: 600,
                color: activeDisplayColor,
                letterSpacing: '-0.02em',
                lineHeight: 1,
                fontSize: { xs: '1.45rem', sm: '2rem' },
                fontFeatureSettings: '"tnum"'
              }}
            >
              {displayScore}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.85rem' }}>
              {unitLabel}
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: compact ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: compact ? 0.5 : 0.75, mt: 0.75 }}>
            <Typography
              variant="caption"
              sx={{
                px: 1.25,
                py: 0.35,
                borderRadius: '4px',
                fontWeight: 600,
                fontSize: '0.78rem',
                bgcolor: activeDisplayColor,
                color: isDark ? currentActiveZone.contrastDark : currentActiveZone.contrastLight,
                border: 0,
                boxShadow: '0 1px 0 rgba(255,255,255,0.22) inset, 0 1px 3px rgba(47,48,42,0.18)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.5
              }}
            >
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor', opacity: 0.8 }} />
              {currentActiveZone.label}
            </Typography>

            {targetScore && (
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}>
                Mục tiêu: ≥{targetScore}
              </Typography>
            )}
          </Box>
        </Box>
      </Box>

      <Box component={compact ? 'details' : 'div'} sx={{ minWidth: 0, display: 'grid', gap: 1.5,
        ...(compact && { borderTop: '1px solid', borderColor: 'divider', pt: 0.5,
          '& > summary': { cursor: 'pointer', minHeight: 36, display: 'list-item', alignContent: 'center', fontSize: 13, color: 'text.secondary',
            '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 } } }) }}>
      {compact && <summary>Xem phân tích</summary>}
      {/* Factors / Driver details if provided */}
      {factors.length > 0 && (
        <Box sx={{ pt: 1, minWidth: 0 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, minWidth: 0 }}>
            {factors.map((f, i) => (
            <Box key={i} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8125rem', minWidth: 0, gap: 1, px: 0.85, py: 0.65, borderRadius: '6px', bgcolor: isDark ? 'rgba(255,255,255,0.055)' : '#F4EAE7', boxShadow: isDark ? 'inset 0 1px 0 rgba(255,255,255,0.035)' : '0 1px 0 rgba(255,255,255,0.82) inset, 0 1px 2px rgba(83,55,48,0.08)' }}>
                <Typography variant="caption" sx={{ color: 'text.primary', fontSize: 'inherit', overflowWrap: 'anywhere', minWidth: 0 }}>
                  {f.label}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 600,
                    fontSize: 'inherit',
                    flexShrink: 0,
                    color: isDark ? (f.isPositive ? '#83E7A5' : '#FF929B') : (f.isPositive ? '#14532D' : '#7F1D2A'),
                    bgcolor: isDark ? (f.isPositive ? 'rgba(52,211,153,0.18)' : 'rgba(248,113,113,0.18)') : (f.isPositive ? '#DCEFE2' : '#F1E2DF'),
                    borderRadius: '4px',
                    px: 0.65,
                    py: 0.2
                  }}
                >
                  {f.impact}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {/* Action Recommendation */}
      {recommendation && (
        <Typography
          variant="caption"
          sx={{
            display: 'block',
            p: 1,
            borderRadius: '6px',
            bgcolor: isDark ? currentActiveZone.surfaceDark : currentActiveZone.surfaceLight,
            color: 'text.primary',
            fontSize: '0.8125rem',
            lineHeight: 1.4,
            boxShadow: isDark ? 'inset 0 1px 0 rgba(255,255,255,0.035)' : '0 1px 0 rgba(255,255,255,0.76) inset, 0 1px 2px rgba(47,48,42,0.08)',
            wordBreak: 'break-word',
            minWidth: 0
          }}
        >
          {recommendation}
        </Typography>
      )}
      </Box>
    </Paper>
  );
}
