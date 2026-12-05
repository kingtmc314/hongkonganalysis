import { useMemo, useState } from 'react';
import {
  Activity,
  Car,
  ChevronDown,
  ChevronUp,
  CloudSun,
  Cross,
  Layers,
  MapPin,
  Ruler,
  Search,
  TrainFront,
  Wind,
} from 'lucide-react';
import { REGIONS } from '../data/hkData';
import { MTR_STATION_LIST } from '../data/mtrData';
import { METRICS, METRIC_GROUPS } from '../utils/metrics';

export default function LeftControlPanel({
  lang,
  geoLevel,
  setGeoLevel,
  regionFilter,
  setRegionFilter,
  activeMetric,
  setActiveMetric,
  overlays,
  setOverlays,
  basemap,
  setBasemap,
  measureMode,
  setMeasureMode,
  allSearchableItems,
  onSelectEntity,
  onSelectMtrStation,
  sidebarOpen,
  onCloseSidebar,
  carparkCount,
}) {
  const isZh = lang === 'zh';
  const [query, setQuery] = useState('');
  const [openSec, setOpenSec] = useState({
    metrics: true,
    overlays: true,
    basemap: false,
  });

  const toggleSec = (k) => setOpenSec((p) => ({ ...p, [k]: !p[k] }));

  // Unified search across 3 Regions, 18 Districts, 54 Sub-Districts, AND 96 MTR Stations!
  const searchMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const areaMatches = allSearchableItems
      .filter(
        (item) =>
          item.name_en.toLowerCase().includes(q) ||
          item.name_zh.toLowerCase().includes(q) ||
          (item.tag_en && item.tag_en.toLowerCase().includes(q)) ||
          (item.tag_zh && item.tag_zh.toLowerCase().includes(q)) ||
          (item.schoolNet && String(item.schoolNet).includes(q))
      )
      .slice(0, 6);

    const mtrMatches = MTR_STATION_LIST.filter(
      (st) =>
        st.name_en.toLowerCase().includes(q) ||
        st.name_zh.toLowerCase().includes(q) ||
        st.code.toLowerCase() === q
    )
      .slice(0, 5)
      .map((st) => ({ ...st, level: 'mtr' }));

    return [...mtrMatches, ...areaMatches].slice(0, 10);
  }, [query, allSearchableItems]);

  const toggleOverlay = (key) => {
    setOverlays((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const levelLabels = {
    mtr: isZh ? '🚇 港鐵站' : '🚇 MTR',
    region: isZh ? '區域' : 'Region',
    district: isZh ? '18區' : 'District',
    subdistrict: isZh ? '分區' : 'Sub-Dist',
  };

  return (
    <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
      {/* Universal Quick Search (Areas + School Nets + 96 MTR Stations) */}
      <div className="sidebar-section">
        <div className="section-title">
          <span>{isZh ? '快速搜尋 (地區 / 分區 / 港鐵站 / 校網)' : 'Quick Search (Areas · MTR · Nets)'}</span>
        </div>
        <div className="search-wrap">
          <Search size={14} className="search-icon" />
          <input
            id="input-search-location"
            type="text"
            className="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isZh
                ? '輸入中環、沙田站、啟德、34校網…'
                : 'Search Central, Sha Tin, MTR, Net 11…'
            }
          />
        </div>
        {searchMatches.length > 0 && (
          <div className="search-results">
            {searchMatches.map((item) => (
              <button
                key={`${item.level}-${item.id || item.code}`}
                className="search-result-row"
                onClick={() => {
                  if (item.level === 'mtr') {
                    onSelectMtrStation(item.code);
                  } else {
                    onSelectEntity(item);
                  }
                  setQuery('');
                  onCloseSidebar();
                }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>
                    {isZh ? item.name_zh : item.name_en}
                    {item.level === 'mtr' ? (isZh ? '站' : ' Stn') : ''}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {isZh ? item.name_en : item.name_zh}
                    {item.schoolNet ? ` · ${isZh ? '校網' : 'Net'} ${item.schoolNet}` : ''}
                    {item.level === 'mtr'
                      ? ` · ${item.lines.map((l) => (isZh ? l.name_zh : l.code)).join('/')}`
                      : ''}
                  </div>
                </div>
                <span className="search-tag">{levelLabels[item.level]}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Geographic Granularity: Regional + 18 Districts + 54 Sub-Districts */}
      <div className="sidebar-section">
        <div className="section-title">
          <span>{isZh ? '地圖分層 (區域 / 18區 / 分區)' : 'Geographic Level'}</span>
        </div>
        <div className="segmented-control">
          <button
            id="level-region"
            className={`seg-btn ${geoLevel === 'region' ? 'active' : ''}`}
            onClick={() => setGeoLevel('region')}
          >
            {isZh ? '三大區域' : 'Regional'}
          </button>
          <button
            id="level-district"
            className={`seg-btn ${geoLevel === 'district' ? 'active' : ''}`}
            onClick={() => setGeoLevel('district')}
          >
            {isZh ? '十八區' : '18 Districts'}
          </button>
          <button
            id="level-subdistrict"
            className={`seg-btn ${geoLevel === 'subdistrict' ? 'active' : ''}`}
            onClick={() => setGeoLevel('subdistrict')}
          >
            {isZh ? '54 分區' : 'Sub-Districts'}
          </button>
        </div>

        <div className="region-pills">
          <button
            className={`pill-btn ${regionFilter === 'all' ? 'active' : ''}`}
            onClick={() => setRegionFilter('all')}
          >
            {isZh ? '全港' : 'All HK'}
          </button>
          {REGIONS.map((r) => (
            <button
              key={r.id}
              className={`pill-btn ${regionFilter === r.id ? 'active' : ''}`}
              onClick={() => setRegionFilter(r.id)}
            >
              <span
                className="region-swatch"
                style={{
                  background: regionFilter === r.id ? '#ffffff' : r.color,
                }}
              />
              {isZh ? r.short_zh : r.short_en}
            </button>
          ))}
        </div>
      </div>

      {/* Collapsible Choropleth Metrics Section */}
      <div className="sidebar-section">
        <button
          className="section-title"
          onClick={() => toggleSec('metrics')}
          style={{ width: '100%', border: 'none', background: 'transparent', padding: 0, cursor: 'pointer' }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Layers size={13} />
            {isZh ? '色階數據圖層 (22項指標)' : 'Choropleth Layer (22 Metrics)'}
          </span>
          {openSec.metrics ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {openSec.metrics && (
          <div style={{ marginTop: 8 }}>
            {METRIC_GROUPS.map((grp) => (
              <div key={grp.id} className="metric-group">
                <div className="metric-group-label">
                  {isZh ? grp.label_zh : grp.label_en}
                </div>
                <div className="metric-list">
                  {METRICS.filter((m) => m.group === grp.id).map((m) => (
                    <button
                      key={m.key}
                      id={`metric-${m.key}`}
                      className={`metric-btn ${activeMetric === m.key ? 'active' : ''}`}
                      onClick={() => setActiveMetric(m.key)}
                    >
                      <span>{isZh ? m.label_zh : m.label_en}</span>
                      {m.isLive && (
                        <span className="live-tag">{isZh ? '實時' : 'LIVE'}</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Collapsible GIS Overlays */}
      <div className="sidebar-section">
        <button
          className="section-title"
          onClick={() => toggleSec('overlays')}
          style={{ width: '100%', border: 'none', background: 'transparent', padding: 0, cursor: 'pointer' }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Activity size={13} />
            {isZh ? '實時及鐵路疊加圖層' : 'Live & MTR Overlays'}
          </span>
          {openSec.overlays ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {openSec.overlays && (
          <div className="toggle-list" style={{ marginTop: 8 }}>
            <label className="toggle-row">
              <span className="toggle-left">
                <TrainFront size={15} color="#0075c2" />
                <span>{isZh ? '全部港鐵 10 線 + 96 實時站' : 'All 10 MTR Lines + 96 Live Stns'}</span>
              </span>
              <input
                type="checkbox"
                checked={overlays.mtr}
                onChange={() => toggleOverlay('mtr')}
              />
            </label>
            <label className="toggle-row">
              <span className="toggle-left">
                <CloudSun size={15} color="#0b5cab" />
                <span>{isZh ? '天文台實時氣溫站 (25)' : 'HKO Weather Stations'}</span>
              </span>
              <input
                type="checkbox"
                checked={overlays.weather}
                onChange={() => toggleOverlay('weather')}
              />
            </label>
            <label className="toggle-row">
              <span className="toggle-left">
                <Wind size={15} color="#0d9468" />
                <span>{isZh ? '環保署空氣質素站 (18)' : 'EPD AQHI Stations'}</span>
              </span>
              <input
                type="checkbox"
                checked={overlays.aqhi}
                onChange={() => toggleOverlay('aqhi')}
              />
            </label>
            <label className="toggle-row">
              <span className="toggle-left">
                <Cross size={15} color="#b91c1c" />
                <span>{isZh ? '公立醫院急症室 (18)' : 'Public Hospital A&E'}</span>
              </span>
              <input
                type="checkbox"
                checked={overlays.hospitals}
                onChange={() => toggleOverlay('hospitals')}
              />
            </label>
            <label className="toggle-row">
              <span className="toggle-left">
                <Car size={15} color="#0284c7" />
                <span>
                  {isZh
                    ? `實時停車場空位 (${carparkCount || 570}+)`
                    : `Live Carparks (${carparkCount || 570}+)`}
                </span>
              </span>
              <input
                type="checkbox"
                checked={overlays.carparks}
                onChange={() => toggleOverlay('carparks')}
              />
            </label>
            <label className="toggle-row">
              <span className="toggle-left">
                <MapPin size={15} color="#c2410c" />
                <span>{isZh ? '分區節點標示 (54)' : 'Sub-District Markers'}</span>
              </span>
              <input
                type="checkbox"
                checked={overlays.subdistricts || geoLevel === 'subdistrict'}
                disabled={geoLevel === 'subdistrict'}
                onChange={() => toggleOverlay('subdistricts')}
              />
            </label>
          </div>
        )}
      </div>

      {/* Collapsible Basemap & Distance Tool */}
      <div className="sidebar-section">
        <button
          className="section-title"
          onClick={() => toggleSec('basemap')}
          style={{ width: '100%', border: 'none', background: 'transparent', padding: 0, cursor: 'pointer' }}
        >
          <span>{isZh ? '官方地圖底圖與測距工具' : 'Basemap & Measure Tool'}</span>
          {openSec.basemap ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {openSec.basemap && (
          <div style={{ marginTop: 8 }}>
            <div className="basemap-grid">
              {[
                { id: 'hk_topo', en: 'HK LandsD Topo', zh: '地政總署地圖' },
                { id: 'hk_imagery', en: 'HK Aerial', zh: '地政總署航拍' },
                { id: 'light', en: 'Carto Light', zh: '簡潔淺色' },
                { id: 'osm', en: 'OpenStreetMap', zh: 'OSM 街道' },
                { id: 'dark', en: 'Dark Slate', zh: '深色夜視' },
              ].map((bm) => (
                <button
                  key={bm.id}
                  className={`btn btn-sm ${basemap === bm.id ? 'btn-active' : ''}`}
                  onClick={() => setBasemap(bm.id)}
                  style={{ justifyContent: 'center' }}
                >
                  {isZh ? bm.zh : bm.en}
                </button>
              ))}
            </div>
            <button
              id="btn-measure-tool"
              className={`btn btn-sm ${measureMode ? 'btn-active' : ''}`}
              onClick={() => setMeasureMode((v) => !v)}
              style={{ width: '100%', marginTop: 10, justifyContent: 'center' }}
            >
              <Ruler size={14} />
              <span>
                {measureMode
                  ? isZh
                    ? '退出距離測量模式'
                    : 'Exit Distance Ruler'
                  : isZh
                  ? '地圖距離測量工具 (InfoMap)'
                  : 'Measure Distance on Map'}
              </span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
