import { useState, useMemo } from 'react';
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
import TrendingUpRounded from '@mui/icons-material/TrendingUpRounded';
import TrendingDownRounded from '@mui/icons-material/TrendingDownRounded';
import SavingsRounded from '@mui/icons-material/SavingsRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import EditRounded from '@mui/icons-material/EditRounded';
import ShieldRounded from '@mui/icons-material/ShieldRounded';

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

interface UnifiedPortfolioDashboardProps {
  onOpenAddModal?: () => void;
  onOpenOrderModal?: (asset: InvestmentAsset) => void;
  onEditAsset?: (asset: InvestmentAsset) => void;
}

export function UnifiedPortfolioDashboard({
  onOpenOrderModal,
  onEditAsset
}: UnifiedPortfolioDashboardProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { data, update } = useFinance();

  // View state: 'grid' vs 'table'
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Strategy filter: 'ALL' | 'DCA' | 'TRADE' | 'SAFE'
  const [strategyFilter, setStrategyFilter] = useState<'ALL' | 'DCA' | 'TRADE' | 'SAFE'>('ALL');

  // Asset class filter: 'ALL' | 'STOCK' | 'FUND' | 'GOLD' | 'SAVINGS' | 'BOND'
  const [assetClassFilter, setAssetClassFilter] = useState<string>('ALL');

  // Pagination state
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const rawInvestments = data?.investments || [];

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
    return enrichedAssets.filter(asset => {
      // Strategy filter
      if (strategyFilter === 'DCA') {
        if (asset.strategy_type !== 'DCA') return false;
      } else if (strategyFilter === 'TRADE') {
        if (asset.strategy_type !== 'TRADE') return false;
      } else if (strategyFilter === 'SAFE') {
        const isSafe =
          asset.isGold ||
          asset.assetClass === 'bond' ||
          Boolean(asset.annualYieldRate) ||
          asset.name.toLowerCase().includes('tiết kiệm') ||
          asset.name.toLowerCase().includes('sổ');
        if (!isSafe) return false;
      }

      // Asset Class filter
      if (assetClassFilter !== 'ALL') {
        if (assetClassFilter === 'STOCK' && asset.assetClass !== 'stock') return false;
        if (assetClassFilter === 'FUND' && asset.assetClass !== 'fund') return false;
        if (assetClassFilter === 'ETF' && asset.assetClass !== 'etf') return false;
        if (assetClassFilter === 'BOND' && asset.assetClass !== 'bond') return false;
        if (assetClassFilter === 'GOLD' && !asset.isGold) return false;
        if (assetClassFilter === 'SAVINGS' && asset.assetClass !== 'savings' && !asset.annualYieldRate) return false;
        if (assetClassFilter === 'REAL_ESTATE' && asset.assetClass !== 'real_estate') return false;
        if (assetClassFilter === 'CRYPTO' && asset.assetClass !== 'crypto') return false;
        if (assetClassFilter === 'CURRENCY' && asset.assetClass !== 'currency') return false;
        if (assetClassFilter === 'OTHER' && asset.assetClass !== 'custom') return false;
      }

      return true;
    });
  }, [enrichedAssets, strategyFilter, assetClassFilter]);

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
      {/* 1. Executive NAV Summary Bento (4-column Responsive Grid via Box) */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
          gap: 2
        }}
      >
        {/* Total NAV */}
        <Paper
          elevation={0}
          sx={{
            p: 2,
            borderRadius: '8px',
            border: '1px solid',
            borderColor: isDark ? 'rgba(139, 92, 246, 0.4)' : '#DDD6FE',
            bgcolor: isDark ? 'rgba(124, 58, 237, 0.08)' : '#FAF5FF',
            display: 'flex',
            flexDirection: 'column',
            gap: 0.5,
            transition: 'all 0.2s ease',
            '&:hover': {
              borderColor: '#7C3AED',
              boxShadow: '0 4px 16px rgba(124, 58, 237, 0.18)'
            }
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="caption" sx={{ color: isDark ? '#C4B5FD' : '#6D28D9', fontWeight: 600, fontSize: '0.78rem', letterSpacing: '0.02em' }}>
              TỔNG GIÁ TRỊ TÀI SẢN (NAV)
            </Typography>
            <Chip
              label="Tím Trần"
              size="small"
              sx={{
                height: 18,
                fontSize: '0.65rem',
                fontWeight: 600,
                bgcolor: isDark ? 'rgba(139, 92, 246, 0.2)' : 'rgba(124, 58, 237, 0.12)',
                color: isDark ? '#E9D5FF' : '#7C3AED',
                borderRadius: '4px'
              }}
            />
          </Box>
          <Typography variant="h5" sx={{ fontWeight: 600, color: isDark ? '#FFFFFF' : '#4C1D95', letterSpacing: '-0.02em' }}>
            {<PrivateAmount>{money(metrics.totalCurrentValue)}</PrivateAmount>}
          </Typography>
          <Typography variant="caption" sx={{ color: isDark ? '#A78BFA' : '#7C3AED', fontSize: '0.75rem', fontWeight: 600 }}>
            {enrichedAssets.length} vị thế đầu tư đang sinh lời
          </Typography>
        </Paper>

        {/* Total Invested Basis */}
        <Paper
          elevation={0}
          sx={{
            p: 2,
            borderRadius: '6px',
            border: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.paper',
            display: 'flex',
            flexDirection: 'column',
            gap: 0.5
          }}
        >
          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.78rem' }}>
            TỔNG VỐN ĐẦU TƯ
          </Typography>
          <Typography variant="h5" sx={{ fontWeight: 600, color: 'text.primary', letterSpacing: '-0.02em' }}>
            {<PrivateAmount>{money(metrics.totalInvested)}</PrivateAmount>}
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>
            Giá vốn bình quân thực tế
          </Typography>
        </Paper>

        {/* Total Unrealized P&L */}
        <Paper
          elevation={0}
          sx={{
            p: 2,
            borderRadius: '6px',
            border: '1px solid',
            borderColor: metrics.totalPnL >= 0 ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)',
            bgcolor: metrics.totalPnL >= 0 ? 'rgba(16, 185, 129, 0.04)' : 'rgba(239, 68, 68, 0.04)',
            display: 'flex',
            flexDirection: 'column',
            gap: 0.5
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.78rem' }}>
              LÃI / LỖ CHƯA CHỐT
            </Typography>
            {metrics.totalPnL >= 0 ? (
              <TrendingUpRounded sx={{ fontSize: 18, color: 'var(--accent-income)' }} />
            ) : (
              <TrendingDownRounded sx={{ fontSize: 18, color: '#EF4444' }} />
            )}
          </Box>
          <Typography
            variant="h5"
            sx={{
              fontWeight: 600,
              color: metrics.totalPnL >= 0 ? 'var(--accent-income)' : '#EF4444',
              letterSpacing: '-0.02em'
            }}
          >
            {metrics.totalPnL >= 0 ? '+' : ''}
            {<PrivateAmount>{money(metrics.totalPnL)}</PrivateAmount>}
          </Typography>
          <Typography
            variant="caption"
            sx={{
              color: metrics.totalPnL >= 0 ? 'var(--accent-income)' : '#EF4444',
              fontWeight: 600,
              fontSize: '0.75rem'
            }}
          >
            {metrics.totalPnLPercent >= 0 ? '+' : ''}
            {metrics.totalPnLPercent.toFixed(2)}% so với vốn
          </Typography>
        </Paper>

        {/* Daily Accrued Interest (Zero-effort feature) */}
        <Paper
          elevation={0}
          sx={{
            p: 2,
            borderRadius: '6px',
            border: '1px solid',
            borderColor: 'rgba(217, 119, 6, 0.3)',
            bgcolor: 'rgba(217, 119, 6, 0.04)',
            display: 'flex',
            flexDirection: 'column',
            gap: 0.5
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="caption" sx={{ color: 'var(--accent-warning)', fontWeight: 600, fontSize: '0.78rem' }}>
              LÃI TÍCH LŨY TỰ ĐỘNG
            </Typography>
            <SavingsRounded sx={{ fontSize: 18, color: 'var(--accent-warning)' }} />
          </Box>
          <Typography variant="h5" sx={{ fontWeight: 600, color: 'var(--accent-warning)', letterSpacing: '-0.02em' }}>
            +{<PrivateAmount>{money(metrics.totalDailyAccrued)}</PrivateAmount>}
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>
            Tiết kiệm & Trái phiếu tự sinh lãi
          </Typography>
        </Paper>
      </Box>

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
          {/* Strategy Tabs */}
          <Box
            className="no-scrollbar"
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              overflowX: 'auto',
              flexWrap: { xs: 'nowrap', sm: 'wrap' },
              maxWidth: '100%',
              minWidth: 0,
              py: 0.25
            }}
          >
            <Chip
              label="Tất cả tài sản"
              clickable
              size="small"
              onClick={() => {
                setStrategyFilter('ALL');
                setPage(1);
              }}
              sx={{
                borderRadius: '6px',
                fontWeight: 600,
                fontSize: '0.78rem',
                flexShrink: 0,
                whiteSpace: 'nowrap',
                bgcolor: strategyFilter === 'ALL' ? 'var(--accent-income-fill)' : 'action.hover',
                color: strategyFilter === 'ALL' ? '#FFFFFF' : 'text.primary',
                '&:hover': { bgcolor: strategyFilter === 'ALL' ? 'var(--accent-income-fill)' : 'action.selected' }
              }}
            />
            <Chip
              label="Tích sản DCA"
              clickable
              size="small"
              onClick={() => {
                setStrategyFilter('DCA');
                setPage(1);
              }}
              sx={{
                borderRadius: '6px',
                fontWeight: 600,
                fontSize: '0.78rem',
                flexShrink: 0,
                whiteSpace: 'nowrap',
                bgcolor: strategyFilter === 'DCA' ? (isDark ? 'rgba(16, 185, 129, 0.2)' : '#DCFCE7') : 'action.hover',
                color: strategyFilter === 'DCA' ? (isDark ? '#34D399' : '#15803D') : 'text.primary',
                border: strategyFilter === 'DCA' ? '1px solid currentColor' : '1px solid transparent',
                '&:hover': { bgcolor: strategyFilter === 'DCA' ? (isDark ? 'rgba(16, 185, 129, 0.25)' : '#BBF7D0') : 'action.selected' }
              }}
            />
            <Chip
              label="Danh mục Trade"
              clickable
              size="small"
              onClick={() => {
                setStrategyFilter('TRADE');
                setPage(1);
              }}
              sx={{
                borderRadius: '6px',
                fontWeight: 600,
                fontSize: '0.78rem',
                flexShrink: 0,
                whiteSpace: 'nowrap',
                bgcolor: strategyFilter === 'TRADE' ? (isDark ? 'rgba(239, 68, 68, 0.2)' : '#FEE2E2') : 'action.hover',
                color: strategyFilter === 'TRADE' ? (isDark ? '#F87171' : '#B91C1C') : 'text.primary',
                border: strategyFilter === 'TRADE' ? '1px solid currentColor' : '1px solid transparent',
                '&:hover': { bgcolor: strategyFilter === 'TRADE' ? (isDark ? 'rgba(239, 68, 68, 0.25)' : '#FECACA') : 'action.selected' }
              }}
            />
            <Chip
              icon={<ShieldRounded style={{ fontSize: 15 }} />}
              label="Tài sản An toàn"
              clickable
              size="small"
              onClick={() => {
                setStrategyFilter('SAFE');
                setPage(1);
              }}
              sx={{
                borderRadius: '6px',
                fontWeight: 600,
                fontSize: '0.78rem',
                flexShrink: 0,
                whiteSpace: 'nowrap',
                bgcolor: strategyFilter === 'SAFE' ? (isDark ? 'rgba(217, 119, 6, 0.2)' : '#FEF3C7') : 'action.hover',
                color: strategyFilter === 'SAFE' ? (isDark ? '#FBBF24' : '#B45309') : 'text.primary',
                border: strategyFilter === 'SAFE' ? '1px solid currentColor' : '1px solid transparent',
                '&:hover': { bgcolor: strategyFilter === 'SAFE' ? (isDark ? 'rgba(217, 119, 6, 0.25)' : '#FDE68A') : 'action.selected' }
              }}
            />
          </Box>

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

        {/* Secondary Category Filter Chips */}
        <Box
          className="no-scrollbar"
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            overflowX: 'auto',
            flexWrap: { xs: 'nowrap', md: 'wrap' },
            maxWidth: '100%',
            minWidth: 0,
            py: 0.25
          }}
        >
          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, mr: 0.5, whiteSpace: 'nowrap', flexShrink: 0 }}>
            Loại hình:
          </Typography>
          {[
            { id: 'ALL', label: 'Tất cả' },
            { id: 'STOCK', label: 'Cổ phiếu VN' },
            { id: 'FUND', label: 'Chứng chỉ quỹ' },
            { id: 'ETF', label: 'ETF' },
            { id: 'GOLD', label: 'Vàng SJC/9999' },
            { id: 'SAVINGS', label: 'Tiết kiệm Bank' },
            { id: 'BOND', label: 'Trái phiếu' },
            { id: 'REAL_ESTATE', label: 'Bất động sản' },
            { id: 'CRYPTO', label: 'Crypto' },
            { id: 'CURRENCY', label: 'Ngoại tệ' },
            { id: 'OTHER', label: 'Tài sản khác' }
          ].map(c => (
            <Chip
              key={c.id}
              label={c.label}
              clickable
              size="small"
              variant={assetClassFilter === c.id ? 'filled' : 'outlined'}
              onClick={() => {
                setAssetClassFilter(c.id);
                setPage(1);
              }}
              sx={{
                borderRadius: '6px',
                fontSize: '0.75rem',
                fontWeight: 600,
                height: 24,
                flexShrink: 0,
                whiteSpace: 'nowrap',
                borderColor: assetClassFilter === c.id ? 'primary.main' : 'divider'
              }}
            />
          ))}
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
                elevation={0}
                sx={{
                  p: 2,
                  height: '100%',
                  borderRadius: '8px',
                  border: '1px solid',
                  borderColor: isDark ? 'rgba(255, 255, 255, 0.16)' : '#E2E8F0',
                  bgcolor: isDark ? '#1E2633' : '#FFFFFF',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 1.5,
                  transition: 'all 0.15s ease',
                  '&:hover': {
                    borderColor: 'primary.main',
                    boxShadow: isDark ? '0 4px 16px rgba(0, 0, 0, 0.4)' : '0 4px 12px rgba(0, 0, 0, 0.08)',
                    transform: 'translateY(-2px)'
                  }
                }}
              >
                {/* Top Header: Symbol, Strategy Chip & Actions */}
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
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
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.72rem', display: 'block' }} noWrap>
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
                      bgcolor: asset.strategy_type === 'DCA' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                      color: asset.strategy_type === 'DCA' ? 'var(--accent-income)' : '#DC2626'
                    }}
                  />
                </Box>

                {/* Body: Quantity, Market Value & PnL */}
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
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
                    <Tooltip title={asset.freshness === 'reference' ? 'Giá trong danh mục chỉ để tham khảo, không phải báo giá trực tiếp.' : `Nguồn giá: ${asset.priceSource || asset.freshnessLabel}${asset.symbol.toUpperCase() === 'SJC' && asset.priceSource === 'iGold' ? ' · giá mua vào SJC TP.HCM, đơn vị VND/lượng' : ''}`}>
                      <Chip size="small" variant="outlined" label={`${asset.priceSource === 'iGold' ? 'iGold · giá mua vào' : asset.freshnessLabel}${asset.freshness === 'reference' ? ' · không live' : asset.updatedAt ? ` · ${formatVnDate(asset.updatedAt)}` : ''}`} sx={{ mt: .75, height: 22, fontSize: 10 }} />
                    </Tooltip>
                  </Box>}

                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                      Giá trị hiện tại:
                    </Typography>
                    <Typography
                      variant="subtitle2"
                      sx={{
                        fontWeight: 600,
                        color: isDark ? '#34D399' : 'var(--accent-income)',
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
                        bgcolor: 'rgba(217, 119, 6, 0.1)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}
                    >
                      <Typography variant="caption" sx={{ color: '#D97706', fontWeight: 600, fontSize: '0.72rem' }}>
                        Lãi đã sinh ({asset.annualYieldRate}%):
                      </Typography>
                      <Typography variant="caption" sx={{ color: '#D97706', fontWeight: 600, fontSize: '0.75rem' }}>
                        +{<PrivateAmount>{money(asset.calculatedAccruedInterest)}</PrivateAmount>}
                      </Typography>
                    </Box>
                  ) : (
                    <Box
                      sx={{
                        p: 0.75,
                        borderRadius: '4px',
                        bgcolor: isProfit ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}
                    >
                      <Typography
                        variant="caption"
                        sx={{
                          color: isProfit ? 'var(--accent-income)' : '#DC2626',
                          fontWeight: 600,
                          fontSize: '0.72rem'
                        }}
                      >
                        Lãi/Lỗ:
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{
                          color: isProfit ? 'var(--accent-income)' : '#DC2626',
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
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.7rem', fontStyle: 'italic' }} noWrap>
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
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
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
                          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.72rem', display: 'block' }} noWrap>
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
                          color: isDark ? '#34D399' : 'var(--accent-income)'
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
