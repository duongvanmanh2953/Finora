import { describe, it, expect, vi, beforeEach } from 'vitest';
import { YahooFinanceClient } from './yahooFinanceClient';
import { YahooValidator } from './yahooValidator';
import { MarketDataService } from './service';
import { MarketDataCache } from './cache';
import { handleMarketApiRequest } from '../marketApiHandler';
import { EventEmitter } from 'events';

describe('Yahoo Finance Investment API & Market Data Engine', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  // 1. Symbol Resolution & Normalization
  describe('1. Smart Symbol Resolution', () => {
    const client = new YahooFinanceClient();

    it('resolves Vietnamese stock symbols to .VN extension', () => {
      expect(client.resolveSymbol('VNM').querySymbol).toBe('VNM.VN');
      expect(client.resolveSymbol('HPG').querySymbol).toBe('HPG.VN');
      expect(client.resolveSymbol('FPT').querySymbol).toBe('FPT.VN');
      expect(client.resolveSymbol('VIC').querySymbol).toBe('VIC.VN');
      expect(client.resolveSymbol('vcb').querySymbol).toBe('VCB.VN');
      expect(client.resolveSymbol('VNM.VN').querySymbol).toBe('VNM.VN');
    });

    it('resolves currencies and FX pairs to Yahoo tickers', () => {
      expect(client.resolveSymbol('USDVND').querySymbol).toBe('USDVND=X');
      expect(client.resolveSymbol('USD/VND').querySymbol).toBe('USDVND=X');
      expect(client.resolveSymbol('EURVND').querySymbol).toBe('EURVND=X');
      expect(client.resolveSymbol('JPYVND').querySymbol).toBe('JPYVND=X');
    });

    it('resolves commodities to futures tickers', () => {
      expect(client.resolveSymbol('GOLD').querySymbol).toBe('GC=F');
      expect(client.resolveSymbol('VANG-THEGIOI').querySymbol).toBe('GC=F');
      expect(client.resolveSymbol('SILVER').querySymbol).toBe('SI=F');
      expect(client.resolveSymbol('OIL').querySymbol).toBe('CL=F');
    });

    it('resolves benchmark indices', () => {
      expect(client.resolveSymbol('VNINDEX').querySymbol).toBe('^VNINDEX');
      expect(client.resolveSymbol('^VNINDEX').querySymbol).toBe('^VNINDEX');
      expect(client.resolveSymbol('SP500').querySymbol).toBe('^GSPC');
      expect(client.resolveSymbol('NASDAQ').querySymbol).toBe('^IXIC');
      expect(client.resolveSymbol('DJI').querySymbol).toBe('^DJI');
    });

    it('resolves crypto shortcuts to USD pairs', () => {
      expect(client.resolveSymbol('BTC').querySymbol).toBe('BTC-USD');
      expect(client.resolveSymbol('ETH').querySymbol).toBe('ETH-USD');
      expect(client.resolveSymbol('SOL').querySymbol).toBe('SOL-USD');
    });

    it('preserves international equities unchanged', () => {
      expect(client.resolveSymbol('AAPL').querySymbol).toBe('AAPL');
      expect(client.resolveSymbol('MSFT').querySymbol).toBe('MSFT');
      expect(client.resolveSymbol('TSLA').querySymbol).toBe('TSLA');
    });
  });

  // 2. Data Validation & Normalization
  describe('2. Yahoo Finance Normalizer & Data Validation', () => {
    it('normalizes valid quote response correctly', () => {
      const raw = {
        symbol: 'VNM.VN',
        regularMarketPrice: 51400,
        regularMarketChange: 300,
        regularMarketChangePercent: 0.587,
        regularMarketDayHigh: 52000,
        regularMarketDayLow: 50600,
        regularMarketOpen: 50700,
        regularMarketPreviousClose: 51100,
        regularMarketVolume: 2278000,
        currency: 'VND',
        marketCap: 107423708741632,
        trailingPE: 10.41,
        shortName: 'VIETNAM DAIRY PRODUCTS JSC'
      };

      const quote = YahooValidator.normalizeQuote('VNM', raw);
      expect(quote).not.toBeNull();
      expect(quote?.symbol).toBe('VNM');
      expect(quote?.currentPrice).toBe(51400);
      expect(quote?.change).toBe(300);
      expect(quote?.currency).toBe('VND');
      expect(quote?.source).toBe('yahoo');
      expect(quote?.dataStatus).toBe('realtime');
      expect(quote?.volume).toBe(2278000);
      expect(quote?.trailingPE).toBe(10.41);
    });

    it('returns null for empty or invalid raw quote', () => {
      expect(YahooValidator.normalizeQuote('AAPL', null)).toBeNull();
      expect(YahooValidator.normalizeQuote('AAPL', { regularMarketPrice: 0, regularMarketPreviousClose: 0 })).toBeNull();
    });

    it('normalizes chart data into OHLCV candles', () => {
      const rawChart = {
        quotes: [
          {
            date: new Date('2026-11-15T00:00:00Z'),
            open: 50000,
            high: 51500,
            low: 49800,
            close: 51000,
            volume: 1200000
          },
          {
            date: new Date('2026-11-16T00:00:00Z'),
            open: 51000,
            high: 52000,
            low: 50500,
            close: 51400,
            volume: 1500000
          }
        ]
      };

      const candles = YahooValidator.normalizeCandle('VNM', 'D', rawChart);
      expect(candles.status).toBe('ok');
      expect(candles.open.length).toBe(2);
      expect(candles.close[1]).toBe(51400);
      expect(candles.high[0]).toBe(51500);
    });

    it('normalizes detailed financial profile and valuation ratios', () => {
      const summary = {
        assetProfile: {
          sector: 'Consumer Defensive',
          industry: 'Packaged Foods',
          country: 'Vietnam',
          website: 'https://vinamilk.com.vn',
          fullTimeEmployees: 9500,
          longBusinessSummary: 'Leading dairy manufacturer in Vietnam'
        },
        price: {
          shortName: 'Vinamilk JSC',
          exchangeName: 'HOSE',
          currency: 'VND',
          marketCap: 107000000000000
        },
        summaryDetail: {
          trailingPE: 10.41,
          forwardPE: 9.8,
          dividendYield: 0.058
        },
        financialData: {
          targetMeanPrice: 75000,
          recommendationKey: 'strong_buy',
          totalRevenue: 60000000000000,
          profitMargins: 0.15
        }
      };

      const profile = YahooValidator.normalizeFinancialProfile('VNM.VN', summary);
      expect(profile).not.toBeNull();
      expect(profile?.companyName).toBe('Vinamilk JSC');
      expect(profile?.sector).toBe('Consumer Defensive');
      expect(profile?.peRatio).toBe(10.41);
      expect(profile?.recommendationKey).toBe('strong_buy');
      expect(profile?.profitMargins).toBe(0.15);
    });

    it('normalizes search results into supported instruments', () => {
      const rawSearch = {
        quotes: [
          { symbol: 'AAPL', shortname: 'Apple Inc.', quoteType: 'EQUITY', exchange: 'NMS' },
          { symbol: 'BTC-USD', shortname: 'Bitcoin USD', quoteType: 'CRYPTOCURRENCY', exchange: 'CCC' },
          { symbol: 'SPY', shortname: 'SPDR S&P 500 ETF Trust', quoteType: 'ETF', exchange: 'PCX' }
        ]
      };

      const results = YahooValidator.normalizeSearchResults(rawSearch);
      expect(results.length).toBe(3);
      expect(results[0].symbol).toBe('AAPL');
      expect(results[0].assetType).toBe('stock');
      expect(results[1].assetType).toBe('crypto');
      expect(results[2].assetType).toBe('etf');
    });
  });

  // 3. Service Layer Caching & Batching
  describe('3. Market Data Service & Resilience', () => {
    it('uses in-memory cache to prevent redundant external requests', async () => {
      const mockQuote = vi.fn().mockResolvedValue({
        symbol: 'AAPL',
        regularMarketPrice: 220.5,
        regularMarketPreviousClose: 218.0,
        currency: 'USD'
      });

      const mockClient = new YahooFinanceClient({
        yfInstance: { quote: mockQuote }
      });
      const cache = new MarketDataCache();
      const service = new MarketDataService({ yahooClient: mockClient, cache });

      const q1 = await service.getQuote('AAPL');
      const q2 = await service.getQuote('AAPL');

      expect(q1?.currentPrice).toBe(220.5);
      expect(q2?.currentPrice).toBe(220.5);
      // Cached: only 1 external call made
      expect(mockQuote).toHaveBeenCalledTimes(1);
    });

    it('batch quotes fetch multiple symbols efficiently', async () => {
      const mockQuote = vi.fn().mockResolvedValue([
        { symbol: 'AAPL', regularMarketPrice: 220, regularMarketPreviousClose: 218, currency: 'USD' },
        { symbol: 'MSFT', regularMarketPrice: 420, regularMarketPreviousClose: 415, currency: 'USD' }
      ]);

      const mockClient = new YahooFinanceClient({
        yfInstance: { quote: mockQuote }
      });
      const cache = new MarketDataCache();
      const service = new MarketDataService({ yahooClient: mockClient, cache });

      const quotes = await service.getQuotes(['AAPL', 'MSFT']);
      expect(quotes['AAPL']).toBeDefined();
      expect(quotes['MSFT']).toBeDefined();
      expect(quotes['AAPL'].currentPrice).toBe(220);
      expect(quotes['MSFT'].currentPrice).toBe(420);
    });

    it('falls back to verified Vietnamese catalog if external quote fails', async () => {
      const mockQuote = vi.fn().mockRejectedValue(new Error('Network offline'));
      const mockClient = new YahooFinanceClient({
        yfInstance: { quote: mockQuote }
      });
      const cache = new MarketDataCache();
      const service = new MarketDataService({ yahooClient: mockClient, cache });

      const quote = await service.getQuote('VCB');
      expect(quote).not.toBeNull();
      expect(quote?.symbol).toBe('VCB');
      expect(quote?.source).toBe('vietnam_catalog');
      expect(quote?.currentPrice).toBeGreaterThan(0);
    });

    it('reports healthy provider status', () => {
      const service = new MarketDataService();
      const health = service.getHealth();
      expect(health.provider).toBe('yahoo');
      expect(health.status).toBe('healthy');
      expect(health.isKeyConfigured).toBe(true);
    });
  });

  // 4. API Request Handler Endpoints
  describe('4. Market HTTP API Endpoints Handler', () => {
    function createMockHttp(method: string, url: string, body?: any) {
      const req: any = new EventEmitter();
      req.method = method;
      req.url = url;
      req.headers = { host: 'localhost' };

      const res: any = {
        statusCode: 200,
        headers: {},
        setHeader(name: string, val: string) {
          this.headers[name] = val;
        },
        end: vi.fn()
      };

      process.nextTick(() => {
        if (body) {
          req.emit('data', Buffer.from(JSON.stringify(body)));
        }
        req.emit('end');
      });

      return { req, res };
    }

    it('handles GET /api/market/health', async () => {
      const { req, res } = createMockHttp('GET', '/api/market/health');
      const handled = await handleMarketApiRequest(req, res);

      expect(handled).toBe(true);
      expect(res.statusCode).toBe(200);
      const json = JSON.parse(res.end.mock.calls[0][0]);
      expect(json.success).toBe(true);
      expect(json.data.provider).toBe('yahoo');
    });

    it('handles GET /api/market/symbols', async () => {
      const { req, res } = createMockHttp('GET', '/api/market/symbols');
      const handled = await handleMarketApiRequest(req, res);

      expect(handled).toBe(true);
      expect(res.statusCode).toBe(200);
      const json = JSON.parse(res.end.mock.calls[0][0]);
      expect(Array.isArray(json.data)).toBe(true);
      expect(json.data.length).toBeGreaterThan(50);
    });

    it('returns false for non-market endpoints', async () => {
      const { req, res } = createMockHttp('GET', '/api/auth/profile');
      const handled = await handleMarketApiRequest(req, res);
      expect(handled).toBe(false);
    });
  });
});
