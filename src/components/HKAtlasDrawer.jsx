import { useState } from 'react';
import { BookOpen, Clock, Landmark, Layers, MapPin, Mountain, Sparkles, X } from 'lucide-react';
import { DISTRICTS } from '../data/hkData';
import {
  AREA_GEO_HISTORY,
  HK_GEOLOGY_ZONES,
  HK_HERITAGE_HIGHLIGHTS,
  HK_HISTORY_TIMELINE,
  HK_OVERVIEW,
} from '../data/hkGeologyHistoryData';

export default function HKAtlasDrawer({
  lang,
  initialTab = 'overview',
  onFocusGeoHistory,
  onSelectDistrict,
  onEnableGeoLayer,
  onEnableExtraLayers,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [tab, setTab] = useState(initialTab); // 'overview' | 'geology' | 'history' | 'heritage' | 'districts'
  const ov = isZh ? HK_OVERVIEW.zh : HK_OVERVIEW.en;

  return (
    <aside className="inspector" aria-label="Hong Kong Overview, Geology, History & Heritage">
      <div className="sheet-handle" />
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0f766e', fontWeight: 700 }}>
            <BookOpen size={13} />
            {isZh ? '香港全覽 · 地質 · 歷史 · 古蹟文物' : 'Hong Kong Atlas · Geology · History · Heritage'}
          </span>
          <button className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }} aria-label="Close">
            <X size={14} />
          </button>
        </div>

        <h2 className="inspector-title" style={{ fontSize: 16 }}>
          {isZh ? '香港簡介・地質・古蹟與歷史' : 'HK Overview, Geology, Heritage & History'}
        </h2>

        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
          {[
            { id: 'overview', zh: '簡介', en: 'Overview' },
            { id: 'geology', zh: `地質 (${HK_GEOLOGY_ZONES.length})`, en: `Geology (${HK_GEOLOGY_ZONES.length})` },
            { id: 'heritage', zh: `古蹟文物 (${HK_HERITAGE_HIGHLIGHTS.length})`, en: `Heritage (${HK_HERITAGE_HIGHLIGHTS.length})` },
            { id: 'history', zh: `歷史 (${HK_HISTORY_TIMELINE.length})`, en: `History (${HK_HISTORY_TIMELINE.length})` },
            { id: 'districts', zh: '18區', en: '18 Dist' },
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
        {tab === 'overview' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="stat-card" style={{ background: 'linear-gradient(135deg, #f0fdfa 0%, #eff6ff 100%)', borderColor: '#bae6fd' }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: '#0f172a', marginBottom: 4 }}>
                {ov.subtitle}
              </div>
              <p style={{ fontSize: 11.8, lineHeight: 1.6, color: '#334155', margin: 0 }}>
                {ov.summary}
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6, marginTop: 10 }}>
                {ov.facts.map((f) => (
                  <div
                    key={f.label}
                    style={{
                      background: '#ffffff',
                      border: '1px solid #e2e8f0',
                      borderRadius: 8,
                      padding: '6px 8px',
                    }}
                  >
                    <div style={{ fontSize: 10, color: '#64748b', fontWeight: 600 }}>{f.label}</div>
                    <div className="num" style={{ fontSize: 13.5, fontWeight: 800, color: '#0f172a', marginTop: 1 }}>
                      {f.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="stat-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 800, color: '#b45309' }}>
                  <Mountain size={13} />
                  {isZh ? '地質結構概覽（4億年演變）' : 'Geological Structure (400 Myr)'}
                </span>
                <button
                  type="button"
                  className="pill-btn"
                  style={{ fontSize: 10, padding: '1px 7px' }}
                  onClick={() => setTab('geology')}
                >
                  {isZh ? '12大地質點 ›' : '12 Sites ›'}
                </button>
              </div>
              <p style={{ fontSize: 11.5, lineHeight: 1.58, color: '#334155', margin: 0 }}>
                {ov.geologySummary}
              </p>
            </div>

            <div className="stat-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 800, color: '#4338ca' }}>
                  <Clock size={13} />
                  {isZh ? '歷史脈絡（6,000年前至現代）' : 'Historical Evolution (6,000 yrs)'}
                </span>
                <button
                  type="button"
                  className="pill-btn"
                  style={{ fontSize: 10, padding: '1px 7px' }}
                  onClick={() => setTab('history')}
                >
                  {isZh ? '歷史年表 ›' : 'Timeline ›'}
                </button>
              </div>
              <p style={{ fontSize: 11.5, lineHeight: 1.58, color: '#334155', margin: 0 }}>
                {ov.historySummary}
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <button
                type="button"
                className="btn btn-primary"
                style={{ width: '100%', justifyContent: 'center', gap: 6, background: '#ea580c', borderColor: '#ea580c' }}
                onClick={() => {
                  onEnableExtraLayers?.(['hk_geology_map']);
                  onClose?.();
                }}
              >
                <Mountain size={14} />
                <span>{isZh ? '開啟官方 1:100,000 香港地質地圖（891 岩層＋斷層）' : 'Open Official CEDD 1:100k Geological Map'}</span>
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ width: '100%', justifyContent: 'center', gap: 6, background: '#4f46e5', borderColor: '#4f46e5' }}
                onClick={() => {
                  onEnableExtraLayers?.(['hk_history_timelapse']);
                  onClose?.();
                }}
              >
                <Clock size={14} />
                <span>{isZh ? '播放 1841–2026 歷史今昔地圖動畫（含 1941 戰爭）' : 'Play 1841–2026 Animated History Map'}</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                style={{ width: '100%', justifyContent: 'center', gap: 6 }}
                onClick={() => onEnableGeoLayer?.()}
              >
                <Layers size={14} />
                <span>{isZh ? '在地圖顯示 40 個地質・古蹟與歷史地標' : 'Show 40 Geology, Heritage & History Pins'}</span>
              </button>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ justifyContent: 'center', gap: 4, fontSize: 11 }}
                  onClick={() => onEnableExtraLayers?.(['protected_areas'])}
                >
                  <Landmark size={12} color="#b45309" />
                  <span>{isZh ? '174 項法定古蹟' : '174 Monuments'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ justifyContent: 'center', gap: 4, fontSize: 11 }}
                  onClick={() => onEnableExtraLayers?.(['hk_attractions'])}
                >
                  <Sparkles size={12} color="#2563eb" />
                  <span>{isZh ? '306 個特色景點' : '306 Attractions'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'heritage' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            <div
              className="stat-card"
              style={{
                fontSize: 11,
                color: '#475569',
                background: '#fdf2f8',
                borderColor: '#fbcfe8',
                padding: '7px 10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 6,
                flexWrap: 'wrap',
              }}
            >
              <span>
                <strong style={{ color: '#9d174d' }}>{isZh ? '精選 18 大古蹟文物地標' : '18 Flagship Heritage Sites'}</strong>
                {isZh ? ' · 點擊飛往現場' : ' · Tap to locate'}
              </span>
              <button
                type="button"
                className="pill-btn"
                style={{ fontSize: 10, padding: '1px 7px' }}
                onClick={() => onEnableExtraLayers?.(['protected_areas', 'hk_attractions'])}
              >
                {isZh ? '開全部 174 古蹟+景點' : 'Show All 174+'}
              </button>
            </div>
            {HK_HERITAGE_HIGHLIGHTS.map((h) => (
              <button
                key={h.id}
                type="button"
                className="child-row"
                onClick={() =>
                  onFocusGeoHistory?.(h.lat, h.lng, {
                    ...h,
                    kind: 'heritage',
                    name_zh: h.zh,
                    name_en: h.en,
                    desc: isZh ? h.descZh : h.descEn,
                  })
                }
                style={{ alignItems: 'flex-start', textAlign: 'left', flexDirection: 'column', gap: 3, borderLeft: '3px solid #be123c' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap', width: '100%' }}>
                  <span style={{ background: '#ffe4e6', color: '#be123c', fontWeight: 800, fontSize: 10, padding: '1px 6px', borderRadius: 999 }}>
                    {isZh ? h.gradeZh : h.gradeEn}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontSize: 10, fontWeight: 700, color: '#0b5cab' }}>
                    <MapPin size={9} />
                    {isZh ? h.areaZh : h.areaEn}
                  </span>
                </div>
                <div style={{ fontSize: 12.2, fontWeight: 800, color: '#0f172a' }}>
                  {isZh ? h.zh : h.en}
                </div>
                <div style={{ fontSize: 11, color: '#475569', lineHeight: 1.48 }}>
                  {isZh ? h.descZh : h.descEn}
                </div>
              </button>
            ))}
          </div>
        )}

        {tab === 'geology' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            <div
              className="stat-card"
              style={{ fontSize: 11, color: '#475569', background: '#fffbeb', borderColor: '#fde68a', padding: '7px 10px' }}
            >
              <strong style={{ color: '#92400e' }}>{isZh ? '香港地質年代跨度：' : 'Geological Span: '}</strong>
              {isZh
                ? '泥盆紀 (4億年) → 二疊紀 (2.8億年) → 晚侏羅世 (1.5億年) → 早白堊世火山岩柱 (1.4億年) → 古近紀東平洲 (5,500萬年)。點擊任一地質區即飛往現場。'
                : 'Devonian (400 Ma) → Permian (280 Ma) → Jurassic–Cretaceous Volcanics (140 Ma) → Paleogene (55 Ma). Tap any zone to inspect on map.'}
            </div>
            {HK_GEOLOGY_ZONES.map((g) => (
              <button
                key={g.id}
                type="button"
                className="child-row"
                onClick={() =>
                  onFocusGeoHistory?.(g.lat, g.lng, {
                    ...g,
                    kind: 'geology',
                    name_zh: g.zh,
                    name_en: g.en,
                    desc: isZh ? g.descZh : g.descEn,
                  })
                }
                style={{ alignItems: 'flex-start', textAlign: 'left', flexDirection: 'column', gap: 3 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap', width: '100%' }}>
                  <span
                    style={{
                      background: `${g.color}18`,
                      color: g.color,
                      fontWeight: 800,
                      fontSize: 10,
                      padding: '1px 6px',
                      borderRadius: 999,
                    }}
                  >
                    {isZh ? g.eraZh : g.eraEn}
                  </span>
                  <span style={{ fontSize: 10, fontWeight: 700, color: '#475569' }}>
                    {isZh ? g.rockZh : g.rockEn}
                  </span>
                </div>
                <div style={{ fontSize: 12.2, fontWeight: 800, color: '#0f172a' }}>
                  {isZh ? g.zh : g.en}
                </div>
                <div style={{ fontSize: 11, color: '#475569', lineHeight: 1.48 }}>
                  {isZh ? g.descZh : g.descEn}
                </div>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10.5, fontWeight: 700, color: '#0b5cab', marginTop: 1 }}>
                  <MapPin size={10} />
                  {isZh ? '在地圖查看地質位置 ›' : 'Locate on map ›'}
                </span>
              </button>
            ))}
          </div>
        )}

        {tab === 'history' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {HK_HISTORY_TIMELINE.map((h) => (
              <button
                key={h.id}
                type="button"
                className="child-row"
                onClick={() =>
                  onFocusGeoHistory?.(h.lat, h.lng, {
                    ...h,
                    kind: 'history',
                    name_zh: h.zh,
                    name_en: h.en,
                    desc: isZh ? h.descZh : h.descEn,
                  })
                }
                style={{
                  alignItems: 'flex-start',
                  textAlign: 'left',
                  flexDirection: 'column',
                  gap: 3,
                  borderLeft: '3px solid #4f46e5',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', width: '100%' }}>
                  <span style={{ background: '#eef2ff', color: '#4338ca', fontWeight: 800, fontSize: 10.5, padding: '1px 7px', borderRadius: 999 }}>
                    {isZh ? h.eraZh : h.eraEn}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontSize: 10, fontWeight: 700, color: '#0b5cab' }}>
                    <MapPin size={9} />
                    {isZh ? h.locZh : h.locEn}
                  </span>
                </div>
                <div style={{ fontSize: 12.3, fontWeight: 800, color: '#0f172a' }}>
                  {isZh ? h.zh : h.en}
                </div>
                <div style={{ fontSize: 11, color: '#475569', lineHeight: 1.5 }}>
                  {isZh ? h.descZh : h.descEn}
                </div>
              </button>
            ))}
          </div>
        )}

        {tab === 'districts' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {DISTRICTS.map((d) => {
              const prof = AREA_GEO_HISTORY[d.id];
              if (!prof) return null;
              return (
                <button
                  key={d.id}
                  type="button"
                  className="child-row"
                  onClick={() => onSelectDistrict?.(d)}
                  style={{ alignItems: 'flex-start', textAlign: 'left', flexDirection: 'column', gap: 4 }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                    <strong style={{ fontSize: 12.5, color: '#0f172a' }}>
                      {isZh ? d.name_zh : d.name_en}
                    </strong>
                    <span className="num" style={{ fontSize: 10, color: '#64748b' }}>
                      {d.areaKm2} km² · {(d.population / 10000).toFixed(1)}萬人
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: '#334155', lineHeight: 1.45 }}>
                    <strong>{isZh ? '簡介：' : 'About: '}</strong>{prof.overviewZh}
                  </div>
                  <div style={{ fontSize: 10.8, color: '#92400e', lineHeight: 1.42 }}>
                    <strong>{isZh ? '地質：' : 'Geology: '}</strong>{prof.geologyZh}
                  </div>
                  <div style={{ fontSize: 10.8, color: '#3730a3', lineHeight: 1.42 }}>
                    <strong>{isZh ? '歷史：' : 'History: '}</strong>{prof.historyZh}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
