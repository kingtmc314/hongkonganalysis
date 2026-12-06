import {
  AlertTriangle,
  BarChart3,
  BookOpen,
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
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { APP_VERSION } from '../data/changelogData';
import { getAqhiBadgeStyle } from '../utils/metrics';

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
  loadingLive,
  onRefreshLive,
  territorySummary,
  onToggleSidebar,
  onQuickAction,
  onOpenWeatherDrawer,
  onOpenAlertsDrawer,
  onOpenRouteSearch,
  onOpenJourneyPlanner,
  onOpenChangelog,
  hasUnreadVersion,
}) {
  const isZh = lang === 'zh';
  const aqhiStyle = getAqhiBadgeStyle(territorySummary.avgAqhi);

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
  const latestIncident = incidents.find((i) => i.kind === 'accident' || i.kind === 'closure') || incidents[0] || null;
  const roadworksCount = trafficData?.roadworks?.length || 0;
  const waterCount = cityLive?.waterSuspensions?.length || 0;
  const powerCount = cityLive?.powerOutages?.length || 0;
  const alertCount = incidents.length + waterCount + powerCount;
  const topTunnel = (trafficData?.journeyTimes || [])[0] || null;

  let lowestPetrol = null;
  if (cityLive?.fuelPrices?.byBrand) {
    Object.values(cityLive.fuelPrices.byBrand).forEach((b) => {
      const p = Number(b?.fuels?.['Standard Petrol']?.price);
      if (Number.isFinite(p) && p > 0 && (lowestPetrol === null || p < lowestPetrol)) {
        lowestPetrol = p;
      }
    });
  }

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
                ? '地政地圖 · 港鐵/巴士/航班/口岸實時 · 3區/18區/54分區互聯'
                : 'LandsD GIS · Live Rail/Bus/Flights/Border · 3R/18D/54Sub'}
            </div>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="Main Views">
          <button
            id="tab-map"
            className={`nav-tab ${activeView === 'map' ? 'active' : ''}`}
            onClick={() => setActiveView('map')}
          >
            <MapIcon size={15} />
            <span>{isZh ? '互動地圖' : 'Map'}</span>
          </button>
          <button
            id="tab-compare"
            className={`nav-tab ${activeView === 'compare' ? 'active' : ''}`}
            onClick={() => setActiveView('compare')}
          >
            <GitCompareArrows size={15} />
            <span>{isZh ? '多區對比' : 'Compare'}</span>
            {compareCount > 0 && <span className="tab-badge">{compareCount}</span>}
          </button>
          <button
            id="tab-finder"
            className={`nav-tab ${activeView === 'finder' ? 'active' : ''}`}
            onClick={() => setActiveView('finder')}
          >
            <Sparkles size={15} />
            <span>{isZh ? '智能選區' : 'Smart Finder'}</span>
          </button>
          <button
            id="tab-analytics"
            className={`nav-tab ${activeView === 'analytics' ? 'active' : ''}`}
            onClick={() => setActiveView('analytics')}
          >
            <BarChart3 size={15} />
            <span>{isZh ? '排名與實時' : 'Analytics'}</span>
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
            <span>
              {loadingLive
                ? isZh
                  ? '同步中…'
                  : 'Syncing…'
                : isZh
                ? `實時 ${liveCount}/8 源`
                : `Live ${liveCount}/8 APIs`}
            </span>
          </div>

          {onOpenChangelog && (
            <button
              id="btn-version-history"
              type="button"
              className="btn btn-sm ver-badge-btn"
              onClick={() => onOpenChangelog('changelog')}
              title={isZh ? `查看版本歷程 (${APP_VERSION}) 及使用說明書` : `View Changelog (${APP_VERSION}) & User Guide`}
            >
              <History size={13} />
              <span className="num">{APP_VERSION}</span>
              {hasUnreadVersion && <span className="ver-unread-dot" />}
            </button>
          )}

          {onOpenChangelog && (
            <button
              id="btn-user-guide"
              type="button"
              className="btn btn-sm"
              onClick={() => onOpenChangelog('guide')}
              title={isZh ? '點用？打開網站使用說明書' : 'Open User Manual'}
            >
              <BookOpen size={13} color="#0284c7" />
              <span>{isZh ? '說明書' : 'Guide'}</span>
            </button>
          )}

          <button
            id="btn-refresh-live"
            className="btn btn-sm"
            onClick={onRefreshLive}
            disabled={loadingLive}
            title={isZh ? '重新載入官方實時數據' : 'Refresh HK Gov Live Data'}
          >
            <RefreshCw size={14} className={loadingLive ? 'spin' : ''} />
            <span>{isZh ? '更新' : 'Refresh'}</span>
          </button>

          <button
            id="btn-lang-toggle"
            className="btn btn-sm"
            onClick={() => setLang(isZh ? 'en' : 'zh')}
          >
            <Globe size={14} />
            <span>{isZh ? 'EN' : '繁中'}</span>
          </button>
        </div>
      </header>

      {/* Interactive Live Command Ribbon — 1-Click Jump to Any Live Module */}
      <div className="kpi-ribbon" aria-label="Hong Kong Live Indicators">
        <button
          type="button"
          className="kpi-item kpi-btn"
          onClick={() => onQuickAction?.('population')}
          title={isZh ? '點擊切換人口熱力圖' : 'Switch to Population Map'}
        >
          <span className="kpi-label">{isZh ? '全港人口' : 'HK Pop.'}</span>
          <span className="kpi-value num">
            {(territorySummary.totalPop / 1_000_000).toFixed(2)}M
          </span>
        </button>
        <div className="kpi-divider" />

        <button
          type="button"
          className="kpi-item kpi-btn"
          onClick={() => onQuickAction?.('weather')}
          title={isZh ? '點擊顯示天文台實時氣溫站' : 'Toggle HKO Live Weather'}
        >
          <span className="kpi-label">{isZh ? '天文台氣溫' : 'Live Temp'}</span>
          <span className="kpi-value num">
            {territorySummary.avgTemp != null ? `${territorySummary.avgTemp}°C` : '—'}
          </span>
          {liveData?.humidity != null && (
            <span className="kpi-label num">({liveData.humidity}%)</span>
          )}
        </button>
        <div className="kpi-divider" />

        <button
          type="button"
          className="kpi-item kpi-btn"
          onClick={() => onQuickAction?.('aqhi')}
          title={isZh ? '點擊顯示環保署空氣質素站' : 'Toggle EPD AQHI'}
        >
          <span className="kpi-label">{isZh ? '空氣 AQHI' : 'Avg AQHI'}</span>
          <span
            className="kpi-value num"
            style={{
              background: aqhiStyle.bg,
              color: aqhiStyle.color,
              padding: '1px 7px',
              borderRadius: '4px',
              fontSize: '11.5px',
            }}
          >
            {territorySummary.avgAqhi != null
              ? `${territorySummary.avgAqhi} · ${isZh ? aqhiStyle.label_zh : aqhiStyle.label_en}`
              : '—'}
          </span>
        </button>
        <div className="kpi-divider" />

        <button
          type="button"
          className="kpi-item kpi-btn"
          onClick={() => onQuickAction?.('hospitals')}
          title={isZh ? '點擊顯示公立及私家醫院' : 'Show Public & Private Hospitals'}
        >
          <span className="kpi-label">{isZh ? '急症輪候' : 'Avg A&E'}</span>
          <span className="kpi-value num" style={{ color: '#b91c1c' }}>
            {territorySummary.avgAedWaitHrs != null
              ? `${territorySummary.avgAedWaitHrs}h`
              : '—'}
          </span>
        </button>
        <div className="kpi-divider" />

        <button
          type="button"
          className="kpi-item kpi-btn"
          onClick={() => onQuickAction?.('airport')}
          title={isZh ? '點擊打開香港國際機場實時航班及巴士樞紐' : 'Open HKIA Live Flights & Buses'}
        >
          <Plane size={12} color="#0369a1" />
          <span className="kpi-label">{isZh ? '今日航班' : 'Flights'}</span>
          <span className="kpi-value num" style={{ color: '#0369a1' }}>
            {totalFlights ? `${totalFlights}` : '—'}
          </span>
        </button>
        <div className="kpi-divider" />

        <button
          type="button"
          className="kpi-item kpi-btn"
          onClick={() => onQuickAction?.('border')}
          title={isZh ? '點擊打開全港出入境口岸實時輪候與人流' : 'Open Border Control Points Live Flow'}
        >
          <ShieldCheck size={12} color="#0f766e" />
          <span className="kpi-label">{isZh ? '口岸人流' : 'Border Pax'}</span>
          <span className="kpi-value num" style={{ color: '#0f766e' }}>
            {totalBorderPax ? `${(totalBorderPax / 10000).toFixed(1)}${isZh ? '萬' : '0k'}` : '—'}
          </span>
        </button>
        <div className="kpi-divider" />

        <button
          type="button"
          className="kpi-item kpi-btn"
          onClick={() => onQuickAction?.('carparks')}
          title={isZh ? '點擊顯示全港實時停車場空位' : 'Show Live Carparks'}
        >
          <span className="kpi-label">{isZh ? '實時車位' : 'Live Park'}</span>
          <span className="kpi-value num">
            {territorySummary.totalParking != null
              ? territorySummary.totalParking.toLocaleString()
              : '—'}
          </span>
        </button>
        <div className="kpi-divider" />

        <button
          type="button"
          className="kpi-item kpi-btn"
          onClick={() => onOpenWeatherDrawer?.()}
          title={isZh ? '打開香港天文台 9 天天氣預報、警告與鏡頭' : 'Open HKO 9-Day Weather Forecast & Cams'}
        >
          <CloudSun size={12} color="#0284c7" />
          <span className="kpi-label">{isZh ? '9天預報' : '9-Day'}</span>
          <span className="kpi-value num" style={{ color: warningCount > 0 ? '#b45309' : '#0284c7' }}>
            {warningCount > 0 ? `⚠️ ${warningCount}` : (isZh ? '查看' : 'View')}
          </span>
        </button>
        <div className="kpi-divider" />

        <button
          type="button"
          className="kpi-item kpi-btn"
          onClick={() => onOpenAlertsDrawer?.()}
          title={isZh ? '打開交通意外、道路維修、停水、停電即時監察' : 'Open Live Traffic, Water & Power Alerts'}
        >
          <AlertTriangle size={12} color={alertCount > 0 ? '#dc2626' : '#64748b'} />
          <span className="kpi-label">{isZh ? '意外/停水電' : 'Alerts'}</span>
          <span className="kpi-value num" style={{ color: alertCount > 0 ? '#dc2626' : '#0f766e' }}>
            {alertCount}
          </span>
        </button>
        <div className="kpi-divider" />

        <button
          type="button"
          className="kpi-item kpi-btn"
          onClick={() => onQuickAction?.('energy')}
          title={isZh ? '顯示全港油站、消委會牌價及 EV 充電站' : 'Show Petrol Stations & EV Chargers'}
        >
          <Fuel size={12} color="#ea580c" />
          <span className="kpi-label">{isZh ? '無鉛油價' : 'Petrol'}</span>
          <span className="kpi-value num" style={{ color: '#ea580c' }}>
            {lowestPetrol ? `$${lowestPetrol.toFixed(2)}/L` : '211站'}
          </span>
        </button>
        <div className="kpi-divider" />

        <button
          type="button"
          className="kpi-item kpi-btn"
          onClick={() => onQuickAction?.('finder')}
          title={isZh ? '點擊打開買樓/租樓預算與校網選區器' : 'Open Smart Property & School Net Finder'}
        >
          <span className="kpi-label">{isZh ? '呎價 / 選區' : 'Price / Finder'}</span>
          <span className="kpi-value num">
            HK${territorySummary.avgPriceSqft.toLocaleString()} ({territorySummary.avgYield}%)
          </span>
        </button>

        {activeWarnings.length > 0 && (
          <>
            <div className="kpi-divider" />
            <button
              type="button"
              className="kpi-item kpi-btn"
              onClick={() => onOpenWeatherDrawer?.()}
            >
              <span className="warn-chip">
                <AlertTriangle size={12} />
                {activeWarnings.map((w) => w.name).join(' · ')}
              </span>
            </button>
          </>
        )}
      </div>

      {/* Live City & Traffic Ticker Strip */}
      <div className="city-ticker" aria-label="Live City Alerts & Transit Ticker">
        <button
          type="button"
          className="city-ticker-item ticker-action"
          onClick={() => onOpenRouteSearch?.()}
        >
          <Search size={11} />
          <span>{isZh ? '全港搜尋路線 (2,296)' : 'Search Routes'}</span>
        </button>

        <button
          type="button"
          className="city-ticker-item ticker-action"
          onClick={() => onOpenJourneyPlanner?.()}
        >
          <Compass size={11} />
          <span>{isZh ? '車程/步行/車資計算' : 'Journey & Fare'}</span>
        </button>

        <button
          type="button"
          className="city-ticker-item"
          onClick={() => onOpenAlertsDrawer?.()}
          style={{ color: incidents.length > 0 ? '#dc2626' : '#0f766e' }}
        >
          <span>
            {latestIncident
              ? `🚨 ${isZh ? '特別交通：' : 'Traffic: '}${latestIncident.zh || latestIncident.en}`
              : `🟢 ${isZh ? '全港主幹道交通消息正常' : 'Traffic News Normal'}`}
          </span>
        </button>

        <button
          type="button"
          className="city-ticker-item"
          onClick={() => onOpenAlertsDrawer?.()}
        >
          <span>
            🚰 {isZh ? `停水通知 ${waterCount}` : `Water Notices ${waterCount}`} · 🚧 {isZh ? `道路工程 ${roadworksCount}` : `Roadworks ${roadworksCount}`} · ⚡ {isZh ? `停電 ${powerCount}` : `Power ${powerCount}`}
          </span>
        </button>

        {topTunnel && (
          <button
            type="button"
            className="city-ticker-item num"
            onClick={() => onOpenAlertsDrawer?.()}
          >
            <span>
              🚇 {isZh ? topTunnel.labelZh : topTunnel.labelEn}: <strong>{topTunnel.mins}{isZh ? '分' : 'm'}</strong>
            </span>
          </button>
        )}

        {activeWarnings.length > 0 && (
          <button
            type="button"
            className="city-ticker-item"
            style={{ color: '#b45309', background: '#fffbeb', borderColor: '#fde68a' }}
            onClick={() => onOpenWeatherDrawer?.()}
          >
            <span>⚠️ {activeWarnings.map((w) => w.name).join(' · ')}</span>
          </button>
        )}
      </div>
    </>
  );
}
