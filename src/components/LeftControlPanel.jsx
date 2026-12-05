import { useMemo, useState } from 'react';
import {
  Activity,
  Car,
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
  sidebarOpen,
  onCloseSidebar,
  carparkCount,
}) {
  const isZh = lang === 'zh';
  const [query, setQuery] = useState('');

  const searchMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return allSearchableItems
      .filter(
        (item) =>
          item.name_en.toLowerCase().includes(q) ||
          item.name_zh.toLowerCase().includes(q) ||
          (item.tag_en && item.tag_en.toLowerCase().includes(q)) ||
          (item.tag_zh && item.tag_zh.toLowerCase().includes(q)) ||
          (item.schoolNet && String(item.schoolNet).includes(q))
      )
      .slice(0, 10);
  }, [query, allSearchableItems]);

  const toggleOverlay = (key) => {
    setOverlays((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const levelLabels = {
    region: isZh ? '區域' : 'Region',
    district: isZh ? '18區' : 'District',
    subdistrict: isZh ? '分區' : 'Sub-Dist',
  };

  return (
    <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
      {/* Search */}
      <div className="sidebar-section">
        <div className="section-title">
          <span>{isZh ? '搜尋地區 / 分區 / 校網' : 'Search Areas & School Nets'}</span>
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
                ? '搜尋中環、啟德、34校網、元朗…'
                : 'Search Central, Kai Tak, Net 11…'
            }
          />
        </div>
        {searchMatches.length > 0 && (
          <div className="search-results">
            {searchMatches.map((item) => (
              <button
                key={`${item.level}-${item.id}`}
                className="search-result-row"
                onClick={() => {
                  onSelectEntity(item);
                  setQuery('');
                  onCloseSidebar();
                }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>
                    {isZh ? item.name_zh : item.name_en}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {isZh ? item.name_en : item.name_zh}
                    {item.schoolNet ? ` · ${isZh ? '校網' : 'Net'} ${item.schoolNet}` : ''}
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
          <span>{isZh ? '地理層級 (區域 / 18區 / 分區)' : 'Geographic Level'}</span>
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

      {/* Choropleth Data Layer (19 Comprehensive Indicators) */}
      <div className="sidebar-section">
        <div className="section-title">
          <span>{isZh ? '數據圖層 (19項指標)' : 'Data Layer (19 Metrics)'}</span>
          <Layers size={13} />
        </div>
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

      {/* InfoMap+ GIS Overlays */}
      <div className="sidebar-section">
        <div className="section-title">
          <span>{isZh ? '實時及基建疊加圖層' : 'Live & GIS Overlays'}</span>
          <Activity size={13} />
        </div>
        <div className="toggle-list">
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
              <TrainFront size={15} color="#0f172a" />
              <span>{isZh ? '港鐵鐵路網絡 (8線)' : 'MTR Rail Network'}</span>
            </span>
            <input
              type="checkbox"
              checked={overlays.mtr}
              onChange={() => toggleOverlay('mtr')}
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
      </div>

      {/* Basemap (Official HK LandsD + Fallbacks) & Spatial Tools */}
      <div className="sidebar-section">
        <div className="section-title">
          <span>{isZh ? '官方地圖底圖與測距' : 'Official HK Basemaps & Tools'}</span>
        </div>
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
    </aside>
  );
}
