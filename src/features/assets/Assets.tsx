import { useState, useMemo, useEffect, useRef } from 'react';
import { PrivateAmount } from '../../components/common/PrivateAmount';
import {
  Box,
  Button,
  Card,
  Tabs,
  Tab,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Typography,
  useTheme,
  IconButton
} from '@mui/material';
import {
  RefreshCw,
  Plus,
  Trash2
} from 'lucide-react';

import { useFinance } from '../../store';
import { balance, debtRemaining, money, todayKey, formatVnDate } from '../../lib/finance';
import { PageHead, Confirm } from '../../components/ui';
import { HelpButton } from '../../components/HelpButton';
import { marketApiClient } from '../../services/marketApiClient';
import { QuickInvestmentBar } from '../../components/investment/QuickInvestmentBar';
import { InvestmentAllocationPanel } from '../../components/investment/InvestmentAllocationPanel';
import { UnifiedPortfolioDashboard } from '../../components/investment/UnifiedPortfolioDashboard';
import { AddInvestmentModal } from '../../components/investment/AddInvestmentModal';
import { NetWorthControlHeader } from '../../components/smartLedger/NetWorthControlHeader';
import { QuickInvestmentNoteForm } from '../../components/smartLedger/QuickInvestmentNoteForm';
import { UnrecoveredAssetsTable, getHiddenAssetIds } from '../../components/smartLedger/UnrecoveredAssetsTable';
import { AssetProjectionSection } from '../../components/smartLedger/AssetProjectionSection';
import {
  calculateComprehensiveNetWorth
} from '../../lib/investmentProjectionEngine';
import { VIETNAMESE_ASSET_CATALOG } from '../../lib/investmentEngine';
import { recordInvestmentSnapshot } from '../../lib/investmentHistory';
import {
  evaluateInvestmentAndFinances,
  type AdvisoryRecommendation
} from '../../lib/investmentAdvisoryEngine';
import { RecommendationActionModal } from '../../components/investment/RecommendationActionModal';
import { Sparkles, ArrowRight } from 'lucide-react';
import type { InvestmentAsset } from '../../types';
import type { InvestmentNote } from '../../types/smartLedger';

function catalogPriceForUnit(referencePrice: number | undefined, referenceUnit: string | undefined, holdingUnit: string | undefined, isGold: boolean) {
  if (!referencePrice || !isGold || !referenceUnit || !holdingUnit) return referencePrice;
  if (referenceUnit.toLowerCase().includes('lượng') && holdingUnit.toLowerCase().includes('chỉ')) return Math.round(referencePrice / 10);
  if (referenceUnit.toLowerCase().includes('chỉ') && holdingUnit.toLowerCase().includes('lượng')) return referencePrice * 10;
  return referencePrice;
}

export default function Assets() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { data, update, load, notify } = useFinance();
  const [openAddModal, setOpenAddModal] = useState(false);
  const [editingInvestment, setEditingInvestment] = useState<InvestmentAsset | InvestmentNote | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [activeTab, setActiveTab] = useState<'positions' | 'ledger' | 'transactions' | 'performance' | 'projection'>('positions');
  const [showQuickForm, setShowQuickForm] = useState(false);
  const [txPage, setTxPage] = useState(0);
  const [txRowsPerPage, setTxRowsPerPage] = useState(10);
  const [deleting, setDeleting] = useState<InvestmentAsset | null>(null);
  const [deletingTx, setDeletingTx] = useState<any | null>(null);
  const [selectedRec, setSelectedRec] = useState<AdvisoryRecommendation | null>(null);
  const autoSyncStarted = useRef(false);

  useEffect(() => {
    if (!data || autoSyncStarted.current) return;
    autoSyncStarted.current = true;
    const latestInvestments = useFinance.getState().data?.investments || [];
    if (latestInvestments.length === 0) return;
    setRefreshing(true);
    void (async () => {
      try {
        const symbols = latestInvestments.filter(inv => inv.assetClass === 'stock' || inv.assetClass === 'currency').map(inv => inv.symbol.toUpperCase());
        const quotesMap = await marketApiClient.getQuotes(symbols);
        await update(d => {
          const investments = (d.investments || []).map(inv => {
            const symbolKey = inv.symbol.toUpperCase();
            const quote = inv.assetClass === 'currency'
              ? quotesMap[symbolKey]
              : inv.assetClass === 'stock' ? (quotesMap[symbolKey] || quotesMap[`${symbolKey}.VN`]) : undefined;
            if (quote && quote.currentPrice > 0) {
              return { ...inv, currentUnitPrice: quote.currentPrice, freshness: (quote.dataStatus as any) || 'realtime', updatedAt: todayKey() };
            }
            const catalogMatch = VIETNAMESE_ASSET_CATALOG.find(c => c.symbol.toUpperCase() === symbolKey);
            return { ...inv, currentUnitPrice: catalogPriceForUnit(catalogMatch?.referencePrice, catalogMatch?.unit, inv.unit, inv.assetClass === 'gold') || inv.currentUnitPrice, freshness: catalogMatch ? 'reference' : inv.freshness === 'manual' ? 'manual' : 'unavailable' };
          });
          return { ...d, investments, investmentSnapshots: recordInvestmentSnapshot(investments, d.investmentSnapshots, new Date().toISOString()) };
        });
      } catch {
        notify({ message: 'Không thể đồng bộ giá lúc này. Danh sách tài sản vẫn được giữ nguyên.', severity: 'warning' });
      } finally {
        setRefreshing(false);
      }
    })();
  }, [Boolean(data)]);

  const { recommendations: advisoryRecs } = useMemo(() => {
    return evaluateInvestmentAndFinances(data || ({} as any));
  }, [data]);

  const topInvestmentRec = useMemo(() => {
    return advisoryRecs.find(r => r.category === 'investment');
  }, [advisoryRecs]);

  const handleDeleteTx = () => {
    if (!deletingTx) return;
    update(d => ({
      ...d,
      investmentTransactions: (d.investmentTransactions || []).filter(t => t.id !== deletingTx.id)
    }), `Đã xóa giao dịch ${deletingTx.symbol}!`);
    setDeletingTx(null);
  };

  if (!data) return null;

  const notes = useMemo(() => {
    const rawNotes = data.smartInvestmentNotes || [];
    const holdings = data.investments || [];
    const hiddenSet = new Set(getHiddenAssetIds());
    return rawNotes.filter(n => {
      // Older versions mirrored bought assets into both the portfolio and capital ledger.
      // Keep those rows out of the ledger when the matching position already exists.
      if (!n.quickNote?.includes('Tạo từ Modal Thêm tài sản')) return true;
      return !holdings.some(asset =>
        n.symbol
          ? asset.symbol.toUpperCase() === n.symbol.toUpperCase()
          : asset.name.trim().toLowerCase() === n.title.trim().toLowerCase()
      );
    }).map(n => ({
      ...n,
      include_in_net_worth: hiddenSet.has(n.id) ? false : (n.include_in_net_worth !== false)
    }));
  }, [data.smartInvestmentNotes, data.investments]);

  const hideRiskyAssets = Boolean(data.hideRiskyAssetsGlobal);
  const investments = data.investments || [];
  const investmentTransactions = data.investmentTransactions || [];

  // Tính toán Tổng tài sản, Tài sản ròng & Cơ cấu rủi ro chuẩn Fintech
  const totalCashBalance = useMemo(() => {
    return (data.accounts || [])
      .filter(a => a.active && (a.type === 'cash' || a.type === 'bank' || a.type === 'ewallet' || a.type === 'savings'))
      .reduce((sum, a) => sum + balance(a, data.transactions || []), 0);
  }, [data.accounts, data.transactions]);

  const totalLiabilities = useMemo(() => {
    return (data.debts || [])
      .filter(d => d.kind === 'owed')
      .reduce((sum, d) => sum + debtRemaining(d), 0) + (data.accounts || [])
        .filter(a => a.active && a.type === 'credit_card')
        .reduce((sum, accountItem) => {
          const currentBalance = balance(accountItem, data.transactions || []);
          return sum + Math.max(0, -currentBalance);
        }, 0);
  }, [data.debts, data.accounts, data.transactions]);

  const receivablesBalance = useMemo(() => (data.debts || [])
    .filter(d => d.kind === 'lent')
    .reduce((sum, d) => sum + debtRemaining(d), 0), [data.debts]);

  const netWorthSummary = useMemo(() => {
    return calculateComprehensiveNetWorth(
      totalCashBalance,
      notes,
      totalLiabilities,
      hideRiskyAssets,
      investments,
      receivablesBalance
    );
  }, [totalCashBalance, notes, totalLiabilities, hideRiskyAssets, investments, receivablesBalance]);

  // Toggle Safe Mode
  const handleToggleSafeMode = async (hide: boolean) => {
    await update(d => ({
      ...d,
      hideRiskyAssetsGlobal: hide
    }), hide ? 'Đã kích hoạt Chế độ Thận trọng (Safe Mode)' : 'Đã chuyển về Chế độ Đầy đủ');
  };

  // Refresh Market Prices
  const handleRefreshMarketPrices = async () => {
    setRefreshing(true);
    try {
      // Read the latest store snapshot: this may run immediately after an asset was added.
      const latestInvestments = useFinance.getState().data?.investments || [];
      const symbols = latestInvestments.filter(inv => inv.assetClass === 'stock' || inv.assetClass === 'currency').map(inv => inv.symbol.toUpperCase());
      const quotesMap = await marketApiClient.getQuotes(symbols);
      await update(d => {
        const investments = (d.investments || []).map(inv => {
          const symbolKey = inv.symbol.toUpperCase();
          const quote = inv.assetClass === 'currency'
            ? quotesMap[symbolKey]
            : inv.assetClass === 'stock' ? (quotesMap[symbolKey] || quotesMap[`${symbolKey}.VN`]) : undefined;
          if (quote && quote.currentPrice > 0) {
            return { ...inv, currentUnitPrice: quote.currentPrice, freshness: (quote.dataStatus as any) || 'realtime', updatedAt: todayKey() };
          }
          const catalogMatch = VIETNAMESE_ASSET_CATALOG.find(c => c.symbol.toUpperCase() === symbolKey);
          return { ...inv, currentUnitPrice: catalogPriceForUnit(catalogMatch?.referencePrice, catalogMatch?.unit, inv.unit, inv.assetClass === 'gold') || inv.currentUnitPrice, freshness: catalogMatch ? 'reference' : inv.freshness === 'manual' ? 'manual' : 'unavailable' };
        });
        return {
          ...d,
          investments,
          investmentSnapshots: recordInvestmentSnapshot(investments, d.investmentSnapshots, new Date().toISOString())
        };
      }, 'Đã đồng bộ giá thị trường Yahoo Finance & Sổ bộ thành công!');
    } catch {
      notify({ message: 'Không thể đồng bộ giá lúc này. Danh sách tài sản vẫn được giữ nguyên.', severity: 'warning' });
    } finally {
      setRefreshing(false);
    }
  };

  const handleReloadList = async () => {
    setReloading(true);
    try {
      await load();
      if (useFinance.getState().error) throw new Error('Không tải được dữ liệu. Vui lòng thử lại.');
      notify({ message: 'Đã tải lại dữ liệu danh sách.', severity: 'success' });
    } catch (error) {
      notify({ message: error instanceof Error ? error.message : 'Không tải được dữ liệu danh sách.', severity: 'warning' });
    } finally {
      setReloading(false);
    }
  };

  const handleDeleteAsset = async () => {
    if (!deleting) return;
    await update(d => {
      const investments = (d.investments || []).filter(inv => inv.id !== deleting.id);
      return {
        ...d,
        investments,
        investmentSnapshots: recordInvestmentSnapshot(investments, d.investmentSnapshots, new Date().toISOString())
      };
    }, `Đã xóa tài sản ${deleting.symbol}`);
    setDeleting(null);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      {/* 1. Page Header */}
      <PageHead
        title="Tài sản & đầu tư"
        subtitle="Xem tổng tài sản, vị thế đầu tư và sổ vốn riêng. Giá từng đơn vị hiển thị kèm nguồn dữ liệu."
        actions={
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            <HelpButton pageKey="assets" />
            <Button
              id="tour-market-sync-btn"
              variant="outlined"
              startIcon={<RefreshCw size={15} className={refreshing ? 'spin' : ''} />}
              onClick={handleRefreshMarketPrices}
              size="small"
              sx={{ borderRadius: '6px', textTransform: 'none', fontWeight: 600, whiteSpace: 'nowrap' }}
            >
              Đồng bộ giá
            </Button>
            <Button
              id="tour-add-asset-btn"
              variant="contained"
              startIcon={<Plus size={15} />}
              onClick={() => setOpenAddModal(true)}
              size="small"
              sx={{
                borderRadius: '6px',
                textTransform: 'none',
                fontWeight: 600,
                whiteSpace: 'nowrap',
                bgcolor: 'var(--brand-primary, #355E52)',
                '&:hover': { bgcolor: 'var(--brand-primary-hover, #2A4E44)' }
              }}
            >
              Thêm mục đầu tư
            </Button>
          </Box>
        }
      />

      {/* 2. Master Net Worth Control Header & Dual Mode Bento */}
      <Box id="tour-asset-net-worth">
        <NetWorthControlHeader
          summary={netWorthSummary}
          hideRiskyAssets={hideRiskyAssets}
          onToggleHideRiskyAssets={handleToggleSafeMode}
        />
      </Box>

      {/* 3. Navigation Tabs */}
      <Box
        id="tour-asset-tabs"
        sx={{
          borderBottom: 1,
          borderColor: 'divider',
          pb: 0.5
        }}
      >
        <Tabs
          value={activeTab}
          onChange={(_, v) => { setActiveTab(v); setTxPage(0); }}
          variant="scrollable"
          scrollButtons={false}
          className="no-scrollbar"
          sx={{
            minHeight: 38,
            '& .MuiTabs-scroller': {
              overflowX: 'auto !important'
            }
          }}
        >
          <Tab value="positions" label={`Đầu tư · Vị thế (${investments.length})`} />
          <Tab value="ledger" label={`Tài sản khác · Vốn & thu hồi (${notes.length})`} />
          <Tab value="transactions" label={`Lệnh đầu tư (${investmentTransactions.length})`} />
          <Tab value="performance" label="Hiệu quả danh mục" />
          <Tab value="projection" label="Dự báo tài sản" />
        </Tabs>
      </Box>

      {/* TAB 1: VỊ THẾ DANH MỤC ĐẦU TƯ CHỨNG KHOÁN / VÀNG / CRYPTO */}
      {activeTab === 'positions' && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* AI ADVISORY CALLOUT BANNER */}
          {topInvestmentRec && (
            <Card
              variant="outlined"
              sx={{
                p: { xs: 2, sm: 2.5 },
                borderRadius: 3,
                background: isDark
                  ? 'linear-gradient(120deg, rgba(16,185,129,.14), rgba(15,23,42,.72) 68%)'
                  : 'linear-gradient(120deg, #ECFDF5, #FFFFFF 72%)',
                borderColor: isDark ? 'rgba(52,211,153,.3)' : '#A7F3D0',
                borderLeft: '5px solid var(--accent-income)',
                boxShadow: isDark ? '0 12px 28px rgba(0,0,0,.16)' : '0 10px 28px rgba(16,185,129,.08)',
                display: 'flex',
                flexDirection: { xs: 'column', md: 'row' },
                alignItems: { xs: 'stretch', md: 'center' },
                justifyContent: 'space-between',
                gap: 1
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Box
                  sx={{
                    width: 42,
                    height: 42,
                    borderRadius: 2.5,
                    bgcolor: 'rgba(16, 185, 129, 0.15)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--accent-income)',
                    flexShrink: 0
                  }}
                >
                  <Sparkles size={18} />
                </Box>
                <Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.25 }}>
                    <Chip
                      label="AI KHUYẾN NGHỊ ĐẦU TƯ"
                      size="small"
                      sx={{
                        height: 22,
                        fontSize: 10,
                        fontWeight: 600,
                        bgcolor: 'rgba(16, 185, 129, 0.15)',
                        color: 'var(--accent-income)',
                        letterSpacing: '.04em'
                      }}
                    />
                    <Typography variant="caption" sx={{ fontWeight: 600, color: 'var(--accent-income)' }}>
                      {topInvestmentRec.impactMetric}
                    </Typography>
                  </Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'text.primary', fontSize: { xs: 15, sm: 16 } }}>
                    {topInvestmentRec.title}
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary', lineHeight: 1.6, maxWidth: 760, display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: { xs: 3, md: 2 }, overflow: 'hidden', mt: 0.5 }}>
                    {topInvestmentRec.summary}
                  </Typography>
                </Box>
              </Box>

              <Button
                size="small"
                variant="outlined"
                endIcon={<ArrowRight size={14} />}
                onClick={() => {
                  setSelectedRec(topInvestmentRec);
                }}
                sx={{
                  alignSelf: { xs: 'flex-start', md: 'center' },
                  borderColor: 'var(--border-strong)',
                  color: 'text.primary',
                  fontWeight: 600,
                  fontSize: 12,
                  textTransform: 'none',
                  borderRadius: 2,
                  px: 1.25,
                  whiteSpace: 'nowrap',
                  '&:hover': { borderColor: 'var(--accent-income)', bgcolor: 'action.hover' }
                }}
              >
                Chi tiết
              </Button>
            </Card>
          )}

          <QuickInvestmentBar onSuccess={handleRefreshMarketPrices} />

          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
              Danh mục vị thế nắm giữ
            </Typography>
            <Button variant="outlined" size="small" startIcon={<RefreshCw size={14} className={reloading ? 'spin' : ''} />} onClick={handleReloadList} disabled={reloading} sx={{ textTransform: 'none', borderRadius: 2 }}>
              {reloading ? 'Đang tải…' : 'Tải lại danh sách'}
            </Button>
          </Box>
          <UnifiedPortfolioDashboard
            onOpenAddModal={() => { setEditingInvestment(null); setOpenAddModal(true); }}
            onOpenOrderModal={() => { setEditingInvestment(null); setOpenAddModal(true); }}
            onEditAsset={(asset) => { setEditingInvestment(asset); setOpenAddModal(true); }}
          />
        </Box>
      )}

      {/* TAB 2: SỔ THEO DÕI VỐN & THU HỒI */}
      {activeTab === 'ledger' && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button variant="outlined" size="small" startIcon={<RefreshCw size={14} className={reloading ? 'spin' : ''} />} onClick={handleReloadList} disabled={reloading} sx={{ textTransform: 'none', borderRadius: 2 }}>{reloading ? 'Đang tải…' : 'Tải lại danh sách'}</Button>
          </Box>
          <UnrecoveredAssetsTable
            notes={notes}
            onOpenAddModal={() => { setEditingInvestment(null); setOpenAddModal(true); }}
            onEditNote={(note) => { setEditingInvestment(note); setOpenAddModal(true); }}
          />
          <Box sx={{ display: 'flex', justifyContent: 'flex-start' }}>
            <Button
              variant="text"
              size="small"
              startIcon={<Plus size={15} />}
              onClick={() => setShowQuickForm(prev => !prev)}
              sx={{ fontWeight: 600, fontSize: '0.82rem', textTransform: 'none', color: 'primary.main', whiteSpace: 'nowrap' }}
            >
              {showQuickForm ? 'Đóng biểu mẫu ghi nhanh' : '+ Ghi nhanh khoản đầu tư mới vào sổ'}
            </Button>
          </Box>
          {showQuickForm && <QuickInvestmentNoteForm />}
        </Box>
      )}

      {/* TAB 3: SỔ CÁI GIAO DỊCH KẾ TOÁN */}
      {activeTab === 'transactions' && (
        <Card sx={{ p: 0, overflow: 'hidden', borderRadius: '6px', border: '1px solid', borderColor: isDark ? 'rgba(255, 255, 255, 0.16)' : '#E2E8F0' }}>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', p: 1 }}>
            <Button variant="outlined" size="small" startIcon={<RefreshCw size={14} className={reloading ? 'spin' : ''} />} onClick={handleReloadList} disabled={reloading} sx={{ textTransform: 'none', borderRadius: 2 }}>{reloading ? 'Đang tải…' : 'Tải lại danh sách'}</Button>
          </Box>
          <TableContainer sx={{ overflowX: 'auto', width: '100%', WebkitOverflowScrolling: 'touch' }}>
            <Table size="small">
              <TableHead sx={{ bgcolor: isDark ? '#1A222D' : '#F1F5F9' }}>
                <TableRow sx={{ borderBottom: '1px solid', borderColor: isDark ? 'rgba(255, 255, 255, 0.16)' : '#CBD5E1' }}>
                  <TableCell sx={{ fontWeight: 600, fontSize: '11px', letterSpacing: '0.03em', color: isDark ? '#E2E8F0' : '#334155', py: 1.1, px: 1.25 }}>NGÀY</TableCell>
                  <TableCell sx={{ fontWeight: 600, fontSize: '11px', letterSpacing: '0.03em', color: isDark ? '#E2E8F0' : '#334155', py: 1.1, px: 1.25 }}>LOẠI LỆNH</TableCell>
                  <TableCell sx={{ fontWeight: 600, fontSize: '11px', letterSpacing: '0.03em', color: isDark ? '#E2E8F0' : '#334155', py: 1.1, px: 1.25 }}>MÃ TÀI SẢN</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600, fontSize: '11px', letterSpacing: '0.03em', color: isDark ? '#E2E8F0' : '#334155', py: 1.1, px: 1.25 }}>SỐ LƯỢNG</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600, fontSize: '11px', letterSpacing: '0.03em', color: isDark ? '#E2E8F0' : '#334155', py: 1.1, px: 1.25 }}>ĐƠN GIÁ</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600, fontSize: '11px', letterSpacing: '0.03em', color: isDark ? '#E2E8F0' : '#334155', py: 1.1, px: 1.25 }}>TỔNG TIỀN</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600, fontSize: '11px', letterSpacing: '0.03em', color: isDark ? '#E2E8F0' : '#334155', py: 1.1, px: 1.25 }}>THUẾ & PHÍ</TableCell>
                  <TableCell sx={{ fontWeight: 600, fontSize: '11px', letterSpacing: '0.03em', color: isDark ? '#E2E8F0' : '#334155', py: 1.1, px: 1.25 }}>GHI CHÚ / LÃI LỖ</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600, fontSize: '11px', letterSpacing: '0.03em', color: isDark ? '#E2E8F0' : '#334155', py: 1.1, px: 1.25 }}>THAO TÁC</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {investmentTransactions.length > 0 ? (
                  investmentTransactions
                    .slice(txPage * txRowsPerPage, txPage * txRowsPerPage + txRowsPerPage)
                    .map(tx => (
                      <TableRow key={tx.id} hover sx={{ '& td': { py: 0.85, px: 1.25, borderBottom: '1px solid var(--border-subtle)' } }}>
                        <TableCell sx={{ color: 'text.secondary', fontSize: '0.78rem', fontFeatureSettings: '"tnum"' }}>{formatVnDate(tx.date)}</TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            label={tx.type}
                            color={tx.type.includes('BUY') || tx.type.includes('DEPOSIT') ? 'primary' : tx.type.includes('SELL') ? 'warning' : 'success'}
                            variant="outlined"
                            sx={{ fontWeight: 600, fontSize: '0.68rem', height: 18, borderRadius: '4px' }}
                          />
                        </TableCell>
                        <TableCell sx={{ fontWeight: 600, fontSize: '0.80rem', color: 'text.primary' }}>{tx.symbol}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 600, fontSize: '0.78rem', fontFeatureSettings: '"tnum"', color: 'text.primary' }}>{new Intl.NumberFormat('vi-VN').format(tx.quantity)}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 600, fontSize: '0.78rem', fontFeatureSettings: '"tnum"', color: 'text.primary' }}>{<PrivateAmount>{money(tx.unitPrice)}</PrivateAmount>}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 600, fontSize: '0.80rem', fontFeatureSettings: '"tnum"', color: 'text.primary' }}>{<PrivateAmount>{money(tx.totalAmount)}</PrivateAmount>}</TableCell>
                        <TableCell align="right" sx={{ color: 'text.secondary', fontSize: '0.78rem', fontFeatureSettings: '"tnum"' }}>
                          {<PrivateAmount>{money((tx.fee || 0) + (tx.tax || 0))}</PrivateAmount>}
                        </TableCell>
                        <TableCell sx={{ fontSize: '0.74rem' }}>
                          {tx.realizedPnL !== undefined && (
                            <span style={{ fontWeight: 600, color: tx.realizedPnL >= 0 ? '#10b981' : '#ef4444' }}>
                              [{tx.realizedPnL >= 0 ? '+' : ''}{<PrivateAmount>{money(tx.realizedPnL)}</PrivateAmount>}] ·{' '}
                            </span>
                          )}
                          {tx.note || '—'}
                        </TableCell>
                        <TableCell align="right">
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => setDeletingTx(tx)}
                            title="Xóa giao dịch"
                            sx={{ p: 0.5 }}
                          >
                            <Trash2 size={14} />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={9} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                      <Typography variant="body2" sx={{ color: 'text.secondary', fontStyle: 'italic' }}>
                        Không có số liệu / dữ liệu (Chưa có giao dịch kế toán đầu tư nào)
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>

          <TablePagination
            component="div"
            count={investmentTransactions.length}
            page={txPage}
            onPageChange={(_, p) => setTxPage(p)}
            rowsPerPage={txRowsPerPage}
            onRowsPerPageChange={e => {
              setTxRowsPerPage(parseInt(e.target.value, 10));
              setTxPage(0);
            }}
            rowsPerPageOptions={[5, 10, 20]}
            labelRowsPerPage="Số hàng / trang:"
          />
        </Card>
      )}

      {activeTab === 'performance' && (
        <InvestmentAllocationPanel assets={data?.investments || []} transactions={investmentTransactions} />
      )}

      {/* TAB 4: DỰ PHÓNG TÀI SẢN & TỰ DO TÀI CHÍNH (FIRE) */}
      {activeTab === 'projection' && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <AssetProjectionSection
            currentNetWorth={netWorthSummary.headlineNetWorth}
            initialMonthlySavings={5000000}
            initialExpectedRate={8.5}
          />
          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
            <Button variant="outlined" size="small" startIcon={<RefreshCw size={14} className={reloading ? 'spin' : ''} />} onClick={handleReloadList} disabled={reloading} sx={{ textTransform: 'none', borderRadius: 2 }}>{reloading ? 'Đang tải…' : 'Tải lại dữ liệu'}</Button>
            <Button
              variant="contained"
              size="small"
              startIcon={<Plus size={15} />}
              onClick={() => setOpenAddModal(true)}
              sx={{
                borderRadius: '6px',
                textTransform: 'none',
                fontWeight: 600,
                whiteSpace: 'nowrap',
                bgcolor: 'var(--brand-primary, #355E52)',
                '&:hover': { bgcolor: 'var(--brand-primary-hover, #2A4E44)' }
              }}
            >
              Thêm mục đầu tư mới
            </Button>
          </Box>
        </Box>
      )}

      {/* Delete Confirmation */}
      <Confirm
        open={Boolean(deleting)}
        title="Xóa tài sản đầu tư?"
        message={`Bạn có chắc muốn xóa mã ${deleting?.symbol}? Toàn bộ lịch sử vị thế sẽ bị xóa.`}
        onConfirm={handleDeleteAsset}
        onClose={() => setDeleting(null)}
      />

      {/* Delete Investment Transaction Confirmation */}
      <Confirm
        open={Boolean(deletingTx)}
        title="Xóa giao dịch đầu tư?"
        message={`Bạn có chắc muốn xóa giao dịch ${deletingTx?.symbol} ngày ${deletingTx ? formatVnDate(deletingTx.date) : ''}?`}
        onConfirm={handleDeleteTx}
        onClose={() => setDeletingTx(null)}
      />

      {/* Add / Edit Investment Modal */}
      <AddInvestmentModal
        open={openAddModal}
        initialData={editingInvestment}
        destination={activeTab === 'ledger' ? 'capital' : 'position'}
        onClose={() => {
          setEditingInvestment(null);
          setOpenAddModal(false);
        }}
        onSuccess={activeTab === 'ledger' ? undefined : handleRefreshMarketPrices}
      />

      {/* AI Advisory Action Modal */}
      <RecommendationActionModal
        open={Boolean(selectedRec)}
        recommendation={selectedRec}
        onClose={() => setSelectedRec(null)}
      />
    </Box>
  );
}
