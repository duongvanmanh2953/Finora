import type {
  MarketQuote,
  MarketCandle,
  CompanyProfile,
  FinancialProfile,
  Instrument,
  MarketOverviewItem
} from './types';

export class YahooValidator {
  /**
   * Normalizes a raw Yahoo Finance quote object into a standardized MarketQuote
   */
  public static normalizeQuote(requestedSymbol: string, raw: any): MarketQuote | null {
    if (!raw || typeof raw !== 'object') return null;

    const currentPrice = Number(raw.regularMarketPrice ?? raw.currentPrice ?? 0);
    const prevClose = Number(raw.regularMarketPreviousClose ?? raw.previousClose ?? currentPrice);

    if (currentPrice === 0 && prevClose === 0) {
      return null;
    }

    const change = Number(raw.regularMarketChange ?? (currentPrice - prevClose));
    const changePercent = Number(
      raw.regularMarketChangePercent ?? (prevClose > 0 ? ((change / prevClose) * 100) : 0)
    );
    const dayHigh = Number(raw.regularMarketDayHigh ?? raw.dayHigh ?? currentPrice);
    const dayLow = Number(raw.regularMarketDayLow ?? raw.dayLow ?? currentPrice);
    const open = Number(raw.regularMarketOpen ?? raw.open ?? currentPrice);
    const marketTimestamp = raw.regularMarketTime
      ? (raw.regularMarketTime instanceof Date ? raw.regularMarketTime.getTime() : Number(raw.regularMarketTime) * 1000)
      : Date.now();

    const currency = String(raw.currency || (requestedSymbol.endsWith('.VN') ? 'VND' : 'USD')).toUpperCase();

    return {
      symbol: (requestedSymbol || raw.symbol || '').toUpperCase(),
      currentPrice,
      change,
      changePercent,
      dayHigh,
      dayLow,
      open,
      previousClose: prevClose,
      currency,
      marketTimestamp,
      fetchedAt: Date.now(),
      source: 'yahoo',
      dataStatus: 'realtime',
      volume: raw.regularMarketVolume ?? raw.volume,
      marketCap: raw.marketCap,
      trailingPE: raw.trailingPE,
      forwardPE: raw.forwardPE,
      dividendYield: raw.dividendYield ?? raw.trailingAnnualDividendYield,
      fiftyTwoWeekHigh: raw.fiftyTwoWeekHigh,
      fiftyTwoWeekLow: raw.fiftyTwoWeekLow,
      exchange: raw.exchange || raw.fullExchangeName,
      shortName: raw.shortName || raw.longName
    };
  }

  /**
   * Normalizes historical/chart data from Yahoo Finance into standardized OHLCV candles
   */
  public static normalizeCandle(symbol: string, resolution: string, raw: any): MarketCandle {
    const emptyCandle: MarketCandle = {
      symbol: symbol.toUpperCase(),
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

    if (!raw || typeof raw !== 'object') {
      return emptyCandle;
    }

    // Handles both yf.chart (which has raw.quotes) and yf.historical (array of day records)
    const quotes = Array.isArray(raw.quotes) ? raw.quotes : Array.isArray(raw) ? raw : [];
    if (quotes.length === 0) {
      return emptyCandle;
    }

    const open: number[] = [];
    const high: number[] = [];
    const low: number[] = [];
    const close: number[] = [];
    const volume: number[] = [];
    const timestamp: number[] = [];

    for (const q of quotes) {
      if (!q || typeof q !== 'object') continue;
      const c = Number(q.close ?? q.adjclose ?? 0);
      if (c === 0 && !q.open) continue; // skip null entries

      const o = Number(q.open ?? c);
      const h = Number(q.high ?? Math.max(o, c));
      const l = Number(q.low ?? Math.min(o, c));
      const v = Number(q.volume ?? 0);
      const ts = q.date instanceof Date ? q.date.getTime() : Number(q.date ?? Date.now());

      open.push(o);
      high.push(h);
      low.push(l);
      close.push(c);
      volume.push(v);
      timestamp.push(ts);
    }

    return {
      symbol: symbol.toUpperCase(),
      resolution,
      open,
      high,
      low,
      close,
      volume,
      timestamp,
      source: 'yahoo',
      status: close.length > 0 ? 'ok' : 'no_data'
    };
  }

  /**
   * Normalizes basic company profile
   */
  public static normalizeProfile(symbol: string, summary: any): CompanyProfile | null {
    if (!summary || typeof summary !== 'object') return null;

    const assetProfile = summary.assetProfile || {};
    const price = summary.price || {};
    const defaultKeyStats = summary.defaultKeyStatistics || {};

    const companyName = String(
      price.longName || price.shortName || assetProfile.longName || symbol
    );
    const exchange = String(price.exchangeName || price.exchange || 'MARKET');
    const industry = String(assetProfile.industry || assetProfile.sector || 'Tài chính & Đầu tư');
    const country = String(assetProfile.country || (symbol.endsWith('.VN') ? 'VN' : 'US'));
    const currency = String(price.currency || (symbol.endsWith('.VN') ? 'VND' : 'USD'));
    const marketCapitalization = price.marketCap ?? defaultKeyStats.marketCap;

    return {
      symbol: symbol.toUpperCase(),
      companyName,
      exchange,
      industry,
      country,
      currency,
      marketCapitalization: marketCapitalization ? Number(marketCapitalization) : undefined,
      weburl: assetProfile.website,
      lastUpdatedAt: Date.now()
    };
  }

  /**
   * Normalizes detailed financial profile with key valuation and balance-sheet indicators
   */
  public static normalizeFinancialProfile(
    symbol: string,
    summary: any,
    quote?: any
  ): FinancialProfile | null {
    const base = this.normalizeProfile(symbol, summary);
    if (!base) return null;

    const assetProfile = summary.assetProfile || {};
    const summaryDetail = summary.summaryDetail || {};
    const financialData = summary.financialData || {};
    const defaultKeyStats = summary.defaultKeyStatistics || {};

    return {
      ...base,
      sector: assetProfile.sector,
      summary: assetProfile.longBusinessSummary,
      fullTimeEmployees: assetProfile.fullTimeEmployees,
      city: assetProfile.city,
      phone: assetProfile.phone,

      peRatio: summaryDetail.trailingPE ?? defaultKeyStats.trailingPE ?? quote?.trailingPE,
      forwardPE: summaryDetail.forwardPE ?? defaultKeyStats.forwardPE ?? quote?.forwardPE,
      priceToBook: defaultKeyStats.priceToBook ?? quote?.priceToBook,
      dividendRate: summaryDetail.dividendRate ?? quote?.dividendRate,
      dividendYield: summaryDetail.dividendYield ?? quote?.dividendYield,
      beta: summaryDetail.beta ?? defaultKeyStats.beta,

      fiftyTwoWeekHigh: summaryDetail.fiftyTwoWeekHigh ?? quote?.fiftyTwoWeekHigh,
      fiftyTwoWeekLow: summaryDetail.fiftyTwoWeekLow ?? quote?.fiftyTwoWeekLow,

      targetMeanPrice: financialData.targetMeanPrice,
      recommendationKey: financialData.recommendationKey,
      totalRevenue: financialData.totalRevenue,
      ebitda: financialData.ebitda,
      profitMargins: financialData.profitMargins,
      returnOnEquity: financialData.returnOnEquity,
      debtToEquity: financialData.debtToEquity,
      totalCash: financialData.totalCash,
      totalDebt: financialData.totalDebt
    };
  }

  /**
   * Normalizes Yahoo Finance search results into Finora Instrument format
   */
  public static normalizeSearchResults(raw: any): Instrument[] {
    if (!raw || !Array.isArray(raw.quotes)) return [];

    return raw.quotes
      .filter((item: any) => item && (item.symbol || item.shortname))
      .map((item: any) => {
        const symbol = String(item.symbol || '').toUpperCase();
        const quoteType = String(item.quoteType || '').toUpperCase();

        let assetType: Instrument['assetType'] = 'stock';
        if (quoteType === 'ETF' || quoteType === 'MUTUALFUND') assetType = 'etf';
        else if (quoteType === 'CRYPTOCURRENCY') assetType = 'crypto';
        else if (quoteType === 'CURRENCY') assetType = 'forex';
        else if (quoteType === 'INDEX') assetType = 'index';
        else if (quoteType === 'FUTURE' || symbol.includes('=F')) assetType = 'gold';

        return {
          id: `yf-${symbol}`,
          symbol,
          name: String(item.shortname || item.longname || symbol),
          assetType,
          exchange: String(item.exchange || item.exchDisp || 'GLOBAL'),
          currency: symbol.endsWith('.VN') ? 'VND' : 'USD',
          country: symbol.endsWith('.VN') ? 'VN' : 'US',
          provider: 'yahoo',
          providerSymbol: symbol,
          isSupported: true,
          updatedAt: new Date().toISOString()
        };
      });
  }

  /**
   * Helper to format an overview card item
   */
  public static toOverviewItem(
    quote: MarketQuote,
    name: string,
    category: MarketOverviewItem['category']
  ): MarketOverviewItem {
    return {
      symbol: quote.symbol,
      name: name || quote.shortName || quote.symbol,
      price: quote.currentPrice,
      change: quote.change,
      changePercent: quote.changePercent,
      currency: quote.currency,
      category
    };
  }
}
