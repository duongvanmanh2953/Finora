import { useState, useMemo, useEffect } from 'react';
import { MoneyMetrics, moneyCardStyle } from '../common/MoneyMetrics';
import { PrivateAmount } from '../common/PrivateAmount';
import {
  Box,
  Paper,
  Typography,
  Chip,
  IconButton,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Pagination,
  Tooltip,
  useTheme
} from '@mui/material';
import LayoutGridRounded from '@mui/icons-material/GridViewRounded';
import ListRounded from '@mui/icons-material/FormatListBulletedRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import EditRounded from '@mui/icons-material/EditRounded';

import { useFinance } from '../../store';
import { money, todayKey } from '../../lib/finance';
import { formatVnDate } from '../../lib/dateUtils';
import { recordInvestmentSnapshot } from '../../lib/investmentHistory';
import { AssetLogoBadge } from '../../lib/brandBadges';
import {
  calculateAccruedInterest
} from '../../lib/investmentCalculator';

import type { InvestmentAsset } from '../../types';

const freshnessLabel = (value?: string) => ({
  realtime: 'Giá thị trường', delayed: 'Giá trễ', eod: 'Giá cuối phiên', nav_published: 'NAV công bố',
  manual: 'Bạn nhập', reference: 'Giá tham khảo', unavailable: 'Chưa có giá'
}[value || 'unavailable'] || 'Chưa rõ nguồn');
const freshnessColor = (value?: string) => ({
  realtime: 'success.main', delayed: 'warning.main', eod: 'info.main', nav_published: 'primary.main',
  manual: 'text.secondary', reference: 'text.secondary', unavailable: 'error.main'
}[value || 'unavailable'] || 'text.secondary');

interface UnifiedPortfolioDashboardProps {
  assets?: InvestmentAsset[];
  onOpenAddModal?: () => void;
  onOpenOrderModal?: (asset: InvestmentAsset) => void;
  onEditAsset?: (asset: InvestmentAsset) => void;
}

export function UnifiedPortfolioDashboard({
  assets: scopedAssets,
  onOpenOrderModal,
  onEditAsset
}: UnifiedPortfolioDashboardProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { data, update } = useFinance();

  // View state: 'grid' vs 'table'
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Pagination state
  const [page, setPage] = useState(1);
  const pageSize = 8;
  useEffect(() => { setPage(1); }, [scopedAssets]);

  const rawInvestments = scopedAssets || data?.investments || [];

  // 1. Process & Normalize Assets with Auto-Accrued Interest and Gold Buy Prices
  const enrichedAssets = useMemo(() => {
    const today = todayKey();

    return rawInvestments.map(asset => {
      let currentVal = (asset.quantity || 0) * (asset.currentUnitPrice || 0);
      let accrued = asset.accruedInterest || 0;

      // Auto Accrued Interest for Bank Savings or Bonds
      const accruesContractualYield =
        asset.assetClass === 'savings' ||
        asset.assetClass === 'bond' ||
        (asset.assetClass === 'custom' && Boolean(asset.termMonths));
      if (accruesContractualYield && asset.annualYieldRate && asset.startDate) {
        const accruedObj = calculateAccruedInterest(
          asset.totalCostBasis || 0,
          asset.annualYieldRate,
          asset.startDate,
          today
        );
        accrued = accruedObj.accruedInterest;
        currentVal = (asset.totalCostBasis || 0) + accrued;
      }

      const isGold =
        asset.assetClass === 'gold' ||
        asset.name.toLowerCase().includes('vàng') ||
        asset.symbol.toLowerCase().includes('sjc') ||
        asset.symbol.toLowerCase().includes('9999');

      const pnl = currentVal - (asset.totalCostBasis || 0);
      const pnlPercent =
        asset.totalCostBasis && asset.totalCostBasis > 0 ? (pnl / asset.totalCostBasis) * 100 : 0;

      return {
        ...asset,
        calculatedCurrentValue: currentVal,
        calculatedCurrentUnitPrice: asset.quantity > 0 ? currentVal / asset.quantity : asset.currentUnitPrice || 0,
        calculatedCostPerUnit: asset.quantity > 0 ? (asset.totalCostBasis || 0) / asset.quantity : 0,
        freshnessLabel: freshnessLabel(asset.freshness),
        calculatedPnL: pnl,
        calculatedPnLPercent: pnlPercent,
        calculatedAccruedInterest: accrued,
        isGold
      };
    });
  }, [rawInvestments]);

  // 2. Filter Assets
  const filteredAssets = useMemo(() => {
    return enrichedAssets;
  }, [enrichedAssets]);

  // 3. Paginated Subset
  const totalPages = Math.max(1, Math.ceil(filteredAssets.length / pageSize));
  const paginatedAssets = useMemo(() => {
    const startIdx = (page - 1) * pageSize;
    return filteredAssets.slice(startIdx, startIdx + pageSize);
  }, [filteredAssets, page, pageSize]);

  // 4. Executive Metrics
  const metrics = useMemo(() => {
    let totalInvested = 0;
    let totalCurrentValue = 0;
    let totalDailyAccrued = 0;

    enrichedAssets.forEach(a => {
      totalInvested += a.totalCostBasis || 0;
      totalCurrentValue += a.calculatedCurrentValue || 0;
      totalDailyAccrued += a.calculatedAccruedInterest || 0;
    });

    const totalPnL = totalCurrentValue - totalInvested;
    const totalPnLPercent = totalInvested > 0 ? (totalPnL / totalInvested) * 100 : 0;

    return {
      totalInvested,
      totalCurrentValue,
      totalPnL,
      totalPnLPercent,
      totalDailyAccrued
    };
  }, [enrichedAssets]);

  // Delete an asset holding
  const handleDeleteAsset = async (id: string, name: string) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa tài sản "${name}" khỏi danh mục?`)) return;
    await update(d => {
      const investments = (d.investments || []).filter(item => item.id !== id);
      return {
        ...d,
        investments,
        investmentSnapshots: recordInvestmentSnapshot(investments, d.investmentSnapshots, new Date().toISOString())
      };
    }, `Đã xóa tài sản ${name}`);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <MoneyMetrics className="portfolio-money-summary" items={[
        { label: 'Giá trị danh mục (NAV)', value: metrics.totalCurrentValue, tone: 'assets', rows: [
          { label: 'Số mục đầu tư', value: enrichedAssets.length },
          { label: 'Nhóm tài sản', value: new Set(enrichedAssets.map(asset => asset.assetClass)).size }
        ], detail: 'Giá trị theo giá / NAV đang được lưu' },
        { label: 'Tổng vốn đầu tư', value: metrics.totalInvested, tone: 'budget', rows: [
          { label: 'Đang có lãi', value: enrichedAssets.filter(asset => asset.calculatedPnL > 0).length + ' mục' },
          { label: 'Đang lỗ', value: enrichedAssets.filter(asset => asset.calculatedPnL < 0).length + ' mục' }
        ], detail: 'Vốn của các mục trong danh mục này' },
        { label: 'Lãi / lỗ tạm tính', value: metrics.totalPnL, tone: metrics.totalPnL < 0 ? 'expense' : 'income', valueDirection: metrics.totalPnL < 0 ? 'negative' : undefined, rows: [
          { label: 'Tỷ suất trên vốn', value: metrics.totalInvested > 0 ? `${metrics.totalPnLPercent > 0 ? '+' : ''}${metrics.totalPnLPercent.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}%` : 'Chưa có vốn để tính' },
          { label: 'Trạng thái', value: metrics.totalPnL > 0 ? 'Đang có lãi' : metrics.totalPnL < 0 ? 'Đang lỗ' : 'Chưa có chênh lệch' }
        ], detail: 'Chênh lệch giữa giá trị hiện tại và vốn' },
        { label: 'Lãi tích lũy', value: metrics.totalDailyAccrued, tone: 'savings', rows: [
          { label: 'Tiết kiệm', value: enrichedAssets.filter(asset => asset.assetClass === 'savings').length + ' mục' },
          { label: 'Trái phiếu', value: enrichedAssets.filter(asset => asset.assetClass === 'bond').length + ' mục' }
        ], detail: 'Lãi ước tính, đã tính trong giá trị danh mục' }
      ]} />

      {/* 2. Control Toolbar: Strategy Filter Tabs, Asset Filter Pills & View Switcher */}
      <Paper
        elevation={0}
        sx={{
          p: 1.5,
          borderRadius: '6px',
          border: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.paper',
          display: 'flex',
          flexDirection: 'column',
          gap: 1.25
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          {/* View Mode Toggle & Config Action */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box
              sx={{
                display: 'inline-flex',
                borderRadius: '6px',
                border: '1px solid',
                borderColor: 'divider',
                p: '2px',
                bgcolor: 'action.hover'
              }}
            >
              <Tooltip title="Chế độ Ô lưới (Bento Grid)">
                <IconButton
                  size="small"
                  onClick={() => setViewMode('grid')}
                  sx={{
                    borderRadius: '4px',
                    p: 0.5,
                    bgcolor: viewMode === 'grid' ? 'background.paper' : 'transparent',
                    color: viewMode === 'grid' ? 'primary.main' : 'text.secondary',
                    boxShadow: viewMode === 'grid' ? 1 : 0
                  }}
                >
                  <LayoutGridRounded sx={{ fontSize: 18 }} />
                </IconButton>
              </Tooltip>
              <Tooltip title="Chế độ Danh sách (Table View)">
                <IconButton
                  size="small"
                  onClick={() => setViewMode('table')}
                  sx={{
                    borderRadius: '4px',
                    p: 0.5,
                    bgcolor: viewMode === 'table' ? 'background.paper' : 'transparent',
                    color: viewMode === 'table' ? 'primary.main' : 'text.secondary',
                    boxShadow: viewMode === 'table' ? 1 : 0
                  }}
                >
                  <ListRounded sx={{ fontSize: 18 }} />
                </IconButton>
              </Tooltip>
            </Box>

          </Box>
        </Box>
      </Paper>

      {/* 3. Main Content: Bento Grid View or Detailed Table View */}
      {filteredAssets.length === 0 ? (
        <Paper
          elevation={0}
          sx={{
            p: 5,
            borderRadius: '6px',
            border: '1px dashed',
            borderColor: 'divider',
            textAlign: 'center',
            bgcolor: 'background.paper'
          }}
        >
          <Typography variant="subtitle1" sx={{ fontWeight: 600, color: 'text.primary', mb: 0.5 }}>
            Chưa có tài sản nào trong danh mục này
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
            Sử dụng thanh nhập nhanh ở trên (ví dụ: "mua 200 TCB giá 31.8 tích sản") để thêm tài sản chỉ trong 1 giây!
          </Typography>
        </Paper>
      ) : viewMode === 'grid' ? (
        /* GRID VIEW */
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)', xl: 'repeat(4, 1fr)' },
            gap: 2
          }}
        >
          {paginatedAssets.map(asset => {
            const isProfit = (asset.calculatedPnL || 0) >= 0;
            return (
              <Paper
                key={asset.id}
                className="investment-position-card"
                style={moneyCardStyle(asset.assetClass === 'savings' ? 'savings' : asset.assetClass === 'bond' || asset.assetClass === 'gold' ? 'budget' : 'assets')}
                elevation={0}
                sx={{
                  p: 2,
                  height: '100%',
                  minWidth: 0,
                  borderRadius: '12px',
                  border: '1px solid var(--metric-border)',
                  borderLeft: '3px solid var(--metric-accent)',
                  bgcolor: 'color-mix(in srgb, var(--metric-bg) 45%, var(--bg-surface))',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 1.5,
                  transition: 'all 0.15s ease',
                  '&:hover': {
                    borderColor: 'primary.main',
                    boxShadow: 'none'
                  }
                }}
              >
                {/* Top Header: Symbol, Strategy Chip & Actions */}
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flex: 1, minWidth: 0 }}>
                    <AssetLogoBadge
                      symbol={asset.symbol}
                      assetClass={asset.assetClass}
                      name={asset.name}
                      size="medium"
                    />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 600, lineHeight: 1.2, color: 'text.primary' }}>
                        {asset.symbol}
                      </Typography>
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.8rem', display: 'block', overflowWrap: 'anywhere' }}>
                        {asset.name || asset.symbol}
                      </Typography>
                    </Box>
                  </Box>

                  <Chip
                    size="small"
                    label={asset.strategy_type === 'DCA' ? 'DCA' : 'TRADE'}
                    sx={{
                      borderRadius: '4px',
                      fontWeight: 600,
                      fontSize: '0.7rem',
                      height: 20,
                      flexShrink: 0,
                      bgcolor: 'var(--metric-icon-bg)',
                      color: 'var(--metric-text)'
                    }}
                  />
                </Box>

                {/* Body: Quantity, Market Value & PnL */}
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 1 }}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                      Số lượng:
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                      {asset.quantity.toLocaleString('vi-VN')} {asset.unit || 'đơn vị'}
                    </Typography>
                  </Box>

                  {['stock', 'fund', 'etf', 'gold', 'crypto', 'currency'].includes(asset.assetClass) && <Box sx={{ p: 1, borderRadius: 1, bgcolor: 'action.hover' }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, alignItems: 'baseline' }}>
                      <Typography variant="caption" color="text.secondary">Giá vốn / {asset.unit || 'đơn vị'}</Typography>
                      <Typography variant="caption" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}><PrivateAmount>{money(asset.calculatedCostPerUnit)}</PrivateAmount></Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, alignItems: 'baseline', mt: .5 }}>
                      <Typography variant="caption" color="text.secondary">Giá hiện tại / {asset.unit || 'đơn vị'}</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: asset.calculatedCurrentUnitPrice > 0 ? 'text.primary' : 'text.disabled' }}>
                        {asset.calculatedCurrentUnitPrice > 0 ? <PrivateAmount>{money(asset.calculatedCurrentUnitPrice)}</PrivateAmount> : 'Chưa có giá'}
                      </Typography>
                    </Box>
                    <Tooltip arrow title={asset.freshness === 'reference' ? 'Giá trong danh mục chỉ để tham khảo, không phải báo giá trực tiếp.' : `Nguồn giá: ${asset.priceSource || asset.freshnessLabel}${asset.symbol.toUpperCase() === 'SJC' && asset.priceSource === 'iGold' ? ' · giá mua vào SJC TP.HCM, đơn vị VND/lượng' : ''}`}>
                      <Chip size="small" variant="outlined" label={`${asset.priceSource === 'iGold' ? 'iGold · giá mua vào' : asset.freshnessLabel}${asset.freshness === 'reference' ? ' · không live' : asset.updatedAt ? ` · ${formatVnDate(asset.updatedAt)}` : ''}`} sx={{ mt: .75, height: 22, fontSize: 10, fontWeight: 600, borderColor: freshnessColor(asset.freshness), color: freshnessColor(asset.freshness), bgcolor: asset.freshness === 'unavailable' ? 'error.50' : 'transparent' }} />
                    </Tooltip>
                  </Box>}

                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 1 }}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                      Giá trị hiện tại:
                    </Typography>
                    <Typography
                      variant="subtitle2"
                      sx={{
                        fontWeight: 600,
                        color: 'var(--metric-accent)',
                        fontVariantNumeric: 'tabular-nums',
                        fontSize: '0.92rem'
                      }}
                    >
                      {<PrivateAmount>{money(asset.calculatedCurrentValue)}</PrivateAmount>}
                    </Typography>
                  </Box>

                  {/* Accrued Interest or PnL Pill */}
                  {asset.annualYieldRate ? (
                    <Box
                      sx={{
                        p: 0.75,
                        borderRadius: '4px',
                        bgcolor: 'var(--money-budget-bg)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 1
                      }}
                    >
                      <Typography variant="caption" sx={{ color: 'var(--money-budget-text)', fontWeight: 600, fontSize: '0.72rem' }}>
                        Lãi đã sinh ({asset.annualYieldRate}%):
                      </Typography>
                      <Typography variant="caption" sx={{ color: 'var(--money-budget-text)', fontWeight: 600, fontSize: '0.75rem' }}>
                        +{<PrivateAmount>{money(asset.calculatedAccruedInterest)}</PrivateAmount>}
                      </Typography>
                    </Box>
                  ) : (
                    <Box
                      sx={{
                        p: 0.75,
                        borderRadius: '4px',
                        bgcolor: isProfit ? 'var(--money-income-bg)' : 'var(--money-expense-bg)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 1
                      }}
                    >
                      <Typography
                        variant="caption"
                        sx={{
                          color: isProfit ? 'var(--money-income-text)' : 'var(--money-expense-text)',
                          fontWeight: 600,
                          fontSize: '0.72rem'
                        }}
                      >
                        Lãi/Lỗ:
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{
                          color: isProfit ? 'var(--money-income-text)' : 'var(--money-expense-text)',
                          fontWeight: 600,
                          fontSize: '0.75rem'
                        }}
                      >
                        {isProfit ? '+' : ''}
                        {<PrivateAmount>{money(asset.calculatedPnL)}</PrivateAmount>} ({isProfit ? '+' : ''}
                        {asset.calculatedPnLPercent.toFixed(1)}%)
                      </Typography>
                    </Box>
                  )}

                  {/* Trade Notes / DCA target pill */}
                  {asset.trade_note && (
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.8rem', overflowWrap: 'anywhere' }}>
                      Ghi chú: {asset.trade_note}
                    </Typography>
                  )}
                </Box>

                {/* Card Bottom: Quick Actions */}
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pt: 1, borderTop: '1px solid', borderColor: 'divider' }}>
                  {onOpenOrderModal ? (
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => onOpenOrderModal(asset)}
                      sx={{ borderRadius: '4px', fontSize: '0.72rem', py: 0.25, px: 1, textTransform: 'none', fontWeight: 600 }}
                    >
                      Khớp lệnh
                    </Button>
                  ) : (
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.7rem' }}>
                      Cập nhật: {asset.updatedAt ? formatVnDate(asset.updatedAt) : 'Hôm nay'}
                    </Typography>
                  )}

                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    {onEditAsset && (
                      <IconButton
                        size="small"
                        color="primary"
                        onClick={() => onEditAsset(asset)}
                        title="Chỉnh sửa tài sản đầu tư"
                        sx={{ borderRadius: '4px', p: 0.5 }}
                      >
                        <EditRounded sx={{ fontSize: 16 }} />
                      </IconButton>
                    )}
                    <IconButton
                      size="small"
                      color="error"
                      onClick={() => handleDeleteAsset(asset.id, asset.symbol)}
                      title="Xóa tài sản"
                      sx={{ borderRadius: '4px', p: 0.5 }}
                    >
                      <DeleteOutlineRounded sx={{ fontSize: 16 }} />
                    </IconButton>
                  </Box>
                </Box>
              </Paper>
            );
          })}
        </Box>
      ) : (
        /* TABLE VIEW */
        <TableContainer
          component={Paper}
          elevation={0}
          sx={{
            borderRadius: '6px',
            border: '1px solid',
            borderColor: 'divider',
            overflow: 'hidden'
          }}
        >
          <Table size="small">
            <TableHead sx={{ bgcolor: isDark ? '#1A222D' : '#F1F5F9' }}>
              <TableRow sx={{ borderBottom: '1px solid', borderColor: isDark ? 'rgba(255, 255, 255, 0.16)' : '#CBD5E1' }}>
                <TableCell sx={{ fontWeight: 600, fontSize: '11px', letterSpacing: '0.03em', color: isDark ? '#E2E8F0' : '#334155', py: 1.1, px: 1.25 }}>MÃ / TÀI SẢN</TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: '11px', letterSpacing: '0.03em', color: isDark ? '#E2E8F0' : '#334155', py: 1.1, px: 1.25 }}>CHIẾN LƯỢC</TableCell>
                <TableCell align="right" sx={{ fontWeight: 600, fontSize: '11px', letterSpacing: '0.03em', color: isDark ? '#E2E8F0' : '#334155', py: 1.1, px: 1.25 }}>SỐ LƯỢNG</TableCell>
                <TableCell align="right" sx={{ fontWeight: 600, fontSize: '11px', letterSpacing: '0.03em', color: isDark ? '#E2E8F0' : '#334155', py: 1.1, px: 1.25 }}>GIÁ VỐN</TableCell>
                <TableCell align="right" sx={{ fontWeight: 600, fontSize: '11px', letterSpacing: '0.03em', color: isDark ? '#E2E8F0' : '#334155', py: 1.1, px: 1.25 }}>GIÁ THỊ TRƯỜNG</TableCell>
                <TableCell align="right" sx={{ fontWeight: 600, fontSize: '11px', letterSpacing: '0.03em', color: isDark ? '#E2E8F0' : '#334155', py: 1.1, px: 1.25 }}>GIÁ TRỊ HIỆN TẠI</TableCell>
                <TableCell align="right" sx={{ fontWeight: 600, fontSize: '11px', letterSpacing: '0.03em', color: isDark ? '#E2E8F0' : '#334155', py: 1.1, px: 1.25 }}>LÃI / LỖ (P&L)</TableCell>
                <TableCell align="center" sx={{ fontWeight: 600, fontSize: '11px', letterSpacing: '0.03em', color: isDark ? '#E2E8F0' : '#334155', py: 1.1, px: 1.25 }}>THAO TÁC</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {paginatedAssets.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 6, color: 'text.secondary' }}>
                    <Typography variant="body2" sx={{ color: 'text.secondary', fontStyle: 'italic', py: 2 }}>
                      Không có số liệu / dữ liệu
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                paginatedAssets.map(asset => {
                const isProfit = (asset.calculatedPnL || 0) >= 0;
                return (
                  <TableRow key={asset.id} hover sx={{ '& td': { py: 0.85, px: 1.25, borderBottom: '1px solid var(--border-subtle)' } }}>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flex: 1, minWidth: 0 }}>
                        <AssetLogoBadge
                          symbol={asset.symbol}
                          assetClass={asset.assetClass}
                          name={asset.name}
                          size="small"
                        />
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.80rem', color: 'text.primary', lineHeight: 1.2 }}>
                            {asset.symbol}
                          </Typography>
                          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.8rem', display: 'block', overflowWrap: 'anywhere' }}>
                            {asset.name || asset.symbol}
                          </Typography>
                        </Box>
                      </Box>
                    </TableCell>

                    <TableCell>
                      <Chip
                        size="small"
                        label={asset.strategy_type === 'DCA' ? 'DCA' : 'Trade'}
                        sx={{
                          borderRadius: '4px',
                          fontWeight: 600,
                          fontSize: '0.66rem',
                          height: 18,
                          bgcolor: asset.strategy_type === 'DCA' ? (isDark ? 'rgba(16, 185, 129, 0.2)' : '#DCFCE7') : (isDark ? 'rgba(239, 68, 68, 0.2)' : '#FEE2E2'),
                          color: asset.strategy_type === 'DCA' ? (isDark ? '#34D399' : '#15803D') : (isDark ? '#F87171' : '#B91C1C')
                        }}
                      />
                    </TableCell>

                    <TableCell align="right">
                      <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.78rem', fontFeatureSettings: '"tnum"', color: 'text.primary' }}>
                        {asset.quantity.toLocaleString('vi-VN')} {asset.unit || ''}
                      </Typography>
                    </TableCell>

                    <TableCell align="right">
                      <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.78rem', fontFeatureSettings: '"tnum"', color: 'text.secondary' }}>
                        {<PrivateAmount>{money(asset.totalCostBasis || 0)}</PrivateAmount>}
                      </Typography>
                    </TableCell>

                    <TableCell align="right">
                      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.78rem', fontFeatureSettings: '"tnum"', color: asset.calculatedCurrentUnitPrice > 0 ? 'text.primary' : 'text.disabled' }}>
                          {asset.calculatedCurrentUnitPrice > 0 ? <PrivateAmount>{money(asset.calculatedCurrentUnitPrice)}</PrivateAmount> : 'Chưa có giá'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.64rem' }}>{asset.freshnessLabel}</Typography>
                      </Box>
                    </TableCell>

                    <TableCell align="right">
                      <Typography
                        variant="body2"
                        sx={{
                          fontWeight: 600,
                          fontSize: '0.82rem',
                          fontFeatureSettings: '"tnum"',
                          color: 'text.primary'
                        }}
                      >
                        {<PrivateAmount>{money(asset.calculatedCurrentValue)}</PrivateAmount>}
                      </Typography>
                    </TableCell>

                    <TableCell align="right">
                      {asset.annualYieldRate ? (
                        <Typography variant="caption" sx={{ color: isDark ? '#FBBF24' : '#B45309', fontWeight: 600, fontSize: '0.76rem', fontFeatureSettings: '"tnum"' }}>
                          +{<PrivateAmount>{money(asset.calculatedAccruedInterest)}</PrivateAmount>}
                        </Typography>
                      ) : (
                        <Typography
                          variant="caption"
                          sx={{
                            color: isProfit ? (isDark ? '#34D399' : '#15803D') : (isDark ? '#F87171' : '#B91C1C'),
                            fontWeight: 600,
                            fontSize: '0.76rem',
                            fontFeatureSettings: '"tnum"'
                          }}
                        >
                          {isProfit ? '+' : ''}
                          {<PrivateAmount>{money(asset.calculatedPnL)}</PrivateAmount>} ({isProfit ? '+' : ''}
                          {asset.calculatedPnLPercent.toFixed(1)}%)
                        </Typography>
                      )}
                    </TableCell>

                    <TableCell align="center">
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.75 }}>
                        {onOpenOrderModal && (
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => onOpenOrderModal(asset)}
                            sx={{ borderRadius: '4px', fontSize: '0.68rem', py: 0.25, px: 0.75, textTransform: 'none', fontWeight: 600 }}
                          >
                            Lệnh
                          </Button>
                        )}
                        {onEditAsset && (
                          <IconButton
                            size="small"
                            color="primary"
                            onClick={() => onEditAsset(asset)}
                            title="Chỉnh sửa tài sản đầu tư"
                            sx={{ borderRadius: '4px', p: 0.4 }}
                          >
                            <EditRounded sx={{ fontSize: 15 }} />
                          </IconButton>
                        )}
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => handleDeleteAsset(asset.id, asset.symbol)}
                          title="Xóa tài sản"
                          sx={{ borderRadius: '4px', p: 0.4 }}
                        >
                          <DeleteOutlineRounded sx={{ fontSize: 15 }} />
                        </IconButton>
                      </Box>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* 4. Pagination Controller */}
      {totalPages > 1 && (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 1 }}>
          <Pagination
            count={totalPages}
            page={page}
            onChange={(_, val) => setPage(val)}
            size="small"
            color="primary"
            sx={{
              '& .MuiPaginationItem-root': {
                borderRadius: '4px',
                fontWeight: 600
              }
            }}
          />
        </Box>
      )}
    </Box>
  );
}
