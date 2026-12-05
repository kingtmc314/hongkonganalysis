import {
  AlertTriangle,
  BarChart3,
  GitCompareArrows,
  Globe,
  Map as MapIcon,
  Menu,
  RefreshCw,
} from 'lucide-react';
import { getAqhiBadgeStyle } from '../utils/metrics';

export default function TopBar({
  lang,
  setLang,
  activeView,
  setActiveView,
  compareCount,
  liveData,
  loadingLive,
  onRefreshLive,
  territorySummary,
  onToggleSidebar,
}) {
  const isZh = lang === 'zh';
  const aqhiStyle = getAqhiBadgeStyle(territorySummary.avgAqhi);

  const liveCount =
    (liveData?.status?.hko ? 1 : 0) +
    (liveData?.status?.epd ? 1 : 0) +
    (liveData?.status?.ha ? 1 : 0) +
    (liveData?.status?.td ? 1 : 0);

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
              {isZh ? '香港地理數據儀表板' : 'HK InfoMap Pro'}
            </h1>
            <div className="brand-subtitle">
              {isZh
                ? '地政總署地圖 · 區域 · 18區 · 54分區 實時數據平台'
                : 'HK LandsD Map · Regional · 18 Districts · 54 Sub-Districts'}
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
            <span>{isZh ? '互動地圖' : 'Map Explorer'}</span>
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
            id="tab-analytics"
            className={`nav-tab ${activeView === 'analytics' ? 'active' : ''}`}
            onClick={() => setActiveView('analytics')}
          >
            <BarChart3 size={15} />
            <span>{isZh ? '數據排名與實時' : 'Analytics & Live'}</span>
          </button>
        </nav>

        <div className="topbar-actions">
          <div
            className="live-indicator"
            title={
              liveData?.status?.fetchedAt
                ? `Updated: ${new Date(liveData.status.fetchedAt).toLocaleTimeString()} (HKO / EPD / HA / TD)`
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
                ? `實時 ${liveCount}/4 源`
                : `Live ${liveCount}/4 APIs`}
            </span>
          </div>

          <button
            id="btn-refresh-live"
            className="btn btn-sm"
            onClick={onRefreshLive}
            disabled={loadingLive}
            title={isZh ? '重新載入4大政府實時數據' : 'Refresh HK Gov Live Data'}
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

      <div className="kpi-ribbon" aria-label="Hong Kong Live Indicators">
        <div className="kpi-item">
          <span className="kpi-label">{isZh ? '全港人口' : 'HK Pop.'}</span>
          <span className="kpi-value num">
            {(territorySummary.totalPop / 1_000_000).toFixed(2)}M
          </span>
        </div>
        <div className="kpi-divider" />
        <div className="kpi-item">
          <span className="kpi-label">{isZh ? '天文台氣溫' : 'Live Temp'}</span>
          <span className="kpi-value num">
            {territorySummary.avgTemp != null ? `${territorySummary.avgTemp}°C` : '—'}
          </span>
          {liveData?.humidity != null && (
            <span className="kpi-label num">({liveData.humidity}% RH)</span>
          )}
        </div>
        <div className="kpi-divider" />
        <div className="kpi-item">
          <span className="kpi-label">{isZh ? '平均 AQHI' : 'Avg AQHI'}</span>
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
        </div>
        <div className="kpi-divider" />
        <div className="kpi-item">
          <span className="kpi-label">{isZh ? '急症平均輪候' : 'Avg A&E'}</span>
          <span className="kpi-value num">
            {territorySummary.avgAedWaitHrs != null
              ? `${territorySummary.avgAedWaitHrs}h`
              : '—'}
          </span>
        </div>
        <div className="kpi-divider" />
        <div className="kpi-item">
          <span className="kpi-label">{isZh ? '全港實時空置車位' : 'Live Vacant Park'}</span>
          <span className="kpi-value num">
            {territorySummary.totalParking != null
              ? territorySummary.totalParking.toLocaleString()
              : '—'}
          </span>
        </div>
        <div className="kpi-divider" />
        <div className="kpi-item">
          <span className="kpi-label">{isZh ? '入息中位數' : 'Med. Income'}</span>
          <span className="kpi-value num">
            HK${territorySummary.medianIncome.toLocaleString()}
          </span>
        </div>
        <div className="kpi-divider" />
        <div className="kpi-item">
          <span className="kpi-label">{isZh ? '平均呎價 / 回報' : 'Price / Yield'}</span>
          <span className="kpi-value num">
            HK${territorySummary.avgPriceSqft.toLocaleString()} ({territorySummary.avgYield}%)
          </span>
        </div>

        {liveData?.warnings?.length > 0 && (
          <>
            <div className="kpi-divider" />
            <div className="kpi-item">
              <span className="warn-chip">
                <AlertTriangle size={12} />
                {liveData.warnings.map((w) => w.name).join(' · ')}
              </span>
            </div>
          </>
        )}
      </div>
    </>
  );
}
