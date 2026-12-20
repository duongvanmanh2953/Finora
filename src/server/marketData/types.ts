export type DataFreshness =
  | 'realtime'
  | 'delayed'
  | 'reference'
  | 'manual'
  | 'unavailable';

export interface Instrument {
  id: string;
  symbol: string;
  name: string;
  assetType: 'stock' | 'etf' | 'fund' | 'bond' | 'gold' | 'crypto' | 'forex' | 'index';
  exchange: string;
  currency: string;
  country: string;
  logoUrl?: string;
  provider: 'yahoo' | 'finnhub' | 'vietnam_catalog' | 'manual';
  providerSymbol: string;
  providerMetadata?: Record<string, any>;
  isSupported: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface MarketQuote {
  symbol: string;
  currentPrice: number;
  change: number;
  changePercent: number;
  dayHigh: number;
  dayLow: number;
  open: number;
  previousClose: number;
  currency: string;
  marketTimestamp: number;
  fetchedAt: number;
  source: 'yahoo' | 'finnhub' | 'vietnam_catalog' | 'igold' | 'manual';
  dataStatus: DataFreshness;
  isStale?: boolean;

  // Extended financial indicators from Yahoo Finance
  volume?: number;
  marketCap?: number;
  trailingPE?: number;
  forwardPE?: number;
  dividendYield?: number;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
  exchange?: string;
  shortName?: string;
}

export interface MarketCandle {
  symbol: string;
  resolution: string;
  open: number[];
  high: number[];
  low: number[];
  close: number[];
  volume: number[];
  timestamp: number[];
  source: 'yahoo' | 'finnhub' | 'vietnam_catalog';
  status: 'ok' | 'no_data';
}

export interface CompanyProfile {
  symbol: string;
  companyName: string;
  exchange: string;
  industry: string;
  country: string;
  currency: string;
  marketCapitalization?: number;
  logoUrl?: string;
  weburl?: string;
  lastUpdatedAt: number;
}

export interface FinancialProfile extends CompanyProfile {
  sector?: string;
  summary?: string;
  fullTimeEmployees?: number;
  peRatio?: number;
  forwardPE?: number;
  priceToBook?: number;
  dividendRate?: number;
  dividendYield?: number;
  beta?: number;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
  targetMeanPrice?: number;
  recommendationKey?: string;
  totalRevenue?: number;
  ebitda?: number;
  profitMargins?: number;
  returnOnEquity?: number;
  debtToEquity?: number;
  totalCash?: number;
  totalDebt?: number;
  city?: string;
  phone?: string;
}

export interface MarketOverviewItem {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  currency: string;
  category: 'index' | 'currency' | 'commodity' | 'crypto' | 'stock';
}

export interface FinancialServicesOverview {
  indices: MarketOverviewItem[];
  currencies: MarketOverviewItem[];
  commodities: MarketOverviewItem[];
  crypto: MarketOverviewItem[];
  trending: { symbol: string }[];
  gainers: MarketQuote[];
  losers: MarketQuote[];
  timestamp: number;
}

export interface MarketStatus {
  exchange: string;
  isOpen: boolean;
  session: string | null;
  holiday: string | null;
  timezone?: string;
  timestamp: number;
}

export interface ProviderHealth {
  provider: 'yahoo' | 'finnhub';
  status: 'healthy' | 'degraded' | 'unconfigured' | 'error';
  isKeyConfigured: boolean;
  maskedKey: string;
  lastSuccessfulRequestAt: number | null;
  lastErrorAt: number | null;
  lastErrorMessage: string | null;
  totalRequests: number;
  rateLimitHits: number;
  authErrorHits: number;
  averageLatencyMs: number;
}
