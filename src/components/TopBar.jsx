import {
  Box,
  AlertTriangle,
  BarChart3,
  CloudSun,
  Compass,
  GitCompareArrows,
  Globe,
  History,
  LayoutGrid,
  Map as MapIcon,
  Newspaper,
  PanelLeft,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { APP_VERSION } from '../data/changelogData';
import { getAqhiBadgeStyle } from '../utils/metrics';

function HkPulseLogo() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="brand-svg"
    >
      <rect width="36" height="36" rx="10" fill="url(#hkpulse_bg)" />
      {/* Subtle compass ring */}
      <circle cx="18" cy="18" r="11.5" stroke="rgba(255,255,255,0.24)" strokeWidth="1.2" />
      {/* Victoria Harbour wave + live city pulse waveform */}
      <path
        d="M6.5 21.5H11.2L14.1 13.2L17.8 23.2L21.3 15.6L23.8 21.5H29.5"
        stroke="#ffffff"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="9.5" r="2.1" fill="#5eead4" />
      <defs>
        <linearGradient id="hkpulse_bg" x1="2" y1="2" x2="34" y2="34" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0c4a6e" />
          <stop offset="0.58" stopColor="#0c5496" />
          <stop offset="1" stopColor="#0d9488" />
        </linearGradient>
      </defs>
    </svg>
  );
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
  loadingLive,
  onRefreshLive,
  territorySummary,
  onToggleSidebar,
  sidebarOpen,
  desktopSidebarCollapsed,
  onToggleDesktopSidebar,
  onQuickAction,
  activeDrawer,
  onOpenWeatherDrawer,
  onOpenAlertsDrawer,
  onOpenTunnelsDrawer,
  onOpenTransferDrawer,
  onOpenPulseDrawer,
  onOpenGuideDrawer,
  onOpenChangelog,
  hasUnreadVersion,
}) {
  const isZh = lang === 'zh';
  const aqhiStyle = getAqhiBadgeStyle(territorySummary?.avgAqhi);

  const liveCount =
    2 +
    (liveData?.status?.hko ? 1 : 0) +
    (liveData?.status?.epd ? 1 : 0) +
    (liveData?.status?.ha ? 1 : 0) +
    (liveData?.status?.td ? 1 : 0) +
    (flightsData ? 1 : 0) +
    (borderData ? 1 : 0);

  const activeWarnings = weatherSuite?.warnings?.length
    ? weatherSuite.warnings
    : liveData?.warnings || [];
  const incidents = trafficData?.incidents || [];
  const activeIncidents = incidents.filter((i) => i.kind !== 'cleared');
  const latestIncident =
    activeIncidents.find((i) => i.kind === 'accident' || i.kind === 'water_burst' || i.kind === 'closure') ||
    activeIncidents[0] ||
    null;
  const waterCount = cityLive?.waterSuspensions?.length || 0;
  const powerCount = cityLive?.powerOutages?.length || 0;
  const alertCount = activeIncidents.length + waterCount + powerCount;
  const newsCount = cityLive?.liveNews?.length || 0;

  const todayForecast = weatherSuite?.nineDay?.[0];
  const minT = todayForecast?.forecastMintemp?.value;
  const maxT = todayForecast?.forecastMaxtemp?.value;
  const forecastRange = minT != null && maxT != null ? `${minT}–${maxT}°C` : null;

  const runMapAction = (fn) => {
    if (activeView !== 'map') setActiveView('map');
    fn?.();
  };

  return (
    <>
      <header className="topbar">
        <div className="brand">
          {/* Mobile / Tablet Layer Studio Drawer Trigger */}
          <button
            id="btn-toggle-sidebar"
            type="button"
            className={`btn btn-sm mobile-toggle-btn ${sidebarOpen ? 'btn-active' : ''}`}
            onClick={() => {
              if (activeView !== 'map') setActiveView('map');
              onToggleSidebar?.();
            }}
            aria-label={isZh ? '開關圖層工作台' : 'Toggle Map Layer Studio'}
            title={isZh ? '開關地圖圖層欄' : 'Toggle Layers'}
          >
            <PanelLeft size={16} />
          </button>

          {/* Desktop Layer Studio Collapse / Expand Trigger */}
          {activeView === 'map' && onToggleDesktopSidebar && (
            <button
              id="btn-desktop-sidebar"
              type="button"
              className={`btn btn-sm desktop-sidebar-btn ${!desktopSidebarCollapsed ? 'btn-active' : ''}`}
              onClick={onToggleDesktopSidebar}
              aria-label={isZh ? '收起或展開左側圖層欄' : 'Collapse or expand sidebar'}
              title={isZh ? (desktopSidebarCollapsed ? '展開左側圖層工作台' : '收起左側欄以全屏檢視地圖') : 'Toggle Layer Studio'}
            >
              <PanelLeft size={15} />
            </button>
          )}

          <button
            type="button"
            className="brand-home-btn"
            onClick={() => setActiveView('map')}
            aria-label={isZh ? '港脈通 HK Pulse 主頁' : 'HK Pulse Home'}
          >
            <HkPulseLogo />
            <div className="brand-text">
              <h1 className="brand-title">
                {isZh ? '港脈通' : 'HK Pulse'}
                <span className="brand-en-tag">{isZh ? 'HK Pulse' : '港脈通'}</span>
              </h1>
              <div className="brand-subtitle">
                {isZh ? '香港全能實時生活與地圖平台' : 'Hong Kong All-in-One Live Civic Map'}
              </div>
            </div>
          </button>
        </div>

        {/* Clean 5-Tab Primary Navigation (Zero Bloated Dropdowns) */}
        <nav className="nav-tabs" aria-label="Main Navigation">
          <button
            id="tab-map"
            type="button"
            className={`nav-tab ${activeView === 'map' ? 'active' : ''}`}
            onClick={() => setActiveView('map')}
          >
            <MapIcon size={14} />
            <span>{isZh ? '互動地圖' : 'Map'}</span>
          </button>

          <button
            id="tab-map3d"
            type="button"
            className={`nav-tab ${activeView === 'map3d' ? 'active' : ''}`}
            onClick={() => setActiveView('map3d')}
          >
            <Box size={14} />
            <span>{isZh ? '3D 地圖' : '3D Map'}</span>
          </button>

          <button
            id="tab-hub"
            type="button"
            className={`nav-tab ${activeView === 'hub' ? 'active' : ''}`}
            onClick={() => setActiveView('hub')}
          >
            <LayoutGrid size={14} />
            <span>{isZh ? '全能導覽' : 'Explore Hub'}</span>
          </button>

          <button
            id="tab-analytics"
            type="button"
            className={`nav-tab ${activeView === 'analytics' ? 'active' : ''}`}
            onClick={() => setActiveView('analytics')}
          >
            <BarChart3 size={14} />
            <span>{isZh ? '數據排名' : 'Rankings'}</span>
          </button>

          <button
            id="tab-compare"
            type="button"
            className={`nav-tab ${activeView === 'compare' ? 'active' : ''}`}
            onClick={() => setActiveView('compare')}
          >
            <GitCompareArrows size={14} />
            <span>{isZh ? '多區對比' : 'Compare'}</span>
            {compareCount > 0 && <span className="tab-badge num">{compareCount}</span>}
          </button>

          <button
            id="tab-finder"
            type="button"
            className={`nav-tab ${activeView === 'finder' ? 'active' : ''}`}
            onClick={() => setActiveView('finder')}
          >
            <Sparkles size={14} />
            <span>{isZh ? '智能選區' : 'Finder'}</span>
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
              title={isZh ? `查看版本歷程 (${APP_VERSION}) 及使用指南` : `Changelog (${APP_VERSION}) & Guide`}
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
            title={isZh ? '重新整理官方實時數據' : 'Refresh Live Data'}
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

      {/* Streamlined Live HK Pulse Ribbon (6 High-Signal Chips — Clean, Scannable, Zero Duplication) */}
      <div className="kpi-ribbon" aria-label="Hong Kong Live Pulse">
        <button
          type="button"
          className={`kpi-chip ${activeDrawer === 'weather' ? 'kpi-chip-active' : ''}`}
          onClick={() => runMapAction(onOpenWeatherDrawer)}
          title={isZh ? '打開香港天文台 9 天天氣預報、風場與警告' : 'Open HKO 9-Day Forecast & Warnings'}
        >
          <CloudSun size={12} color="#0284c7" />
          <span className="kpi-label">{isZh ? '氣溫' : 'Temp'}</span>
          <span className="kpi-value num">
            {territorySummary?.avgTemp != null ? `${territorySummary.avgTemp}°C` : '—'}
          </span>
          {forecastRange && <span className="kpi-sub num kpi-desktop-only">{forecastRange}</span>}
        </button>

        <button
          type="button"
          className="kpi-chip kpi-desktop-only"
          onClick={() => runMapAction(() => onQuickAction?.('aqhi'))}
          title={isZh ? '切換環保署空氣質素站圖層' : 'Toggle EPD AQHI Layer'}
        >
          <span className="kpi-label">AQHI</span>
          <span
            className="kpi-value num"
            style={{
              background: aqhiStyle.bg,
              color: aqhiStyle.color,
              padding: '0 6px',
              borderRadius: 4,
              fontSize: 10.5,
            }}
          >
            {territorySummary?.avgAqhi != null
              ? `${territorySummary.avgAqhi}·${isZh ? aqhiStyle.label_zh : aqhiStyle.label_en}`
              : '—'}
          </span>
        </button>

        <button
          type="button"
          className={`kpi-chip ${activeDrawer === 'alerts' ? 'kpi-chip-active' : ''}`}
          onClick={() => runMapAction(() => onOpenAlertsDrawer?.('news'))}
          title={isZh ? '查看香港即時新聞及地圖位置' : 'View Live HK News'}
        >
          <Newspaper size={12} color="#4f46e5" />
          <span className="kpi-label">{isZh ? '即時新聞' : 'News'}</span>
          <span className="kpi-value num" style={{ color: '#4f46e5' }}>
            {newsCount || 'LIVE'}
          </span>
        </button>

        <button
          type="button"
          className="kpi-chip"
          onClick={() => runMapAction(() => onOpenAlertsDrawer?.('incidents'))}
          title={isZh ? '查看交通意外、道路維修及停水停電' : 'View Traffic, Water & Power Alerts'}
        >
          <AlertTriangle size={12} color={alertCount > 0 ? '#dc2626' : '#0f766e'} />
          <span className="kpi-label">{isZh ? '突發' : 'Alerts'}</span>
          <span className="kpi-value num" style={{ color: alertCount > 0 ? '#dc2626' : '#0f766e' }}>
            {alertCount}
          </span>
        </button>

        <button
          type="button"
          className={`kpi-chip ${activeDrawer === 'tunnels' ? 'kpi-chip-active' : ''}`}
          onClick={() => runMapAction(onOpenTunnelsDrawer)}
          title={isZh ? '查看全港 66 段隧道大橋及公路幹線實時路況' : 'View 66 HK Highway Segments'}
        >
          <Compass size={12} color="#0c5496" />
          <span className="kpi-label">{isZh ? '路況幹線' : 'Traffic'}</span>
          <span className="kpi-value num" style={{ color: '#0c5496' }}>66</span>
        </button>

        {onOpenPulseDrawer && (
          <button
            type="button"
            className={`kpi-chip ${activeDrawer === 'pulse' ? 'kpi-chip-active' : ''}`}
            onClick={() => runMapAction(() => onOpenPulseDrawer('pulse'))}
            title={isZh ? '實時交通脈搏：行駛中巴士架數、港鐵10線實況、車站LED顯示屏與求助報位' : 'Live Transit Pulse: Bus Fleet, 10-Line MTR Live, LED Board & SOS'}
          >
            <span className="kpi-label">{isZh ? '實時班次' : 'Pulse'}</span>
            <span className="kpi-value num" style={{ color: '#0c5496' }}>LIVE</span>
          </button>
        )}

        {onOpenGuideDrawer && (
          <button
            type="button"
            className={`kpi-chip ${activeDrawer === 'guide' ? 'kpi-chip-active' : ''}`}
            onClick={() => runMapAction(() => onOpenGuideDrawer('directory'))}
            title={isZh ? '交通指南：路線目錄、路線改動、交通月報、十八區及地標點去' : 'Transit Guide: Directory, Changes, Monthly Digest, Districts & Landmarks'}
          >
            <span className="kpi-label">{isZh ? '交通指南' : 'Guide'}</span>
            <span className="kpi-value num" style={{ color: '#0c5496' }}>5</span>
          </button>
        )}

        {onOpenTransferDrawer && (
          <button
            type="button"
            className={`kpi-chip kpi-desktop-only ${activeDrawer === 'transfer' ? 'kpi-chip-active' : ''}`}
            onClick={() => runMapAction(onOpenTransferDrawer)}
            title={isZh ? '打開全港 21 大轉乘樞紐實時發車看板' : 'Open 21 HK Transfer Hubs Live Board'}
          >
            <span className="kpi-label">{isZh ? '轉乘看板' : 'Transfer'}</span>
            <span className="kpi-value num" style={{ color: '#0c5496' }}>21</span>
          </button>
        )}

        <button
          type="button"
          className={`kpi-chip ${activeWarnings.length > 0 || weatherSuite?.heatStress ? 'kpi-chip-warn' : ''}`}
          onClick={() => runMapAction(onOpenWeatherDrawer)}
          title={isZh ? '查看天文台生效警告及工作暑熱警告' : 'View Active HKO Warnings'}
        >
          <span className="kpi-label">{isZh ? '警告' : 'Warn'}</span>
          <span
            className="kpi-value"
            style={{
              color: weatherSuite?.heatStress || activeWarnings.length > 0 ? '#dc2626' : '#0f766e',
              fontWeight: 700,
            }}
          >
            {weatherSuite?.heatStress
              ? (isZh ? weatherSuite.heatStress.labelZh.replace('工作', '') : weatherSuite.heatStress.level)
              : activeWarnings.length > 0
              ? activeWarnings.map((w) => w.name).slice(0, 2).join(' · ')
              : isZh
              ? '無生效'
              : 'None'}
          </span>
        </button>

        {latestIncident && (
          <button
            type="button"
            className="kpi-chip kpi-chip-incident kpi-desktop-only"
            onClick={() => runMapAction(() => onOpenAlertsDrawer?.('incidents'))}
            title={latestIncident.desc || latestIncident.zh}
          >
            <span style={{ color: '#b91c1c', fontWeight: 700 }}>
              {latestIncident.matchedLocation ? `${latestIncident.matchedLocation} · ` : ''}
              {latestIncident.zh || latestIncident.en}
            </span>
          </button>
        )}
      </div>

      {/* Prominent High-Visibility Active Weather Warnings & Heat Stress Banner */}
      {(activeWarnings.length > 0 || weatherSuite?.heatStress || weatherSuite?.specialTips?.length > 0) && (
        <div
          role="button"
          tabIndex={0}
          onClick={() => runMapAction(onOpenWeatherDrawer)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              runMapAction(onOpenWeatherDrawer);
            }
          }}
          className="weather-alert-banner"
          style={{
            background:
              weatherSuite?.heatStress?.level === 'BLACK'
                ? 'linear-gradient(90deg, #0f172a 0%, #334155 100%)'
                : weatherSuite?.heatStress?.level === 'RED' ||
                  activeWarnings.some((w) =>
                    /紅|黑|八號|九號|十號|red|black|signal 8|9|10/i.test(`${w.name || ''} ${w.type || ''}`)
                  )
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
                {isZh ? weatherSuite.heatStress.labelZh : weatherSuite.heatStress.labelEn}
              </span>
            )}
            {activeWarnings.map((w, idx) => (
              <span key={`${w.code || w.name}-${idx}`} className="weather-alert-pill">
                {w.name}
                {w.type ? `（${w.type}）` : ''}
              </span>
            ))}
            {!activeWarnings.length && !weatherSuite?.heatStress && weatherSuite?.specialTips?.[0] && (
              <span className="weather-alert-tip">
                {isZh ? '特別天氣提示：' : 'Special Weather Tip: '}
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
