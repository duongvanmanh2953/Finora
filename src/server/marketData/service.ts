import { YahooFinanceClient } from './yahooFinanceClient';
import { YahooValidator } from './yahooValidator';
import { FinnhubClient } from './finnhubClient';
import { MarketDataCache } from './cache';
import type {
  MarketQuote,
  MarketCandle,
  CompanyProfile,
  FinancialProfile,
  MarketStatus,
  Instrument,
  ProviderHealth,
  FinancialServicesOverview,
  MarketOverviewItem
} from './types';
import { VERIFIED_VN_MARKET_CATALOG } from '../../lib/vietnamMarketService';

export interface MarketDataServiceOptions {
  yahooClient?: YahooFinanceClient;
  finnhubClient?: FinnhubClient;
  cache?: MarketDataCache;
}

export class MarketDataService {
  private yahooClient: YahooFinanceClient;
  private finnhubClient: FinnhubClient;
  private cache: MarketDataCache;

  constructor(options?: MarketDataServiceOptions) {
    this.yahooClient = options?.yahooClient ?? new YahooFinanceClient();
    this.finnhubClient = options?.finnhubClient ?? new FinnhubClient();
    this.cache = options?.cache ?? new MarketDataCache();
  }

  public getFinnhubClient(): FinnhubClient {
    return this.finnhubClient;
  }

  public getHealth(): ProviderHealth {
    const metrics = this.yahooClient.getMetrics();
    let status: ProviderHealth['status'] = 'healthy';

    if (metrics.lastErrorAt && (Date.now() - metrics.lastErrorAt < 30000)) {
      status = 'degraded';
    }

    return {
      provider: 'yahoo',
      status,
      isKeyConfigured: true,
      maskedKey: 'YF-PublicEngine/Active',
      lastSuccessfulRequestAt: metrics.lastSuccessfulRequestAt,
      lastErrorAt: metrics.lastErrorAt,
      lastErrorMessage: metrics.lastErrorMessage,
      totalRequests: metrics.totalRequests,
      rateLimitHits: metrics.rateLimitHits,
      authErrorHits: 0,
      averageLatencyMs: metrics.averageLatencyMs
    };
  }

  public async testConnection(): Promise<{
    success: boolean;
    latencyMs: number;
    message: string;
    details?: any;
  }> {
    return this.yahooClient.testConnection();
  }

  /**
   * Search instruments across Yahoo Finance global database and verified Vietnamese catalog
   */
  public async search(query: string): Promise<Instrument[]> {
    const q = (query || '').trim();
    if (!q) return [];

    const cacheKey = `search:${q.toUpperCase()}`;
    return this.cache.getOrFetch(cacheKey, 600, async () => {
      // 1. Search in verified local Vietnamese catalog first (instant match)
      const upper = q.toUpperCase();
      const vnMatches: Instrument[] = VERIFIED_VN_MARKET_CATALOG
        .filter(item =>
          item.symbol.includes(upper) ||
          item.name.toLowerCase().includes(q.toLowerCase())
        )
        .slice(0, 15)
        .map(item => ({
          id: `vn-${item.symbol}`,
          symbol: item.symbol,
          name: item.name,
          assetType: item.assetClass === 'fund' ? 'fund' : item.assetClass === 'bond' ? 'bond' : item.assetClass === 'gold' ? 'gold' : 'stock',
          exchange: item.exchangeOrIssuer,
          currency: item.symbol === 'VANG-THEGIOI' ? 'USD' : 'VND',
          country: 'VN',
          provider: 'vietnam_catalog',
          providerSymbol: item.symbol,
          isSupported: true,
          updatedAt: new Date().toISOString()
        }));

      // 2. Query Yahoo Finance search
      let yahooMatches: Instrument[] = [];
      try {
        const raw = await this.yahooClient.search(q);
        yahooMatches = YahooValidator.normalizeSearchResults(raw);
      } catch {
        // preserve local results on external search failure
      }

      // Merge results with unique symbol deduplication
      const seen = new Set<string>();
      const combined: Instrument[] = [];

      for (const item of [...vnMatches, ...yahooMatches]) {
        const baseKey = item.symbol.replace(/\.VN$/, '');
        if (!seen.has(baseKey) && !seen.has(item.symbol)) {
          seen.add(baseKey);
          seen.add(item.symbol);
          combined.push(item);
        }
      }

      return combined.slice(0, 30);
    });
  }

  /**
   * Get latest stock / asset quote
   */
  public async getQuote(symbol: string): Promise<MarketQuote | null> {
    const s = (symbol || '').trim().toUpperCase();
    if (!s) return null;

    const cacheKey = `quote:${s}`;
    return this.cache.getOrFetch(cacheKey, 60, async () => {
      // iGold's free public feed only covers SJC one-tael bars in HCMC.
      // Use the buyback price because portfolio value represents what the holder could sell for.
      if (s === 'SJC') {
        try {
          const response = await fetch('https://api.igoldvn.com/api/v1/public/prices/latest?products=sjc-gold-bar-1l-hcm', { headers: { Accept: 'application/json', 'Accept-Language': 'vi' }, signal: AbortSignal.timeout(5000) });
          if (response.ok) {
            const payload = await response.json();
            const item = payload?.data?.prices?.find((price: any) => price?.id === 'sjc-gold-bar-1l-hcm');
            const price = Number(item?.buy);
            if (Number.isFinite(price) && price > 0) {
              const fetchedAt = Date.now();
              const publishedAt = Date.parse(item.publishedAt || payload.timestamp || '');
              return {
                symbol: s, currentPrice: price, change: Number(item.change?.buy) || 0,
                changePercent: Number(item.change?.buyPercent) || 0,
                dayHigh: price, dayLow: price, open: price,
                previousClose: price - (Number(item.change?.buy) || 0), currency: 'VND',
                marketTimestamp: Number.isFinite(publishedAt) ? Math.floor(publishedAt / 1000) : Math.floor(fetchedAt / 1000),
                fetchedAt, source: 'igold', dataStatus: 'delayed', exchange: 'SJC · TP.HCM',
                shortName: 'Vàng miếng SJC · giá mua vào'
              };
            }
          }
        } catch {
          // Continue to Yahoo; existing manual/reference value remains available in the portfolio.
        }
      }
      // 1. Try Yahoo Finance first
      try {
        const raw = await this.yahooClient.quote(s);
        const quote = YahooValidator.normalizeQuote(s, raw);
        if (quote && quote.currentPrice > 0) {
          return quote;
        }
      } catch {
        // proceed to fallbacks
      }

      return null;
    });
  }

  /**
   * Batch fetch quotes for portfolio synchronization
   */
  public async getQuotes(symbols: string[]): Promise<Record<string, MarketQuote>> {
    if (!symbols || symbols.length === 0) return {};

    const result: Record<string, MarketQuote> = {};
    const uncachedSymbols: string[] = [];

    // Check cache first
    for (const raw of symbols) {
      const s = raw.trim().toUpperCase();
      if (!s) continue;
      const cached = this.cache.get<MarketQuote>(`quote:${s}`);
      if (cached) {
        result[s] = cached;
      } else {
        uncachedSymbols.push(s);
      }
    }

    if (uncachedSymbols.length === 0) {
      return result;
    }

    try {
      const rawQuotes = await this.yahooClient.quotes(uncachedSymbols);
      for (const raw of rawQuotes) {
        if (!raw || !raw.symbol) continue;
        const norm = YahooValidator.normalizeQuote(raw.symbol, raw);
        if (norm) {
          const cleanKey = norm.symbol.replace(/\.VN$/, '');
          result[norm.symbol] = norm;
          result[cleanKey] = norm;
          this.cache.set(`quote:${norm.symbol}`, norm, 60);
          this.cache.set(`quote:${cleanKey}`, norm, 60);
        }
      }
    } catch {
      // batch error
    }

    // Fill missing ones from catalog or individual lookup
    for (const s of uncachedSymbols) {
      if (!result[s]) {
        const fallback = await this.getQuote(s);
        if (fallback) {
          result[s] = fallback;
        }
      }
    }

    return result;
  }

  /**
   * Get historical candlestick data (OHLCV)
   */
  public async getCandles(
    symbol: string,
    resolution: string = 'D',
    from?: number,
    to?: number
  ): Promise<MarketCandle> {
    const s = (symbol || '').trim().toUpperCase();
    const nowSec = Math.floor(Date.now() / 1000);
    const toSec = to || nowSec;
    const fromSec = from || (toSec - 30 * 86400);

    const cacheKey = `candle:${s}:${resolution}:${fromSec}:${toSec}`;

    return this.cache.getOrFetch(cacheKey, 300, async () => {
      // Map resolutions to Yahoo interval ('1d', '1wk', '1mo', '15m', '60m')
      let interval: any = '1d';
      const r = resolution.toUpperCase();
      if (r === '1' || r === '1M') interval = '1m';
      else if (r === '5' || r === '5M') interval = '5m';
      else if (r === '15' || r === '15M') interval = '15m';
      else if (r === '30' || r === '30M') interval = '30m';
      else if (r === '60' || r === '1H') interval = '60m';
      else if (r === 'W' || r === '1W') interval = '1wk';
      else if (r === 'M' || r === '1MO') interval = '1mo';

      try {
        const raw = await this.yahooClient.chart(s, {
          period1: new Date(fromSec * 1000),
          period2: new Date(toSec * 1000),
          interval
        });

        return YahooValidator.normalizeCandle(s, resolution, raw);
      } catch {
        return {
          symbol: s,
          resolution,
          open: [],
          high: [],
          low: [],
          close: [],
          volume: [],
          timestamp: [],
          source: 'yahoo',
          status: 'no_data'
        };
      }
    });
  }

  /**
   * Get basic company profile
   */
  public async getProfile(symbol: string): Promise<CompanyProfile | null> {
    const s = (symbol || '').trim().toUpperCase();
    if (!s) return null;

    const cacheKey = `profile:${s}`;
    return this.cache.getOrFetch(cacheKey, 86400, async () => {
      try {
        const raw = await this.yahooClient.quoteSummary(s, ['assetProfile', 'price', 'defaultKeyStatistics']);
        const profile = YahooValidator.normalizeProfile(s, raw);
        if (profile) return profile;
      } catch {
        // fallback
      }

      // Check domestic catalog
      const vnItem = VERIFIED_VN_MARKET_CATALOG.find(item => item.symbol === s || item.symbol === s.replace(/\.VN$/, ''));
      if (vnItem) {
        return {
          symbol: vnItem.symbol,
          companyName: vnItem.name,
          exchange: vnItem.exchangeOrIssuer,
          industry: vnItem.assetClass === 'stock' ? 'Cổ phiếu niêm yết' : 'Tài sản tài chính',
          country: 'VN',
          currency: vnItem.symbol === 'VANG-THEGIOI' ? 'USD' : 'VND',
          lastUpdatedAt: Date.now()
        };
      }

      return null;
    });
  }

  /**
   * Get comprehensive corporate financials, valuation, and balance-sheet metrics
   */
  public async getFinancialProfile(symbol: string): Promise<FinancialProfile | null> {
    const s = (symbol || '').trim().toUpperCase();
    if (!s) return null;

    const cacheKey = `financials:${s}`;
    return this.cache.getOrFetch(cacheKey, 3600, async () => {
      try {
        const [summary, quote] = await Promise.all([
          this.yahooClient.quoteSummary(s),
          this.yahooClient.quote(s).catch(() => null)
        ]);

        return YahooValidator.normalizeFinancialProfile(s, summary, quote);
      } catch {
        // Fall back to basic profile
        const basic = await this.getProfile(s);
        return basic ? { ...basic } : null;
      }
    });
  }

  /**
   * Get comprehensive Financial Services and Market Overview:
   * - Major stock indices (VN-Index, S&P 500, Dow Jones, Nasdaq)
   * - Foreign Exchange (USD/VND, EUR/VND, JPY/VND)
   * - Commodities (Gold, Silver, Crude Oil)
   * - Crypto (Bitcoin, Ethereum, Solana)
   * - Top gainers, losers, and trending symbols
   */
  public async getFinancialOverview(): Promise<FinancialServicesOverview> {
    const cacheKey = 'market:financial_services_overview';

    return this.cache.getOrFetch(cacheKey, 60, async () => {
      const benchmarkSymbols = [
        '^VNINDEX', '^GSPC', '^DJI', '^IXIC',
        'USDVND=X', 'EURVND=X', 'JPYVND=X',
        'GC=F', 'SI=F', 'CL=F',
        'BTC-USD', 'ETH-USD', 'SOL-USD'
      ];

      const quotesMap = await this.getQuotes(benchmarkSymbols);

      const makeItem = (
        symbol: string,
        name: string,
        category: MarketOverviewItem['category']
      ): MarketOverviewItem => {
        const q = quotesMap[symbol] || quotesMap[symbol.toUpperCase()];
        if (q) {
          return YahooValidator.toOverviewItem(q, name, category);
        }
        return {
          symbol,
          name,
          price: 0,
          change: 0,
          changePercent: 0,
          currency: symbol.endsWith('=X') ? 'VND' : 'USD',
          category
        };
      };

      const indices: MarketOverviewItem[] = [
        makeItem('^VNINDEX', 'VN-Index (Việt Nam)', 'index'),
        makeItem('^GSPC', 'S&P 500 (Mỹ)', 'index'),
        makeItem('^DJI', 'Dow Jones Industrial', 'index'),
        makeItem('^IXIC', 'Nasdaq Composite', 'index')
      ];

      const currencies: MarketOverviewItem[] = [
        makeItem('USDVND=X', 'Tỷ giá USD / VND', 'currency'),
        makeItem('EURVND=X', 'Tỷ giá EUR / VND', 'currency'),
        makeItem('JPYVND=X', 'Tỷ giá JPY / VND', 'currency')
      ];

      const commodities: MarketOverviewItem[] = [
        makeItem('GC=F', 'Vàng Thế Giới (Gold Futures)', 'commodity'),
        makeItem('SI=F', 'Bạc (Silver Futures)', 'commodity'),
        makeItem('CL=F', 'Dầu Thô WTI (Crude Oil)', 'commodity')
      ];

      const crypto: MarketOverviewItem[] = [
        makeItem('BTC-USD', 'Bitcoin (BTC)', 'crypto'),
        makeItem('ETH-USD', 'Ethereum (ETH)', 'crypto'),
        makeItem('SOL-USD', 'Solana (SOL)', 'crypto')
      ];

      // Trending symbols
      let trending: { symbol: string }[] = [];
      try {
        const trendRes = await this.yahooClient.trendingSymbols('US');
        if (Array.isArray(trendRes?.quotes)) {
          trending = trendRes.quotes.slice(0, 8).map((t: any) => ({ symbol: String(t.symbol || '') }));
        }
      } catch {
        trending = [{ symbol: 'BTC-USD' }, { symbol: 'NVDA' }, { symbol: 'AAPL' }, { symbol: 'TSLA' }];
      }

      // Gainers & Losers screeners
      let gainers: MarketQuote[] = [];
      let losers: MarketQuote[] = [];

      try {
        const [gainersRes, losersRes] = await Promise.all([
          this.yahooClient.screener({ scrIds: 'day_gainers', count: 5 }).catch(() => null),
          this.yahooClient.screener({ scrIds: 'day_losers', count: 5 }).catch(() => null)
        ]);

        if (gainersRes?.quotes && Array.isArray(gainersRes.quotes)) {
          gainers = gainersRes.quotes
            .map((q: any) => YahooValidator.normalizeQuote(q.symbol, q))
            .filter((q: any): q is MarketQuote => q !== null);
        }

        if (losersRes?.quotes && Array.isArray(losersRes.quotes)) {
          losers = losersRes.quotes
            .map((q: any) => YahooValidator.normalizeQuote(q.symbol, q))
            .filter((q: any): q is MarketQuote => q !== null);
        }
      } catch {
        // fallback
      }

      return {
        indices,
        currencies,
        commodities,
        crypto,
        trending,
        gainers,
        losers,
        timestamp: Date.now()
      };
    });
  }

  /**
   * Get exchange trading session status
   */
  public async getMarketStatus(exchange: string = 'US'): Promise<MarketStatus> {
    const ex = (exchange || 'US').trim().toUpperCase();
    const cacheKey = `status:${ex}`;

    return this.cache.getOrFetch(cacheKey, 300, async () => {
      // Check market benchmark quote regularMarketTime
      const isVN = ex === 'VN' || ex === 'HOSE' || ex === 'HNX';
      const probeSymbol = isVN ? '^VNINDEX' : '^GSPC';

      try {
        const q = await this.yahooClient.quote(probeSymbol);
        const marketState = String(q.marketState || '').toUpperCase();
        const isOpen = marketState === 'REGULAR' || marketState === 'OPEN';

        return {
          exchange: ex,
          isOpen,
          session: marketState || (isOpen ? 'REGULAR' : 'CLOSED'),
          holiday: null,
          timezone: q.exchangeTimezoneName,
          timestamp: Date.now()
        };
      } catch {
        return {
          exchange: ex,
          isOpen: false,
          session: null,
          holiday: null,
          timestamp: Date.now()
        };
      }
    });
  }
}

// Singleton instance for server runtime
export const marketDataService = new MarketDataService();
