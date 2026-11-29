import { useState, useMemo } from 'react';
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
import { money, todayKey, formatVnDate } from '../../lib/finance';
import { PageHead, Confirm } from '../../components/ui';
import { HelpButton } from '../../components/HelpButton';
import { marketApiClient } from '../../services/marketApiClient';
import { QuickInvestmentBar } from '../../components/investment/QuickInvestmentBar';
import { UnifiedPortfolioDashboard } from '../../components/investment/UnifiedPortfolioDashboard';
import { DataSourceSettingsModal } from '../../components/investment/DataSourceSettingsModal';
import { AddInvestmentModal } from '../../components/investment/AddInvestmentModal';
import { NetWorthControlHeader } from '../../components/smartLedger/NetWorthControlHeader';
import { QuickInvestmentNoteForm } from '../../components/smartLedger/QuickInvestmentNoteForm';
import { UnrecoveredAssetsTable, getHiddenAssetIds } from '../../components/smartLedger/UnrecoveredAssetsTable';
import { AssetProjectionSection } from '../../components/smartLedger/AssetProjectionSection';
import { AddToOverviewButton } from '../../components/common/AddToOverviewButton';
import {
  calculateComprehensiveNetWorth
} from '../../lib/investmentProjectionEngine';
import { VIETNAMESE_ASSET_CATALOG } from '../../lib/investmentEngine';
import {
  evaluateInvestmentAndFinances,
  type AdvisoryRecommendation
} from '../../lib/investmentAdvisoryEngine';
import { RecommendationActionModal } from '../../components/investment/RecommendationActionModal';
import { Sparkles, ArrowRight } from 'lucide-react';
import type { InvestmentAsset } from '../../types';
import type { InvestmentNote } from '../../types/smartLedger';

export default function Assets() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { data, update } = useFinance();
  const [openDataSourceModal, setOpenDataSourceModal] = useState(false);
  const [openAddModal, setOpenAddModal] = useState(false);
  const [editingInvestment, setEditingInvestment] = useState<InvestmentAsset | InvestmentNote | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'positions' | 'ledger' | 'transactions' | 'projection'>('positions');
  const [showQuickForm, setShowQuickForm] = useState(false);
  const [txPage, setTxPage] = useState(0);
  const [txRowsPerPage, setTxRowsPerPage] = useState(10);
  const [deleting, setDeleting] = useState<InvestmentAsset | null>(null);
  const [deletingTx, setDeletingTx] = useState<any | null>(null);
  const [selectedRec, setSelectedRec] = useState<AdvisoryRecommendation | null>(null);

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
    const hiddenSet = new Set(getHiddenAssetIds());
    return rawNotes.map(n => ({
      ...n,
      include_in_net_worth: hiddenSet.has(n.id) ? false : (n.include_in_net_worth !== false)
    }));
  }, [data.smartInvestmentNotes]);

  const hideRiskyAssets = Boolean(data.hideRiskyAssetsGlobal);

  // Tính toán Tổng tài sản, Tài sản ròng & Cơ cấu rủi ro chuẩn Fintech
  const totalCashBalance = useMemo(() => {
    return (data.accounts || [])
      .filter(a => a.type === 'cash' || a.type === 'bank' || a.type === 'ewallet')
      .reduce((sum, a) => sum + (a.openingBalance || 0), 0);
  }, [data.accounts]);

  const totalLiabilities = useMemo(() => {
    return (data.debts || [])
      .filter(d => d.kind === 'owed')
      .reduce((sum, d) => sum + (d.principal || 0), 0);
  }, [data.debts]);

  const netWorthSummary = useMemo(() => {
    return calculateComprehensiveNetWorth(
      totalCashBalance,
      notes,
      totalLiabilities,
      hideRiskyAssets
    );
  }, [totalCashBalance, notes, totalLiabilities, hideRiskyAssets]);

  const investments = data.investments || [];
  const investmentTransactions = data.investmentTransactions || [];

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
      const symbols = investments.map(inv => inv.symbol.toUpperCase());
      const quotesMap = await marketApiClient.getQuotes(symbols);

      const refreshedInvestments = investments.map(inv => {
        const symbolKey = inv.symbol.toUpperCase();
        const quote = quotesMap[symbolKey] || quotesMap[`${symbolKey}.VN`];
        if (quote && quote.currentPrice > 0) {
          return {
            ...inv,
            currentUnitPrice: quote.currentPrice,
            freshness: (quote.dataStatus as any) || 'realtime',
            updatedAt: todayKey()
          };
        }
        const catalogMatch = VIETNAMESE_ASSET_CATALOG.find(c => c.symbol.toUpperCase() === symbolKey);
        return {
          ...inv,
          currentUnitPrice: catalogMatch?.referencePrice || inv.currentUnitPrice,
          freshness: catalogMatch?.freshness || inv.freshness || 'reference',
          updatedAt: todayKey()
        };
      });

      await update(d => ({
        ...d,
        investments: refreshedInvestments
      }), 'Đã đồng bộ giá thị trường Yahoo Finance & Sổ bộ thành công!');
    } finally {
      setRefreshing(false);
    }
  };

  const handleDeleteAsset = async () => {
    if (!deleting) return;
    await update(d => ({
      ...d,
      investments: (d.investments || []).filter(inv => inv.id !== deleting.id)
    }), `Đã xóa tài sản ${deleting.symbol}`);
    setDeleting(null);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      {/* 1. Page Header */}
      <PageHead
        title="Quản Lý Tài Sản & Vốn Đầu Tư"
        subtitle="Theo dõi tổng tài sản, vốn chưa thu hồi và cơ cấu rủi ro danh mục"
        actions={
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            <HelpButton pageKey="assets" />
            <Button
              variant="outlined"
              onClick={() => setOpenDataSourceModal(true)}
              size="small"
              sx={{ borderRadius: '6px', textTransform: 'none', fontWeight: 650, whiteSpace: 'nowrap' }}
            >
              Nguồn Finnhub / MCP
            </Button>
            <Button
              id="tour-market-sync-btn"
              variant="outlined"
              startIcon={<RefreshCw size={15} className={refreshing ? 'spin' : ''} />}
              onClick={handleRefreshMarketPrices}
              size="small"
              sx={{ borderRadius: '6px', textTransform: 'none', fontWeight: 650, whiteSpace: 'nowrap' }}
            >
              Đồng bộ giá thị trường
            </Button>
            <AddToOverviewButton moduleId="assets" moduleName="Tài sản & Đầu tư" />
            <Button
              id="tour-add-asset-btn"
              variant="contained"
              startIcon={<Plus size={15} />}
              onClick={() => setOpenAddModal(true)}
              size="small"
              sx={{
                borderRadius: '6px',
                textTransform: 'none',
                fontWeight: 750,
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
          <Tab value="positions" label={`Vị thế danh mục (${investments.length})`} />
          <Tab value="ledger" label={`Sổ vốn & Thu hồi (${notes.length})`} />
          <Tab value="transactions" label={`Sổ cái giao dịch (${investmentTransactions.length})`} />
          <Tab value="projection" label="Dự phóng tài sản & FIRE" />
        </Tabs>
      </Box>

      {/* TAB 1: VỊ THẾ DANH MỤC ĐẦU TƯ CHỨNG KHOÁN / VÀNG / CRYPTO */}
      {activeTab === 'positions' && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* AI ADVISORY CALLOUT BANNER */}
          {topInvestmentRec && (
            <Card
              variant="outlined"
              onClick={() => setSelectedRec(topInvestmentRec)}
              sx={{
                p: 1.75,
                borderRadius: '12px',
                bgcolor: isDark ? 'rgba(16, 185, 129, 0.06)' : '#ECFDF5',
                borderColor: isDark ? 'rgba(16, 185, 129, 0.3)' : '#A7F3D0',
                borderLeft: '4px solid #10B981',
                display: 'flex',
                flexDirection: { xs: 'column', sm: 'row' },
                alignItems: { xs: 'flex-start', sm: 'center' },
                justifyContent: 'space-between',
                gap: 1.5,
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                '&:hover': {
                  borderColor: '#10B981',
                  boxShadow: '0 4px 16px rgba(16, 185, 129, 0.15)'
                }
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Box
                  sx={{
                    width: 34,
                    height: 34,
                    borderRadius: '8px',
                    bgcolor: 'rgba(16, 185, 129, 0.15)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#10B981',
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
                        height: 18,
                        fontSize: 9.5,
                        fontWeight: 800,
                        bgcolor: 'rgba(16, 185, 129, 0.15)',
                        color: '#059669'
                      }}
                    />
                    <Typography variant="caption" sx={{ fontWeight: 800, color: '#10B981' }}>
                      {topInvestmentRec.impactMetric}
                    </Typography>
                  </Box>
                  <Typography variant="body2" sx={{ fontWeight: 800, color: 'text.primary', fontSize: 13.5 }}>
                    {topInvestmentRec.title}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.25 }}>
                    {topInvestmentRec.summary}
                  </Typography>
                </Box>
              </Box>

              <Button
                size="small"
                variant="contained"
                endIcon={<ArrowRight size={14} />}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedRec(topInvestmentRec);
                }}
                sx={{
                  bgcolor: '#10B981',
                  color: '#FFFFFF',
                  fontWeight: 800,
                  fontSize: 12,
                  textTransform: 'none',
                  borderRadius: '6px',
                  px: 1.75,
                  whiteSpace: 'nowrap',
                  '&:hover': { bgcolor: '#059669' }
                }}
              >
                Mô phỏng & Hành động
              </Button>
            </Card>
          )}

          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
              Danh mục vị thế nắm giữ
            </Typography>
          </Box>
          <QuickInvestmentBar onSuccess={handleRefreshMarketPrices} />
          <UnifiedPortfolioDashboard
            onOpenSettings={() => setOpenDataSourceModal(true)}
            onOpenAddModal={() => { setEditingInvestment(null); setOpenAddModal(true); }}
            onOpenOrderModal={() => { setEditingInvestment(null); setOpenAddModal(true); }}
            onEditAsset={(asset) => { setEditingInvestment(asset); setOpenAddModal(true); }}
          />
        </Box>
      )}

      {/* TAB 2: SỔ THEO DÕI VỐN & THU HỒI */}
      {activeTab === 'ledger' && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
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
              sx={{ fontWeight: 650, fontSize: '0.82rem', textTransform: 'none', color: 'primary.main', whiteSpace: 'nowrap' }}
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
                            sx={{ fontWeight: 700, fontSize: '0.68rem', height: 18, borderRadius: '4px' }}
                          />
                        </TableCell>
                        <TableCell sx={{ fontWeight: 750, fontSize: '0.80rem', color: 'text.primary' }}>{tx.symbol}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 600, fontSize: '0.78rem', fontFeatureSettings: '"tnum"', color: 'text.primary' }}>{new Intl.NumberFormat('vi-VN').format(tx.quantity)}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 600, fontSize: '0.78rem', fontFeatureSettings: '"tnum"', color: 'text.primary' }}>{money(tx.unitPrice)}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.80rem', fontFeatureSettings: '"tnum"', color: 'text.primary' }}>{money(tx.totalAmount)}</TableCell>
                        <TableCell align="right" sx={{ color: 'text.secondary', fontSize: '0.78rem', fontFeatureSettings: '"tnum"' }}>
                          {money((tx.fee || 0) + (tx.tax || 0))}
                        </TableCell>
                        <TableCell sx={{ fontSize: '0.74rem' }}>
                          {tx.realizedPnL !== undefined && (
                            <span style={{ fontWeight: 750, color: tx.realizedPnL >= 0 ? '#10b981' : '#ef4444' }}>
                              [{tx.realizedPnL >= 0 ? '+' : ''}{money(tx.realizedPnL)}] ·{' '}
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

      {/* TAB 4: DỰ PHÓNG TÀI SẢN & TỰ DO TÀI CHÍNH (FIRE) */}
      {activeTab === 'projection' && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button
              variant="contained"
              size="small"
              startIcon={<Plus size={15} />}
              onClick={() => setOpenAddModal(true)}
              sx={{
                borderRadius: '6px',
                textTransform: 'none',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                bgcolor: 'var(--brand-primary, #355E52)',
                '&:hover': { bgcolor: 'var(--brand-primary-hover, #2A4E44)' }
              }}
            >
              Thêm mục đầu tư mới
            </Button>
          </Box>
          <AssetProjectionSection
            currentNetWorth={netWorthSummary.headlineNetWorth}
            initialMonthlySavings={5000000}
            initialExpectedRate={8.5}
          />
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

      {/* Market Data & Finnhub Config Modal */}
      <DataSourceSettingsModal
        open={openDataSourceModal}
        onClose={() => setOpenDataSourceModal(false)}
      />

      {/* Add / Edit Investment Modal */}
      <AddInvestmentModal
        open={openAddModal}
        initialData={editingInvestment}
        onClose={() => {
          setEditingInvestment(null);
          setOpenAddModal(false);
        }}
        onSuccess={handleRefreshMarketPrices}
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
