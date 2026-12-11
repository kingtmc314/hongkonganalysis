import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  ChevronDown,
  CloudSun,
  Compass,
  Fuel,
  GitCompareArrows,
  Globe,
  History,
  Map as MapIcon,
  Menu,
  Plane,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { APP_VERSION } from '../data/changelogData';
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

export default function TopBar({
  lang,
  setLang,
  activeView,
  setActiveView,
  compareCount,
  liveData,
  flightsData,
  borderData,
  weatherSuite,
  trafficData,
  cityLive,
  eventsData,
  loadingLive,
  onRefreshLive,
  territorySummary,
  onToggleSidebar,
  onQuickAction,
  overlays,
  setOverlays,
  activeDrawer,
  onLocateMe,
  onOpenWeatherDrawer,
  onOpenAlertsDrawer,
  onOpenEventsDrawer,
  onOpenTunnelsDrawer,
  onOpenSopcDrawer,
  onOpenRouteSearch,
  onOpenJourneyPlanner,
  onOpenRunningDrawer,
  onOpenAirportDrawer,
  onOpenBorderDrawer,
  onOpenAtlasDrawer,
  onOpenTransferDrawer,
  onOpenLifeMarketDrawer,
  onOpenEnvSimDrawer,
  onOpenPropertyInsightDrawer,
  onOpenChangelog,
  hasUnreadVersion,
}) {
  const isZh = lang === 'zh';
  const aqhiStyle = getAqhiBadgeStyle(territorySummary.avgAqhi);
  const [openMenu, setOpenMenu] = useState(null); // null | 'transit' | 'monitor'
  const navRef = useRef(null);

  useEffect(() => {
    const onDocDown = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('touchstart', onDocDown, { passive: true });
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('touchstart', onDocDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const liveCount =
    2 + // MTR + Bus live APIs
    (liveData?.status?.hko ? 1 : 0) +
    (liveData?.status?.epd ? 1 : 0) +
    (liveData?.status?.ha ? 1 : 0) +
    (liveData?.status?.td ? 1 : 0) +
    (flightsData ? 1 : 0) +
    (borderData ? 1 : 0);

  const totalFlights =
    (flightsData?.departures?.length || 0) + (flightsData?.arrivals?.length || 0);
  const totalBorderPax = borderData?.summary?.totalAll || 0;

  const activeWarnings = weatherSuite?.warnings?.length ? weatherSuite.warnings : (liveData?.warnings || []);
  const warningCount = activeWarnings.length;
  const incidents = trafficData?.incidents || [];
  const activeIncidents = incidents.filter((i) => i.kind !== 'cleared');
  const latestIncident =
    activeIncidents.find((i) => i.kind === 'accident' || i.kind === 'water_burst' || i.kind === 'closure') ||
    activeIncidents[0] ||
    null;
  const waterCount = cityLive?.waterSuspensions?.length || 0;
  const powerCount = cityLive?.powerOutages?.length || 0;
  const alertCount = activeIncidents.length + waterCount + powerCount;

  const todayForecast = weatherSuite?.nineDay?.[0];
  const minT = todayForecast?.forecastMintemp?.value;
  const maxT = todayForecast?.forecastMaxtemp?.value;
  const forecastRange = minT != null && maxT != null ? `${minT}–${maxT}°C` : null;

  let lowestPetrol = null;
  if (cityLive?.fuelPrices?.byBrand) {
    Object.values(cityLive.fuelPrices.byBrand).forEach((b) => {
      const p = Number(b?.fuels?.['Standard Petrol']?.price);
      if (Number.isFinite(p) && p > 0 && (lowestPetrol === null || p < lowestPetrol)) {
        lowestPetrol = p;
      }
    });
  }

  const runNavAction = (fn) => {
    setOpenMenu(null);
    if (activeView !== 'map') setActiveView('map');
    fn?.();
  };

  const toggleOverlay = (key) => {
    setOpenMenu(null);
    if (activeView !== 'map') setActiveView('map');
    setOverlays?.((p) => ({ ...p, [key]: !p[key] }));
  };

  const transitDrawerActive = ['route', 'journey', 'nearby', 'airport', 'border'].includes(activeDrawer);
  const monitorDrawerActive = ['alerts', 'weather', 'running'].includes(activeDrawer);

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <button
            id="btn-toggle-sidebar"
            className="btn btn-sm mobile-toggle-btn"
            onClick={onToggleSidebar}
            aria-label="Toggle controls"
          >
            <Menu size={16} />
          </button>
          <div className="brand-mark">HK</div>
          <div>
            <h1 className="brand-title">
              {isZh ? '香港全能地理與實時數據平台' : 'HK InfoMap Pro'}
            </h1>
            <div className="brand-subtitle">
              {isZh
                ? '18區54分區 · 交通實時 · 突發停水電 · 車程車資'
                : '18D/54Sub · Live Transit · Alerts · Journey Planner'}
            </div>
          </div>
        </div>

        <nav className="nav-tabs" ref={navRef} aria-label="Main Navigation">
          <button
            id="tab-map"
            type="button"
            className={`nav-tab ${activeView === 'map' && !transitDrawerActive && !monitorDrawerActive ? 'active' : ''}`}
            onClick={() => {
              setOpenMenu(null);
              setActiveView('map');
            }}
          >
            <MapIcon size={14} />
            <span>{isZh ? '互動地圖' : 'Map'}</span>
          </button>

          {/* Transit Dropdown */}
          <div className="nav-dropdown-wrap">
            <button
              id="tab-transit-menu"
              type="button"
              className={`nav-tab ${openMenu === 'transit' || transitDrawerActive ? 'active' : ''}`}
              onClick={() => setOpenMenu((m) => (m === 'transit' ? null : 'transit'))}
              aria-expanded={openMenu === 'transit'}
            >
              <Compass size={14} />
              <span>{isZh ? '交通出行' : 'Transit'}</span>
              <ChevronDown size={12} />
            </button>
            {openMenu === 'transit' && (
              <div className="nav-dropdown-menu" role="menu">
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'route' ? 'active' : ''}`}
                  onClick={() => runNavAction(onOpenRouteSearch)}
                >
                  <span>🔍 {isZh ? '搜尋全港路線 (2,296+)' : 'Search All Routes'}</span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'journey' ? 'active' : ''}`}
                  onClick={() => runNavAction(onOpenJourneyPlanner)}
                >
                  <span>🧭 {isZh ? '車程 / 步行 / 車資計算' : 'Journey, Walk & Fare'}</span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'nearby' ? 'active' : ''}`}
                  onClick={() => runNavAction(onLocateMe)}
                >
                  <span>📍 {isZh ? '我的實時位置與附近' : 'My Live Location'}</span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${overlays?.live_vehicles ? 'active' : ''}`}
                  onClick={() => toggleOverlay('live_vehicles')}
                >
                  <span>📡 {isZh ? '實時車輛位置 (跟交通圖層)' : 'Live Vehicles (By Layer)'}</span>
                  <span className={`nav-dropdown-badge ${overlays?.live_vehicles ? 'on' : ''}`}>
                    {overlays?.live_vehicles ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'airport' ? 'active' : ''}`}
                  onClick={() => runNavAction(onOpenAirportDrawer)}
                >
                  <span>✈️ {isZh ? '香港國際機場航班' : 'HKIA Flights'}</span>
                  {totalFlights > 0 && <span className="nav-dropdown-badge num">{totalFlights}</span>}
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'border' ? 'active' : ''}`}
                  onClick={() => runNavAction(onOpenBorderDrawer)}
                >
                  <span>🛂 {isZh ? '12 口岸實時人流' : '12 Border Ports'}</span>
                  {totalBorderPax > 0 && (
                    <span className="nav-dropdown-badge num">{formatBorderPax(totalBorderPax, isZh)}</span>
                  )}
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'tunnels' ? 'active' : ''}`}
                  onClick={() => runNavAction(onOpenTunnelsDrawer)}
                >
                  <span>🌉 {isZh ? '隧道、大橋及公路幹線 (66段 · 收費/車流)' : 'Tunnels, Bridges & Highways (66 · Flow)'}</span>
                  <span className="nav-dropdown-badge on">LIVE</span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${overlays?.trunk_routes ? 'active' : ''}`}
                  onClick={() => toggleOverlay('trunk_routes')}
                >
                  <span>🛣️ {isZh ? '1–10 號公路幹線' : 'Trunk Routes 1–10'}</span>
                  <span className={`nav-dropdown-badge ${overlays?.trunk_routes ? 'on' : ''}`}>
                    {overlays?.trunk_routes ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* City Monitor Dropdown */}
          <div className="nav-dropdown-wrap">
            <button
              id="tab-monitor-menu"
              type="button"
              className={`nav-tab ${openMenu === 'monitor' || monitorDrawerActive ? 'active' : ''}`}
              onClick={() => setOpenMenu((m) => (m === 'monitor' ? null : 'monitor'))}
              aria-expanded={openMenu === 'monitor'}
            >
              <CloudSun size={14} />
              <span>{isZh ? '城市監察' : 'City Live'}</span>
              {alertCount > 0 && (
                <span className="nav-tab-badge-alert num">{alertCount}</span>
              )}
              <ChevronDown size={12} />
            </button>
            {openMenu === 'monitor' && (
              <div className="nav-dropdown-menu" role="menu">
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'alerts' ? 'active' : ''}`}
                  onClick={() => runNavAction(onOpenAlertsDrawer)}
                >
                  <span>🚨 {isZh ? '交通意外 / 維修 / 停水電' : 'Accidents, Water & Power'}</span>
                  <span className={`nav-dropdown-badge num ${alertCount > 0 ? 'alert' : ''}`}>
                    {alertCount}
                  </span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'weather' ? 'active' : ''}`}
                  onClick={() => runNavAction(onOpenWeatherDrawer)}
                >
                  <span>🌦️ {isZh ? '9 天天氣預報 / 潮汐 / 鏡頭' : '9-Day Forecast & Cams'}</span>
                  {warningCount > 0 && <span className="nav-dropdown-badge alert">⚠️ {warningCount}</span>}
                </button>
                {onOpenLifeMarketDrawer && (
                  <button
                    type="button"
                    className={`nav-dropdown-item ${activeDrawer === 'lifemarket' ? 'active' : ''}`}
                    onClick={() => runNavAction(() => onOpenLifeMarketDrawer('markets'))}
                  >
                    <span>📈 {isZh ? '港美中股市 · CPI物價 · 餐廳排隊 · 新舊曆' : 'HK/US/CN Stocks · CPI · Dining · Lunar'}</span>
                    <span className="nav-dropdown-badge on">NEW</span>
                  </button>
                )}
                {onOpenEnvSimDrawer && (
                  <button
                    type="button"
                    className={`nav-dropdown-item ${activeDrawer === 'envsim' ? 'active' : ''}`}
                    onClick={() => runNavAction(onOpenEnvSimDrawer)}
                  >
                    <span>🧭 {isZh ? 'EMSD太陽能 · 實時風場/天氣圖 · 風水' : 'EMSD Solar · Live Wind/Radar · Feng Shui'}</span>
                    <span className="nav-dropdown-badge on">NEW</span>
                  </button>
                )}
                {onOpenPropertyInsightDrawer && (
                  <button
                    type="button"
                    className={`nav-dropdown-item ${activeDrawer === 'property' ? 'active' : ''}`}
                    onClick={() => runNavAction(() => onOpenPropertyInsightDrawer('sunlight'))}
                  >
                    <span>🏢 {isZh ? '睇樓逐層日照 · 落訂前查核 · 居屋價' : 'Unit Sunlight · Address Check · HOS'}</span>
                    <span className="nav-dropdown-badge on">NEW</span>
                  </button>
                )}
                {onOpenSopcDrawer && (
                  <button
                    type="button"
                    className={`nav-dropdown-item ${activeDrawer === 'sopc' ? 'active' : ''}`}
                    onClick={() => runNavAction(() => onOpenSopcDrawer('private_price', 'all'))}
                  >
                    <span>💰 {isZh ? '私院 vs 公立手術價錢與排期 (13私院)' : 'Private vs Public Surgery Fees (13)'}</span>
                    <span className="nav-dropdown-badge on">NEW</span>
                  </button>
                )}
                <button
                  type="button"
                  className={`nav-dropdown-item ${overlays?.petrol_stations || overlays?.ev_chargers ? 'active' : ''}`}
                  onClick={() => runNavAction(() => onQuickAction?.('energy'))}
                >
                  <span>⛽ {isZh ? '油站牌價 & EV 充電站' : 'Fuel Prices & EV'}</span>
                  <span className={`nav-dropdown-badge ${overlays?.petrol_stations ? 'on' : ''}`}>
                    {overlays?.petrol_stations ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${overlays?.hospitals ? 'active' : ''}`}
                  onClick={() => runNavAction(() => onQuickAction?.('hospitals'))}
                >
                  <span>🏥 {isZh ? '公/私院急症室 & 夜診' : 'Hospitals & A&E'}</span>
                  <span className={`nav-dropdown-badge ${overlays?.hospitals ? 'on' : ''}`}>
                    {overlays?.hospitals ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${overlays?.carparks ? 'active' : ''}`}
                  onClick={() => runNavAction(() => onQuickAction?.('carparks'))}
                >
                  <span>🅿️ {isZh ? '全港實時停車場空位' : 'Live Parking Spaces'}</span>
                  <span className={`nav-dropdown-badge ${overlays?.carparks ? 'on' : ''}`}>
                    {overlays?.carparks ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'running' ? 'active' : ''}`}
                  onClick={() => runNavAction(onOpenRunningDrawer)}
                >
                  <span>🏃 {isZh ? '全港跑步徑 / 行山徑' : 'Running & Hiking Trails'}</span>
                </button>
                <button
                  type="button"
                  className={`nav-dropdown-item ${activeDrawer === 'events' ? 'active' : ''}`}
                  onClick={() => runNavAction(onOpenEventsDrawer)}
                >
                  <span>🎪 {isZh ? '全港大型活動（演唱會/跑賽/越野）' : 'HK Major Events (Concerts/Races)'}</span>
                  {eventsData?.total > 0 && (
                    <span className="nav-dropdown-badge on">{eventsData.total}</span>
                  )}
                </button>
                {onOpenAtlasDrawer && (
                  <button
                    type="button"
                    className={`nav-dropdown-item ${activeDrawer === 'atlas' ? 'active' : ''}`}
                    onClick={() => runNavAction(onOpenAtlasDrawer)}
                  >
                    <span>🏛️ {isZh ? '香港簡介・地質・古蹟與歷史 (40)' : 'HK Overview, Geology & Heritage (40)'}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <button
            id="tab-compare"
            type="button"
            className={`nav-tab ${activeView === 'compare' ? 'active' : ''}`}
            onClick={() => {
              setOpenMenu(null);
              setActiveView('compare');
            }}
          >
            <GitCompareArrows size={14} />
            <span>{isZh ? '多區對比' : 'Compare'}</span>
            {compareCount > 0 && <span className="tab-badge">{compareCount}</span>}
          </button>

          <button
            id="tab-finder"
            type="button"
            className={`nav-tab ${activeView === 'finder' ? 'active' : ''}`}
            onClick={() => {
              setOpenMenu(null);
              setActiveView('finder');
            }}
          >
            <Sparkles size={14} />
            <span>{isZh ? '智能選區' : 'Finder'}</span>
          </button>

          <button
            id="tab-analytics"
            type="button"
            className={`nav-tab ${activeView === 'analytics' ? 'active' : ''}`}
            onClick={() => {
              setOpenMenu(null);
              setActiveView('analytics');
            }}
          >
            <BarChart3 size={14} />
            <span>{isZh ? '排名數據' : 'Rankings'}</span>
          </button>
        </nav>

        <div className="topbar-actions">
          <div
            className="live-indicator"
            title={
              liveData?.status?.fetchedAt
                ? `Updated: ${new Date(liveData.status.fetchedAt).toLocaleTimeString()} (HKO / EPD / HA / TD / MTR / Bus / HKIA / ImmD)`
                : 'Connecting...'
            }
          >
            <span className="live-dot" />
            <span className="num">
              {loadingLive ? (isZh ? '同步' : 'Sync') : `${liveCount}/8`}
            </span>
          </div>

          {onOpenChangelog && (
            <button
              id="btn-version-history"
              type="button"
              className="btn btn-sm ver-badge-btn"
              onClick={() => onOpenChangelog('changelog')}
              title={isZh ? `查看版本歷程 (${APP_VERSION}) 及使用說明書` : `Changelog (${APP_VERSION}) & User Guide`}
            >
              <History size={13} />
              <span className="num">{APP_VERSION}</span>
              {hasUnreadVersion && <span className="ver-unread-dot" />}
            </button>
          )}

          <button
            id="btn-refresh-live"
            type="button"
            className="btn btn-sm"
            onClick={onRefreshLive}
            disabled={loadingLive}
            title={isZh ? '重新載入官方實時數據' : 'Refresh HK Gov Live Data'}
            style={{ padding: '4px 7px' }}
          >
            <RefreshCw size={13} className={loadingLive ? 'spin' : ''} />
          </button>

          <button
            id="btn-lang-toggle"
            type="button"
            className="btn btn-sm"
            onClick={() => setLang(isZh ? 'en' : 'zh')}
          >
            <Globe size={13} />
            <span>{isZh ? 'EN' : '繁中'}</span>
          </button>
        </div>
      </header>

      {/* Unified Compact KPI Strip — Non-Clipping Live Chips */}
      <div className="kpi-ribbon" aria-label="Hong Kong Live Indicators">
        <button
          type="button"
          className="kpi-chip"
          onClick={() => runNavAction(onOpenWeatherDrawer)}
          title={isZh ? '打開香港天文台 9 天天氣預報、警告與鏡頭' : 'Open HKO 9-Day Forecast & Webcams'}
        >
          <CloudSun size={12} color="#0284c7" />
          <span className="kpi-label">{isZh ? '氣溫' : 'Temp'}</span>
          <span className="kpi-value num">
            {territorySummary.avgTemp != null ? `${territorySummary.avgTemp}°C` : '—'}
          </span>
          {forecastRange && (
            <span className="kpi-sub num">{forecastRange}</span>
          )}
        </button>

        <button
          type="button"
          className="kpi-chip kpi-desktop-only"
          onClick={() => runNavAction(() => onQuickAction?.('aqhi'))}
          title={isZh ? '點擊顯示環保署空氣質素站' : 'Toggle EPD AQHI Stations'}
        >
          <span className="kpi-label">AQHI</span>
          <span
            className="kpi-value num"
            style={{
              background: aqhiStyle.bg,
              color: aqhiStyle.color,
              padding: '0 6px',
              borderRadius: 4,
              fontSize: 11,
            }}
          >
            {territorySummary.avgAqhi != null
              ? `${territorySummary.avgAqhi}·${isZh ? aqhiStyle.label_zh : aqhiStyle.label_en}`
              : '—'}
          </span>
        </button>

        {onOpenTransferDrawer && (
          <button
            type="button"
            className="kpi-chip"
            onClick={() => runNavAction(onOpenTransferDrawer)}
            title={isZh ? '打開全港 21 大轉乘樞紐實時發車看板（港鐵＋輕鐵聯運）' : 'Open 21 HK Transfer Hubs Live Departure Board'}
            style={
              activeDrawer === 'transfer'
                ? { borderColor: '#0b5cab', background: '#eff6ff', boxShadow: '0 0 0 1px #0b5cab' }
                : undefined
            }
          >
            <span className="kpi-label">{isZh ? '轉乘看板' : 'Transfer'}</span>
            <span className="kpi-value num" style={{ color: '#0b5cab' }}>
              {isZh ? '21樞紐' : '21 Hubs'}
            </span>
          </button>
        )}

        <button
          type="button"
          className="kpi-chip"
          onClick={() => runNavAction(() => onOpenAlertsDrawer?.('news'))}
          title={isZh ? '查看香港即時新聞及地圖發生位置 (RTHK / 政府新聞)' : 'View Live HK News & Map Locations'}
          style={activeDrawer === 'alerts' ? { borderColor: '#4f46e5', background: '#eef2ff' } : undefined}
        >
          <span className="kpi-label">{isZh ? '即時新聞' : 'News'}</span>
          <span className="kpi-value num" style={{ color: '#4f46e5' }}>
            {cityLive?.liveNews?.length || 'LIVE'}
          </span>
        </button>

        <button
          type="button"
          className="kpi-chip kpi-desktop-only"
          onClick={() => runNavAction(() => onQuickAction?.('hospitals'))}
          title={isZh ? '顯示公立及私家醫院急症室輪候' : 'Show Public & Private Hospitals'}
        >
          <span className="kpi-label">{isZh ? '急症' : 'A&E'}</span>
          <span className="kpi-value num" style={{ color: '#b91c1c' }}>
            {territorySummary.avgAedWaitHrs != null ? `${territorySummary.avgAedWaitHrs}h` : '—'}
          </span>
        </button>

        {onOpenSopcDrawer && (
          <button
            type="button"
            className="kpi-chip kpi-desktop-only"
            onClick={() => runNavAction(onOpenSopcDrawer)}
            title={isZh ? '查看全港醫院 8 大專科門診輪候時間及 7 大聯網對比' : 'View HA 8-Specialty Outpatient Waiting Times'}
            style={activeDrawer === 'sopc' ? { borderColor: '#0f766e', background: '#f0fdfa' } : undefined}
          >
            <span className="kpi-label">{isZh ? '專科輪候' : 'SOPC'}</span>
            <span className="kpi-value num" style={{ color: '#0f766e' }}>
              {isZh ? '8科' : '8'}
            </span>
          </button>
        )}

        <button
          type="button"
          className="kpi-chip"
          onClick={() => runNavAction(() => onOpenAlertsDrawer?.('incidents'))}
          title={isZh ? '查看全港意外、道路維修、停水、停電通知' : 'View Live Traffic, Water & Power Alerts'}
        >
          <AlertTriangle size={12} color={alertCount > 0 ? '#dc2626' : '#0f766e'} />
          <span className="kpi-label">{isZh ? '突發' : 'Alerts'}</span>
          <span className="kpi-value num" style={{ color: alertCount > 0 ? '#dc2626' : '#0f766e' }}>
            {alertCount}
          </span>
        </button>

        <button
          type="button"
          className="kpi-chip kpi-desktop-only"
          onClick={() => runNavAction(onOpenEventsDrawer)}
          title={isZh ? '查看全港大型活動：演唱會、跑步比賽、越野賽及體育盛事' : 'View HK Major Events: Concerts, Running, Trail & Sports'}
          style={activeDrawer === 'events' ? { borderColor: '#db2777', background: '#fdf2f8' } : undefined}
        >
          <span className="kpi-label">{isZh ? '盛事活動' : 'Events'}</span>
          <span className="kpi-value num" style={{ color: '#db2777' }}>
            {eventsData?.total ?? '—'}
          </span>
        </button>

        {onOpenLifeMarketDrawer && (
          <button
            type="button"
            className="kpi-chip kpi-desktop-only"
            onClick={() => runNavAction(() => onOpenLifeMarketDrawer('markets'))}
            title={isZh ? '打開港美中股市分析、CPI與18區物價、餐廳排隊及新舊曆' : 'Open HK/US/CN Stocks, CPI, Dining Queue & Lunar Calendar'}
            style={activeDrawer === 'lifemarket' ? { borderColor: '#0f766e', background: '#f0fdfa' } : undefined}
          >
            <span className="kpi-label">{isZh ? '股市/物價' : 'Markets'}</span>
            <span className="kpi-value num" style={{ color: '#0f766e' }}>
              LIVE
            </span>
          </button>
        )}

        <button
          type="button"
          className="kpi-chip"
          onClick={() => runNavAction(onOpenTunnelsDrawer)}
          title={isZh ? '查看全港 66 段隧道、大橋及公路幹線實時路況與收費' : 'View 66 HK Tunnels, Bridges & Highways Live Flow'}
          style={activeDrawer === 'tunnels' ? { borderColor: '#0b5cab', background: '#eff6ff' } : undefined}
        >
          <span className="kpi-label">{isZh ? '路況/隧道' : 'Traffic'}</span>
          <span className="kpi-value num" style={{ color: '#0b5cab' }}>66</span>
        </button>

        <button
          type="button"
          className="kpi-chip kpi-desktop-only"
          onClick={() => runNavAction(() => (onOpenAirportDrawer ? onOpenAirportDrawer() : onQuickAction?.('airport')))}
          title={isZh ? '打開香港國際機場實時航班及巴士樞紐' : 'Open HKIA Live Flights'}
        >
          <Plane size={12} color="#0369a1" />
          <span className="kpi-label">{isZh ? '航班' : 'Flights'}</span>
          <span className="kpi-value num" style={{ color: '#0369a1' }}>
            {totalFlights || '—'}
          </span>
        </button>

        <button
          type="button"
          className="kpi-chip kpi-desktop-only"
          onClick={() => runNavAction(() => (onOpenBorderDrawer ? onOpenBorderDrawer() : onQuickAction?.('border')))}
          title={isZh ? '打開 12 口岸實時出入境人流' : 'Open 12 Border Ports Live Flow'}
        >
          <ShieldCheck size={12} color="#0f766e" />
          <span className="kpi-label">{isZh ? '口岸' : 'Border'}</span>
          <span className="kpi-value num" style={{ color: '#0f766e' }}>
            {formatBorderPax(totalBorderPax, isZh)}
          </span>
        </button>

        <button
          type="button"
          className="kpi-chip kpi-desktop-only"
          onClick={() => runNavAction(() => onQuickAction?.('carparks'))}
          title={isZh ? '顯示全港實時停車場空位' : 'Show Live Carpark Vacancies'}
        >
          <span className="kpi-label">{isZh ? '車位' : 'Park'}</span>
          <span className="kpi-value num">
            {territorySummary.totalParking != null ? territorySummary.totalParking.toLocaleString() : '—'}
          </span>
        </button>

        <button
          type="button"
          className="kpi-chip kpi-desktop-only"
          onClick={() => runNavAction(() => onQuickAction?.('energy'))}
          title={isZh ? '顯示全港油站、消委會牌價及 EV 充電站' : 'Show Petrol & EV Stations'}
        >
          <Fuel size={12} color="#ea580c" />
          <span className="kpi-label">{isZh ? '油價' : 'Fuel'}</span>
          <span className="kpi-value num" style={{ color: '#ea580c' }}>
            {lowestPetrol ? `$${lowestPetrol.toFixed(2)}` : '211站'}
          </span>
        </button>

        <button
          type="button"
          className={`kpi-chip ${activeWarnings.length > 0 || weatherSuite?.heatStress ? 'kpi-chip-warn' : ''}`}
          onClick={() => runNavAction(onOpenWeatherDrawer)}
          title={isZh ? '查看所有當前天文台天氣警告及勞工處工作暑熱警告' : 'View Active HKO Weather & Heat Stress Warnings'}
        >
          <AlertTriangle
            size={12}
            color={weatherSuite?.heatStress || activeWarnings.length > 0 ? '#dc2626' : '#0284c7'}
          />
          <span className="kpi-label">{isZh ? '警告/暑熱' : 'Warn/Heat'}</span>
          <span
            className="kpi-value"
            style={{
              color: weatherSuite?.heatStress || activeWarnings.length > 0 ? '#dc2626' : '#0f766e',
              fontWeight: 800,
            }}
          >
            {weatherSuite?.heatStress
              ? (isZh ? weatherSuite.heatStress.labelZh.replace('工作', '') : weatherSuite.heatStress.level)
              : activeWarnings.length > 0
              ? activeWarnings.map((w) => w.name).slice(0, 2).join(' · ')
              : (isZh ? '無生效' : 'None')}
          </span>
        </button>

        {latestIncident && (
          <button
            type="button"
            className="kpi-chip kpi-chip-incident"
            onClick={() => runNavAction(onOpenAlertsDrawer)}
            title={latestIncident.desc || latestIncident.zh}
          >
            <span style={{ color: '#dc2626', fontWeight: 700 }}>
              🚨 {latestIncident.matchedLocation ? `${latestIncident.matchedLocation} · ` : ''}
              {latestIncident.zh || latestIncident.en}
            </span>
          </button>
        )}
      </div>

      {/* Prominent High-Visibility Active Weather Warnings & Heat Stress Banner */}
      {(activeWarnings.length > 0 || weatherSuite?.heatStress || (weatherSuite?.specialTips?.length > 0)) && (
        <div
          role="button"
          tabIndex={0}
          onClick={() => runNavAction(onOpenWeatherDrawer)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              runNavAction(onOpenWeatherDrawer);
            }
          }}
          className="weather-alert-banner"
          style={{
            background:
              weatherSuite?.heatStress?.level === 'BLACK'
                ? 'linear-gradient(90deg, #0f172a 0%, #334155 100%)'
                : weatherSuite?.heatStress?.level === 'RED' ||
                  activeWarnings.some((w) => /紅|黑|八號|九號|十號|red|black|signal 8|9|10/i.test(`${w.name || ''} ${w.type || ''}`))
                ? 'linear-gradient(90deg, #991b1b 0%, #dc2626 100%)'
                : 'linear-gradient(90deg, #b45309 0%, #d97706 100%)',
          }}
        >
          <span className="weather-alert-pulse">⚠️</span>
          <div className="weather-alert-items">
            {weatherSuite?.heatStress && (
              <span
                className="weather-alert-pill"
                style={{
                  background: weatherSuite.heatStress.bg,
                  color: weatherSuite.heatStress.color,
                  borderColor: weatherSuite.heatStress.border,
                }}
              >
                🥵 {isZh ? weatherSuite.heatStress.labelZh : weatherSuite.heatStress.labelEn}
              </span>
            )}
            {activeWarnings.map((w, idx) => (
              <span key={`${w.code || w.name}-${idx}`} className="weather-alert-pill">
                🌩️ {w.name}{w.type ? `（${w.type}）` : ''}
              </span>
            ))}
            {!activeWarnings.length && !weatherSuite?.heatStress && weatherSuite?.specialTips?.[0] && (
              <span className="weather-alert-tip">
                📢 {isZh ? '特別天氣提示：' : 'Special Weather Tip: '}
                {weatherSuite.specialTips[0].desc}
              </span>
            )}
          </div>
          <span className="weather-alert-cta">{isZh ? '詳情 ›' : 'Details ›'}</span>
        </div>
      )}
    </>
  );
}
