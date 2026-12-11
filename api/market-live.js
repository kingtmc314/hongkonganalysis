/**
 * Vercel Serverless API: Live HK, US, China Stock Indices, Key Equities & FX/Commodities
 * Sources: Yahoo Finance v8 Chart API (120s CDN edge cache, zero API key required).
 */

const SYMBOLS = [
  // HK Indices & Blue Chips
  { sym: '^HSI', market: 'hk', kind: 'index', zh: '恆生指數', en: 'Hang Seng Index' },
  { sym: '^HSTECH', market: 'hk', kind: 'index', zh: '恆生科技指數', en: 'Hang Seng Tech' },
  { sym: '^HSCE', market: 'hk', kind: 'index', zh: '國企指數', en: 'HSCEI' },
  { sym: '0700.HK', market: 'hk', kind: 'stock', zh: '騰訊控股', en: 'Tencent' },
  { sym: '9988.HK', market: 'hk', kind: 'stock', zh: '阿里巴巴-W', en: 'Alibaba' },
  { sym: '0005.HK', market: 'hk', kind: 'stock', zh: '匯豐控股', en: 'HSBC' },
  { sym: '1299.HK', market: 'hk', kind: 'stock', zh: '友邦保險', en: 'AIA' },
  { sym: '3690.HK', market: 'hk', kind: 'stock', zh: '美團-W', en: 'Meituan' },
  { sym: '0388.HK', market: 'hk', kind: 'stock', zh: '香港交易所', en: 'HKEX' },
  { sym: '1810.HK', market: 'hk', kind: 'stock', zh: '小米集團-W', en: 'Xiaomi' },
  { sym: '1211.HK', market: 'hk', kind: 'stock', zh: '比亞迪股份', en: 'BYD' },
  { sym: '0941.HK', market: 'hk', kind: 'stock', zh: '中國移動', en: 'China Mobile' },

  // US Indices & Tech Leaders
  { sym: '^GSPC', market: 'us', kind: 'index', zh: '標普 500', en: 'S&P 500' },
  { sym: '^IXIC', market: 'us', kind: 'index', zh: '納斯達克指數', en: 'NASDAQ' },
  { sym: '^DJI', market: 'us', kind: 'index', zh: '道瓊斯指數', en: 'Dow Jones' },
  { sym: 'NVDA', market: 'us', kind: 'stock', zh: '英偉達 NVIDIA', en: 'NVIDIA' },
  { sym: 'AAPL', market: 'us', kind: 'stock', zh: '蘋果 Apple', en: 'Apple' },
  { sym: 'MSFT', market: 'us', kind: 'stock', zh: '微軟 Microsoft', en: 'Microsoft' },
  { sym: 'GOOGL', market: 'us', kind: 'stock', zh: 'Alphabet (Google)', en: 'Alphabet' },
  { sym: 'AMZN', market: 'us', kind: 'stock', zh: '亞馬遜 Amazon', en: 'Amazon' },
  { sym: 'TSLA', market: 'us', kind: 'stock', zh: '特斯拉 Tesla', en: 'Tesla' },
  { sym: 'META', market: 'us', kind: 'stock', zh: 'Meta Platforms', en: 'Meta' },

  // China A-Share Indices & Leaders
  { sym: '000001.SS', market: 'cn', kind: 'index', zh: '上證綜合指數', en: 'Shanghai Comp' },
  { sym: '399001.SZ', market: 'cn', kind: 'index', zh: '深證成份指數', en: 'Shenzhen Comp' },
  { sym: '000300.SS', market: 'cn', kind: 'index', zh: '滬深 300', en: 'CSI 300' },
  { sym: '399006.SZ', market: 'cn', kind: 'index', zh: '創業板指', en: 'ChiNext' },
  { sym: '600519.SS', market: 'cn', kind: 'stock', zh: '貴州茅台', en: 'Kweichow Moutai' },
  { sym: '300750.SZ', market: 'cn', kind: 'stock', zh: '寧德時代', en: 'CATL' },
  { sym: '600036.SS', market: 'cn', kind: 'stock', zh: '招商銀行', en: 'CMB' },
  { sym: '601318.SS', market: 'cn', kind: 'stock', zh: '中國平安', en: 'Ping An' },

  // Macro FX & Commodities
  { sym: 'HKD=X', market: 'macro', kind: 'fx', zh: '美元兌港元', en: 'USD/HKD' },
  { sym: 'CNH=X', market: 'macro', kind: 'fx', zh: '美元兌離岸人民幣', en: 'USD/CNH' },
  { sym: 'GC=F', market: 'macro', kind: 'commodity', zh: '黃金期貨 (盎司)', en: 'Gold Futures' },
  { sym: 'BZ=F', market: 'macro', kind: 'commodity', zh: '布蘭特原油', en: 'Brent Crude' },
];

async function fetchOne(item) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(item.sym)}?interval=1d&range=5d`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const r = data?.chart?.result?.[0];
  const meta = r?.meta || {};
  const closes = (r?.indicators?.quote?.[0]?.close || []).filter((v) => typeof v === 'number' && Number.isFinite(v));
  const price = typeof meta.regularMarketPrice === 'number' ? meta.regularMarketPrice : closes[closes.length - 1];
  const prev =
    typeof meta.chartPreviousClose === 'number'
      ? meta.chartPreviousClose
      : typeof meta.previousClose === 'number'
      ? meta.previousClose
      : closes.length >= 2
      ? closes[closes.length - 2]
      : price;
  const change = Number((price - prev).toFixed(4));
  const changePct = prev ? Number((((price - prev) / prev) * 100).toFixed(2)) : 0;
  const hi52 = typeof meta.fiftyTwoWeekHigh === 'number' ? meta.fiftyTwoWeekHigh : null;
  const lo52 = typeof meta.fiftyTwoWeekLow === 'number' ? meta.fiftyTwoWeekLow : null;
  return {
    ...item,
    price: Number(Number(price).toFixed(price > 100 ? 2 : 3)),
    prev: Number(Number(prev).toFixed(prev > 100 ? 2 : 3)),
    change,
    changePct,
    currency: meta.currency || '',
    hi52,
    lo52,
    spark: closes.slice(-5).map((v) => Number(v.toFixed(2))),
  };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=300');

  const settled = await Promise.allSettled(SYMBOLS.map((s) => fetchOne(s)));
  const quotes = settled.filter((s) => s.status === 'fulfilled').map((s) => s.value);

  res.status(200).json({
    updatedAt: new Date().toISOString(),
    count: quotes.length,
    quotes,
  });
}
