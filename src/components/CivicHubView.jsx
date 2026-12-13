import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Check,
  CloudSun,
  Compass,
  Layers,
  Map as MapIcon,
  Newspaper,
  Search,
  Sparkles,
  TrainFront,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  CIVIC_DOMAINS,
  QUICK_SCENARIOS,
  getDomainLayerKeys,
} from '../data/domainsCatalog';
import { getAqhiBadgeStyle } from '../utils/metrics';

function formatBorderPax(total, isZh) {
  if (!total) return '—';
  if (isZh) {
    return total >= 10000 ? `${(total / 10000).toFixed(1)}萬` : total.toLocaleString();
  }
  if (total >= 1_000_000) return `${(total / 1_000_000).toFixed(2)}M`;
  if (total >= 1_000) return `${(total / 1_000).toFixed(1)}k`;
  return total.toLocaleString();
}

export default function CivicHubView({
  lang,
  overlays,
  setOverlays,
  territorySummary,
  weatherSuite,
  liveData,
  trafficData,
  cityLive,
  flightsData,
  borderData,
  eventsData,
  activeScenario,
  onSelectScenarioMode,
  onLaunchTool,
  onOpenDomainOnMap,
  onGoToMap,
}) {
  const isZh = lang === 'zh';
  const [filterText, setFilterText] = useState('');
  const [selectedDomain, setSelectedDomain] = useState('all');

  const aqhiStyle = getAqhiBadgeStyle(territorySummary?.avgAqhi);
  const activeWarnings = weatherSuite?.warnings?.length
    ? weatherSuite.warnings
    : liveData?.warnings || [];
  const todayForecast = weatherSuite?.nineDay?.[0];
  const minT = todayForecast?.forecastMintemp?.value;
  const maxT = todayForecast?.forecastMaxtemp?.value;
  const forecastRange = minT != null && maxT != null ? `${minT}–${maxT}°C` : null;

  const incidents = (trafficData?.incidents || []).filter((i) => i.kind !== 'cleared');
  const waterCount = cityLive?.waterSuspensions?.length || 0;
  const powerCount = cityLive?.powerOutages?.length || 0;
  const alertCount = incidents.length + waterCount + powerCount;
  const newsCount = cityLive?.liveNews?.length || 0;
  const latestNews = cityLive?.liveNews?.[0] || null;
  const totalFlights =
    (flightsData?.departures?.length || 0) + (flightsData?.arrivals?.length || 0);
  const totalBorderPax = borderData?.summary?.totalAll || 0;
  const activeLayerCount = Object.values(overlays || {}).filter(Boolean).length;

  const filteredDomains = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return CIVIC_DOMAINS.filter((d) => selectedDomain === 'all' || d.id === selectedDomain)
      .map((d) => {
        if (!q) return d;
        const domainMatch = `${d.zh} ${d.en} ${d.descZh} ${d.descEn}`.toLowerCase().includes(q);
        const tools = domainMatch
          ? d.tools
          : d.tools.filter((t) =>
              `${t.zh} ${t.en} ${t.subZh || ''} ${t.subEn || ''}`.toLowerCase().includes(q)
            );
        const groups = domainMatch
          ? d.groups
          : d.groups
              .map((g) => ({
                ...g,
                layers: g.layers.filter((l) =>
                  `${l.zh} ${l.en} ${l.count || ''} ${g.zh} ${g.en}`.toLowerCase().includes(q)
                ),
              }))
              .filter((g) => g.layers.length > 0);
        if (!tools.length && !groups.length) return null;
        return { ...d, tools, groups };
      })
      .filter(Boolean);
  }, [filterText, selectedDomain]);

  const toggleLayer = (key) => {
    setOverlays((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="civic-hub-page">
      <div className="civic-hub-inner">
        {/* Top Hero Header & Search */}
        <section className="civic-hub-hero">
          <div className="civic-hub-hero-head">
            <div>
              <h2 className="civic-hub-title">
                {isZh ? '港脈通 · 全港實時功能總覽' : 'HK Pulse · All-in-One Civic Hub'}
              </h2>
              <p className="civic-hub-subtitle">
                {isZh
                  ? '整合 8 大香港生活領域、20+ 實時專頁與 65+ 官方地圖圖層 — 電腦、平板、手機一目了然'
                  : '8 Hong Kong civic domains, 20+ live tools, and 65+ official map layers in one unified workspace'}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary civic-hub-map-cta"
              onClick={onGoToMap}
            >
              <MapIcon size={15} />
              <span>
                {isZh
                  ? activeLayerCount > 0
                    ? `進入地圖 (${activeLayerCount} 圖層)`
                    : '返回互動地圖'
                  : activeLayerCount > 0
                  ? `Open Map (${activeLayerCount})`
                  : 'Open Map'}
              </span>
              <ArrowRight size={14} />
            </button>
          </div>

          {/* 4 Live Visual Telemetry Cards */}
          <div className="civic-pulse-grid">
            {/* Card 1: Weather & Wind */}
            <div className="civic-pulse-card" style={{ '--pulse-accent': '#0891b2' }}>
              <div className="civic-pulse-top">
                <span className="civic-pulse-label">
                  <CloudSun size={14} color="#0891b2" />
                  {isZh ? '實時氣象與空氣' : 'Weather & Air'}
                </span>
                <span
                  className="civic-pulse-tag num"
                  style={{ background: aqhiStyle.bg, color: aqhiStyle.color }}
                >
                  AQHI {territorySummary?.avgAqhi ?? '—'}
                </span>
              </div>
              <div className="civic-pulse-metric-row">
                <span className="civic-pulse-big num">
                  {territorySummary?.avgTemp != null ? `${territorySummary.avgTemp}°C` : '—'}
                </span>
                <div className="civic-pulse-subinfo">
                  <div>{forecastRange ? `${isZh ? '今日' : 'Today'} ${forecastRange}` : (isZh ? '天文台實時' : 'HKO Live')}</div>
                  <div style={{ color: activeWarnings.length > 0 ? '#dc2626' : '#0f766e', fontWeight: 700 }}>
                    {weatherSuite?.heatStress
                      ? (isZh ? weatherSuite.heatStress.labelZh : weatherSuite.heatStress.level)
                      : activeWarnings.length > 0
                      ? activeWarnings[0].name
                      : isZh
                      ? '目前無天氣警告'
                      : 'No warnings'}
                  </div>
                </div>
              </div>
              <div className="civic-pulse-actions">
                <button
                  type="button"
                  className="civic-mini-btn"
                  onClick={() => {
                    setOverlays((p) => ({ ...p, live_wind_field: true }));
                    onGoToMap();
                  }}
                >
                  {isZh ? 'Windy 風力場' : 'Windy Field'}
                </button>
                <button
                  type="button"
                  className="civic-mini-btn"
                  onClick={() => onLaunchTool('weather')}
                >
                  {isZh ? '9 天預報' : '9-Day'}
                </button>
                <button
                  type="button"
                  className="civic-mini-btn"
                  onClick={() => onLaunchTool('envsim')}
                >
                  {isZh ? '太陽能/日照' : 'Solar'}
                </button>
              </div>
            </div>

            {/* Card 2: Transit, Roads & Borders */}
            <div className="civic-pulse-card" style={{ '--pulse-accent': '#0284c7' }}>
              <div className="civic-pulse-top">
                <span className="civic-pulse-label">
                  <TrainFront size={14} color="#0284c7" />
                  {isZh ? '交通・機場・口岸' : 'Transit & Borders'}
                </span>
                <span className="civic-pulse-tag num" style={{ background: '#e0f2fe', color: '#0369a1' }}>
                  {isZh ? '66 段實時路況' : '66 Corridors'}
                </span>
              </div>
              <div className="civic-pulse-metric-row">
                <span className="civic-pulse-big num">
                  {totalFlights || '—'}
                  <small>{isZh ? '航班' : 'flt'}</small>
                </span>
                <div className="civic-pulse-subinfo">
                  <div>
                    {isZh ? '12 口岸人流：' : '12 Ports: '}
                    <strong className="num">{formatBorderPax(totalBorderPax, isZh)}</strong>
                  </div>
                  <div>
                    {isZh ? '實時車位：' : 'Parking: '}
                    <strong className="num">
                      {territorySummary?.totalParking != null
                        ? territorySummary.totalParking.toLocaleString()
                        : '—'}
                    </strong>
                  </div>
                </div>
              </div>
              <div className="civic-pulse-actions">
                <button type="button" className="civic-mini-btn" onClick={() => onLaunchTool('pulse_city')}>
                  {isZh ? '實時行駛班次' : 'Bus Pulse'}
                </button>
                <button type="button" className="civic-mini-btn" onClick={() => onLaunchTool('pulse_mtr')}>
                  {isZh ? '港鐵實況' : 'MTR Live'}
                </button>
                <button type="button" className="civic-mini-btn" onClick={() => onLaunchTool('pulse_board')}>
                  {isZh ? '車站顯示屏' : 'LED Board'}
                </button>
                <button type="button" className="civic-mini-btn" onClick={() => onLaunchTool('route')}>
                  {isZh ? '搜路線' : 'Routes'}
                </button>
                <button type="button" className="civic-mini-btn" onClick={() => onLaunchTool('guide_changes')}>
                  {isZh ? '路線改動' : 'Changes'}
                </button>
                <button type="button" className="civic-mini-btn" onClick={() => onLaunchTool('guide_landmarks')}>
                  {isZh ? '點去？' : 'Get There'}
                </button>
              </div>
            </div>

            {/* Card 3: Alerts, News & A&E */}
            <div className="civic-pulse-card" style={{ '--pulse-accent': '#dc2626' }}>
              <div className="civic-pulse-top">
                <span className="civic-pulse-label">
                  <AlertTriangle size={14} color="#dc2626" />
                  {isZh ? '即時新聞・突發・急症' : 'News, Alerts & A&E'}
                </span>
                <span
                  className="civic-pulse-tag num"
                  style={{
                    background: alertCount > 0 ? '#fee2e2' : '#dcfce7',
                    color: alertCount > 0 ? '#b91c1c' : '#15803d',
                  }}
                >
                  {isZh ? `${alertCount} 宗突發` : `${alertCount} Alerts`}
                </span>
              </div>
              <div className="civic-pulse-metric-row">
                <span className="civic-pulse-big num">
                  {territorySummary?.avgAedWaitHrs != null ? `${territorySummary.avgAedWaitHrs}h` : '—'}
                  <small>{isZh ? '平均急症' : 'A&E'}</small>
                </span>
                <div className="civic-pulse-subinfo">
                  <div>
                    <Newspaper size={11} style={{ display: 'inline', verticalAlign: '-1px', marginRight: 3 }} />
                    {isZh ? `即時港聞 ${newsCount} 則` : `${newsCount} Live News`}
                  </div>
                  <div className="civic-pulse-headline">
                    {latestNews
                      ? latestNews.titleZh || latestNews.zh || latestNews.title
                      : isZh
                      ? '點擊查看實時新聞定位'
                      : 'Tap to inspect live headlines'}
                  </div>
                </div>
              </div>
              <div className="civic-pulse-actions">
                <button type="button" className="civic-mini-btn" onClick={() => onLaunchTool('alerts_news')}>
                  {isZh ? '即時新聞' : 'News'}
                </button>
                <button type="button" className="civic-mini-btn" onClick={() => onLaunchTool('alerts_incidents')}>
                  {isZh ? '意外/停水電' : 'Alerts'}
                </button>
                <button type="button" className="civic-mini-btn" onClick={() => onLaunchTool('sopc_price')}>
                  {isZh ? '私院手術價' : 'Surgery Fees'}
                </button>
              </div>
            </div>

            {/* Card 4: Markets, Property & Events */}
            <div className="civic-pulse-card" style={{ '--pulse-accent': '#059669' }}>
              <div className="civic-pulse-top">
                <span className="civic-pulse-label">
                  <TrendingUp size={14} color="#059669" />
                  {isZh ? '股市・樓市・盛事' : 'Markets, Home & Events'}
                </span>
                <span className="civic-pulse-tag num" style={{ background: '#fce7f3', color: '#be185d' }}>
                  {isZh ? `${eventsData?.total || 459} 項盛事` : `${eventsData?.total || 459} Events`}
                </span>
              </div>
              <div className="civic-pulse-metric-row">
                <span className="civic-pulse-big num" style={{ fontSize: 19 }}>
                  {isZh ? '港·美·A股' : 'HK·US·CN'}
                </span>
                <div className="civic-pulse-subinfo">
                  <div>{isZh ? '即時股號技術圖 · CPI · 按揭' : 'Live charts · CPI · Mortgage'}</div>
                  <div>{isZh ? '睇樓逐層日照 · 居屋價單' : 'Unit sunlight · HOS prices'}</div>
                </div>
              </div>
              <div className="civic-pulse-actions">
                <button type="button" className="civic-mini-btn" onClick={() => onLaunchTool('lifemarket_markets')}>
                  {isZh ? '股市圖表' : 'Stocks'}
                </button>
                <button type="button" className="civic-mini-btn" onClick={() => onLaunchTool('property_sunlight')}>
                  {isZh ? '睇樓日照' : 'Sunlight'}
                </button>
                <button type="button" className="civic-mini-btn" onClick={() => onLaunchTool('events')}>
                  {isZh ? '啟德盛事' : 'Events'}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Quick Scenarios + Unified Search & Domain Filter */}
        <section className="civic-hub-toolbar">
          <div className="civic-hub-search-row">
            <div className="search-wrap civic-hub-search">
              <Search size={15} className="search-icon" />
              <input
                id="input-hub-filter"
                type="text"
                className="search-input"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder={
                  isZh
                    ? '快速篩選功能或圖層：股票、風場、日照、輕鐵、手術、燒烤、綠在區區、校網、地質…'
                    : 'Filter tools or map layers: stocks, wind, solar, LRT, surgery, BBQ, schools, geology…'
                }
              />
              {filterText && (
                <button
                  type="button"
                  className="civic-clear-input"
                  onClick={() => setFilterText('')}
                  aria-label="Clear search"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <div className="civic-scenario-bar">
              <span className="civic-scenario-title">
                <Sparkles size={12} />
                {isZh ? '一鍵情境：' : 'Presets:'}
              </span>
              {QUICK_SCENARIOS.map((sc) => {
                const act = activeScenario === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    className={`civic-scenario-pill ${act ? 'active' : ''}`}
                    style={act ? { background: sc.color, borderColor: sc.color } : undefined}
                    onClick={() => onSelectScenarioMode(sc.id)}
                  >
                    {isZh ? sc.zh : sc.en}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 8-Domain Filter Bar */}
          <div className="civic-domain-pills" role="tablist" aria-label="Civic Domains">
            <button
              type="button"
              className={`civic-domain-pill ${selectedDomain === 'all' ? 'active' : ''}`}
              onClick={() => setSelectedDomain('all')}
            >
              <Layers size={13} />
              <span>{isZh ? '全部 8 大範疇' : 'All 8 Domains'}</span>
            </button>
            {CIVIC_DOMAINS.map((d) => {
              const Icon = d.icon;
              const onCnt = getDomainLayerKeys(d).filter((k) => overlays?.[k]).length;
              const act = selectedDomain === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  className={`civic-domain-pill ${act ? 'active' : ''}`}
                  style={act ? { background: d.color, borderColor: d.color, color: '#ffffff' } : undefined}
                  onClick={() => setSelectedDomain(act ? 'all' : d.id)}
                >
                  <Icon size={13} color={act ? '#ffffff' : d.color} />
                  <span>{isZh ? d.zh : d.shortEn}</span>
                  {onCnt > 0 && (
                    <span
                      className="civic-domain-pill-cnt num"
                      style={act ? { background: 'rgba(255,255,255,0.25)', color: '#fff' } : { background: `${d.color}1c`, color: d.color }}
                    >
                      {onCnt}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* 8 Unified Domain Cards */}
        <section className="civic-domains-grid">
          {filteredDomains.length === 0 ? (
            <div className="civic-empty-state">
              <Compass size={26} color="#94a3b8" />
              <p>
                {isZh
                  ? `找不到與「${filterText}」相符的功能或圖層，請嘗試其他關鍵字。`
                  : `No tools or layers matching "${filterText}".`}
              </p>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setFilterText('');
                  setSelectedDomain('all');
                }}
              >
                {isZh ? '顯示全部功能' : 'Show All'}
              </button>
            </div>
          ) : (
            filteredDomains.map((domain) => {
              const Icon = domain.icon;
              const activeInDomain = getDomainLayerKeys(domain).filter((k) => overlays?.[k]).length;
              return (
                <article key={domain.id} className="civic-domain-card">
                  <header className="civic-domain-header">
                    <div className="civic-domain-ident">
                      <div
                        className="civic-domain-icon"
                        style={{ background: domain.bgTint, color: domain.color }}
                      >
                        <Icon size={18} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div className="civic-domain-name-row">
                          <h3 className="civic-domain-name">{isZh ? domain.zh : domain.en}</h3>
                          {activeInDomain > 0 && (
                            <span
                              className="civic-domain-active-tag num"
                              style={{ background: `${domain.color}18`, color: domain.color }}
                            >
                              {isZh ? `${activeInDomain} 層已開` : `${activeInDomain} ON`}
                            </span>
                          )}
                        </div>
                        <p className="civic-domain-desc">{isZh ? domain.descZh : domain.descEn}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="civic-domain-open-btn"
                      onClick={() => onOpenDomainOnMap(domain.id)}
                      title={isZh ? '在地圖側欄開啟此分類專區' : 'Open this domain in Map Studio'}
                    >
                      <span>{isZh ? '地圖專區' : 'Map'}</span>
                      <ArrowRight size={12} />
                    </button>
                  </header>

                  {/* Interactive Tools & Drawers */}
                  {domain.tools.length > 0 && (
                    <div className="civic-domain-section">
                      <div className="civic-sub-label">
                        {isZh ? '互動專頁與工具' : 'Interactive Tools'}
                      </div>
                      <div className="civic-tools-grid">
                        {domain.tools.map((tool) => (
                          <button
                            key={tool.id}
                            type="button"
                            className="civic-tool-tile"
                            onClick={() => onLaunchTool(tool.id)}
                          >
                            <div className="civic-tool-tile-main">
                              <span className="civic-tool-tile-title">
                                {isZh ? tool.zh : tool.en}
                              </span>
                              <span className="civic-tool-tile-sub">
                                {isZh ? tool.subZh : tool.subEn}
                              </span>
                            </div>
                            <div className="civic-tool-tile-right">
                              {tool.badge && (
                                <span
                                  className="civic-tool-badge num"
                                  style={{ background: domain.bgTint, color: domain.color }}
                                >
                                  {tool.badge}
                                </span>
                              )}
                              <ArrowUpRight size={14} className="civic-tool-arrow" />
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Grouped Map Layers (1-Tap Toggle) */}
                  {domain.groups.length > 0 && (
                    <div className="civic-domain-section">
                      <div className="civic-sub-label">
                        {isZh ? '地圖圖層（點擊即開關）' : 'Map Layers (Tap to Toggle)'}
                      </div>
                      <div className="civic-layer-groups">
                        {domain.groups.map((grp) => (
                          <div key={grp.id} className="civic-layer-group">
                            <div className="civic-layer-group-title">{isZh ? grp.zh : grp.en}</div>
                            <div className="civic-layer-chips">
                              {grp.layers.map((layer) => {
                                const isOn = !!overlays?.[layer.key];
                                return (
                                  <button
                                    key={layer.key}
                                    type="button"
                                    className={`civic-layer-chip ${isOn ? 'on' : ''}`}
                                    style={
                                      isOn
                                        ? {
                                            borderColor: domain.color,
                                            background: domain.bgTint,
                                            color: '#0f172a',
                                          }
                                        : undefined
                                    }
                                    onClick={() => toggleLayer(layer.key)}
                                  >
                                    {layer.dashed ? (
                                      <span
                                        style={{
                                          width: 14,
                                          height: 0,
                                          borderTop: `2.5px dashed ${layer.dot}`,
                                          flexShrink: 0,
                                          display: 'inline-block',
                                        }}
                                      />
                                    ) : (
                                      <span
                                        className="civic-layer-dot"
                                        style={{ background: layer.dot }}
                                      />
                                    )}
                                    <span className="civic-layer-chip-name">
                                      {isZh ? layer.zh : layer.en}
                                    </span>
                                    {layer.count && (
                                      <span className="civic-layer-chip-cnt num">{layer.count}</span>
                                    )}
                                    {isOn && <Check size={12} color={domain.color} strokeWidth={2.8} />}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>
      </div>

      {/* Floating Bottom Bar when Layers Are Selected */}
      {activeLayerCount > 0 && (
        <div className="civic-floating-bar">
          <div className="civic-floating-info">
            <Layers size={15} color="#0c5496" />
            <span>
              {isZh
                ? `已開啟 ${activeLayerCount} 個地圖圖層`
                : `${activeLayerCount} map layers active`}
            </span>
          </div>
          <div className="civic-floating-actions">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                setOverlays((prev) =>
                  Object.fromEntries(Object.keys(prev).map((k) => [k, false]))
                )
              }
            >
              {isZh ? '清空' : 'Clear'}
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={onGoToMap}>
              <MapIcon size={13} />
              <span>{isZh ? '前往地圖查看' : 'View on Map'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
