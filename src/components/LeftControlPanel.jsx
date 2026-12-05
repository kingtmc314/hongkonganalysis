import { useMemo, useState } from 'react';
import {
  Activity,
  Building2,
  ChevronDown,
  ChevronUp,
  Footprints,
  GraduationCap,
  HeartPulse,
  Layers,
  Leaf,
  RotateCcw,
  Ruler,
  Search,
  TrainFront,
} from 'lucide-react';
import { REGIONS } from '../data/hkData';
import { MTR_STATION_LIST } from '../data/mtrData';
import { METRICS, METRIC_GROUPS } from '../utils/metrics';

const LAYER_CATEGORIES = [
  {
    id: 'transport',
    icon: TrainFront,
    color: '#0075c2',
    label_zh: '交通網絡 (全港鐵路/電車/渡輪/泊車)',
    label_en: 'Transport (Rail · Tram · Ferry · Park)',
    items: [
      { key: 'mtr', zh: '港鐵全部 10 線 + 96 實時站', en: 'MTR All 10 Lines + 96 Live', dot: '#0075c2', live: true },
      { key: 'light_rail', zh: '輕鐵全部 11 線 + 68 實時站', en: 'Light Rail All 11 Lines + 68 Live', dot: '#d97706', live: true },
      { key: 'tram', zh: '香港電車路線 + 115 站', en: 'HK Tramways (6 Lines / 115)', dot: '#047857' },
      { key: 'ferry', zh: '渡輪航線 + 77 碼頭', en: 'Ferry Routes & 77 Piers', dot: '#0284c7' },
      { key: 'carparks', zh: '實時停車場空位 (576+)', en: 'Live Carparks (576+)', dot: '#0ea5e9', live: true },
    ],
  },
  {
    id: 'fitness_run',
    icon: Footprints,
    color: '#ea580c',
    label_zh: '運動、跑步、水站與 24/7 Fitness',
    label_en: 'Running · Water · Gym · Lockers',
    items: [
      { key: 'running_routes', zh: '已選智能跑步路線 (22 條可選)', en: 'Selected Running Route (22)', dot: '#ea580c' },
      { key: 'toilets', zh: '全港公廁 / 跑步洗手間 (1,621)', en: 'Public Toilets & Restrooms (1,621)', dot: '#0d9488' },
      { key: 'supply_stations', zh: '補給站 / 24h 便利店 (938)', en: 'Supply Stations & Convenience (938)', dot: '#d97706' },
      { key: 'water_free', zh: '免費飲水機 / 加水站 (353)', en: 'Free Water Stations (353)', dot: '#0284c7' },
      { key: 'water_paid', zh: '付款智能加水站 (16)', en: 'Paid Water Refill (16)', dot: '#4f46e5' },
      { key: 'sports_grounds', zh: '田徑運動場 400m (21)', en: 'Sports Grounds 400m (21)', dot: '#dc2626' },
      { key: 'sports', zh: '康文署體育館 (200)', en: 'LCSD Sports Centres (200)', dot: '#0891b2' },
      { key: 'fitness_247', zh: '24/7 Fitness 全港分店 (44)', en: '24/7 Fitness Branches (44)', dot: '#111827' },
      { key: 'sports_lockers', zh: '運動用 Locker / 淋浴站 (71)', en: 'Sports Lockers & Showers (71)', dot: '#7c3aed' },
    ],
  },
  {
    id: 'environment',
    icon: Leaf,
    color: '#0d9468',
    label_zh: '環境、天氣與回收 (綠在區區)',
    label_en: 'Environment & Recycling',
    items: [
      { key: 'weather', zh: '天文台實時氣溫站 (25)', en: 'HKO Live Weather (25)', dot: '#0b5cab', live: true },
      { key: 'aqhi', zh: '環保署實時空氣 AQHI (18)', en: 'EPD Live AQHI (18)', dot: '#10b981', live: true },
      { key: 'green_stations', zh: '綠在區區 回收環保站 (95)', en: 'GREEN@COMMUNITY (95)', dot: '#16a34a' },
      { key: 'recycling', zh: '社區回收點 (174)', en: 'Recycling Points (174)', dot: '#65a30d' },
      { key: 'nature', zh: '郊野公園與泳灘 (107)', en: 'Country Parks & Beaches (107)', dot: '#15803d' },
    ],
  },
  {
    id: 'civic',
    icon: HeartPulse,
    color: '#b91c1c',
    label_zh: '醫療診所與民生社區設施',
    label_en: 'Healthcare, Clinics & Civic',
    items: [
      { key: 'hospitals', zh: '公立醫院急症室實時 (18)', en: 'Public Hospital A&E (18)', dot: '#b91c1c', live: true },
      { key: 'clinics', zh: '全港診所及普通科門診 (198)', en: 'Clinics & Out-Patient (198)', dot: '#e11d48' },
      { key: 'libraries', zh: '公共圖書館 (101)', en: 'Public Libraries (101)', dot: '#7c3aed' },
      { key: 'markets', zh: '公眾街市及熟食中心 (160)', en: 'Public Markets (160)', dot: '#ea580c' },
      { key: 'post_offices', zh: '香港郵政局 (120)', en: 'Post Offices (120)', dot: '#059669' },
    ],
  },
  {
    id: 'edu_fin',
    icon: GraduationCap,
    color: '#1d4ed8',
    label_zh: '教育學校與銀行金融',
    label_en: 'Schools & Banks (HKMA)',
    items: [
      { key: 'schools', zh: '大學及中小學 (84)', en: 'Universities & Schools (84)', dot: '#2563eb' },
      { key: 'banks', zh: '金管局全港銀行分行 (1,051)', en: 'All HKMA Bank Branches (1,051)', dot: '#b45309' },
      { key: 'subdistricts', zh: '54 分區社區節點', en: '54 Sub-District Nodes', dot: '#c2410c' },
    ],
  },
];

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
}) {
  const isZh = lang === 'zh';
  const [query, setQuery] = useState('');
  const [openSec, setOpenSec] = useState({
    layers: true,
    metrics: false,
    basemap: false,
  });
  const [openCat, setOpenCat] = useState({
    transport: true,
    fitness_run: true,
    environment: false,
    civic: false,
    edu_fin: false,
  });

  const toggleSec = (k) => setOpenSec((p) => ({ ...p, [k]: !p[k] }));
  const toggleCat = (k) => setOpenCat((p) => ({ ...p, [k]: !p[k] }));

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

  const activeLayerCount = Object.values(overlays).filter(Boolean).length;

  const handleResetOverlays = () => {
    setOverlays({
      mtr: true,
      weather: true,
      light_rail: false,
      tram: false,
      ferry: false,
      carparks: false,
      running_routes: false,
      toilets: false,
      supply_stations: false,
      water_free: false,
      water_paid: false,
      sports_grounds: false,
      fitness_247: false,
      sports_lockers: false,
      aqhi: false,
      green_stations: false,
      recycling: false,
      nature: false,
      hospitals: false,
      clinics: false,
      libraries: false,
      markets: false,
      sports: false,
      post_offices: false,
      schools: false,
      banks: false,
      subdistricts: false,
    });
  };

  const levelLabels = {
    mtr: isZh ? '🚇 港鐵站' : '🚇 MTR',
    region: isZh ? '區域' : 'Region',
    district: isZh ? '18區' : 'District',
    subdistrict: isZh ? '分區' : 'Sub-Dist',
  };

  return (
    <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
      {/* Universal Quick Search */}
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

      {/* Systematic 4-Category GIS Map Layers Tree (18 Layers, 2,800+ POIs) */}
      <div className="sidebar-section">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <button
            className="section-title"
            onClick={() => toggleSec('layers')}
            style={{ margin: 0, border: 'none', background: 'transparent', padding: 0, cursor: 'pointer', gap: 5 }}
          >
            <Activity size={13} />
            <span>
              {isZh
                ? `全港主題圖層 (${activeLayerCount} 已開)`
                : `HK Map Layers (${activeLayerCount} on)`}
            </span>
            {openSec.layers ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          {activeLayerCount > 2 && (
            <button
              className="btn btn-sm"
              style={{ padding: '2px 6px', fontSize: 10.5 }}
              onClick={handleResetOverlays}
              title={isZh ? '重設為預設圖層' : 'Reset overlays'}
            >
              <RotateCcw size={11} />
              <span>{isZh ? '重設' : 'Reset'}</span>
            </button>
          )}
        </div>

        {openSec.layers && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
            {LAYER_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const catOn = cat.items.filter((it) => overlays[it.key]).length;
              return (
                <div
                  key={cat.id}
                  style={{
                    border: '1px solid var(--border-light)',
                    borderRadius: 8,
                    overflow: 'hidden',
                    background: 'var(--bg-subtle)',
                  }}
                >
                  <button
                    onClick={() => toggleCat(cat.id)}
                    style={{
                      width: '100%',
                      border: 'none',
                      background: 'transparent',
                      padding: '8px 10px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      fontSize: 12,
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Icon size={14} color={cat.color} />
                      <span>{isZh ? cat.label_zh : cat.label_en}</span>
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      {catOn > 0 && (
                        <span
                          style={{
                            background: cat.color,
                            color: '#fff',
                            fontSize: 10,
                            padding: '0 6px',
                            borderRadius: 999,
                          }}
                        >
                          {catOn}
                        </span>
                      )}
                      {openCat[cat.id] ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    </span>
                  </button>

                  {openCat[cat.id] && (
                    <div
                      style={{
                        background: 'var(--bg-surface)',
                        borderTop: '1px solid var(--border-light)',
                        padding: '4px 6px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                      }}
                    >
                      {cat.items.map((item) => (
                        <label key={item.key} className="toggle-row" style={{ padding: '5px 4px', fontSize: 12 }}>
                          <span className="toggle-left">
                            <span
                              className="region-swatch"
                              style={{ background: item.dot, width: 8, height: 8 }}
                            />
                            <span>{isZh ? item.zh : item.en}</span>
                            {item.live && <span className="live-tag">{isZh ? '實時' : 'LIVE'}</span>}
                          </span>
                          <input
                            type="checkbox"
                            checked={
                              item.key === 'subdistricts'
                                ? overlays.subdistricts || geoLevel === 'subdistrict'
                                : !!overlays[item.key]
                            }
                            disabled={item.key === 'subdistricts' && geoLevel === 'subdistrict'}
                            onChange={() => toggleOverlay(item.key)}
                          />
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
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
            {isZh ? '色階統計指標 (22項)' : 'Choropleth Metric (22)'}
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

      {/* Collapsible Basemap & Distance Tool */}
      <div className="sidebar-section">
        <button
          className="section-title"
          onClick={() => toggleSec('basemap')}
          style={{ width: '100%', border: 'none', background: 'transparent', padding: 0, cursor: 'pointer' }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Building2 size={13} />
            {isZh ? '官方地圖底圖與測距工具' : 'Basemap & Measure Tool'}
          </span>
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
