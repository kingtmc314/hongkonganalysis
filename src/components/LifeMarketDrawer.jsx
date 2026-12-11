import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Calendar,
  ExternalLink,
  MapPin,
  RefreshCw,
  Search,
  ShoppingBasket,
  TrendingDown,
  TrendingUp,
  Utensils,
  X,
} from 'lucide-react';
import {
  DAILY_GOODS_BASKET,
  DINING_HOTSPOTS,
  DISTRICT_PRICE_INDEX,
  HK_CPI_DATA,
  estimateRestaurantQueue,
  getTodayCalendarInfo,
} from '../data/hkEconomyLifeData';

function normalizeSymbolClient(raw = '') {
  const s = String(raw || '').trim().toUpperCase();
  if (!s) return '';
  if (s.includes('.') || s.startsWith('^') || s.includes('=')) return s;
  if (/^\d{1,5}$/.test(s)) return `${String(parseInt(s, 10)).padStart(4, '0')}.HK`;
  if (/^\d{6}$/.test(s)) return s.startsWith('6') ? `${s}.SS` : `${s}.SZ`;
  return s;
}

function StockTechnicalChart({ quote, isZh }) {
  if (!quote) return null;
  const series =
    quote.technicals?.series?.length >= 3
      ? quote.technicals.series
      : (quote.spark || []).map((c, idx) => ({ d: `D-${(quote.spark?.length || 5) - idx}`, c, v: 0, ma5: null, ma20: null }));
  if (series.length < 2) return null;

  const W = 320;
  const H = 132;
  const padL = 6;
  const padR = 44;
  const padT = 10;
  const padB = 22;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const allVals = [];
  series.forEach((p) => {
    allVals.push(p.c);
    if (p.ma5 != null) allVals.push(p.ma5);
    if (p.ma20 != null) allVals.push(p.ma20);
  });
  const minV = Math.min(...allVals);
  const maxV = Math.max(...allVals);
  const span = Math.max(1e-4, maxV - minV);

  const xOf = (i) => padL + (i / Math.max(1, series.length - 1)) * chartW;
  const yOf = (v) => padT + (1 - (v - minV) / span) * (chartH * 0.82);

  const pricePts = series.map((p, i) => `${xOf(i).toFixed(1)},${yOf(p.c).toFixed(1)}`).join(' ');
  const areaPts = `${padL},${padT + chartH * 0.84} ${pricePts} ${xOf(series.length - 1).toFixed(1)},${padT + chartH * 0.84}`;

  const buildLine = (key) => {
    const segs = [];
    series.forEach((p, i) => {
      if (p[key] != null) segs.push(`${xOf(i).toFixed(1)},${yOf(p[key]).toFixed(1)}`);
    });
    return segs.length >= 2 ? segs.join(' ') : null;
  };
  const ma5Pts = buildLine('ma5');
  const ma20Pts = buildLine('ma20');

  const maxVol = Math.max(1, ...series.map((p) => p.v || 0));
  const isUp = quote.changePct >= 0;
  const strokeCol = isUp ? '#16a34a' : '#dc2626';
  const fillCol = isUp ? 'rgba(22,163,74,0.14)' : 'rgba(220,38,38,0.14)';

  const tech = quote.technicals;
  const rsi = tech?.rsi14;
  const rsiLabel =
    rsi == null
      ? '—'
      : rsi >= 70
      ? `${rsi} (超買)`
      : rsi <= 30
      ? `${rsi} (超賣)`
      : `${rsi} (中性)`;
  const maSignal =
    tech?.ma5Last && tech?.ma20Last
      ? tech.ma5Last >= tech.ma20Last
        ? isZh
          ? '多頭排列 (MA5 ≥ MA20)'
          : 'Bullish (MA5 ≥ MA20)'
        : isZh
        ? '空頭排列 (MA5 < MA20)'
        : 'Bearish (MA5 < MA20)'
      : isZh
      ? '短期走勢參考'
      : 'Short-term trend';

  return (
    <div className="stat-card" style={{ background: '#ffffff', borderColor: '#cbd5e1', padding: '9px 10px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6, marginBottom: 6 }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 900, color: '#0f172a' }}>
            {quote.zh || quote.name || quote.sym}{' '}
            <span className="num" style={{ fontSize: 10.5, color: '#64748b', fontWeight: 700 }}>
              {quote.sym}
            </span>
          </div>
          <div style={{ fontSize: 10.2, color: '#475569' }}>
            {quote.name && quote.name !== quote.zh ? quote.name : ''} · {quote.currency || 'HKD'}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="num" style={{ fontSize: 15.5, fontWeight: 900, color: '#0f172a' }}>
            {Number(quote.price).toLocaleString()}
          </div>
          <div className="num" style={{ fontSize: 11, fontWeight: 800, color: strokeCol }}>
            {isUp ? '+' : ''}{quote.change} ({isUp ? '+' : ''}{quote.changePct}%)
          </div>
        </div>
      </div>

      {/* SVG Price + MA5 + MA20 + Volume Chart */}
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block', background: '#f8fafc', borderRadius: 7, border: '1px solid #e2e8f0' }}>
        {/* Grid lines */}
        {[0, 0.5, 1].map((t) => {
          const y = padT + t * chartH * 0.82;
          const v = maxV - t * span;
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#e2e8f0" strokeDasharray="3 3" strokeWidth="0.8" />
              <text x={W - padR + 3} y={y + 3} fontSize="8.5" fill="#64748b" fontFamily="monospace">
                {v >= 1000 ? Math.round(v) : v.toFixed(1)}
              </text>
            </g>
          );
        })}
        {/* Volume histogram */}
        {series.map((p, i) => {
          if (!p.v) return null;
          const bh = Math.max(2, (p.v / maxVol) * (chartH * 0.16));
          return (
            <rect
              key={i}
              x={xOf(i) - 2}
              y={H - padB - bh}
              width={4}
              height={bh}
              fill="rgba(100,116,139,0.28)"
            />
          );
        })}
        <polygon points={areaPts} fill={fillCol} />
        <polyline points={pricePts} fill="none" stroke={strokeCol} strokeWidth="2" />
        {ma5Pts && <polyline points={ma5Pts} fill="none" stroke="#f59e0b" strokeWidth="1.2" strokeDasharray="3 2" />}
        {ma20Pts && <polyline points={ma20Pts} fill="none" stroke="#2563eb" strokeWidth="1.2" />}
        {/* X-axis dates */}
        <text x={padL} y={H - 6} fontSize="8.5" fill="#64748b">{series[0]?.d}</text>
        <text x={W - padR - 26} y={H - 6} fontSize="8.5" fill="#64748b">{series[series.length - 1]?.d}</text>
      </svg>

      {/* Legend & Technical Indicators */}
      <div style={{ display: 'flex', gap: 10, fontSize: 9.8, color: '#475569', marginTop: 5, flexWrap: 'wrap' }}>
        <span><b style={{ color: strokeCol }}>━</b> 收市價</span>
        {ma5Pts && <span><b style={{ color: '#f59e0b' }}>┅</b> MA5 ({tech?.ma5Last})</span>}
        {ma20Pts && <span><b style={{ color: '#2563eb' }}>━</b> MA20 ({tech?.ma20Last})</span>}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5, marginTop: 6, fontSize: 10.5 }}>
        <div style={{ background: '#f8fafc', borderRadius: 6, padding: '4px 7px', border: '1px solid #e2e8f0' }}>
          <div style={{ color: '#64748b', fontSize: 9.5 }}>RSI(14) 強弱指標</div>
          <strong style={{ color: rsi >= 70 ? '#dc2626' : rsi <= 30 ? '#15803d' : '#0f172a' }}>{rsiLabel}</strong>
        </div>
        <div style={{ background: '#f8fafc', borderRadius: 6, padding: '4px 7px', border: '1px solid #e2e8f0' }}>
          <div style={{ color: '#64748b', fontSize: 9.5 }}>均線趨勢訊號</div>
          <strong style={{ color: '#0b5cab' }}>{maSignal}</strong>
        </div>
        {tech?.support != null && (
          <div style={{ background: '#f8fafc', borderRadius: 6, padding: '4px 7px', border: '1px solid #e2e8f0' }}>
            <div style={{ color: '#64748b', fontSize: 9.5 }}>20日支撐 / 阻力位</div>
            <strong className="num">{tech.support} / {tech.resistance}</strong>
          </div>
        )}
        {quote.hi52 != null && quote.lo52 != null && (
          <div style={{ background: '#f8fafc', borderRadius: 6, padding: '4px 7px', border: '1px solid #e2e8f0' }}>
            <div style={{ color: '#64748b', fontSize: 9.5 }}>52 週低位 / 高位</div>
            <strong className="num">{Number(quote.lo52).toLocaleString()} – {Number(quote.hi52).toLocaleString()}</strong>
          </div>
        )}
      </div>
    </div>
  );
}

export default function LifeMarketDrawer({
  lang,
  initialTab = 'markets',
  onFocusDistrict,
  onShowRestaurants,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [tab, setTab] = useState(initialTab); // 'markets' | 'cpi' | 'dining' | 'calendar'
  const [marketRegion, setMarketRegion] = useState('hk'); // 'hk' | 'us' | 'cn' | 'macro'
  const [marketData, setMarketData] = useState(null);
  const [loadingMkt, setLoadingMkt] = useState(false);

  // Stock code search & interactive technical chart state
  const [tickerInput, setTickerInput] = useState('');
  const [selectedQuote, setSelectedQuote] = useState(null);
  const [loadingChart, setLoadingChart] = useState(false);
  const [chartError, setChartError] = useState('');

  const loadMarkets = useCallback(async () => {
    setLoadingMkt(true);
    try {
      let live = null;
      try {
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), 5000);
        const res = await fetch(`./api/market-live?_t=${Date.now()}`, { signal: ctrl.signal });
        clearTimeout(tid);
        if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
          const j = await res.json();
          if (j?.quotes?.length) live = j;
        }
      } catch {
        // fallback to static JSON
      }
      if (!live) {
        const res = await fetch(`./data/hk-market-live.json?_t=${Date.now()}`);
        if (res.ok) live = await res.json();
      }
      if (live) setMarketData(live);
    } catch {
      // keep existing
    } finally {
      setLoadingMkt(false);
    }
  }, []);

  useEffect(() => {
    loadMarkets();
  }, [loadMarkets]);

  const inspectTicker = useCallback(async (rawSym, fallbackQuote = null) => {
    const norm = normalizeSymbolClient(rawSym);
    if (!norm) return;
    setLoadingChart(true);
    setChartError('');
    if (fallbackQuote) setSelectedQuote(fallbackQuote);
    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 6500);
      const res = await fetch(`./api/market-live?symbol=${encodeURIComponent(norm)}&_t=${Date.now()}`, {
        signal: ctrl.signal,
      });
      clearTimeout(tid);
      if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
        const j = await res.json();
        if (j?.quote) {
          setSelectedQuote(j.quote);
          return;
        }
      }
      // Fallback: match in loaded snapshot if static host (GitHub Pages)
      const localMatch = (marketData?.quotes || []).find((q) => q.sym.toUpperCase() === norm);
      if (localMatch) {
        setSelectedQuote(localMatch);
      } else if (!fallbackQuote) {
        setChartError(isZh ? `未找到代號 ${norm}（自訂全市場實時查股請使用 Vercel 正式站）` : `Symbol ${norm} not found`);
      }
    } catch {
      const localMatch = (marketData?.quotes || []).find((q) => q.sym.toUpperCase() === norm);
      if (localMatch) setSelectedQuote(localMatch);
      else if (!fallbackQuote) setChartError(isZh ? `查詢 ${norm} 逾時，請稍後再試` : `Lookup failed for ${norm}`);
    } finally {
      setLoadingChart(false);
    }
  }, [marketData, isZh]);

  const calInfo = useMemo(() => getTodayCalendarInfo(), []);

  const marketQuotes = useMemo(() => {
    const list = marketData?.quotes || [];
    return list.filter((q) => q.market === marketRegion);
  }, [marketData, marketRegion]);

  const marketAnalysis = useMemo(() => {
    const list = marketData?.quotes || [];
    const bySym = Object.fromEntries(list.map((q) => [q.sym, q]));
    const hsi = bySym['^HSI'];
    const spx = bySym['^GSPC'];
    const csi = bySym['000300.SS'];
    const parts = [];
    if (hsi) {
      parts.push(
        `恒指 ${hsi.price.toLocaleString()}（${hsi.changePct >= 0 ? '+' : ''}${hsi.changePct}%）${
          hsi.changePct >= 1 ? '強勢領漲' : hsi.changePct <= -1 ? '受壓回調' : '窄幅上落'
        }`
      );
    }
    if (spx) {
      parts.push(`標普 500 ${spx.price.toLocaleString()}（${spx.changePct >= 0 ? '+' : ''}${spx.changePct}%）`);
    }
    if (csi) {
      parts.push(`滬深 300 ${csi.price.toLocaleString()}（${csi.changePct >= 0 ? '+' : ''}${csi.changePct}%）`);
    }
    return parts.join(' · ');
  }, [marketData]);

  return (
    <aside className="inspector" aria-label="HK Stocks, CPI, Dining Queue & Lunar Calendar">
      <div className="sheet-handle" />
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0f766e', fontWeight: 800 }}>
            <TrendingUp size={13} />
            {isZh ? '金融股市 · 經濟物價 · 餐廳排隊 · 新舊曆' : 'Stocks · CPI & Prices · Dining · Lunar Cal'}
          </span>
          <div style={{ display: 'flex', gap: 4 }}>
            {tab === 'markets' && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={loadMarkets}
                disabled={loadingMkt}
                style={{ padding: '2px 6px' }}
                title={isZh ? '重新整理報價' : 'Refresh'}
              >
                <RefreshCw size={12} className={loadingMkt ? 'spin' : ''} />
              </button>
            )}
            <button className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }} aria-label="Close">
              <X size={14} />
            </button>
          </div>
        </div>

        <h2 className="inspector-title" style={{ fontSize: 16 }}>
          {isZh ? '香港金融股市・物價與生活通' : 'HK Markets, Economy & Daily Life'}
        </h2>

        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
          {[
            { id: 'markets', zh: '港美中股市', en: 'Markets' },
            { id: 'cpi', zh: 'CPI與18區物價', en: 'CPI & Prices' },
            { id: 'dining', zh: '餐廳排隊', en: 'Dining Queue' },
            { id: 'calendar', zh: '新曆舊曆', en: 'Lunar Cal' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              className={`pill-btn ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
              style={{ fontSize: 10.8, padding: '2px 8px' }}
            >
              {isZh ? t.zh : t.en}
            </button>
          ))}
        </div>
      </div>

      <div className="inspector-body">
        {/* TAB 1: HK / US / CHINA STOCK MARKETS + TICKER SEARCH + TECHNICAL CHART */}
        {tab === 'markets' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {/* Ticker Search Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                inspectTicker(tickerInput);
              }}
              style={{ display: 'flex', gap: 5 }}
            >
              <input
                type="text"
                value={tickerInput}
                onChange={(e) => setTickerInput(e.target.value)}
                placeholder={isZh ? '輸入股票號碼查圖表（例：0700、9988、NVDA、600519）' : 'Enter ticker (e.g. 0700, NVDA, 600519)'}
                style={{ flex: 1, padding: '6px 9px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 11.5 }}
              />
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={loadingChart}
                style={{ padding: '4px 10px', fontSize: 11 }}
              >
                <Search size={12} /> {loadingChart ? '...' : isZh ? '分析' : 'Chart'}
              </button>
            </form>

            {chartError && (
              <div style={{ fontSize: 10.8, color: '#dc2626', background: '#fef2f2', padding: '5px 8px', borderRadius: 7, border: '1px solid #fecaca' }}>
                {chartError}
              </div>
            )}

            {/* Interactive SVG Technical Chart Panel */}
            {selectedQuote && (
              <div style={{ position: 'relative' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 800, color: '#0b5cab' }}>
                    <Activity size={12} /> {isZh ? '3 個月走勢與技術分析圖（MA5 / MA20 / RSI14）' : '3-Month Technical Chart'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedQuote(null)}
                    style={{ border: 'none', background: 'transparent', color: '#64748b', fontSize: 10.5, cursor: 'pointer' }}
                  >
                    ✕ 收起
                  </button>
                </div>
                <StockTechnicalChart quote={selectedQuote} isZh={isZh} />
              </div>
            )}

            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {[
                { id: 'hk', zh: '港股 HKEX' },
                { id: 'us', zh: '美股 US' },
                { id: 'cn', zh: '中國 A股' },
                { id: 'macro', zh: '匯率/金油' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`pill-btn ${marketRegion === m.id ? 'active' : ''}`}
                  onClick={() => setMarketRegion(m.id)}
                  style={{ fontSize: 10.8, padding: '2px 9px' }}
                >
                  {m.zh}
                </button>
              ))}
            </div>

            {marketAnalysis && (
              <div className="stat-card" style={{ background: '#eff6ff', borderColor: '#bfdbfe', fontSize: 11.2, lineHeight: 1.5, color: '#1e3a8a' }}>
                <strong>{isZh ? '三地市場即時解讀：' : 'Cross-Market Pulse: '}</strong>
                {marketAnalysis}
              </div>
            )}

            <div style={{ fontSize: 10, color: '#64748b' }}>
              💡 {isZh ? '點擊以下任何指數或個股，即可展開 3 個月技術分析圖表（MA5／MA20／RSI）。' : 'Tap any index or stock to view its 3-month technical chart.'}
            </div>

            {loadingMkt && !marketQuotes.length ? (
              <div className="stat-card" style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
                {isZh ? '正在同步港股、美股及 A 股即時報價…' : 'Loading live HK / US / China quotes…'}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {marketQuotes.map((q) => {
                  const isUp = q.changePct >= 0;
                  const col = isUp ? '#15803d' : '#dc2626';
                  const bg = isUp ? '#dcfce7' : '#fee2e2';
                  const pctFromHi =
                    q.hi52 && q.price ? (((q.price - q.hi52) / q.hi52) * 100).toFixed(1) : null;
                  const isSel = selectedQuote?.sym === q.sym;
                  return (
                    <button
                      key={q.sym}
                      type="button"
                      onClick={() => inspectTicker(q.sym, q)}
                      className="stat-card"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '8px 10px',
                        textAlign: 'left',
                        cursor: 'pointer',
                        borderColor: isSel ? '#0b5cab' : undefined,
                        background: isSel ? '#eff6ff' : undefined,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                          <strong style={{ fontSize: 12.5, color: '#0f172a' }}>{isZh ? q.zh : q.en}</strong>
                          <span className="num" style={{ fontSize: 10, color: '#64748b', background: '#f1f5f9', padding: '0 5px', borderRadius: 4 }}>
                            {q.sym}
                          </span>
                        </div>
                        {pctFromHi != null && (
                          <div style={{ fontSize: 10, color: '#64748b', marginTop: 2 }}>
                            52W 高位 {Number(q.hi52).toLocaleString()}（距高位 {pctFromHi}%）
                          </div>
                        )}
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div className="num" style={{ fontSize: 13.5, fontWeight: 800, color: '#0f172a' }}>
                          {Number(q.price).toLocaleString()}
                        </div>
                        <div
                          className="num"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 2,
                            fontSize: 10.8,
                            fontWeight: 800,
                            color: col,
                            background: bg,
                            padding: '0 6px',
                            borderRadius: 999,
                            marginTop: 2,
                          }}
                        >
                          {isUp ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
                          {isUp ? '+' : ''}{q.changePct}%
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
            <div style={{ fontSize: 10, color: 'var(--text-muted)', textAlign: 'right' }}>
              {isZh ? '報價僅供參考（延遲或即時視交易所而定）' : 'Quotes for reference only'}
            </div>
          </div>
        )}

        {/* TAB 2: CPI, INTEREST RATES, UTILITIES & 18-DISTRICT DAILY GOODS PRICES */}
        {tab === 'cpi' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="stat-card" style={{ background: 'linear-gradient(135deg, #f0fdfa 0%, #eff6ff 100%)', borderColor: '#bae6fd' }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#0f766e' }}>
                {isZh ? HK_CPI_DATA.periodZh : HK_CPI_DATA.periodEn}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 6 }}>
                <div style={{ background: '#fff', borderRadius: 8, padding: '6px 8px', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: 10, color: '#64748b' }}>{isZh ? '整體 CPI 按年變動' : 'Headline CPI YoY'}</div>
                  <div className="num" style={{ fontSize: 16, fontWeight: 900, color: '#0b5cab' }}>{HK_CPI_DATA.headlineYoY}</div>
                </div>
                <div style={{ background: '#fff', borderRadius: 8, padding: '6px 8px', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: 10, color: '#64748b' }}>{isZh ? '基本通脹率（撇除紓困）' : 'Underlying CPI'}</div>
                  <div className="num" style={{ fontSize: 16, fontWeight: 900, color: '#0f766e' }}>{HK_CPI_DATA.underlyingYoY}</div>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 8 }}>
                {HK_CPI_DATA.categories.map((c) => (
                  <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, borderTop: '1px solid #e2e8f0', paddingTop: 4 }}>
                    <span style={{ fontWeight: 700, color: '#334155' }}>{isZh ? c.zh : c.en} <span style={{ color: '#94a3b8', fontWeight: 500 }}>({c.weight})</span></span>
                    <span className="num" style={{ fontWeight: 800, color: '#d97706' }}>{c.yoy}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* HK Mortgage / HIBOR & Utility Tariffs Reference */}
            <div className="stat-card" style={{ background: '#f8fafc', borderColor: '#cbd5e1', fontSize: 11, lineHeight: 1.55 }}>
              <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: 4 }}>
                🏦 {isZh ? '香港利率按揭 & 公用事業收費參考 (2026)' : 'HK Mortgage Rates & Utility Tariffs (2026)'}
              </div>
              <div>• <b>最優惠利率 (細P／大P)</b>：5.25% – 5.50% · <b>H按封頂息</b>：約 3.50%</div>
              <div>• <b>3 / 6 個月港元定期存款</b>：主流銀行約 2.8% – 3.6% p.a.</div>
              <div>• <b>中電 / 港燈住宅淨電費</b>：約 HK$1.44 – $1.67／度（按階梯累進）</div>
              <div>• <b>水務署住宅水費</b>：首 12 m³ 免費，其後 $4.16 → $6.45 → $9.05／m³</div>
              <div>• <b>香港中華煤氣標準收費</b>：HK$0.289／兆焦耳 ＋ 燃料調整費</div>
            </div>

            <div>
              <div className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <ShoppingBasket size={13} />
                <span>{isZh ? '日常用品及外食物價籃子（港元）' : 'Daily Goods Basket (HKD)'}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {DAILY_GOODS_BASKET.map((g) => (
                  <div key={g.id} className="stat-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 9px' }}>
                    <div>
                      <div style={{ fontSize: 11.8, fontWeight: 700, color: '#0f172a' }}>{isZh ? g.zh : g.en}</div>
                      <div style={{ fontSize: 10, color: '#64748b' }}>{g.cat} · 每{g.unit}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="num" style={{ fontSize: 12.5, fontWeight: 800, color: '#0b5cab' }}>HK${g.mid}</div>
                      <div className="num" style={{ fontSize: 9.8, color: '#64748b' }}>${g.low}–${g.high}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="section-title">
                <span>{isZh ? '全港 18 區日常物價水平對比（全港平均 = 100）' : '18-District Daily Price Index (Avg = 100)'}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {DISTRICT_PRICE_INDEX.map((d) => {
                  const col = d.idx >= 110 ? '#dc2626' : d.idx <= 93 ? '#15803d' : '#0b5cab';
                  return (
                    <button
                      key={d.id}
                      type="button"
                      className="child-row"
                      onClick={() => onFocusDistrict?.(d.id)}
                      style={{ flexDirection: 'column', alignItems: 'stretch', gap: 3, textAlign: 'left' }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: 12 }}>{isZh ? d.zh : d.en}</strong>
                        <span className="num" style={{ fontSize: 11.5, fontWeight: 800, color: col }}>
                          指數 {d.idx} · 常餐 ${d.chaMeal} · 兩餸飯 ${d.twoDish}
                        </span>
                      </div>
                      <div style={{ fontSize: 10.5, color: '#64748b' }}>{d.marketNoteZh}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: LIVE RESTAURANT QUEUE ESTIMATOR */}
        {tab === 'dining' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="stat-card" style={{ background: '#fff7ed', borderColor: '#fed7aa', fontSize: 11.2, color: '#9a3412', lineHeight: 1.5 }}>
              <strong>{isZh ? '實時餐廳排隊輪候參考：' : 'Live HK Dining Queue Estimator: '}</strong>
              {isZh
                ? '按香港現時用餐時段（早茶／午市／下午茶／晚市高峰）、地區人流及菜系推算，並附一鍵查閱 OpenRice／The Gulu 即時攞飛。'
                : 'Estimated wait times by current HKT meal peak & hotspot footfall, with quick OpenRice / The Gulu links.'}
            </div>

            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%', justifyContent: 'center', gap: 6 }}
              onClick={() => {
                onShowRestaurants?.();
                onClose?.();
              }}
            >
              <Utensils size={14} />
              <span>{isZh ? '在地圖開啟全港 9,115 間持牌食肆' : 'Show All 9,115 Licensed Restaurants on Map'}</span>
            </button>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {DINING_HOTSPOTS.map((spot) => {
                const q = estimateRestaurantQueue(spot.cuisineZh, spot.baseBusy);
                return (
                  <div key={spot.id} className="stat-card" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <strong style={{ fontSize: 12.5, color: '#0f172a' }}>{spot.districtZh}</strong>
                      <span style={{ background: q.level.bg, color: q.level.color, fontSize: 10.5, fontWeight: 800, padding: '1px 7px', borderRadius: 999 }}>
                        {q.level.zh} · {q.rangeZh}
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: '#475569' }}>
                      {spot.cuisineZh}（{q.periodZh}）
                    </div>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 2, flexWrap: 'wrap' }}>
                      {Number.isFinite(spot.lat) && Number.isFinite(spot.lng) && (
                        <button
                          type="button"
                          onClick={() => {
                            onShowRestaurants?.(spot.lat, spot.lng);
                            onClose?.();
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 3,
                            fontSize: 10.5,
                            fontWeight: 700,
                            color: '#0f766e',
                            background: '#f0fdfa',
                            border: '1px solid #99f6e4',
                            borderRadius: 6,
                            padding: '1px 6px',
                            cursor: 'pointer',
                          }}
                        >
                          <MapPin size={10} /> {isZh ? '地圖看食肆' : 'Map'}
                        </button>
                      )}
                      <a
                        href={`https://www.openrice.com/zh/hongkong/restaurants?where=${encodeURIComponent(spot.districtZh.split('（')[0])}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10.5, fontWeight: 700, color: '#ea580c', textDecoration: 'none' }}
                      >
                        OpenRice 排隊 <ExternalLink size={10} />
                      </a>
                      <a
                        href="https://www.thegulu.com/"
                        target="_blank"
                        rel="noreferrer"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10.5, fontWeight: 700, color: '#0b5cab', textDecoration: 'none' }}
                      >
                        The Gulu 遙距攞飛 <ExternalLink size={10} />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: GREGORIAN + CHINESE LUNAR CALENDAR + 24 SOLAR TERMS + HK HOLIDAYS */}
        {tab === 'calendar' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="stat-card" style={{ background: 'linear-gradient(135deg, #fef2f2 0%, #fffbeb 100%)', borderColor: '#fecaca' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#b91c1c', fontWeight: 800, fontSize: 11 }}>
                <Calendar size={13} />
                <span>{isZh ? '今日香港新曆與農曆（舊曆）' : 'Today: Gregorian & Chinese Lunar'}</span>
              </div>
              <div style={{ fontSize: 17, fontWeight: 900, color: '#0f172a', marginTop: 4 }}>
                {calInfo.gregorianZh}
              </div>
              <div style={{ fontSize: 13.5, fontWeight: 800, color: '#b91c1c', marginTop: 3 }}>
                {calInfo.lunarZh}
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                <span style={{ background: '#ffffff', border: '1px solid #fde68a', borderRadius: 999, padding: '2px 8px', fontSize: 10.8, fontWeight: 700, color: '#92400e' }}>
                  當前節氣：{calInfo.curTerm}
                </span>
                <span style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 999, padding: '2px 8px', fontSize: 10.8, fontWeight: 700, color: '#334155' }}>
                  下個節氣：{calInfo.nextTerm.name}（{calInfo.nextTerm.dateStr}）
                </span>
              </div>
            </div>

            <div className="stat-card" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div style={{ background: '#f0fdf4', borderRadius: 8, padding: '7px 9px', border: '1px solid #bbf7d0' }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#15803d', marginBottom: 3 }}>宜</div>
                <div style={{ fontSize: 11.5, color: '#166534', fontWeight: 700 }}>{calInfo.yi.join(' · ')}</div>
              </div>
              <div style={{ background: '#fef2f2', borderRadius: 8, padding: '7px 9px', border: '1px solid #fecaca' }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#b91c1c', marginBottom: 3 }}>忌</div>
                <div style={{ fontSize: 11.5, color: '#991b1b', fontWeight: 700 }}>{calInfo.ji.join(' · ')}</div>
              </div>
            </div>

            <div>
              <div className="section-title">
                <span>{isZh ? '即將來臨的香港公眾假期倒數' : 'Upcoming HK Public Holidays'}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {calInfo.upcomingHolidays.map((h) => (
                  <div key={h.date} className="stat-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 10px' }}>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 800, color: '#0f172a' }}>{isZh ? h.zh : h.en}</div>
                      <div className="num" style={{ fontSize: 10.5, color: '#64748b' }}>{h.date}</div>
                    </div>
                    <span className="num" style={{ fontSize: 11, fontWeight: 800, color: '#4f46e5', background: '#eef2ff', padding: '2px 8px', borderRadius: 999 }}>
                      {h.diffDays === 0 ? '今日' : `${h.diffDays} 日後`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
