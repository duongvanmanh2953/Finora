import type {
  AssetClass,
  DataFreshness,
  InvestmentTransaction
} from '../types';
import { VERIFIED_VN_MARKET_CATALOG } from './vietnamMarketService';

// ============================================================================
// 1. VIETNAMESE ASSET CATALOG (Verified Presets)
// ============================================================================

export interface AssetCatalogItem {
  symbol: string;
  name: string;
  assetClass: AssetClass;
  exchangeOrManager: string;
  referencePrice: number;
  unit: string;
  freshness: DataFreshness;
}

export const VIETNAMESE_ASSET_CATALOG: AssetCatalogItem[] = [
  ...VERIFIED_VN_MARKET_CATALOG.map(item => ({
    symbol: item.symbol,
    name: item.name,
    assetClass: item.assetClass as AssetClass,
    exchangeOrManager: item.exchangeOrIssuer,
    referencePrice: item.referencePrice,
    unit: item.unit,
    freshness: item.freshness
  })),

  // Deposits & Fixed Income
  { symbol: 'BIDV-SAVING', name: 'Tiền gửi Tiết kiệm BIDV 12 tháng (5.2%/năm)', assetClass: 'savings', exchangeOrManager: 'BIDV', referencePrice: 10000000, unit: 'sổ', freshness: 'manual' },
  { symbol: 'VCB-SAVING', name: 'Tiền gửi Tiết kiệm Vietcombank 6 tháng (4.8%/năm)', assetClass: 'savings', exchangeOrManager: 'Vietcombank', referencePrice: 20000000, unit: 'sổ', freshness: 'manual' },

  // Digital Assets
  { symbol: 'BTC', name: 'Bitcoin', assetClass: 'crypto', exchangeOrManager: 'Binance', referencePrice: 2350000000, unit: 'BTC', freshness: 'realtime' },
  { symbol: 'ETH', name: 'Ethereum', assetClass: 'crypto', exchangeOrManager: 'Binance', referencePrice: 78500000, unit: 'ETH', freshness: 'realtime' }
];

// ============================================================================
// 2. WEIGHTED AVERAGE COST & LEDGER TRANSACTION EXECUTION
// ============================================================================

/**
 * Calculates new Weighted Average Cost Basis after a BUY order
 * Formula: ((OldQty * OldCost) + (BuyQty * BuyPrice) + BuyFee) / (OldQty + BuyQty)
 */
export function calculateWeightedAverageBuy(
  existingQty: number,
  existingTotalCost: number,
  buyQty: number,
  buyPrice: number,
  buyFee: number = 0
): { newQuantity: number; newTotalCostBasis: number; newAveragePrice: number } {
  const newQuantity = existingQty + buyQty;
  const newTotalCostBasis = Math.round(existingTotalCost + (buyQty * buyPrice) + buyFee);
  const newAveragePrice = newQuantity > 0 ? Math.round(newTotalCostBasis / newQuantity) : 0;
  return { newQuantity, newTotalCostBasis, newAveragePrice };
}

/**
 * Executes a SELL / REDEEM order:
 * Calculates Realized P/L and remaining cost basis
 * Vietnamese Securities Tax: 0.1% on gross selling value
 */
export function calculateSellOrder(
  existingQty: number,
  existingTotalCost: number,
  sellQty: number,
  sellPrice: number,
  fee: number = 0,
  taxRate: number = 0.001 // 0.1% default
): {
  remainingQty: number;
  remainingCostBasis: number;
  grossAmount: number;
  taxAmount: number;
  netProceeds: number;
  realizedPnL: number;
  realizedPnLPercent: number;
} {
  const averageUnitCost = existingQty > 0 ? existingTotalCost / existingQty : 0;
  const soldCostBasis = Math.round(sellQty * averageUnitCost);

  const grossAmount = Math.round(sellQty * sellPrice);
  const taxAmount = Math.round(grossAmount * taxRate);
  const netProceeds = grossAmount - fee - taxAmount;

  const realizedPnL = netProceeds - soldCostBasis;
  const realizedPnLPercent = soldCostBasis > 0 ? (realizedPnL / soldCostBasis) * 100 : 0;

  const remainingQty = Math.max(0, existingQty - sellQty);
  const remainingCostBasis = remainingQty > 0 ? Math.round(existingTotalCost - soldCostBasis) : 0;

  return {
    remainingQty,
    remainingCostBasis,
    grossAmount,
    taxAmount,
    netProceeds,
    realizedPnL,
    realizedPnLPercent
  };
}

// ============================================================================
// 3. SL/TP (STOP LOSS & TAKE PROFIT) RISK ENGINE
// ============================================================================

export interface SLTPMetrics {
  entryPrice: number;
  currentPrice: number;
  targetTakeProfit?: number;
  targetStopLoss?: number;
  riskRewardRatio?: number;
  breakevenPrice: number;
  tpDistancePercent?: number; // % to TP
  slDistancePercent?: number; // % to SL
  status: 'safe' | 'near_tp' | 'near_sl' | 'tp_hit' | 'sl_hit' | 'no_plan';
  statusLabel: string;
  statusColor: string;
}

export function calculateSLTPMetrics(
  entryPrice: number,
  currentPrice: number,
  targetTakeProfit?: number,
  targetStopLoss?: number,
  roundTripTaxFeeRate: number = 0.0035 // ~0.35% buy + sell fee & 0.1% tax
): SLTPMetrics {
  const breakevenPrice = Math.round(entryPrice * (1 + roundTripTaxFeeRate));

  if (!targetTakeProfit && !targetStopLoss) {
    return {
      entryPrice,
      currentPrice,
      breakevenPrice,
      status: 'no_plan',
      statusLabel: 'Chưa đặt kế hoạch',
      statusColor: '#64748b'
    };
  }

  let riskRewardRatio: number | undefined;
  if (targetTakeProfit && targetStopLoss && targetTakeProfit > entryPrice && entryPrice > targetStopLoss) {
    const potentialGain = targetTakeProfit - entryPrice;
    const potentialRisk = entryPrice - targetStopLoss;
    riskRewardRatio = potentialRisk > 0 ? Math.round((potentialGain / potentialRisk) * 100) / 100 : undefined;
  }

  let tpDistancePercent: number | undefined;
  if (targetTakeProfit && targetTakeProfit > 0) {
    tpDistancePercent = Math.round(((targetTakeProfit - currentPrice) / currentPrice) * 1000) / 10;
  }

  let slDistancePercent: number | undefined;
  if (targetStopLoss && targetStopLoss > 0) {
    slDistancePercent = Math.round(((currentPrice - targetStopLoss) / currentPrice) * 1000) / 10;
  }

  let status: SLTPMetrics['status'] = 'safe';
  let statusLabel = 'Vị thế an toàn';
  let statusColor = '#10b981';

  if (targetTakeProfit && currentPrice >= targetTakeProfit) {
    status = 'tp_hit';
    statusLabel = 'Đạt mục tiêu Chốt lời (TP Hit)!';
    statusColor = '#10b981';
  } else if (targetStopLoss && currentPrice <= targetStopLoss) {
    status = 'sl_hit';
    statusLabel = 'Chạm ngưỡng Cắt lỗ (SL Hit)!';
    statusColor = '#ef4444';
  } else if (slDistancePercent !== undefined && slDistancePercent <= 3.0) {
    status = 'near_sl';
    statusLabel = 'Cảnh báo: Tiệm cận Cắt lỗ (<3%)';
    statusColor = '#f59e0b';
  } else if (tpDistancePercent !== undefined && tpDistancePercent <= 3.0 && tpDistancePercent > 0) {
    status = 'near_tp';
    statusLabel = 'Gần đạt Chốt lời (<3%)';
    statusColor = '#06b6d4';
  }

  return {
    entryPrice,
    currentPrice,
    targetTakeProfit,
    targetStopLoss,
    riskRewardRatio,
    breakevenPrice,
    tpDistancePercent,
    slDistancePercent,
    status,
    statusLabel,
    statusColor
  };
}

/**
 * Creates default seed investment transactions
 */
export function getSeedInvestmentTransactions(_todayStr: string): InvestmentTransaction[] {
  return [
    {
      id: 'tx-inv-1',
      assetId: 'inv-4',
      symbol: 'VCB',
      type: 'BUY',
      date: '2026-10-15',
      quantity: 200,
      unitPrice: 86000,
      totalAmount: 17200000,
      fee: 25800,
      tax: 0,
      note: 'Mua tích lũy dài hạn cổ phiếu VCB'
    },
    {
      id: 'tx-inv-2',
      assetId: 'inv-3',
      symbol: 'SJC',
      type: 'BUY',
      date: '2026-09-02',
      quantity: 0.3,
      unitPrice: 82500000,
      totalAmount: 24750000,
      fee: 0,
      tax: 0,
      note: 'Mua 0,3 lượng vàng miếng SJC bảo hiểm lạm phát'
    },
    {
      id: 'tx-inv-3',
      assetId: 'inv-1',
      symbol: 'BTC',
      type: 'BUY',
      date: '2026-08-10',
      quantity: 0.01,
      unitPrice: 1900000000,
      totalAmount: 19000000,
      fee: 19000,
      tax: 0,
      note: 'Mua tích lũy DCA Bitcoin'
    }
  ];
}
