import { ResponsiveFilterPanel } from '../../components/ui/ResponsiveFilterPanel';
import { ResponsiveTabs } from '../../components/ui/ResponsiveTabs';
import { useState, useMemo, useEffect, useRef, type FormEvent } from 'react';
import { PrivateAmount } from '../../components/common/PrivateAmount';
import {
  Box,
  Button,
  Card,
  Tab,
  Chip,
  Checkbox,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Typography,
  useTheme,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  MenuItem,
  Select
} from '@mui/material';
import {
  RefreshCw,
  Plus,
  Trash2,
  Pencil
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
import { recordInvestmentSnapshot } from '../../lib/investmentHistory';
import {
  evaluateInvestmentAndFinances,
  type AdvisoryRecommendation
} from '../../lib/investmentAdvisoryEngine';
import { RecommendationActionModal } from '../../components/investment/RecommendationActionModal';
import { CHART_PERIOD_OPTIONS, ChartPeriodFilter, type ChartPeriod } from '../../components/charts/ChartPeriodFilter';
import { MuiDatePicker } from '../../components/mui/MuiInputs';
import { Bot, ArrowRight } from 'lucide-react';
import type { InvestmentAsset, InvestmentTransaction } from '../../types';
import type { InvestmentNote } from '../../types/smartLedger';

const isMarketPriced = (asset: InvestmentAsset) => ['stock', 'currency', 'gold'].includes(asset.assetClass);
const quoteForAsset = (quotes: Record<string, { currentPrice: number; dataStatus?: string; source?: string }>, symbol: string) => {
  const key = symbol.toUpperCase();
  return quotes[key] || quotes[`${key}.VN`];
};

export default function Assets() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { data, update, load, notify } = useFinance();
  const [openAddModal, setOpenAddModal] = useState(false);
  const [editingInvestment, setEditingInvestment] = useState<InvestmentAsset | InvestmentNote | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [reloading, setReloading] = useState(false);
  // Open on portfolio analytics so the charts described by this page are visible immediately.
  const [activeTab, setActiveTab] = useState<'positions' | 'ledger' | 'transactions' | 'performance' | 'projection'>('performance');
  const [showQuickForm, setShowQuickForm] = useState(false);
  const [txPage, setTxPage] = useState(0);
  const [txRowsPerPage, setTxRowsPerPage] = useState(10);
  const [deleting, setDeleting] = useState<InvestmentAsset | null>(null);
  const [deletingTx, setDeletingTx] = useState<any | null>(null);
  const [editingTx, setEditingTx] = useState<InvestmentTransaction | null>(null);
  const [selectedRec, setSelectedRec] = useState<AdvisoryRecommendation | null>(null);
  const [chartPeriod, setChartPeriod] = useState<ChartPeriod>('12months');
  const filterTo = todayKey();
  const filterFrom = useMemo(() => {
    const from = new Date();
    const amount: Partial<Record<ChartPeriod, number>> = { '7days': 6, '30days': 29 };
    if (chartPeriod === '7days' || chartPeriod === '30days') from.setDate(from.getDate() - (amount[chartPeriod] || 0));
    else if (chartPeriod === '3months') from.setMonth(from.getMonth() - 3);
    else if (chartPeriod === '6months') from.setMonth(from.getMonth() - 6);
    else if (chartPeriod === '12months') from.setFullYear(from.getFullYear() - 1);
    else if (chartPeriod === '5years') from.setFullYear(from.getFullYear() - 5);
    else from.setFullYear(from.getFullYear() - 10);
    return new Intl.DateTimeFormat('sv-SE').format(from);
  }, [chartPeriod]);
  const [filterAssetIds, setFilterAssetIds] = useState<string[]>([]);
  useEffect(() => { setTxPage(0); }, [filterFrom, filterAssetIds]);
  const autoSyncStarted = useRef(false);

  useEffect(() => {
    if (!data || autoSyncStarted.current) return;
    autoSyncStarted.current = true;
    const latestInvestments = useFinance.getState().data?.investments || [];
    if (latestInvestments.length === 0) return;
    setRefreshing(true);
    void (async () => {
      try {
        const symbols = [...new Set(latestInvestments.filter(isMarketPriced).map(inv => inv.symbol.toUpperCase()))];
        if (!symbols.length) return;
        const quotesMap = await marketApiClient.getQuotes(symbols);
        const refreshedCount = latestInvestments.filter(inv => isMarketPriced(inv) && (quoteForAsset(quotesMap, inv.symbol)?.currentPrice || 0) > 0).length;
        if (!refreshedCount) return;
        await update(d => {
          const investments = (d.investments || []).map(inv => {
            if (!isMarketPriced(inv)) return inv;
            const quote = quoteForAsset(quotesMap, inv.symbol);
            if (quote && quote.currentPrice > 0) {
              return { ...inv, currentUnitPrice: quote.currentPrice, freshness: (quote.dataStatus as any) || 'realtime', priceSource: quote.source === 'igold' ? 'iGold' : quote.source, updatedAt: todayKey() };
            }
            return inv;
          });
          return { ...d, investments, investmentSnapshots: recordInvestmentSnapshot(investments, d.investmentSnapshots, new Date().toISOString()) };
        });
      } catch {
        notify({ message: 'Máy chủ tạm thời chưa thể cập nhật giá. Vui lòng thử lại sau.', severity: 'warning' });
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

  const handleSaveInvestmentTx = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingTx) return;
    const form = new FormData(event.currentTarget);
    const quantity = Number(form.get('quantity'));
    const unitPrice = Number(form.get('unitPrice'));
    const fee = Number(form.get('fee'));
    const tax = Number(form.get('tax'));
    const date = String(form.get('date') || '');
    const note = String(form.get('note') || '').trim();
    const realizedRaw = String(form.get('realizedPnL') || '').trim();
    const realizedPnL = realizedRaw === '' ? undefined : Number(realizedRaw);
    if (!date || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitPrice) || unitPrice < 0 || !Number.isFinite(fee) || fee < 0 || !Number.isFinite(tax) || tax < 0 || (realizedPnL !== undefined && !Number.isFinite(realizedPnL))) {
      notify({ message: 'Kiểm tra ngày, số lượng, đơn giá, phí, thuế và lãi/lỗ đã chốt.', severity: 'error' });
      return;
    }
    const totalAmount = quantity * unitPrice;
    if (editingTx.type === 'BUY') {
      const asset = (data?.investments || []).find(item => item.id === editingTx.assetId);
      if (asset && (asset.quantity + quantity - editingTx.quantity < 0 || asset.totalCostBasis + totalAmount - editingTx.totalAmount < 0)) {
        notify({ message: 'Không thể giảm lệnh này dưới số lượng hoặc vốn gốc hiện có của vị thế.', severity: 'error' });
        return;
      }
    }
    const saved = await update(d => {
      const nextTx: InvestmentTransaction = { ...editingTx, date, quantity, unitPrice, totalAmount, fee, tax, realizedPnL, note: note || undefined };
      const investments = (d.investments || []).map(asset => {
        if (editingTx.type !== 'BUY' || asset.id !== editingTx.assetId) return asset;
        return {
          ...asset,
          quantity: Math.max(0, asset.quantity + quantity - editingTx.quantity),
          totalCostBasis: Math.max(0, asset.totalCostBasis + totalAmount - editingTx.totalAmount),
          updatedAt: todayKey()
        };
      });
      return {
        ...d,
        investmentTransactions: (d.investmentTransactions || []).map(tx => tx.id === editingTx.id ? nextTx : tx),
        ...(editingTx.type === 'BUY' ? { investments, investmentSnapshots: recordInvestmentSnapshot(investments, d.investmentSnapshots, new Date().toISOString()) } : {})
      };
    }, 'Đã cập nhật lệnh đầu tư.');
    if (saved) setEditingTx(null);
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
  const scopedInvestments = useMemo(() => filterAssetIds.length ? investments.filter(asset => filterAssetIds.includes(asset.id)) : investments, [investments, filterAssetIds]);
  const scopedTransactions = useMemo(() => investmentTransactions.filter(tx =>
    (!filterAssetIds.length || filterAssetIds.includes(tx.assetId)) && tx.date.slice(0, 10) >= filterFrom && tx.date.slice(0, 10) <= filterTo
  ), [investmentTransactions, filterAssetIds, filterFrom, filterTo]);
  const selectedAssetTransactions = useMemo(() => investmentTransactions.filter(tx =>
    !filterAssetIds.length || filterAssetIds.includes(tx.assetId)
  ), [investmentTransactions, filterAssetIds]);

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
      const marketAssets = latestInvestments.filter(isMarketPriced);
      const symbols = [...new Set(marketAssets.map(inv => inv.symbol.toUpperCase()))];
      if (!symbols.length) {
        notify({ message: 'Danh mục hiện không có mã hỗ trợ đồng bộ giá thị trường.', severity: 'info' });
        return;
      }
      const quotesMap = await marketApiClient.getQuotes(symbols);
      const updatedSymbols = new Set(marketAssets.filter(inv => (quoteForAsset(quotesMap, inv.symbol)?.currentPrice || 0) > 0).map(inv => inv.symbol.toUpperCase()));
      if (!updatedSymbols.size) {
        notify({ message: `Chưa lấy được giá mới cho ${symbols.length} mã. Giá hiện tại được giữ nguyên; hãy thử lại sau.`, severity: 'warning' });
        return;
      }
      await update(d => {
        const investments = (d.investments || []).map(inv => {
          if (!isMarketPriced(inv)) return inv;
          const quote = quoteForAsset(quotesMap, inv.symbol);
          if (quote && quote.currentPrice > 0) {
            return { ...inv, currentUnitPrice: quote.currentPrice, freshness: (quote.dataStatus as any) || 'realtime', priceSource: quote.source === 'igold' ? 'iGold' : quote.source, updatedAt: todayKey() };
          }
          return inv;
        });
        return {
          ...d,
          investments,
          investmentSnapshots: recordInvestmentSnapshot(investments, d.investmentSnapshots, new Date().toISOString())
        };
      }, updatedSymbols.size === symbols.length
        ? `Đã cập nhật giá ${updatedSymbols.size}/${symbols.length} mã.`
        : `Đã cập nhật giá ${updatedSymbols.size}/${symbols.length} mã; các mã còn lại chưa có báo giá mới.`);
    } catch {
      notify({ message: 'Máy chủ tạm thời chưa thể cập nhật giá. Vui lòng thử lại sau.', severity: 'warning' });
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
              disabled={refreshing}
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
      <Typography variant="caption" color="text.secondary" sx={{ mt: -2 }}>
        Giá SJC tự đồng bộ là giá mua vào theo lượng tại TP.HCM. Nguồn: <a href="https://igoldvn.com/gia-vang-sjc" target="_blank" rel="noreferrer">iGold</a>.
      </Typography>

      {/* 2. Master Net Worth Control Header & Dual Mode Bento */}
      <Box id="tour-asset-net-worth">
        <NetWorthControlHeader
          summary={netWorthSummary}
          receivablesBalance={receivablesBalance}
          investmentCount={investments.length + netWorthSummary.activeCount}
          hideRiskyAssets={hideRiskyAssets}
          onToggleHideRiskyAssets={handleToggleSafeMode}
        />
      </Box>

      {(activeTab === 'transactions' || activeTab === 'performance' || activeTab === 'projection') && <ResponsiveFilterPanel title="Bộ lọc tài sản" summary={`${CHART_PERIOD_OPTIONS.find(option => option.value === chartPeriod)?.label || '1 năm'} · ${filterAssetIds.length ? filterAssetIds.length + ' tài sản đã chọn' : 'Tất cả tài sản'}`} activeCount={Number(chartPeriod !== '12months') + Number(filterAssetIds.length > 0)} onReset={() => { setChartPeriod('12months'); setFilterAssetIds([]); }}><Card variant="outlined" sx={{ px: { xs: 1.5, sm: 2 }, py: 1.5, borderRadius: 2, backgroundImage: 'none' }}>
        <Box sx={{ display: 'flex', alignItems: { xs: 'stretch', md: 'center' }, justifyContent: 'space-between', gap: 1.5, flexDirection: { xs: 'column', md: 'row' } }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: .25 }}>Phạm vi biểu đồ</Typography>
            <Typography variant="caption" color="text.secondary">Chọn giai đoạn lịch sử và tài sản cần đối chiếu.</Typography>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(150px, 190px) minmax(220px, 320px)' }, gap: 1, width: { xs: '100%', md: 'auto' } }}>
            <ChartPeriodFilter value={chartPeriod} onChange={setChartPeriod} label="Giai đoạn lịch sử" />
            <FormControl size="small" fullWidth>
          <InputLabel id="assets-global-scope-label">Tài sản áp dụng</InputLabel>
          <Select labelId="assets-global-scope-label" multiple value={filterAssetIds} label="Tài sản áp dụng" renderValue={value => value.length ? `${value.length} tài sản` : `Tất cả tài sản (${investments.length})`}
            onChange={event => { const raw = event.target.value; const value = typeof raw === 'string' ? raw.split(',') : raw as string[]; setFilterAssetIds(value.includes('__all__') ? [] : value); }}>
            <MenuItem value="__all__"><Checkbox size="small" checked={!filterAssetIds.length} />Tất cả tài sản ({investments.length})</MenuItem>
            {investments.map(asset => <MenuItem key={asset.id} value={asset.id}><Checkbox size="small" checked={filterAssetIds.includes(asset.id)} />{asset.symbol} · {asset.name}</MenuItem>)}
          </Select>
        </FormControl>
          </Box>
        </Box>
      </Card></ResponsiveFilterPanel>}

      {/* 3. Navigation Tabs */}
      <Box
        id="tour-asset-tabs"
        sx={{
          borderBottom: 1,
          borderColor: 'divider',
          pb: 0.5
        }}
      >
        <ResponsiveTabs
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
          <Tab value="positions" label={`Đầu tư · Vị thế (${scopedInvestments.length})`} />
          <Tab value="ledger" label={`Tài sản khác · Vốn & thu hồi (${notes.length})`} />
          <Tab value="transactions" label={`Lệnh đầu tư (${scopedTransactions.length})`} />
          <Tab value="performance" label="Hiệu quả danh mục" />
          <Tab value="projection" label="Dự báo tài sản" />
        </ResponsiveTabs>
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
                  <Bot size={18} />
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
            assets={scopedInvestments}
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
                {scopedTransactions.length > 0 ? (
                  scopedTransactions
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
                          <IconButton size="small" onClick={() => setEditingTx(tx)} title="Sửa lệnh" aria-label={`Sửa lệnh ${tx.symbol} ngày ${formatVnDate(tx.date)}`} sx={{ p: 0.5, mr: 0.5 }}>
                            <Pencil size={14} />
                          </IconButton>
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
            count={scopedTransactions.length}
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
        <InvestmentAllocationPanel assets={scopedInvestments} transactions={selectedAssetTransactions} startDate={filterFrom} endDate={filterTo} />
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

      <Dialog open={Boolean(editingTx)} onClose={() => setEditingTx(null)} fullWidth maxWidth="sm">
        <form onSubmit={handleSaveInvestmentTx}>
          <DialogTitle>Sửa lệnh đầu tư · {editingTx?.symbol}</DialogTitle>
          <DialogContent sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5, pt: '12px !important' }}>
            <Typography variant="caption" color="text.secondary" sx={{ gridColumn: '1 / -1' }}>Loại lệnh và mã tài sản được giữ nguyên. Với lệnh mua, số lượng và vốn vị thế sẽ được điều chỉnh theo phần chênh lệch.</Typography>
            <MuiDatePicker label="Ngày giao dịch" value={editingTx?.date.slice(0, 10) || todayKey()} onChange={value => { if (editingTx) setEditingTx({ ...editingTx, date: value }); }} />
            <input type="hidden" name="date" value={editingTx?.date.slice(0, 10) || todayKey()} />
            <TextField name="quantity" label="Số lượng" type="number" defaultValue={editingTx?.quantity} slotProps={{ htmlInput: { min: 0.00000001, step: 'any' } }} required />
            <TextField name="unitPrice" label="Đơn giá (₫)" type="number" defaultValue={editingTx?.unitPrice} slotProps={{ htmlInput: { min: 0, step: 'any' } }} required />
            <TextField name="fee" label="Phí (₫)" type="number" defaultValue={editingTx?.fee || 0} slotProps={{ htmlInput: { min: 0, step: 'any' } }} required />
            <TextField name="tax" label="Thuế (₫)" type="number" defaultValue={editingTx?.tax || 0} slotProps={{ htmlInput: { min: 0, step: 'any' } }} required />
            <TextField name="realizedPnL" label="Lãi/lỗ đã chốt (₫)" type="number" defaultValue={editingTx?.realizedPnL ?? ''} slotProps={{ htmlInput: { step: 'any' } }} />
            <TextField name="note" label="Ghi chú" defaultValue={editingTx?.note || ''} sx={{ gridColumn: '1 / -1' }} />
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setEditingTx(null)}>Hủy</Button>
            <Button type="submit" variant="contained">Lưu lệnh</Button>
          </DialogActions>
        </form>
      </Dialog>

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
