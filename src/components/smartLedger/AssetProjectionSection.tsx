import { useState } from 'react';
import { PrivateAmount } from '../common/PrivateAmount';
import {
  Box,
  Paper,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Slider,
  Alert
} from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import AutoGraphRounded from '@mui/icons-material/AutoGraphRounded';
import ReactECharts from 'echarts-for-react';
import type { EChartsOption } from 'echarts';

import { money } from '../../lib/finance';
import { generateThreeScenarioProjections } from '../../lib/investmentProjectionEngine';
import { FullscreenModal, FullscreenButton, FullscreenChartContent } from '../ui/FullscreenModal';
import { useFinance } from '../../store';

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
  const balanceVisible = useFinance(state => state.balanceVisible);
  const chartColor = (token: string, fallback: string) => typeof window === 'undefined'
    ? fallback
    : getComputedStyle(document.documentElement).getPropertyValue(token).trim() || fallback;
  const chartText = chartColor('--text-secondary', '#66736F');
  const chartGrid = chartColor('--chart-grid', '#E4E8E6');
  const chartBorder = chartColor('--border-subtle', '#D8DFDC');
  const chartSurface = chartColor('--bg-surface', '#FFFFFF');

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

  const renderProjectionChart = (width: number | `${number}%` = '100%', height: number | `${number}%` = 280) => (
    <Box sx={{ width: '100%', height: height, minHeight: typeof height === 'number' ? height : 300, minWidth: 0, overflow: 'hidden' }}>
      <ReactECharts
        style={{ width, height }}
        notMerge
        lazyUpdate
        option={{
          animationDuration: 500,
          aria: { enabled: true, description: 'Ba kịch bản tăng trưởng tài sản và sức mua sau lạm phát.' },
          grid: { top: 18, right: 16, bottom: 58, left: 62 },
          tooltip: {
            trigger: 'axis',
            triggerOn: 'mousemove|click|mousewheel',
            hideDelay: 900,
            position: (point, _params, _dom, _rect, size) => {
              const x = Math.max(8, Math.min(point[0] + 12, size.viewSize[0] - size.contentSize[0] - 8));
              const y = point[1] > size.viewSize[1] * 0.55 ? point[1] - size.contentSize[1] - 12 : point[1] + 12;
              return [x, Math.max(8, y)];
            },
            backgroundColor: chartSurface,
            borderColor: chartBorder,
            textStyle: { color: chartColor('--text-primary', '#202A26') },
            formatter: (items: any) => {
              const rows = Array.isArray(items) ? items : [items];
              const point = chartData[rows[0]?.dataIndex];
              if (!point) return '';
              const names: Record<string, string> = {
                vonTichLuy: 'Vốn tự tích lũy',
                thanTrong: 'Kịch bản Thận trọng',
                coSo: `Kịch bản Cơ sở (${expectedRate}%)`,
                tichCuc: 'Kịch bản Tích cực',
                sucMuaThucTe: 'Sức mua sau lạm phát'
              };
              const amount = (value: number) => balanceVisible ? money(value) : '••••••';
              return [`<strong>Mốc thời gian: ${point.name}</strong>`, ...rows.map(row => `${row.marker}${names[row.seriesName] || row.seriesName}: ${amount(Number(row.value))}`)].join('<br/>');
            }
          },
          legend: {
            bottom: 0,
            type: 'scroll',
            textStyle: { color: 'var(--text-secondary)', fontSize: 10 },
            data: ['Vốn tự tích lũy', 'Kịch bản Thận trọng', `Kịch bản Cơ sở (${expectedRate}%)`, 'Kịch bản Tích cực', 'Sức mua sau lạm phát']
          },
          dataZoom: chartData.length > 8 ? [
            { type: 'inside', xAxisIndex: 0, zoomOnMouseWheel: true, moveOnMouseMove: true, moveOnMouseWheel: true, filterMode: 'filter', startValue: Math.max(0, chartData.length - 8), endValue: chartData.length - 1 },
            { type: 'inside', yAxisIndex: 0, zoomOnMouseWheel: true, moveOnMouseMove: true, moveOnMouseWheel: true, filterMode: 'filter' },
            { type: 'slider', xAxisIndex: 0, height: 10, bottom: 24, showDetail: false, brushSelect: false, startValue: Math.max(0, chartData.length - 8), endValue: chartData.length - 1 }
          ] : [],
          xAxis: { type: 'category', data: chartData.map(point => point.name), axisLabel: { color: chartText, hideOverlap: true }, axisLine: { lineStyle: { color: chartBorder } }, axisTick: { show: false } },
          yAxis: { type: 'value', axisLabel: { color: chartText, formatter: (value: number) => `${(value / 1_000_000).toFixed(0)}tr` }, splitLine: { lineStyle: { color: chartGrid } } },
          series: [
            { name: 'Vốn tự tích lũy', type: 'line', data: chartData.map(point => point.vonTichLuy), smooth: 0.18, showSymbol: false, lineStyle: { color: '#83908C', width: 2, type: 'dashed', cap: 'round' } },
            { name: 'Kịch bản Thận trọng', type: 'line', data: chartData.map(point => point.thanTrong), smooth: 0.2, showSymbol: false, lineStyle: { color: chartColor('--chart-net', '#9C7618'), width: 2.5, cap: 'round' } },
            { name: `Kịch bản Cơ sở (${expectedRate}%)`, type: 'line', data: chartData.map(point => point.coSo), smooth: 0.2, showSymbol: false, lineStyle: { color: chartColor('--accent-income', '#147A45'), width: 3, cap: 'round' }, emphasis: { focus: 'series', scale: 1.2 } },
            { name: 'Kịch bản Tích cực', type: 'line', data: chartData.map(point => point.tichCuc), smooth: 0.2, showSymbol: false, lineStyle: { color: chartColor('--brand-accent', '#755B24'), width: 2.5, cap: 'round' } },
            { name: 'Sức mua sau lạm phát', type: 'line', data: chartData.map(point => point.sucMuaThucTe), smooth: 0.2, showSymbol: false, lineStyle: { color: chartColor('--accent-warning', '#9C7618'), width: 2, type: 'dashed', cap: 'round' } }
          ]
        } as EChartsOption}
      />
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
            return (
              <Box
                sx={{
                  width: '100%',
                  height: '100%',
                  minHeight: height,
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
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
                <Box sx={{ width: '100%', minWidth: 0, height: '100%', flex: 1 }}>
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
