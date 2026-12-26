import type { InvestmentAsset, InvestmentSnapshot } from '../types';

/** Record a portfolio valuation checkpoint. A checkpoint is only as current as each holding's saved price. */
export function recordInvestmentSnapshot(
  investments: InvestmentAsset[],
  history: InvestmentSnapshot[] = [],
  capturedAt = new Date().toISOString()
): InvestmentSnapshot[] {
  const totalValue = investments.reduce((sum, asset) => sum + (asset.quantity || 0) * (asset.currentUnitPrice || 0), 0);
  const totalCostBasis = investments.reduce((sum, asset) => sum + (asset.totalCostBasis || 0), 0);
  const assetClassValues = investments.reduce((values, asset) => {
    values[asset.assetClass] = (values[asset.assetClass] || 0) + (asset.quantity || 0) * (asset.currentUnitPrice || 0);
    return values;
  }, {} as NonNullable<InvestmentSnapshot['assetClassValues']>);
  const assetClassCostBasis = investments.reduce((values, asset) => {
    values[asset.assetClass] = (values[asset.assetClass] || 0) + (asset.totalCostBasis || 0);
    return values;
  }, {} as NonNullable<InvestmentSnapshot['assetClassCostBasis']>);
  const assetValues = investments.reduce((values, asset) => {
    values[asset.id] = (asset.quantity || 0) * (asset.currentUnitPrice || 0);
    return values;
  }, {} as Record<string, number>);
  const assetCostBasis = investments.reduce((values, asset) => {
    values[asset.id] = asset.totalCostBasis || 0;
    return values;
  }, {} as Record<string, number>);
  const day = capturedAt.slice(0, 10);
  const next = history.filter(point => point.capturedAt.slice(0, 10) !== day);
  next.push({ capturedAt, totalValue, totalCostBasis, assetCount: investments.length, assetClassValues, assetClassCostBasis, assetValues, assetCostBasis });
  return next.sort((a, b) => a.capturedAt.localeCompare(b.capturedAt)).slice(-1000);
}
