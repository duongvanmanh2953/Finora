import { useState, useMemo, useEffect, useRef } from 'react';
import { PrivateAmount } from '../common/PrivateAmount';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
  Typography,
  TextField,
  Button,
  IconButton,
  Chip,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  InputAdornment,
  Paper
} from '@mui/material';
import {
  X,
  Plus,
  Pencil,
  TrendingUp,
  Landmark,
  Coins,
  Building,
  FileText,
  FileCheck,
  ShieldCheck,
  CheckCircle,
  Sparkles,
  Clock
} from 'lucide-react';
import { useFinance } from '../../store';
import { uid, todayKey, money, formatVnDate } from '../../lib/finance';
import { MuiCurrencyInput, MuiNumberInput, MuiDatePicker } from '../mui/MuiInputs';
import { VERIFIED_VN_MARKET_CATALOG } from '../../lib/vietnamMarketService';
import { recordInvestmentSnapshot } from '../../lib/investmentHistory';
import { marketApiClient } from '../../services/marketApiClient';
import type { WealthAssetCategory, RiskLevel, InvestmentNote } from '../../types/smartLedger';
import type { InvestmentAsset, AssetClass, InvestmentTransaction, ForeignCurrencyCode } from '../../types';
import { DEFAULT_EXCHANGE_RATES } from '../../lib/currencyEngine';

interface AddInvestmentModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  initialData?: InvestmentAsset | InvestmentNote | null;
  destination?: 'position' | 'capital';
}

interface CategoryOption {
  id: WealthAssetCategory;
  assetClass: AssetClass;
  label: string;
  sub: string;
  icon: any;
  defaultRisk: RiskLevel;
  defaultReturn: number;
  color: string;
}

const ASSET_CATEGORIES: CategoryOption[] = [
  {
    id: 'STOCK_VN',
    assetClass: 'stock',
    label: 'Cổ phiếu VN',
    sub: 'HOSE, HNX, UPCOM',
    icon: TrendingUp,
    defaultRisk: 'MEDIUM',
    defaultReturn: 12.0,
    color: '#2563EB'
  },
  {
    id: 'FUND_OPEN',
    assetClass: 'fund',
    label: 'Chứng chỉ quỹ',
    sub: 'Quỹ mở NAV & ETF',
    icon: FileText,
    defaultRisk: 'MEDIUM',
    defaultReturn: 10.5,
    color: '#7C3AED'
  },
  {
    id: 'CERTIFICATE_OF_DEPOSIT',
    assetClass: 'savings',
    label: 'Chứng chỉ tiền gửi (CD)',
    sub: 'Lãi suất cố định cao',
    icon: FileCheck,
    defaultRisk: 'SAFE',
    defaultReturn: 6.8,
    color: '#0284C7'
  },
  {
    id: 'SAVINGS_TERM',
    assetClass: 'savings',
    label: 'Tiết kiệm Bank',
    sub: 'Tiền gửi có kỳ hạn',
    icon: Landmark,
    defaultRisk: 'SAFE',
    defaultReturn: 5.5,
    color: 'var(--accent-income)'
  },
  {
    id: 'GOLD_PHYSICAL',
    assetClass: 'gold',
    label: 'Vàng SJC & 9999',
    sub: 'Vàng miếng, nhẫn',
    icon: Coins,
    defaultRisk: 'LOW',
    defaultReturn: 9.0,
    color: '#D97706'
  },
  {
    id: 'FOREIGN_CURRENCY',
    assetClass: 'currency',
    label: 'Ngoại tệ tích trữ',
    sub: 'USD, EUR, JPY và tỷ giá thị trường',
    icon: Coins,
    defaultRisk: 'LOW',
    defaultReturn: 0,
    color: '#0D9488'
  },
  {
    id: 'REAL_ESTATE',
    assetClass: 'real_estate',
    label: 'Bất động sản',
    sub: 'Đất, nhà, căn hộ',
    icon: Building,
    defaultRisk: 'MEDIUM',
    defaultReturn: 11.0,
    color: '#0D9488'
  },
  {
    id: 'BOND',
    assetClass: 'bond',
    label: 'Trái phiếu & Khác',
    sub: 'Trái phiếu DN, P2P',
    icon: ShieldCheck,
    defaultRisk: 'HIGH',
    defaultReturn: 9.5,
    color: '#DC2626'
  },
  {
    id: 'BUSINESS_EQUITY',
    assetClass: 'custom',
    label: 'Góp vốn kinh doanh',
    sub: 'Theo dõi vốn góp & thu hồi',
    icon: Building,
    defaultRisk: 'HIGH',
    defaultReturn: 10,
    color: '#0D9488'
  },
  {
    id: 'P2P_LENDING',
    assetClass: 'custom',
    label: 'Cho vay / P2P',
    sub: 'Theo dõi khoản phải thu',
    icon: Coins,
    defaultRisk: 'HIGH',
    defaultReturn: 10,
    color: '#B96F64'
  },
  {
    id: 'OTHER',
    assetClass: 'custom',
    label: 'Khoản vốn khác',
    sub: 'Khoản cần theo dõi thu hồi',
    icon: FileText,
    defaultRisk: 'MEDIUM',
    defaultReturn: 0,
    color: '#6E8790'
  }
];

export function AddInvestmentModal({ open, onClose, onSuccess, initialData, destination = 'position' }: AddInvestmentModalProps) {
  const { data, update, notify, balanceVisible } = useFinance();

  const isEdit = Boolean(initialData);
  const isEditingCapitalNote = Boolean(initialData && 'category' in initialData);

  // Selected Category
  const [selectedCategory, setSelectedCategory] = useState<WealthAssetCategory>('STOCK_VN');
  
  // Form fields
  const [symbol, setSymbol] = useState('');
  const [name, setName] = useState('');
  const [amountStr, setAmountStr] = useState<string>('20000000');
  const [quantity, setQuantity] = useState<string>('100');
  const [unitPrice, setUnitPrice] = useState<string>('200000');
  const [unit, setUnit] = useState('cổ phiếu');
  const [unitPriceSource, setUnitPriceSource] = useState<'reference'|'market'|'manual'|'loading'|'unavailable'>('manual');
  const [foreignCurrency, setForeignCurrency] = useState<ForeignCurrencyCode>('USD');
  const priceLookupId = useRef(0);
  const [expectedReturn, setExpectedReturn] = useState<number>(12);
  const [recurringAmount, setRecurringAmount] = useState('');
  const [recurringInterval, setRecurringInterval] = useState(1);
  const [riskLevel, setRiskLevel] = useState<RiskLevel>('MEDIUM');
  const [sourceAccountId, setSourceAccountId] = useState<string>('none');
  const [note, setNote] = useState<string>('');

  // Tenor and Maturity tracking for Term Deposits / CDs / Bonds
  const [startDate, setStartDate] = useState(todayKey());
  const [termMonths, setTermMonths] = useState<number>(6);
  const [maturityDate, setMaturityDate] = useState<string>(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    return d.toISOString().slice(0, 10);
  });

  useEffect(() => {
    if (!open) return;
    if (initialData) {
      const anyData = initialData as any;
      if (anyData.category) {
        setSelectedCategory(anyData.category);
      } else if (anyData.assetClass) {
        const classMap: Record<string, WealthAssetCategory> = {
          stock: 'STOCK_VN',
          fund: 'FUND_OPEN',
          gold: 'GOLD_PHYSICAL',
          real_estate: 'REAL_ESTATE',
          bond: 'BOND',
          savings: 'SAVINGS_TERM',
          currency: 'FOREIGN_CURRENCY'
        };
        setSelectedCategory(classMap[anyData.assetClass] || 'STOCK_VN');
      }

      setSymbol(anyData.symbol || '');
      setName(anyData.name || anyData.title || '');
      const amt = anyData.totalCostBasis ?? anyData.initialCapital ?? anyData.currentEstimatedValue ?? 20000000;
      setAmountStr(String(amt));
      setQuantity(String(anyData.quantity ?? 1));
      setUnitPrice(String(anyData.currentUnitPrice ?? (anyData.quantity ? Math.round(amt / anyData.quantity) : amt)));
      setUnit(anyData.unit || (anyData.assetClass === 'gold' ? 'lượng' : anyData.assetClass === 'fund' ? 'CCQ' : 'cổ phiếu'));
      setForeignCurrency((anyData.currencyCode || 'USD') as ForeignCurrencyCode);
      setUnitPriceSource(anyData.freshness === 'reference' ? 'reference' : anyData.freshness ? 'market' : 'manual');
      setExpectedReturn(anyData.annualYieldRate ?? anyData.expectedAnnualReturnPct ?? 10);
      setRecurringAmount(anyData.recurringContributionAmount ? String(anyData.recurringContributionAmount) : '');
      setRecurringInterval(anyData.recurringContributionIntervalMonths || 1);
      setRiskLevel(anyData.risk_level ?? 'MEDIUM');
      setNote(anyData.quick_note ?? anyData.quickNote ?? anyData.trade_note ?? anyData.notes ?? '');
      if (anyData.startDate) setStartDate(anyData.startDate);
      if (anyData.termMonths) setTermMonths(anyData.termMonths);
      if (anyData.maturityDate) setMaturityDate(anyData.maturityDate);
      setSourceAccountId('none');
    } else {
      const defaultCategory = destination === 'capital' ? 'BUSINESS_EQUITY' : 'STOCK_VN';
      setSelectedCategory(defaultCategory);
      setSymbol('');
      setName('');
      setAmountStr('20000000');
      setQuantity('100');
      setUnitPrice('200000');
      setUnit('cổ phiếu');
      setForeignCurrency('USD');
      setUnitPriceSource('manual');
      setExpectedReturn(destination === 'capital' ? ASSET_CATEGORIES.find(c => c.id === defaultCategory)?.defaultReturn || 10 : 12);
      setRecurringAmount('');
      setRecurringInterval(1);
      setRiskLevel(destination === 'capital' ? 'HIGH' : 'MEDIUM');
      setSourceAccountId('none');
      setNote('');
      setStartDate(todayKey());
      setTermMonths(6);
      const d = new Date();
      d.setMonth(d.getMonth() + 6);
      setMaturityDate(d.toISOString().slice(0, 10));
    }
  }, [open, initialData, destination]);

  const handleTermChange = (months: number) => {
    setTermMonths(months);
    try {
      const base = startDate ? new Date(startDate) : new Date();
      base.setMonth(base.getMonth() + months);
      setMaturityDate(base.toISOString().slice(0, 10));
    } catch {
      // ignore
    }
  };

  const handleStartDateChange = (newDate: string) => {
    setStartDate(newDate);
    try {
      const base = newDate ? new Date(newDate) : new Date();
      base.setMonth(base.getMonth() + termMonths);
      setMaturityDate(base.toISOString().slice(0, 10));
    } catch {
      // ignore
    }
  };

  const currentCat = useMemo(
    () => ASSET_CATEGORIES.find(c => c.id === selectedCategory) || ASSET_CATEGORIES[0],
    [selectedCategory]
  );

  const numericAmount = parseInt(amountStr.replace(/\D/g, ''), 10) || 0;

  useEffect(() => {
    if (!open || selectedCategory !== 'FOREIGN_CURRENCY') return;
    let cancelled = false;
    const pair = `${foreignCurrency}VND=X`;
    setSymbol(pair);
    setName(`Tiền tích trữ ${foreignCurrency}`);
    setUnit(foreignCurrency);
    setUnitPriceSource('loading');
    void marketApiClient.getQuote(pair).then(quote => {
      if (cancelled) return;
      const rate = quote && quote.currentPrice > 0 ? quote.currentPrice : DEFAULT_EXCHANGE_RATES[foreignCurrency];
      setUnitPrice(String(rate));
      setUnitPriceSource(quote && quote.currentPrice > 0 ? 'market' : 'reference');
      const qty = Number(quantity) || 100;
      setAmountStr(String(Math.round(qty * rate)));
    }).catch(() => {
      if (cancelled) return;
      const rate = DEFAULT_EXCHANGE_RATES[foreignCurrency];
      setUnitPrice(String(rate));
      setUnitPriceSource('reference');
      setAmountStr(String(Math.round((Number(quantity) || 100) * rate)));
    });
    return () => { cancelled = true; };
  }, [open, selectedCategory, foreignCurrency]);

  // When category changes, set defaults
  const handleSelectCategory = (cat: CategoryOption) => {
    setSelectedCategory(cat.id);
    setRiskLevel(cat.defaultRisk);
    setExpectedReturn(cat.defaultReturn);
    if (!name || name.startsWith('Khoản ')) {
      setName(`Khoản đầu tư ${cat.label}`);
    }
  };

  // Quick ticker click from catalog
  const handleSelectPresetTicker = async (ticker: typeof VERIFIED_VN_MARKET_CATALOG[0]) => {
    setSymbol(ticker.symbol);
    setName(ticker.name);
    setUnitPrice(String(ticker.referencePrice));
    const selectedUnit = ticker.unit || (ticker.assetClass === 'gold' ? 'lượng' : ticker.assetClass === 'fund' ? 'CCQ' : 'cổ phiếu');
    setUnit(selectedUnit);
    setUnitPriceSource('loading');
    const qty = ticker.assetClass === 'gold' ? 1 : 100;
    setQuantity(String(qty));
    const total = qty * ticker.referencePrice;
    setAmountStr(String(total));
    if (ticker.assetClass !== 'stock') {
      setUnitPriceSource('reference');
      return;
    }
    const lookupId = ++priceLookupId.current;
    try {
      const quote = await marketApiClient.getQuote(ticker.symbol);
      if (lookupId !== priceLookupId.current) return;
      if (quote && quote.currentPrice > 0) {
        setUnitPrice(String(quote.currentPrice));
        setUnitPriceSource(quote.dataStatus === 'reference' ? 'reference' : 'market');
        setAmountStr(String(Math.round(qty * quote.currentPrice)));
      } else {
        setUnitPrice('');
        setAmountStr('');
        setUnitPriceSource('unavailable');
      }
    } catch {
      if (lookupId === priceLookupId.current) {
        setUnitPrice('');
        setAmountStr('');
        setUnitPriceSource('unavailable');
      }
    }
  };

  // Suggest popular tickers for current category
  const suggestedTickers = useMemo(() => {
    if (selectedCategory === 'STOCK_VN') {
      return VERIFIED_VN_MARKET_CATALOG.filter(t => t.assetClass === 'stock').slice(0, 8);
    }
    if (selectedCategory === 'FUND_OPEN') {
      return VERIFIED_VN_MARKET_CATALOG.filter(t => t.assetClass === 'fund');
    }
    if (selectedCategory === 'GOLD_PHYSICAL') {
      return VERIFIED_VN_MARKET_CATALOG.filter(t => t.assetClass === 'gold').slice(0, 4);
    }
    return [];
  }, [selectedCategory]);

  const estimatedInterestAtMaturity = useMemo(() => {
    if (numericAmount <= 0 || expectedReturn <= 0 || termMonths <= 0) return 0;
    return Math.round(numericAmount * (expectedReturn / 100) * (termMonths / 12));
  }, [numericAmount, expectedReturn, termMonths]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (numericAmount <= 0) {
      notify('Vui lòng nhập số tiền đầu tư hợp lệ (> 0 ₫)');
      return;
    }

    const today = todayKey();
    const finalTitle = name.trim() || symbol.trim() || `Khoản ${currentCat.label}`;
    const cleanQty = parseFloat(quantity) || 1;
    const cleanUnitPrice = parseFloat(unitPrice) || (numericAmount / cleanQty);
    const selectedPriceFreshness: InvestmentAsset['freshness'] = unitPriceSource === 'market' ? 'realtime' : unitPriceSource === 'reference' ? 'reference' : 'manual';
    const catalogItem = VERIFIED_VN_MARKET_CATALOG.find(item => item.symbol === symbol.trim().toUpperCase());
    const savedUnit = unit || catalogItem?.unit || (selectedCategory === 'GOLD_PHYSICAL' ? 'lượng' : selectedCategory === 'FUND_OPEN' ? 'CCQ' : 'cổ phiếu');
    const isTermAsset = ['SAVINGS_TERM', 'CERTIFICATE_OF_DEPOSIT', 'BOND'].includes(selectedCategory);
    const saveAsCapitalNote = isEditingCapitalNote || (!isEdit && destination === 'capital' && !['STOCK_VN', 'FUND_OPEN', 'GOLD_PHYSICAL', 'FOREIGN_CURRENCY'].includes(selectedCategory));

    // Handle Edit Mode Update
    if (isEdit && initialData) {
      const saved = await update(d => {
        const idToMatch = initialData.id;

        const updatedInvestments = isEditingCapitalNote ? (d.investments || []) : (d.investments || []).map(inv => {
          if (inv.id === idToMatch) {
            return {
              ...inv,
              symbol: (symbol.trim() || finalTitle).toUpperCase(),
              name: finalTitle,
              assetClass: currentCat.assetClass,
              currencyCode: selectedCategory === 'FOREIGN_CURRENCY' ? foreignCurrency : undefined,
              quantity: cleanQty,
              totalCostBasis: numericAmount,
              currentUnitPrice: cleanUnitPrice,
              unit: savedUnit,
              freshness: selectedPriceFreshness,
              annualYieldRate: isTermAsset ? expectedReturn : undefined,
              expectedAnnualReturnPct: expectedReturn,
              recurringContributionAmount: Number(recurringAmount) || 0,
              recurringContributionIntervalMonths: Number(recurringInterval) || 1,
              updatedAt: today,
              startDate: startDate || inv.startDate || today,
              maturityDate: isTermAsset ? maturityDate : undefined,
              termMonths: isTermAsset ? termMonths : undefined,
              trade_note: note || inv.trade_note,
              quick_note: note || inv.quick_note
            };
          }
          return inv;
        });

        const updatedNotes = !isEditingCapitalNote ? (d.smartInvestmentNotes || []) : (d.smartInvestmentNotes || []).map(n => {
          if (n.id === idToMatch) {
            return {
              ...n,
              title: finalTitle,
              category: selectedCategory,
              symbol: symbol.trim() ? symbol.trim().toUpperCase() : n.symbol,
              initialCapital: numericAmount,
              currentEstimatedValue: numericAmount,
              expectedAnnualReturnPct: expectedReturn,
              risk_level: riskLevel,
              startDate: startDate || n.startDate || today,
              maturityDate: isTermAsset ? maturityDate : n.maturityDate,
              termMonths: isTermAsset ? termMonths : n.termMonths,
              quickNote: note || n.quickNote
            };
          }
          return n;
        });

        return {
          ...d,
          investments: updatedInvestments,
          smartInvestmentNotes: updatedNotes,
          ...(!isEditingCapitalNote ? {
            investmentTransactions: (d.investmentTransactions || []).map(tx =>
              tx.assetId === idToMatch && tx.type === 'BUY'
                ? { ...tx, symbol: (symbol.trim() || finalTitle).toUpperCase(), quantity: cleanQty, unitPrice: cleanUnitPrice, totalAmount: numericAmount, date: startDate || tx.date, note: note || tx.note }
                : tx
            )
          } : {}),
          ...(isEditingCapitalNote ? {} : { investmentSnapshots: recordInvestmentSnapshot(updatedInvestments, d.investmentSnapshots, new Date().toISOString()) })
        };
      }, `Đã cập nhật khoản đầu tư "${finalTitle}" (${balanceVisible ? money(numericAmount) : '••••••'}) thành công!`);

      if (!saved) return;

      onClose();
      onSuccess?.();
      return;
    }

    if (saveAsCapitalNote) {
      const category = selectedCategory;
      const newNote: InvestmentNote = {
        id: uid(), title: finalTitle, category,
        symbol: symbol.trim() ? symbol.trim().toUpperCase() : undefined,
        initialCapital: numericAmount, recoveredAmount: 0, currentEstimatedValue: numericAmount,
        risk_level: riskLevel, include_in_net_worth: true,
        liquidity_level: category === 'STOCK_VN' ? 'T_PLUS_2' : isTermAsset ? 'TERM' : 'ILLIQUID',
        status: 'UNRECOVERED', startDate: startDate || today,
        expectedAnnualReturnPct: expectedReturn, quickNote: note.trim() || `Ghi nhận trong sổ vốn: ${finalTitle}`,
        sourceAccountId: sourceAccountId !== 'none' ? sourceAccountId : undefined,
        updatedAt: today
      };
      const saved = await update(d => {
        let transactions = d.transactions || [];
        if (sourceAccountId !== 'none') transactions = [{
          id: uid(), name: `Đầu tư: ${finalTitle}`, amount: numericAmount,
          type: 'expense' as const, categoryId: 'invest', accountId: sourceAccountId,
          date: today, method: 'Chuyển dịch tài sản', note: `[Sổ vốn] ${finalTitle}`,
          status: 'completed' as const
        }, ...transactions];
        return { ...d, smartInvestmentNotes: [newNote, ...(d.smartInvestmentNotes || [])], transactions };
      }, `Đã ghi nhận “${finalTitle}” vào Sổ vốn (${balanceVisible ? money(numericAmount) : '••••••'}).`);
      if (!saved) return;
      onClose();
      onSuccess?.();
      return;
    }

    // Only fixed income products accrue a contractual yield over time.
    // Purchases belong in portfolio positions. Capital waiting to be recovered is
    // recorded separately from the quick capital ledger, so don't create a ledger note here.
    const newAsset: InvestmentAsset = {
      id: uid(),
      symbol: (symbol.trim() || finalTitle).toUpperCase(),
      name: finalTitle,
      assetClass: currentCat.assetClass,
      currencyCode: selectedCategory === 'FOREIGN_CURRENCY' ? foreignCurrency : undefined,
      quantity: cleanQty,
      totalCostBasis: numericAmount,
      currentUnitPrice: cleanUnitPrice,
      unit: savedUnit,
      annualYieldRate: isTermAsset ? expectedReturn : undefined,
      expectedAnnualReturnPct: expectedReturn,
      recurringContributionAmount: Number(recurringAmount) || 0,
      recurringContributionIntervalMonths: Number(recurringInterval) || 1,
      updatedAt: today,
      startDate: startDate || today,
      maturityDate: isTermAsset ? maturityDate : undefined,
      termMonths: isTermAsset ? termMonths : undefined,
      freshness: selectedPriceFreshness,
      notes: note || undefined
    };
    const newInvestmentTransaction: InvestmentTransaction = {
      id: uid(),
      assetId: newAsset.id,
      symbol: newAsset.symbol,
      type: 'BUY',
      date: startDate || today,
      quantity: cleanQty,
      unitPrice: cleanUnitPrice,
      totalAmount: numericAmount,
      fee: 0,
      tax: 0,
      note: note || 'Ghi nhận vị thế ban đầu',
      accountId: sourceAccountId !== 'none' ? sourceAccountId : undefined
    };

    // 3. Update Store
    const saved = await update(d => {
      const existingInvestments = d.investments || [];
      const updatedInvestments = [newAsset, ...existingInvestments];

      // Handle cash deduction if source account selected
      let updatedTransactions = d.transactions || [];
      if (sourceAccountId !== 'none') {
        const deductTx = {
          id: uid(),
          name: `Đầu tư: ${finalTitle}`,
          amount: numericAmount,
          type: 'expense' as const,
          categoryId: 'investment',
          accountId: sourceAccountId,
          date: today,
          method: 'Chuyển khoản đầu tư',
          note: `Trích tiền ví để ghi nhận khoản đầu tư ${finalTitle}`,
          status: 'completed' as const
        };
        updatedTransactions = [deductTx, ...updatedTransactions];
      }

      return {
        ...d,
        investments: updatedInvestments,
        transactions: updatedTransactions,
        investmentTransactions: [newInvestmentTransaction, ...(d.investmentTransactions || [])],
        investmentSnapshots: recordInvestmentSnapshot(updatedInvestments, d.investmentSnapshots, new Date().toISOString())
      };
    }, `Đã thêm ${finalTitle} vào Vị thế danh mục (${balanceVisible ? money(numericAmount) : '••••••'})!`);

    if (!saved) return;

    onClose();
    onSuccess?.();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          pb: 1,
          fontWeight: 600,
          fontSize: '1.15rem'
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {isEdit ? <Pencil size={20} color="var(--brand-primary, #355E52)" /> : <Sparkles size={20} color="var(--brand-primary, #355E52)" />}
          <span>{isEdit ? 'Chỉnh Sửa Khoản Đầu Tư' : destination === 'capital' ? 'Ghi nhận khoản vốn' : 'Thêm Mục Đầu Tư Mới'}</span>
        </Box>
        <IconButton size="small" onClick={onClose} sx={{ color: 'text.secondary' }}>
          <X size={18} />
        </IconButton>
      </DialogTitle>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto', overflow: 'hidden', minHeight: 0 }}>
        <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, py: 2.5 }}>
          <Typography variant="body2" color="text.secondary">
            {isEditingCapitalNote || (!isEdit && destination === 'capital')
              ? 'Khoản này được theo dõi trong Sổ vốn để ghi nhận vốn góp, cho vay hoặc khoản cần thu hồi.'
              : 'Cổ phiếu, quỹ và tài sản đang nắm giữ được ghi vào Vị thế danh mục.'}
          </Typography>
          {selectedCategory === 'FOREIGN_CURRENCY' && <Typography variant="caption" color="text.secondary">Số ngoại tệ được quy đổi sang VND theo tỷ giá thị trường khi có dữ liệu. Giá trị này được cộng vào tổng tài sản và cập nhật cùng lịch sử danh mục; đây là khoản tích trữ, chưa dùng làm tài khoản thanh toán ngoại tệ.</Typography>}
          {/* STEP 1: Select Asset Class Cards */}
          <Box>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', display: 'block', mb: 1, textTransform: 'uppercase' }}>
              1. Chọn Loại Tài Sản
            </Typography>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)' },
                gap: 1.25
              }}
            >
              {ASSET_CATEGORIES.filter(cat => destination !== 'capital' || isEdit || !['STOCK_VN', 'FUND_OPEN', 'GOLD_PHYSICAL', 'REAL_ESTATE', 'BOND', 'SAVINGS_TERM', 'CERTIFICATE_OF_DEPOSIT'].includes(cat.id)).map(cat => {
                const IconComponent = cat.icon;
                const isSelected = selectedCategory === cat.id;
                return (
                  <Paper
                    key={cat.id}
                    variant="outlined"
                    onClick={() => handleSelectCategory(cat)}
                    sx={{
                      p: 1.25,
                      borderRadius: '8px',
                      cursor: 'pointer',
                      border: '2px solid',
                      borderColor: isSelected ? cat.color : 'divider',
                      bgcolor: isSelected ? `${cat.color}0c` : 'background.paper',
                      transition: 'all 0.15s ease',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 0.5,
                      '&:hover': {
                        borderColor: cat.color,
                        bgcolor: `${cat.color}08`
                      }
                    }}
                  >
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Box
                        sx={{
                          width: 28,
                          height: 28,
                          borderRadius: '6px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          bgcolor: `${cat.color}18`,
                          color: cat.color
                        }}
                      >
                        <IconComponent size={16} />
                      </Box>
                      {isSelected && <CheckCircle size={15} color={cat.color} />}
                    </Box>
                    <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.85rem', color: isSelected ? cat.color : 'text.primary' }}>
                      {cat.label}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.7rem' }}>
                      {cat.sub}
                    </Typography>
                  </Paper>
                );
              })}
            </Box>
          </Box>

          {/* Catalog Quick Suggestions */}
          {suggestedTickers.length > 0 && (
            <Box sx={{ p: 1.25, borderRadius: '8px', bgcolor: 'action.hover', border: '1px solid var(--border-subtle)' }}>
              <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', display: 'block', mb: 0.75 }}>
                Mã gợi ý ({currentCat.label}); giá gợi ý chỉ để tham khảo:
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                {suggestedTickers.map(t => (
                  <Chip
                    key={t.symbol}
                    size="small"
                    label={`${t.symbol} · ${money(t.referencePrice)}`}
                    onClick={() => handleSelectPresetTicker(t)}
                    clickable
                    variant={symbol === t.symbol ? 'filled' : 'outlined'}
                    color={symbol === t.symbol ? 'primary' : 'default'}
                    sx={{ fontWeight: 600, fontSize: '0.75rem' }}
                  />
                ))}
              </Box>
            </Box>
          )}

          {/* STEP 2: Name / Symbol and Amounts */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase' }}>
              2. Thông Tin Khoản Đầu Tư
            </Typography>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 2fr' }, gap: 1.5 }}>
              <TextField
                size="small"
                label="Mã tài sản (nếu có)"
                placeholder="VD: TCB, SJC..."
                value={symbol}
                onChange={e => setSymbol(e.target.value.toUpperCase())}
                fullWidth
              />
              <TextField
                size="small"
                label="Tên / Mô tả khoản đầu tư"
                required
                placeholder={`VD: ${currentCat.label}...`}
                value={name}
                onChange={e => setName(e.target.value)}
                fullWidth
              />
            </Box>

            {/* Amount & Return */}
            {selectedCategory === 'FOREIGN_CURRENCY' && <TextField select size="small" label="Loại ngoại tệ" value={foreignCurrency} onChange={event => setForeignCurrency(event.target.value as ForeignCurrencyCode)}>
              {(['USD', 'EUR', 'JPY', 'AUD', 'GBP', 'SGD', 'CAD'] as ForeignCurrencyCode[]).map(code => <MenuItem key={code} value={code}>{code}</MenuItem>)}
            </TextField>}
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1.5fr 1fr' }, gap: 1.5 }}>
              <MuiCurrencyInput
                label={selectedCategory === 'FOREIGN_CURRENCY' ? 'Giá trị quy đổi (₫)' : 'Số vốn đầu tư (₫)'}
                value={amountStr}
                onChange={val => {
                  setAmountStr(val);
                  const n = parseInt(val.replace(/\D/g, ''), 10) || 0;
                  const qty = parseFloat(quantity) || 1;
                  if (qty > 0) setUnitPrice(String(Math.round(n / qty)));
                }}
              />
              {selectedCategory !== 'FOREIGN_CURRENCY' && <TextField
                size="small"
                label="Lãi suất kỳ vọng (%/năm)"
                type="number"
                value={expectedReturn}
                onChange={e => setExpectedReturn(parseFloat(e.target.value) || 0)}
                slotProps={{
                  input: {
                    endAdornment: <InputAdornment position="end">%</InputAdornment>
                  }
                }}
              />}
            </Box>

            {/* Term & Maturity for Savings, Certificate of Deposit, Bonds */}
            {['SAVINGS_TERM', 'CERTIFICATE_OF_DEPOSIT', 'BOND'].includes(selectedCategory) && (
              <Box sx={{ p: 2, borderRadius: '8px', bgcolor: 'action.hover', border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Clock size={16} color="var(--brand-primary, #355E52)" />
                  <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                    Kỳ hạn & Đáo hạn {currentCat.label}
                  </Typography>
                </Box>

                {/* Term Quick Chips */}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                    Kỳ hạn:
                  </Typography>
                  {[1, 3, 6, 9, 12, 18, 24, 36].map(m => (
                    <Chip
                      key={m}
                      size="small"
                      label={`${m} tháng`}
                      clickable
                      variant={termMonths === m ? 'filled' : 'outlined'}
                      color={termMonths === m ? 'primary' : 'default'}
                      onClick={() => handleTermChange(m)}
                      sx={{ fontWeight: termMonths === m ? 750 : 500, fontSize: '0.75rem' }}
                    />
                  ))}
                </Box>

                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
                  <MuiDatePicker
                    label="Ngày bắt đầu gửi"
                    value={startDate}
                    onChange={val => val && handleStartDateChange(val)}
                  />
                  <MuiDatePicker
                    label="Ngày đáo hạn"
                    value={maturityDate}
                    onChange={val => val && setMaturityDate(val)}
                  />
                </Box>

                {/* Live Maturity Return Assessment */}
                <Paper
                  variant="outlined"
                  sx={{
                    p: 1.5,
                    borderRadius: '6px',
                    bgcolor: 'background.paper',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 0.75
                  }}
                >
                  <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase' }}>
                    Đánh Giá Sinh Lời Khi Đáo Hạn
                  </Typography>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                    <span>Vốn gốc:</span>
                    <strong>{<PrivateAmount>{money(numericAmount)}</PrivateAmount>}</strong>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: 'var(--accent-income-fill)' }}>
                    <span>Lãi dự kiến ({expectedReturn}%/năm · {termMonths} tháng):</span>
                    <strong>+{<PrivateAmount>{money(estimatedInterestAtMaturity)}</PrivateAmount>}</strong>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', fontWeight: 600, pt: 0.5, borderTop: '1px dashed', borderColor: 'divider' }}>
                    <span>Tổng nhận về khi đáo hạn:</span>
                    <span style={{ color: 'var(--accent-income)' }}>{<PrivateAmount>{money(numericAmount + estimatedInterestAtMaturity)}</PrivateAmount>}</span>
                  </Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.72rem' }}>
                    * Ngày đáo hạn dự kiến: {formatVnDate(maturityDate)}. Giữ đến ngày đáo hạn để hưởng trọn lãi suất cố định.
                  </Typography>
                </Paper>
              </Box>
            )}

            {/* Optional Quantity and Unit Price */}
            {['STOCK_VN', 'FUND_OPEN', 'GOLD_PHYSICAL', 'FOREIGN_CURRENCY'].includes(selectedCategory) && (
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: '1fr 1fr 1fr' }, gap: 1.5 }}>
                <TextField
                  size="small"
                  label={`Số lượng (${selectedCategory === 'FOREIGN_CURRENCY' ? foreignCurrency : unit})`}
                  value={quantity}
                  onChange={e => {
                    setQuantity(e.target.value);
                    const q = parseFloat(e.target.value) || 0;
                    const p = parseFloat(unitPrice) || 0;
                    if (q > 0 && p > 0) setAmountStr(String(Math.round(q * p)));
                  }}
                />
                {selectedCategory !== 'FOREIGN_CURRENCY' && <TextField select size="small" label="Đơn vị" value={unit} onChange={event => {
                  const nextUnit = event.target.value;
                  const oldPrice = Number(unitPrice) || 0;
                  const converted = unit === 'lượng' && nextUnit === 'chỉ' ? oldPrice / 10 : unit === 'chỉ' && nextUnit === 'lượng' ? oldPrice * 10 : oldPrice;
                  setUnit(nextUnit);
                  setUnitPrice(String(converted));
                  const qty = Number(quantity) || 0;
                  if (qty > 0 && converted > 0) setAmountStr(String(Math.round(qty * converted)));
                }}>
                  {(selectedCategory === 'GOLD_PHYSICAL' ? ['chỉ', 'lượng'] : selectedCategory === 'FUND_OPEN' ? ['CCQ'] : ['cổ phiếu']).map(option => <MenuItem key={option} value={option}>{option}</MenuItem>)}
                </TextField>}
                <MuiNumberInput
                  size="small"
                  label={selectedCategory === 'FOREIGN_CURRENCY' ? `Tỷ giá 1 ${foreignCurrency} = VND` : 'Đơn giá mua'}
                  value={unitPrice}
                  showCurrencySymbol={true}
                  onChange={val => {
                    setUnitPrice(String(val));
                    setUnitPriceSource('manual');
                    const q = parseFloat(quantity) || 0;
                    if (q > 0 && val > 0) setAmountStr(String(Math.round(q * val)));
                  }}
                />
                <Typography variant="caption" color="text.secondary" sx={{ gridColumn: '1 / -1', mt: -.75 }}>
                  {unitPriceSource === 'loading' ? 'Đang kiểm tra báo giá…' : unitPriceSource === 'market' ? 'Đã lấy giá từ nguồn thị trường; kiểm tra thời điểm cập nhật trước khi lưu.' : unitPriceSource === 'reference' ? 'Đang dùng giá tham khảo, không phải báo giá trực tiếp. Có thể sửa đơn giá theo chứng từ của bạn.' : unitPriceSource === 'unavailable' ? 'Máy chủ tạm thời chưa thể cập nhật giá. Vui lòng nhập giá thủ công hoặc thử lại sau.' : 'Đơn giá do bạn nhập.'}
                </Typography>
              </Box>
            )}

            {!isEditingCapitalNote && destination !== 'capital' && (
              <Box sx={{ p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 1.5 }}>
                <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>Kế hoạch góp thêm (tùy chọn)</Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
                  <MuiCurrencyInput label="Số tiền mỗi kỳ (₫)" value={recurringAmount} onChange={setRecurringAmount} />
                  <FormControl size="small">
                    <InputLabel id="investment-contribution-interval">Chu kỳ góp</InputLabel>
                    <Select labelId="investment-contribution-interval" label="Chu kỳ góp" value={recurringInterval} onChange={event => setRecurringInterval(Number(event.target.value))}>
                      {[1, 2, 3, 6, 12].map(months => <MenuItem key={months} value={months}>{months === 1 ? 'Mỗi tháng' : `Mỗi ${months} tháng`}</MenuItem>)}
                    </Select>
                  </FormControl>
                </Box>
              </Box>
            )}

            {/* Risk Level and Funding Source Account */}
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
              <FormControl size="small" fullWidth>
                <InputLabel>Mức độ rủi ro</InputLabel>
                <Select
                  value={riskLevel}
                  label="Mức độ rủi ro"
                  onChange={e => setRiskLevel(e.target.value as RiskLevel)}
                >
                  <MenuItem value="SAFE">
                    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
                      <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'var(--accent-income-fill)', flexShrink: 0 }} />
                      <span>An toàn (Tiết kiệm Bank, Trái phiếu CP)</span>
                    </Box>
                  </MenuItem>
                  <MenuItem value="LOW">
                    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
                      <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#34D399', flexShrink: 0 }} />
                      <span>Thấp (Vàng vật chất, Quỹ mở an toàn)</span>
                    </Box>
                  </MenuItem>
                  <MenuItem value="MEDIUM">
                    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
                      <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#F59E0B', flexShrink: 0 }} />
                      <span>Trung bình (Cổ phiếu, Quỹ ETF, BĐS)</span>
                    </Box>
                  </MenuItem>
                  <MenuItem value="HIGH">
                    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
                      <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#EF4444', flexShrink: 0 }} />
                      <span>Cao (Mạo hiểm, Tiền số, P2P)</span>
                    </Box>
                  </MenuItem>
                </Select>
              </FormControl>

              <FormControl size="small" fullWidth>
                <InputLabel>Nguồn tiền trích xuất</InputLabel>
                <Select
                  value={sourceAccountId}
                  label="Nguồn tiền trích xuất"
                  onChange={e => setSourceAccountId(e.target.value)}
                >
                  <MenuItem value="none">Không trừ tiền (Tài sản đã có sẵn)</MenuItem>
                  {(data?.accounts || []).filter(a => a.active).map(acc => (
                    <MenuItem key={acc.id} value={acc.id}>
                      Trừ từ ví: {acc.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Box>

            <TextField
              size="small"
              label="Ghi chú thêm"
              placeholder="Ghi chú mục tiêu, thời hạn nắm giữ..."
              value={note}
              onChange={e => setNote(e.target.value)}
              fullWidth
              multiline
              rows={2}
            />
          </Box>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={onClose} variant="outlined" sx={{ textTransform: 'none', fontWeight: 600 }}>
            Hủy
          </Button>
          <Button
            type="submit"
            variant="contained"
            startIcon={isEdit ? <Pencil size={16} /> : <Plus size={16} />}
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              bgcolor: 'var(--brand-primary, #355E52)',
              '&:hover': { bgcolor: 'var(--brand-primary-hover, #2A4E44)' },
              px: 2.5
            }}
          >
              {isEdit ? 'Lưu Thay Đổi' : destination === 'capital' ? 'Ghi vào Sổ vốn' : 'Thêm vào Vị thế'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
