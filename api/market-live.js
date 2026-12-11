/**
 * Vercel Serverless Function: Live HK / US / China Stock Market Quotes & Single-Ticker Technical Analysis API
 * - Default GET /api/market-live: 34 HK/US/China indices, blue chips & FX/Commodities
 * - Ticker Lookup GET /api/market-live?symbol=0700 (auto-normalizes HK/US/CN codes) -> 3-month daily OHLCV, MA5, MA20, RSI(14)
 */

const SYMBOLS = [
  // Hong Kong Indices & Key Blue Chips
  { sym: '^HSI', market: 'hk', kind: 'index', zh: '恆生指數', en: 'Hang Seng Index' },
  { sym: '^HSCE', market: 'hk', kind: 'index', zh: '國企指數', en: 'HSCEI' },
  { sym: '3033.HK', market: 'hk', kind: 'index', zh: '恒生科技 ETF', en: 'CSOP HSTECH ETF' },
  { sym: '0700.HK', market: 'hk', kind: 'stock', zh: '騰訊控股 (0700)', en: 'Tencent' },
  { sym: '9988.HK', market: 'hk', kind: 'stock', zh: '阿里巴巴-W (9988)', en: 'Alibaba-W' },
  { sym: '0005.HK', market: 'hk', kind: 'stock', zh: '滙豐控股 (0005)', en: 'HSBC Holdings' },
  { sym: '1299.HK', market: 'hk', kind: 'stock', zh: '友邦保險 (1299)', en: 'AIA Group' },
  { sym: '3690.HK', market: 'hk', kind: 'stock', zh: '美團-W (3690)', en: 'Meituan-W' },
  { sym: '1810.HK', market: 'hk', kind: 'stock', zh: '小米集團-W (1810)', en: 'Xiaomi-W' },
  { sym: '0388.HK', market: 'hk', kind: 'stock', zh: '香港交易所 (0388)', en: 'HKEX' },
  { sym: '0941.HK', market: 'hk', kind: 'stock', zh: '中國移動 (0941)', en: 'China Mobile' },
  { sym: '1211.HK', market: 'hk', kind: 'stock', zh: '比亞迪股份 (1211)', en: 'BYD Company' },

  // US Indices & Mega-Cap Tech
  { sym: '^GSPC', market: 'us', kind: 'index', zh: '標普 500 指數', en: 'S&P 500' },
  { sym: '^IXIC', market: 'us', kind: 'index', zh: '納斯達克綜合', en: 'NASDAQ Composite' },
  { sym: '^DJI', market: 'us', kind: 'index', zh: '道瓊斯工業平均', en: 'Dow Jones' },
  { sym: '^VIX', market: 'us', kind: 'index', zh: '恐慌指數 VIX', en: 'CBOE VIX' },
  { sym: 'NVDA', market: 'us', kind: 'stock', zh: '輝達 NVIDIA', en: 'NVIDIA' },
  { sym: 'AAPL', market: 'us', kind: 'stock', zh: '蘋果 Apple', en: 'Apple' },
  { sym: 'MSFT', market: 'us', kind: 'stock', zh: '微軟 Microsoft', en: 'Microsoft' },
  { sym: 'GOOGL', market: 'us', kind: 'stock', zh: '谷歌 Alphabet', en: 'Alphabet' },
  { sym: 'TSLA', market: 'us', kind: 'stock', zh: '特斯拉 Tesla', en: 'Tesla' },
  { sym: 'AMZN', market: 'us', kind: 'stock', zh: '亞馬遜 Amazon', en: 'Amazon' },

  // China A-Share Indices & Leaders
  { sym: '000001.SS', market: 'cn', kind: 'index', zh: '上證綜合指數', en: 'SSE Composite' },
  { sym: '399001.SZ', market: 'cn', kind: 'index', zh: '深證成指', en: 'SZSE Component' },
  { sym: '000300.SS', market: 'cn', kind: 'index', zh: '滬深 300 指數', en: 'CSI 300' },
  { sym: '399006.SZ', market: 'cn', kind: 'index', zh: '創業板指', en: 'ChiNext' },
  { sym: '600519.SS', market: 'cn', kind: 'stock', zh: '貴州茅台 (600519)', en: 'Kweichow Moutai' },
  { sym: '300750.SZ', market: 'cn', kind: 'stock', zh: '寧德時代 (300750)', en: 'CATL' },
  { sym: '601318.SS', market: 'cn', kind: 'stock', zh: '中國平安 (601318)', en: 'Ping An A' },
  { sym: '600036.SS', market: 'cn', kind: 'stock', zh: '招商銀行 (600036)', en: 'CMB A' },

  // FX & Macro Benchmarks
  { sym: 'HKD=X', market: 'macro', kind: 'fx', zh: '美元兌港元', en: 'USD/HKD' },
  { sym: 'CNY=X', market: 'macro', kind: 'fx', zh: '美元兌人民幣', en: 'USD/CNY' },
  { sym: 'GC=F', market: 'macro', kind: 'commodity', zh: '紐約期金 (美元/盎司)', en: 'Gold Futures' },
  { sym: 'CL=F', market: 'macro', kind: 'commodity', zh: 'WTI 原油 (美元/桶)', en: 'WTI Crude' },
];

export function normalizeTicker(raw = '') {
  const s = String(raw || '').trim().toUpperCase();
  if (!s) return '';
  if (s.includes('.') || s.startsWith('^') || s.includes('=')) return s;
  // Pure digits: HK 1-5 digits -> 4-digit .HK; China 6 digits -> .SS (6xxxxx) or .SZ (0/3xxxxx)
  if (/^\d{1,5}$/.test(s)) {
    const n = parseInt(s, 10);
    return `${String(n).padStart(4, '0')}.HK`;
  }
  if (/^\d{6}$/.test(s)) {
    return s.startsWith('6') ? `${s}.SS` : `${s}.SZ`;
  }
  return s;
}

function computeTechnicals(closes = [], volumes = [], timestamps = []) {
  const pts = [];
  for (let i = 0; i < closes.length; i++) {
    const c = closes[i];
    if (typeof c !== 'number' || !Number.isFinite(c)) continue;
    pts.push({
      t: timestamps[i] || 0,
      c: Number(c.toFixed(3)),
      v: typeof volumes[i] === 'number' && Number.isFinite(volumes[i]) ? volumes[i] : 0,
    });
  }
  const n = pts.length;
  const ma = (period) =>
    pts.map((_, idx) => {
      if (idx + 1 < period) return null;
      let s = 0;
      for (let j = idx - period + 1; j <= idx; j++) s += pts[j].c;
      return Number((s / period).toFixed(3));
    });
  const ma5 = ma(5);
  const ma20 = ma(20);

  // RSI(14)
  let rsi14 = null;
  if (n >= 15) {
    let gains = 0;
    let losses = 0;
    for (let i = n - 14; i < n; i++) {
      const diff = pts[i].c - pts[i - 1].c;
      if (diff >= 0) gains += diff;
      else losses -= diff;
    }
    const avgG = gains / 14;
    const avgL = losses / 14;
    rsi14 = avgL === 0 ? 100 : Number((100 - 100 / (1 + avgG / avgL)).toFixed(1));
  }

  const recent20 = pts.slice(-20).map((p) => p.c);
  const support = recent20.length ? Math.min(...recent20) : null;
  const resistance = recent20.length ? Math.max(...recent20) : null;

  return {
    series: pts.slice(-45).map((p, idx) => {
      const origIdx = Math.max(0, n - 45) + idx;
      return {
        d: p.t ? new Date(p.t * 1000).toISOString().slice(5, 10) : '',
        c: p.c,
        v: p.v,
        ma5: ma5[origIdx],
        ma20: ma20[origIdx],
      };
    }),
    ma5Last: ma5[n - 1] ?? null,
    ma20Last: ma20[n - 1] ?? null,
    rsi14,
    support,
    resistance,
  };
}

async function fetchOne(item, range = '5d') {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(item.sym)}?interval=1d&range=${range}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) return null;
    const json = await res.json();
    const result = json?.chart?.result?.[0];
    const meta = result?.meta;
    if (!meta || !Number.isFinite(meta.regularMarketPrice)) return null;
    const q = result?.indicators?.quote?.[0] || {};
    const closes = (q.close || []).filter((v) => typeof v === 'number' && Number.isFinite(v));
    const price = meta.regularMarketPrice;
    const prev =
      (Number.isFinite(meta.previousClose) ? meta.previousClose : null) ||
      (closes.length >= 2 ? closes[closes.length - 2] : null) ||
      meta.chartPreviousClose ||
      price;
    const change = price - prev;
    const changePct = prev ? (change / prev) * 100 : 0;

    const base = {
      ...item,
      name: meta.shortName || meta.longName || item.en || item.sym,
      price: Number(price.toFixed(price >= 100 ? 2 : 3)),
      prev: Number(prev.toFixed(price >= 100 ? 2 : 3)),
      change: Number(change.toFixed(price >= 100 ? 2 : 3)),
      changePct: Number(changePct.toFixed(2)),
      currency: meta.currency || 'HKD',
      hi52: meta.fiftyTwoWeekHigh || null,
      lo52: meta.fiftyTwoWeekLow || null,
      volume: meta.regularMarketVolume || null,
      spark: closes.slice(-5).map((v) => Number(v.toFixed(2))),
    };

    if (range === '3mo') {
      base.technicals = computeTechnicals(q.close || [], q.volume || [], result?.timestamp || []);
    }
    return base;
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=300');

  // Single-ticker lookup with 3-month daily OHLCV & technical analysis
  const rawSym = req.query?.symbol;
  if (rawSym) {
    const sym = normalizeTicker(rawSym);
    const known = SYMBOLS.find((s) => s.sym.toUpperCase() === sym);
    const item = known || {
      sym,
      market: sym.endsWith('.HK') ? 'hk' : sym.endsWith('.SS') || sym.endsWith('.SZ') ? 'cn' : 'us',
      kind: 'stock',
      zh: sym,
      en: sym,
    };
    const quote = await fetchOne(item, '3mo');
    if (!quote) {
      return res.status(404).json({ error: 'Symbol not found', symbol: sym });
    }
    return res.status(200).json({ updatedAt: new Date().toISOString(), quote });
  }

  const results = await Promise.all(SYMBOLS.map((item) => fetchOne(item, '5d')));
  const quotes = results.filter(Boolean);

  res.status(200).json({
    updatedAt: new Date().toISOString(),
    count: quotes.length,
    quotes,
  });
}
