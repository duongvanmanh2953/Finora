import { useState } from 'react';
import { PrivateAmount } from '../common/PrivateAmount';
import {
  Box,
  Paper,
  Typography,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Slider,
  useMediaQuery
} from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import AutoGraphRounded from '@mui/icons-material/AutoGraphRounded';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  Legend,
  CartesianGrid
} from 'recharts';

import { money } from '../../lib/finance';
import { generateThreeScenarioProjections } from '../../lib/investmentProjectionEngine';
import { FullscreenModal, FullscreenButton, FullscreenChartContent } from '../ui/FullscreenModal';

interface AssetProjectionSectionProps {
  currentNetWorth: number;
  initialMonthlySavings?: number;
  initialExpectedRate?: number;
}

export function AssetProjectionSection({
  currentNetWorth,
  initialMonthlySavings = 5000000,
  initialExpectedRate = 8.5
}: AssetProjectionSectionProps) {
  const [monthlySavings, setMonthlySavings] = useState<number>(initialMonthlySavings);
  const [expectedRate, setExpectedRate] = useState<number>(initialExpectedRate);
  const [inflationRate, setInflationRate] = useState<number>(3.5);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const isCompactViewport = useMediaQuery('(max-width: 599.98px)');

  const projections = generateThreeScenarioProjections(
    currentNetWorth,
    monthlySavings,
    expectedRate,
    inflationRate
  );

  const chartData = projections.map(p => ({
    name: p.milestoneLabel,
    vonTichLuy: p.cumulativeSelfSaved,
    thanTrong: p.conservativeValue,
    coSo: p.baseValue,
    tichCuc: p.optimisticValue,
    sucMuaThucTe: p.purchasingPowerAdjusted
  }));

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const dataPoint = payload[0].payload;
      return (
        <Paper
          elevation={4}
          sx={{
            p: 1.5,
            borderRadius: '4px',
            bgcolor: 'background.paper',
            border: '1px solid',
            borderColor: 'divider',
            fontSize: '0.8rem',
            minWidth: 220
          }}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.75 }}>
            Mốc thời gian: {label}
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
              <span style={{ color: '#64748B' }}>Vốn tự tích lũy:</span>
              <strong>{<PrivateAmount>{money(dataPoint.vonTichLuy)}</PrivateAmount>}</strong>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
              <span style={{ color: 'var(--chart-net)' }}>Kịch bản Thận trọng:</span>
              <strong>{<PrivateAmount>{money(dataPoint.thanTrong)}</PrivateAmount>}</strong>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
              <span style={{ color: 'var(--accent-income)' }}>Kịch bản Cơ sở ({expectedRate}%):</span>
              <strong style={{ color: 'var(--accent-income)' }}>{<PrivateAmount>{money(dataPoint.coSo)}</PrivateAmount>}</strong>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
              <span style={{ color: 'var(--brand-accent)' }}>Kịch bản Tích cực:</span>
              <strong>{<PrivateAmount>{money(dataPoint.tichCuc)}</PrivateAmount>}</strong>
            </Box>
            <Box sx={{ pt: 0.75, borderTop: '1px solid', borderColor: 'divider', display: 'flex', justifyContent: 'space-between', gap: 2 }}>
              <span style={{ color: 'var(--accent-warning)' }}>Sức mua sau lạm phát:</span>
              <strong style={{ color: 'var(--accent-warning)' }}>{<PrivateAmount>{money(dataPoint.sucMuaThucTe)}</PrivateAmount>}</strong>
            </Box>
          </Box>
        </Paper>
      );
    }
    return null;
  };

  const renderProjectionChart = (width: number | `${number}%` = '100%', height: number | `${number}%` = 280) => (
    <Box sx={{ width: '100%', height: height, minHeight: typeof height === 'number' ? height : 300, minWidth: 0, overflow: 'hidden' }}>
      <ResponsiveContainer width={width} height={height}>
        <LineChart data={chartData} margin={{ top: 16, right: isCompactViewport ? 8 : 22, left: 0, bottom: 16 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
          <XAxis dataKey="name" stroke="var(--text-secondary)" tick={{ fontSize: 12, fill: 'var(--text-secondary)', fontWeight: 600 }} tickMargin={8} />
          <YAxis
            tickFormatter={v => `${(v / 1000000).toFixed(0)}tr`}
            stroke="var(--text-secondary)"
            tick={{ fontSize: 11, fill: 'var(--text-secondary)', fontWeight: 600 }}
            width={isCompactViewport ? 48 : 66}
            tickMargin={8}
          />
          <RechartsTooltip content={<CustomTooltip />} />
          <Legend
            wrapperStyle={{ fontSize: '0.74rem', fontWeight: 600, paddingTop: '8px' }}
            formatter={value => (
              <span style={{ color: 'inherit' }}>
                {value === 'vonTichLuy'
                  ? 'Vốn tự tích lũy'
                  : value === 'thanTrong'
                  ? 'Kịch bản Thận trọng'
                  : value === 'coSo'
                  ? `Kịch bản Cơ sở (${expectedRate}%)`
                  : value === 'tichCuc'
                  ? 'Kịch bản Tích cực'
                  : 'Sức mua sau lạm phát'}
              </span>
            )}
          />
          <Line type="monotone" dataKey="vonTichLuy" stroke="var(--text-secondary)" strokeDasharray="4 4" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="thanTrong" stroke="var(--chart-net)" strokeWidth={2.5} dot={{ r: 3 }} />
          <Line type="monotone" dataKey="coSo" stroke="var(--accent-income)" strokeWidth={2.5} dot={{ r: 4 }} />
          <Line type="monotone" dataKey="tichCuc" stroke="var(--brand-accent)" strokeWidth={2.5} dot={{ r: 3 }} />
          <Line type="monotone" dataKey="sucMuaThucTe" stroke="var(--accent-warning)" strokeDasharray="3 3" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </Box>
  );

  return (
    <Paper
      elevation={0}
      sx={{
        p: { xs: 1.75, sm: 2.5 },
        borderRadius: '6px',
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        display: 'flex',
        flexDirection: 'column',
        gap: 2.5,
        width: '100%',
        maxWidth: '100%',
        overflow: 'hidden'
      }}
    >
      {/* 1. Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
          <AutoGraphRounded sx={{ color: 'primary.main', fontSize: 20, flexShrink: 0 }} />
          <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: { xs: '0.88rem', sm: '0.95rem' }, lineHeight: 1.3 }}>
            Phóng Chiếu Tài Sản & Dòng Tiền Tương Lai
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <Chip
            size="small"
            label="Lãi kép 3 kịch bản"
            variant="outlined"
            sx={{ borderRadius: '4px', fontWeight: 600, fontSize: '0.72rem', height: 22 }}
          />
          <FullscreenButton
            onClick={() => setFullscreenOpen(true)}
            title="Mở rộng xem biểu đồ toàn màn hình (Khung nhìn ngang)"
          />
        </Box>
      </Box>

      {/* 2. Interactive Parameter Sliders */}
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 1.5, sm: 2 },
          borderRadius: '4px',
          bgcolor: 'action.hover',
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
          gap: 2
        }}
      >
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>
              TIẾT KIỆM TÍCH LŨY MỖI THÁNG
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 600, color: 'primary.main' }}>
              {<PrivateAmount>{money(monthlySavings)}</PrivateAmount>}
            </Typography>
          </Box>
          <Slider
            size="small"
            value={monthlySavings}
            min={0}
            max={30000000}
            step={1000000}
            onChange={(_, v) => setMonthlySavings(v as number)}
          />
        </Box>

        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>
              LỢI SUẤT KỲ VỌNG CƠ SỞ / NĂM
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 600, color: 'var(--accent-income)' }}>
              {expectedRate.toFixed(1)}%
            </Typography>
          </Box>
          <Slider
            size="small"
            value={expectedRate}
            min={3}
            max={25}
            step={0.5}
            onChange={(_, v) => setExpectedRate(v as number)}
          />
        </Box>

        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>
              TỶ LỆ LẠM PHÁT DỰ TÍNH / NĂM
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 600, color: 'var(--accent-warning)' }}>
              {inflationRate.toFixed(1)}%
            </Typography>
          </Box>
          <Slider
            size="small"
            value={inflationRate}
            min={1}
            max={8}
            step={0.5}
            onChange={(_, v) => setInflationRate(v as number)}
          />
        </Box>
      </Paper>

      {/* 3. Multi-Scenario Line Chart */}
      <Box sx={{ position: 'relative', width: '100%', height: { xs: 260, sm: 290 }, minHeight: { xs: 260, sm: 290 }, minWidth: 0, maxWidth: '100%', overflow: 'hidden' }}>
        <Box sx={{ position: 'absolute', top: 6, right: 8, zIndex: 10 }}>
          <FullscreenButton
            onClick={() => setFullscreenOpen(true)}
            title="Mở rộng xem biểu đồ toàn màn hình (Góc trên bên phải)"
            size={16}
          />
        </Box>
        {renderProjectionChart()}
      </Box>

      {/* 4. Milestone Summary Table */}
      <TableContainer
        component={Paper}
        elevation={0}
        sx={{
          borderRadius: '4px',
          border: '1px solid',
          borderColor: 'divider',
          overflowX: 'auto',
          maxWidth: '100%'
        }}
      >
        <Table size="small" sx={{ minWidth: 540 }}>
          <TableHead sx={{ bgcolor: 'action.hover' }}>
            <TableRow>
              <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem', whiteSpace: 'nowrap' }}>MỐC THỜI GIAN</TableCell>
              <TableCell align="right" sx={{ fontWeight: 600, fontSize: '0.75rem', whiteSpace: 'nowrap' }}>VỐN TÍCH LŨY</TableCell>
              <TableCell align="right" sx={{ fontWeight: 600, fontSize: '0.75rem', whiteSpace: 'nowrap' }}>THẬN TRỌNG</TableCell>
              <TableCell align="right" sx={{ fontWeight: 600, fontSize: '0.75rem', color: 'var(--accent-income)', whiteSpace: 'nowrap' }}>CƠ SỞ ({expectedRate}%)</TableCell>
              <TableCell align="right" sx={{ fontWeight: 600, fontSize: '0.75rem', whiteSpace: 'nowrap' }}>TÍCH CỰC</TableCell>
              <TableCell align="right" sx={{ fontWeight: 600, fontSize: '0.75rem', color: 'var(--accent-warning)', whiteSpace: 'nowrap' }}>SỨC MUA THỰC</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {projections.map(p => (
              <TableRow key={p.milestoneKey} hover>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                  {p.milestoneLabel} {p.months > 0 ? `(+${p.months} tháng)` : ''}
                </TableCell>
                <TableCell align="right" sx={{ fontSize: '0.8rem', color: '#64748B', fontWeight: 600, whiteSpace: 'nowrap' }}>
                  {<PrivateAmount>{money(p.cumulativeSelfSaved)}</PrivateAmount>}
                </TableCell>
                <TableCell align="right" sx={{ fontSize: '0.8rem', color: 'var(--chart-net)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                  {<PrivateAmount>{money(p.conservativeValue)}</PrivateAmount>}
                </TableCell>
                <TableCell align="right" sx={{ fontSize: '0.82rem', color: 'var(--accent-income)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                  {<PrivateAmount>{money(p.baseValue)}</PrivateAmount>}
                </TableCell>
              <TableCell align="right" sx={{ fontSize: '0.8rem', color: 'var(--brand-accent)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                  {<PrivateAmount>{money(p.optimisticValue)}</PrivateAmount>}
                </TableCell>
                <TableCell align="right" sx={{ fontSize: '0.8rem', color: 'var(--accent-warning)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                  {<PrivateAmount>{money(p.purchasingPowerAdjusted)}</PrivateAmount>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {/* 5. Mandatory Disclaimer Alert */}
      <Alert
        severity="info"
        variant="outlined"
        icon={<InfoOutlinedIcon fontSize="inherit" />}
        sx={{
          borderRadius: '4px',
          fontSize: '0.78rem',
          lineHeight: 1.5,
          py: 0.75
        }}
      >
        <strong>Khuyến cáo pháp lý:</strong> Đây là kết quả mô phỏng toán học dựa trên các giả định đầu vào do bạn thiết lập. Số liệu mang tính tham khảo dự phóng, không phải cam kết lợi nhuận thực tế.
      </Alert>

      {/* Fullscreen Chart Modal */}
      <FullscreenModal
        open={fullscreenOpen}
        onClose={() => setFullscreenOpen(false)}
        title="Phóng Chiếu Tài Sản & Dòng Tiền Tương Lai (3 Kịch Bản)"
        subtitle="Mô hình lãi kép 3 kịch bản: Thận trọng, Cơ sở và Tích cực, bù trừ theo tỷ lệ lạm phát"
        badge="Trình chiếu"
      >
        <FullscreenChartContent>
          {({ height }) => {
            const minProjectionWidth = chartData.length > 5 ? Math.max(chartData.length * 70, 650) : '100%';
            return (
              <Box
                sx={{
                  width: '100%',
                  height: '100%',
                  minHeight: height,
                  display: 'flex',
                  flexDirection: 'column',
                  overflowX: 'auto',
                  overflowY: 'hidden',
                  WebkitOverflowScrolling: 'touch',
                  pb: 1,
                  '&::-webkit-scrollbar': { height: 6 },
                  '&::-webkit-scrollbar-track': { bgcolor: 'transparent' },
                  '&::-webkit-scrollbar-thumb': {
                    bgcolor: 'var(--border-subtle)',
                    borderRadius: 3,
                    '&:hover': { bgcolor: 'var(--text-muted)' }
                  }
                }}
              >
                <Box sx={{ width: '100%', minWidth: minProjectionWidth, height: '100%', flex: 1 }}>
                  {renderProjectionChart('100%', height)}
                </Box>
              </Box>
            );
          }}
        </FullscreenChartContent>
      </FullscreenModal>
    </Paper>
  );
}
