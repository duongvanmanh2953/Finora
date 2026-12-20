import YahooFinanceModule from 'yahoo-finance2';
import { VERIFIED_VN_MARKET_CATALOG } from '../../lib/vietnamMarketService';

const YFClass: any = (YahooFinanceModule as any).default?.default || (YahooFinanceModule as any).default || YahooFinanceModule;

export interface YahooFinanceClientOptions {
  yfInstance?: any;
  timeoutMs?: number;
  maxRetries?: number;
}

export class YahooFinanceClient {
  private yf: any;

  // Operational metrics
  private totalRequests = 0;
  private rateLimitHits = 0;
  private lastSuccessfulRequestAt: number | null = null;
  private lastErrorAt: number | null = null;
  private lastErrorMessage: string | null = null;
  private latencySamples: number[] = [];

  // Known set of verified Vietnamese stock tickers
  private vnStockSymbols = new Set<string>(
    VERIFIED_VN_MARKET_CATALOG
      .filter(item => item.assetClass === 'stock')
      .map(item => item.symbol.toUpperCase())
  );
  // Exchange-traded funds have Yahoo Vietnam tickers too. Open-ended fund NAVs
  // are not exchange quotes and must not be presented as live stock prices.
  private vnEtfSymbols = new Set<string>(
    VERIFIED_VN_MARKET_CATALOG
      .filter(item => item.assetClass === 'fund' && /^(E1V|FUE)/i.test(item.symbol))
      .map(item => item.symbol.toUpperCase())
  );

  constructor(options?: YahooFinanceClientOptions) {
    if (options?.yfInstance) {
      this.yf = options.yfInstance;
    } else {
      this.yf = new YFClass({
        logger: {
          info: () => {},
          warn: () => {},
          error: (...args: any[]) => console.error('[YahooFinance Error]', ...args),
          debug: () => {},
          dir: () => {}
        }
      });
    }
  }

  /**
   * Intelligently resolves ticker symbols:
   * - Maps Vietnamese 3-letter stock symbols (e.g. VNM, HPG, FPT) to VNM.VN, HPG.VN
   * - Maps gold keywords to GC=F
   * - Maps common currency pairs (USDVND, EURVND) to USDVND=X
   * - Maps popular crypto (BTC, ETH, SOL) to BTC-USD
   * - Maps index shortcuts (VNINDEX) to ^VNINDEX
   */
  public resolveSymbol(rawSymbol: string): { querySymbol: string; originalSymbol: string; isVnStock: boolean } {
    const original = (rawSymbol || '').trim().toUpperCase().replace(/^\$/, '');

    // 1. Currencies
    if (original === 'USDVND' || original === 'USD/VND') return { querySymbol: 'USDVND=X', originalSymbol: original, isVnStock: false };
    if (original === 'EURVND' || original === 'EUR/VND') return { querySymbol: 'EURVND=X', originalSymbol: original, isVnStock: false };
    if (original === 'JPYVND' || original === 'JPY/VND') return { querySymbol: 'JPYVND=X', originalSymbol: original, isVnStock: false };
    if (original === 'GBPUSD' || original === 'GBP/USD') return { querySymbol: 'GBPUSD=X', originalSymbol: original, isVnStock: false };
    if (original === 'EURUSD' || original === 'EUR/USD') return { querySymbol: 'EURUSD=X', originalSymbol: original, isVnStock: false };

    // 2. Commodities
    if (original === 'VANG-THEGIOI' || original === 'GOLD' || original === 'XAUUSD') {
      return { querySymbol: 'GC=F', originalSymbol: original, isVnStock: false };
    }
    if (original === 'SILVER' || original === 'XAGUSD') {
      return { querySymbol: 'SI=F', originalSymbol: original, isVnStock: false };
    }
    if (original === 'CRUDE_OIL' || original === 'OIL' || original === 'DTT') {
      return { querySymbol: 'CL=F', originalSymbol: original, isVnStock: false };
    }

    // 3. Major Indices
    if (original === 'VNINDEX' || original === '^VNINDEX') {
      return { querySymbol: '^VNINDEX', originalSymbol: original, isVnStock: false };
    }
    if (original === 'SP500' || original === 'S&P500' || original === '^GSPC') {
      return { querySymbol: '^GSPC', originalSymbol: original, isVnStock: false };
    }
    if (original === 'DOWJONES' || original === 'DJI' || original === '^DJI') {
      return { querySymbol: '^DJI', originalSymbol: original, isVnStock: false };
    }
    if (original === 'NASDAQ' || original === '^IXIC') {
      return { querySymbol: '^IXIC', originalSymbol: original, isVnStock: false };
    }

    // 4. Crypto Shortcuts
    if (original === 'BTC' || original === 'BTCUSD') return { querySymbol: 'BTC-USD', originalSymbol: original, isVnStock: false };
    if (original === 'ETH' || original === 'ETHUSD') return { querySymbol: 'ETH-USD', originalSymbol: original, isVnStock: false };
    if (original === 'SOL' || original === 'SOLUSD') return { querySymbol: 'SOL-USD', originalSymbol: original, isVnStock: false };
    if (original === 'BNB' || original === 'BNBUSD') return { querySymbol: 'BNB-USD', originalSymbol: original, isVnStock: false };

    // 5. Explicit Vietnamese Stock with .VN
    if (original.endsWith('.VN')) {
      return { querySymbol: original, originalSymbol: original.replace('.VN', ''), isVnStock: true };
    }

    // 6. Check if it's in Vietnamese catalog or standard 3-character VN stock ticker
    if (this.vnEtfSymbols.has(original)) {
      return { querySymbol: `${original}.VN`, originalSymbol: original, isVnStock: true };
    }

    if (this.vnStockSymbols.has(original) || (/^[A-Z]{3}$/.test(original) && !['SPY', 'VOO', 'QQQ', 'DIA', 'IWM', 'AMD', 'BAC', 'DIS'].includes(original))) {
      return { querySymbol: `${original}.VN`, originalSymbol: original, isVnStock: true };
    }

    return { querySymbol: original, originalSymbol: original, isVnStock: false };
  }

  private recordLatency(ms: number) {
    this.latencySamples.push(ms);
    if (this.latencySamples.length > 25) {
      this.latencySamples.shift();
    }
  }

  public getMetrics() {
    const avgLatency = this.latencySamples.length > 0
      ? Math.round(this.latencySamples.reduce((a, b) => a + b, 0) / this.latencySamples.length)
      : 0;

    return {
      totalRequests: this.totalRequests,
      rateLimitHits: this.rateLimitHits,
      lastSuccessfulRequestAt: this.lastSuccessfulRequestAt,
      lastErrorAt: this.lastErrorAt,
      lastErrorMessage: this.lastErrorMessage,
      averageLatencyMs: avgLatency
    };
  }

  /**
   * Fetch single quote
   */
  public async quote(symbol: string): Promise<any> {
    const resolved = this.resolveSymbol(symbol);
    const start = Date.now();
    this.totalRequests++;

    try {
      const res = await this.yf.quote(resolved.querySymbol);
      this.recordLatency(Date.now() - start);
      this.lastSuccessfulRequestAt = Date.now();
      return res;
    } catch (err: any) {
      // If .VN failed, try fallback to original symbol (e.g. US stock or index)
      if (resolved.isVnStock && resolved.querySymbol !== resolved.originalSymbol) {
        try {
          const fallbackRes = await this.yf.quote(resolved.originalSymbol);
          this.recordLatency(Date.now() - start);
          this.lastSuccessfulRequestAt = Date.now();
          return fallbackRes;
        } catch {
          // preserve original error
        }
      }

      this.lastErrorAt = Date.now();
      this.lastErrorMessage = err?.message || 'Yahoo Finance quote error';
      if (err?.message?.includes('429') || err?.message?.includes('Too Many Requests')) {
        this.rateLimitHits++;
      }
      throw err;
    }
  }

  /**
   * Fetch batch quotes in parallel chunks
   */
  public async quotes(symbols: string[]): Promise<any[]> {
    if (!symbols || symbols.length === 0) return [];

    const resolvedMap = new Map<string, string>(); // querySymbol -> originalSymbol
    const querySymbols: string[] = [];

    for (const s of symbols) {
      const { querySymbol, originalSymbol } = this.resolveSymbol(s);
      if (!resolvedMap.has(querySymbol)) {
        resolvedMap.set(querySymbol, originalSymbol);
        querySymbols.push(querySymbol);
      }
    }

    const start = Date.now();
    this.totalRequests++;

    try {
      // Yahoo Finance accepts an array of symbols
      const results = await this.yf.quote(querySymbols);
      this.recordLatency(Date.now() - start);
      this.lastSuccessfulRequestAt = Date.now();
      return Array.isArray(results) ? results : results ? [results] : [];
    } catch (err: any) {
      this.lastErrorAt = Date.now();
      this.lastErrorMessage = err?.message || 'Yahoo Finance batch quote error';
      if (err?.message?.includes('429')) this.rateLimitHits++;
      throw err;
    }
  }

  /**
   * Search instruments
   */
  public async search(query: string): Promise<any> {
    const q = (query || '').trim();
    if (!q) return { quotes: [] };

    const start = Date.now();
    this.totalRequests++;

    try {
      const res = await this.yf.search(q);
      this.recordLatency(Date.now() - start);
      this.lastSuccessfulRequestAt = Date.now();
      return res;
    } catch (err: any) {
      this.lastErrorAt = Date.now();
      this.lastErrorMessage = err?.message || 'Yahoo Finance search error';
      throw err;
    }
  }

  /**
   * Fetch historical candles / chart data
   */
  public async chart(symbol: string, options: any): Promise<any> {
    const resolved = this.resolveSymbol(symbol);
    const start = Date.now();
    this.totalRequests++;

    try {
      const res = await this.yf.chart(resolved.querySymbol, options);
      this.recordLatency(Date.now() - start);
      this.lastSuccessfulRequestAt = Date.now();
      return res;
    } catch (err: any) {
      this.lastErrorAt = Date.now();
      this.lastErrorMessage = err?.message || 'Yahoo Finance chart error';
      throw err;
    }
  }

  /**
   * Fetch detailed company financial profile & summary
   */
  public async quoteSummary(symbol: string, modules?: string[]): Promise<any> {
    const resolved = this.resolveSymbol(symbol);
    const start = Date.now();
    this.totalRequests++;

    const targetModules: any = modules || [
      'assetProfile',
      'price',
      'summaryDetail',
      'financialData',
      'defaultKeyStatistics'
    ];

    try {
      const res = await this.yf.quoteSummary(resolved.querySymbol, { modules: targetModules });
      this.recordLatency(Date.now() - start);
      this.lastSuccessfulRequestAt = Date.now();
      return res;
    } catch (err: any) {
      this.lastErrorAt = Date.now();
      this.lastErrorMessage = err?.message || 'Yahoo Finance quoteSummary error';
      throw err;
    }
  }

  /**
   * Fetch top gainers / top losers / screeners
   */
  public async screener(options: { scrIds: string; count?: number }): Promise<any> {
    const start = Date.now();
    this.totalRequests++;

    try {
      const res = await this.yf.screener(options);
      this.recordLatency(Date.now() - start);
      this.lastSuccessfulRequestAt = Date.now();
      return res;
    } catch (err: any) {
      this.lastErrorAt = Date.now();
      this.lastErrorMessage = err?.message || 'Yahoo Finance screener error';
      throw err;
    }
  }

  /**
   * Fetch trending symbols
   */
  public async trendingSymbols(country: string = 'US'): Promise<any> {
    const start = Date.now();
    this.totalRequests++;

    try {
      const res = await this.yf.trendingSymbols(country);
      this.recordLatency(Date.now() - start);
      this.lastSuccessfulRequestAt = Date.now();
      return res;
    } catch (err: any) {
      this.lastErrorAt = Date.now();
      this.lastErrorMessage = err?.message || 'Yahoo Finance trending error';
      throw err;
    }
  }

  /**
   * Health and connectivity test
   */
  public async testConnection(): Promise<{
    success: boolean;
    latencyMs: number;
    message: string;
    details?: any;
  }> {
    const start = Date.now();
    try {
      this.totalRequests++;
      // Probe major benchmark quote
      const quote = await this.yf.quote('^VNINDEX').catch(() => this.yf.quote('AAPL'));
      const latencyMs = Date.now() - start;
      this.recordLatency(latencyMs);
      this.lastSuccessfulRequestAt = Date.now();

      return {
        success: true,
        latencyMs,
        message: 'Kết nối Yahoo Finance API thành công! Dữ liệu thị trường thời gian thực đã sẵn sàng.',
        details: {
          symbol: quote.symbol,
          price: quote.regularMarketPrice,
          currency: quote.currency,
          marketTime: quote.regularMarketTime
        }
      };
    } catch (err: any) {
      const latencyMs = Date.now() - start;
      this.lastErrorAt = Date.now();
      this.lastErrorMessage = err?.message || 'Lỗi kết nối';

      return {
        success: false,
        latencyMs,
        message: err?.message || 'Không thể kết nối đến máy chủ Yahoo Finance'
      };
    }
  }
}
