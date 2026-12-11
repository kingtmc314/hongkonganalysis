import { useMemo, useState } from 'react';
import { Compass, Layers, Sun, Wind, X } from 'lucide-react';
import {
  COMPASS_DIRS,
  FLYING_STARS_2026,
  HK_DRAGON_VEINS,
  HK_WIND_PRESETS,
  computeSolarPosition,
  degToCompassZh,
} from '../utils/solarWindFengShui';

export default function EnvironmentFengShuiDrawer({
  lang,
  simConfig,
  setSimConfig,
  mapSimActive = false,
  onEnableMapSim,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [tab, setTab] = useState('solar'); // 'solar' | 'wind' | 'fengshui'
  const [facingDeg, setFacingDeg] = useState(180); // Default 坐北向南

  const simDateObj = useMemo(() => {
    const base = simConfig?.dateStr ? new Date(`${simConfig.dateStr}T00:00:00+08:00`) : new Date();
    const hr = simConfig?.hour ?? 12;
    const h = Math.floor(hr);
    const m = Math.round((hr - h) * 60);
    const iso = `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+08:00`;
    return new Date(iso);
  }, [simConfig?.dateStr, simConfig?.hour]);

  const solar = useMemo(
    () => computeSolarPosition(simConfig?.lat || 22.3193, simConfig?.lng || 114.1694, simDateObj),
    [simConfig?.lat, simConfig?.lng, simDateObj]
  );

  const sittingDeg = (facingDeg + 180) % 360;
  const facingLabel = degToCompassZh(facingDeg);
  const sittingLabel = degToCompassZh(sittingDeg);

  return (
    <aside className="inspector" aria-label="Solar Daylight, Wind Flow & Hong Kong Feng Shui Simulator">
      <div className="sheet-handle" />
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#d97706', fontWeight: 800 }}>
            <Compass size={13} />
            {isZh ? '日照時間 · 風向模擬 · 香港風水羅盤' : 'Solar Daylight · Wind Sim · Feng Shui'}
          </span>
          <button className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }} aria-label="Close">
            <X size={14} />
          </button>
        </div>

        <h2 className="inspector-title" style={{ fontSize: 16 }}>
          {isZh ? '日照・風向模擬與香港風水' : 'Sun, Wind Flow & Feng Shui Lab'}
        </h2>

        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
          {[
            { id: 'solar', zh: '日照時間', en: 'Solar' },
            { id: 'wind', zh: '風向模擬', en: 'Wind Flow' },
            { id: 'fengshui', zh: '風水／2026飛星', en: 'Feng Shui' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              className={`pill-btn ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
              style={{ fontSize: 11, padding: '2px 9px' }}
            >
              {isZh ? t.zh : t.en}
            </button>
          ))}
        </div>
      </div>

      <div className="inspector-body">
        <button
          type="button"
          className="btn btn-primary"
          style={{
            width: '100%',
            justifyContent: 'center',
            gap: 6,
            background: mapSimActive ? '#d97706' : '#0f766e',
            borderColor: mapSimActive ? '#d97706' : '#0f766e',
          }}
          onClick={() => onEnableMapSim?.()}
        >
          <Layers size={14} />
          <span>
            {isZh
              ? mapSimActive
                ? '✓ 已開啟地圖模擬圖層（點擊關閉）'
                : '在地圖開啟「風向箭頭＋日照陰影＋龍脈」模擬圖層'
              : mapSimActive
              ? '✓ Map Simulation Layer ON (Click to Hide)'
              : 'Show Wind, Sun Ray & Dragon Vein Map Layer'}
          </span>
        </button>

        {/* TAB 1: SOLAR & DAYLIGHT */}
        {tab === 'solar' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="stat-card" style={{ background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)', borderColor: '#fcd34d' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 800, color: '#92400e' }}>
                  <Sun size={14} color="#d97706" />
                  {isZh ? '香港實時日照與太陽方位' : 'HK Live Solar Geometry'}
                </span>
                <span className="num" style={{ fontSize: 11.5, fontWeight: 800, color: '#b45309' }}>
                  {String(Math.floor(simConfig.hour)).padStart(2, '0')}:{String(Math.round((simConfig.hour % 1) * 60)).padStart(2, '0')} HKT
                </span>
              </div>

              <div style={{ marginTop: 8 }}>
                <label style={{ fontSize: 10.5, color: '#78350f', fontWeight: 700, display: 'block', marginBottom: 3 }}>
                  {isZh ? '拖曳模擬一日太陽軌跡與樓宇日照陰影（05:00 – 20:00）' : 'Scrub time of day (05:00 – 20:00)'}
                </label>
                <input
                  type="range"
                  min={5}
                  max={20}
                  step={0.25}
                  value={simConfig.hour}
                  onChange={(e) => setSimConfig((p) => ({ ...p, hour: Number(e.target.value) }))}
                  style={{ width: '100%', accentColor: '#d97706', cursor: 'pointer' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6, marginTop: 8 }}>
                <div style={{ background: '#fff', borderRadius: 8, padding: '6px 8px' }}>
                  <div style={{ fontSize: 10, color: '#64748b' }}>日出 / 日落</div>
                  <div className="num" style={{ fontSize: 13, fontWeight: 800, color: '#0f172a' }}>{solar.sunrise} / {solar.sunset}</div>
                </div>
                <div style={{ background: '#fff', borderRadius: 8, padding: '6px 8px' }}>
                  <div style={{ fontSize: 10, color: '#64748b' }}>全日日照總時長</div>
                  <div className="num" style={{ fontSize: 13, fontWeight: 800, color: '#b45309' }}>{solar.daylightLabel}</div>
                </div>
                <div style={{ background: '#fff', borderRadius: 8, padding: '6px 8px' }}>
                  <div style={{ fontSize: 10, color: '#64748b' }}>太陽高度角 / 方位</div>
                  <div className="num" style={{ fontSize: 12.5, fontWeight: 800, color: solar.isDay ? '#0f766e' : '#64748b' }}>
                    {solar.altitude}° · {solar.azimuth}° ({degToCompassZh(solar.azimuth).split(' ')[0]})
                  </div>
                </div>
                <div style={{ background: '#fff', borderRadius: 8, padding: '6px 8px' }}>
                  <div style={{ fontSize: 10, color: '#64748b' }}>黃金攝影時間（黃昏）</div>
                  <div className="num" style={{ fontSize: 12.5, fontWeight: 800, color: '#ea580c' }}>
                    {solar.goldenEveningStart} – {solar.sunset}
                  </div>
                </div>
              </div>
              <div style={{ fontSize: 10.8, color: '#78350f', marginTop: 6 }}>
                樓宇日影投射方向：<strong>{solar.shadowAzimuth}°（{degToCompassZh(solar.shadowAzimuth)}）</strong> · 正午時間 {solar.solarNoon}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: WIND FLOW SIMULATION */}
        {tab === 'wind' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="stat-card" style={{ background: '#f0f9ff', borderColor: '#bae6fd' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 800, color: '#0369a1' }}>
                  <Wind size={14} />
                  {isZh ? '全港風向流場模擬（吹來方向）' : 'HK Wind Corridor Simulation'}
                </span>
                <span className="num" style={{ fontSize: 12, fontWeight: 800, color: '#0284c7' }}>
                  {simConfig.windDeg}° ({degToCompassZh(simConfig.windDeg).split(' ')[0]}) · {simConfig.windKts} kt
                </span>
              </div>

              <div style={{ marginTop: 8 }}>
                <label style={{ fontSize: 10.5, color: '#0369a1', fontWeight: 700, display: 'block', marginBottom: 3 }}>
                  {isZh ? '自訂風向角度（0° 北風 → 90° 東風 → 180° 南風 → 270° 西風）' : 'Custom Wind Direction (0°–360°)'}
                </label>
                <input
                  type="range"
                  min={0}
                  max={355}
                  step={5}
                  value={simConfig.windDeg}
                  onChange={(e) => setSimConfig((p) => ({ ...p, windDeg: Number(e.target.value) }))}
                  style={{ width: '100%', accentColor: '#0284c7', cursor: 'pointer' }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 8 }}>
                {HK_WIND_PRESETS.map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    className={`child-row ${simConfig.windDeg === wp.deg ? 'active' : ''}`}
                    onClick={() => setSimConfig((p) => ({ ...p, windDeg: wp.deg, windKts: wp.kts }))}
                    style={{ justifyContent: 'space-between', fontSize: 11.5 }}
                  >
                    <strong>{wp.zh}</strong>
                    <span className="num" style={{ fontSize: 10.5, color: '#0284c7' }}>{wp.kts} 節</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: HONG KONG FENG SHUI & 2026 NINE FLYING STARS */}
        {tab === 'fengshui' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="stat-card" style={{ background: '#fdf2f8', borderColor: '#fbcfe8' }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#9d174d', marginBottom: 4 }}>
                {isZh ? '單位坐向羅盤選擇（八宅／二十四山）' : 'Compass Facing & Sitting Orientation'}
              </div>
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 6 }}>
                {COMPASS_DIRS.map((c) => (
                  <button
                    key={c.deg}
                    type="button"
                    className={`pill-btn ${facingDeg === c.deg ? 'active' : ''}`}
                    onClick={() => setFacingDeg(c.deg)}
                    style={{ fontSize: 10.5, padding: '2px 7px' }}
                  >
                    向{c.zh.split(' ')[0]}
                  </button>
                ))}
              </div>
              <div style={{ fontSize: 11.5, color: '#0f172a', fontWeight: 800 }}>
                坐 {sittingLabel} 向 {facingLabel}（向方 {facingDeg}°）
              </div>
              <div style={{ fontSize: 10.8, color: '#475569', marginTop: 2 }}>
                {facingDeg === 180 || facingDeg === 135
                  ? '香港經典「坐北向南／向東南」格局：冬暖夏涼，避開冬季北風寒潮並迎夏風。'
                  : facingDeg === 270 || facingDeg === 225
                  ? '偏西向座向：下午受西斜日照較強，宜配合遮陽隔熱設計。'
                  : '座向通風採光視乎周邊山體及樓宇屏風效應，可配合「日照」與「風向」分頁實測。'}
              </div>
            </div>

            <div>
              <div className="section-title">
                <span>{isZh ? '2026 丙午年九宮飛星方位（下元九運）' : '2026 Nine Flying Stars (Period 9)'}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {FLYING_STARS_2026.map((f) => (
                  <div key={f.dir} className="stat-card" style={{ borderLeft: `3px solid ${f.color}`, padding: '6px 9px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 12, color: '#0f172a' }}>{f.dir} · {f.star}</strong>
                      <span style={{ fontSize: 10, fontWeight: 800, color: f.color, background: `${f.color}16`, padding: '1px 6px', borderRadius: 999 }}>
                        {f.zh}
                      </span>
                    </div>
                    <div style={{ fontSize: 10.8, color: '#475569', marginTop: 2 }}>{f.tipZh}</div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="section-title">
                <span>{isZh ? '香港傳統地形龍脈格局（文化參考）' : 'HK Traditional Dragon Vein Topography'}</span>
              </div>
              {HK_DRAGON_VEINS.map((v) => (
                <div key={v.id} className="stat-card" style={{ marginBottom: 5 }}>
                  <div style={{ fontSize: 11.8, fontWeight: 800, color: v.color }}>{isZh ? v.zh : v.en}</div>
                  <div style={{ fontSize: 10.8, color: '#475569', marginTop: 3, lineHeight: 1.48 }}>{v.noteZh}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
