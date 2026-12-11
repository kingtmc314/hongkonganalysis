import { useMemo, useState } from 'react';
import {
  CloudRain,
  Compass,
  ExternalLink,
  Layers,
  PenTool,
  RotateCcw,
  Satellite,
  Sun,
  Trash2,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  COMPASS_DIRS,
  EMSD_ORIENTATIONS,
  EMSD_ROOF_PRESETS,
  EMSD_SHADING_LEVELS,
  EMSD_TILT_ANGLES,
  FLYING_STARS_2026,
  HK_DRAGON_VEINS,
  HK_WIND_PRESETS,
  calculateEmsdSolarPv,
  computePolygonAreaSqM,
  computeSolarPosition,
  degToCompassZh,
} from '../utils/solarWindFengShui';

export default function EnvironmentFengShuiDrawer({
  lang,
  simConfig,
  setSimConfig,
  mapSimActive = false,
  onEnableMapSim,
  liveWindActive = false,
  onToggleLiveWind,
  liveRadarActive = false,
  onToggleLiveRadar,
  basemap,
  setBasemap,
  solarDrawMode = false,
  setSolarDrawMode,
  solarPolygon = [],
  onUndoSolarVertex,
  onClearSolarPolygon,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [tab, setTab] = useState('emsd_solar'); // 'solar' | 'emsd_solar' | 'wind' | 'fengshui'
  const [facingDeg, setFacingDeg] = useState(180); // Default 坐北向南

  // EMSD Solar PV Calculator State
  const [manualAreaSqM, setManualAreaSqM] = useState(65);
  const [tiltDeg, setTiltDeg] = useState(20);
  const [orientationDeg, setOrientationDeg] = useState(180);
  const [shadingId, setShadingId] = useState('open');
  const [panelEff, setPanelEff] = useState(0.21);
  const [customCostInput, setCustomCostInput] = useState('');

  const drawnAreaSqM = useMemo(() => computePolygonAreaSqM(solarPolygon), [solarPolygon]);
  const effectiveAreaSqM = drawnAreaSqM >= 1 ? drawnAreaSqM : manualAreaSqM;

  const pvResult = useMemo(
    () =>
      calculateEmsdSolarPv({
        areaSqM: effectiveAreaSqM,
        tiltDeg,
        orientationDeg,
        shadingId,
        panelEff,
        perfRatio: 0.75,
        customCostHkd: customCostInput ? Number(customCostInput) : null,
      }),
    [effectiveAreaSqM, tiltDeg, orientationDeg, shadingId, panelEff, customCostInput]
  );

  const maxMonthlyKwh = useMemo(
    () => Math.max(1, ...pvResult.monthlyKwh.map((m) => m.kwh)),
    [pvResult.monthlyKwh]
  );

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
    <aside className="inspector" aria-label="Solar Daylight, EMSD Solar Map, Live Wind Field & HK Feng Shui">
      <div className="sheet-handle" />
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#d97706', fontWeight: 800 }}>
            <Compass size={13} />
            {isZh ? 'EMSD 太陽能圖 · 實時風力場 · 天氣圖 · 風水' : 'EMSD Solar Map · Live Wind · Radar · Feng Shui'}
          </span>
          <button className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }} aria-label="Close">
            <X size={14} />
          </button>
        </div>

        <h2 className="inspector-title" style={{ fontSize: 15.5 }}>
          {isZh ? '日照太陽能 · 實時風力場 · 香港風水' : 'EMSD Solar PV · Live Wind & Radar · Feng Shui'}
        </h2>

        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
          {[
            { id: 'emsd_solar', zh: '☀️ EMSD太陽能/FiT', en: 'EMSD Solar/FiT' },
            { id: 'solar', zh: '日照陰影', en: 'Daylight' },
            { id: 'wind', zh: '實時風場/天氣圖', en: 'Live Wind/Radar' },
            { id: 'fengshui', zh: '風水/飛星', en: 'Feng Shui' },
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
        {/* Quick Map Layer Controls */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
          <button
            type="button"
            className="btn btn-sm"
            style={{
              justifyContent: 'center',
              gap: 4,
              fontSize: 11,
              fontWeight: 800,
              background: liveWindActive ? '#0284c7' : '#f0f9ff',
              borderColor: '#0284c7',
              color: liveWindActive ? '#fff' : '#0369a1',
            }}
            onClick={() => onToggleLiveWind?.()}
          >
            <Wind size={12} />
            <span>{isZh ? (liveWindActive ? '✓ 實時風力場 ON' : '實時風力場 (30站)') : 'Live Wind Field'}</span>
          </button>
          <button
            type="button"
            className="btn btn-sm"
            style={{
              justifyContent: 'center',
              gap: 4,
              fontSize: 11,
              fontWeight: 800,
              background: liveRadarActive ? '#4f46e5' : '#eef2ff',
              borderColor: '#4f46e5',
              color: liveRadarActive ? '#fff' : '#4338ca',
            }}
            onClick={() => onToggleLiveRadar?.()}
          >
            <CloudRain size={12} />
            <span>{isZh ? (liveRadarActive ? '✓ 天氣雷達圖 ON' : '實時天氣雷達圖') : 'Live Weather Radar'}</span>
          </button>
          <button
            type="button"
            className="btn btn-sm"
            style={{
              gridColumn: '1 / -1',
              justifyContent: 'center',
              gap: 5,
              fontSize: 11.2,
              fontWeight: 800,
              background: mapSimActive ? '#d97706' : '#0f766e',
              borderColor: mapSimActive ? '#d97706' : '#0f766e',
              color: '#ffffff',
            }}
            onClick={() => onEnableMapSim?.()}
          >
            <Layers size={13} />
            <span>
              {isZh
                ? mapSimActive
                  ? '✓ 已開啟「日照輻照區＋陰影射線＋龍脈」圖層（點擊關閉）'
                  : '在地圖開啟「日照輻照區＋陰影射線＋龍脈」圖層'
                : mapSimActive
                ? '✓ Solar Zones, Shadow Ray & Dragon Veins ON'
                : 'Show Solar Zones, Shadow Ray & Dragon Veins'}
            </span>
          </button>
        </div>

        {/* TAB 1: FULL EMSD HONG KONG SOLAR IRRADIATION MAP SUITE */}
        {tab === 'emsd_solar' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {/* Step 1: Rooftop Orthophoto & Polygon Drawing */}
            <div className="stat-card" style={{ background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)', borderColor: '#fcd34d' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 800, color: '#92400e' }}>
                  <Zap size={14} color="#d97706" />
                  {isZh ? '香港太陽能圖 · 天台光伏評估器' : 'EMSD Rooftop Solar PV Estimator'}
                </span>
                <a
                  href="https://solarmap.emsd.gov.hk/map#/"
                  target="_blank"
                  rel="noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10.2, fontWeight: 700, color: '#b45309', textDecoration: 'none' }}
                >
                  EMSD 原站 <ExternalLink size={10} />
                </a>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5, marginTop: 7 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{
                    justifyContent: 'center',
                    gap: 4,
                    fontSize: 10.8,
                    fontWeight: 800,
                    background: solarDrawMode ? '#dc2626' : '#ffffff',
                    borderColor: solarDrawMode ? '#dc2626' : '#d97706',
                    color: solarDrawMode ? '#ffffff' : '#b45309',
                  }}
                  onClick={() => setSolarDrawMode?.((v) => !v)}
                >
                  <PenTool size={11} />
                  <span>{solarDrawMode ? (isZh ? '⏹ 完成繪畫天台' : 'Done Drawing') : (isZh ? '✏️ 在地圖繪畫天台' : 'Draw Roof Polygon')}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{
                    justifyContent: 'center',
                    gap: 4,
                    fontSize: 10.8,
                    fontWeight: 800,
                    background: basemap === 'satellite' ? '#0f766e' : '#ffffff',
                    borderColor: '#0f766e',
                    color: basemap === 'satellite' ? '#ffffff' : '#0f766e',
                  }}
                  onClick={() => setBasemap?.(basemap === 'satellite' ? 'hk_topo' : 'satellite')}
                >
                  <Satellite size={11} />
                  <span>{basemap === 'satellite' ? (isZh ? '✓ 衛星正射底圖' : 'Satellite ON') : (isZh ? '衛星航拍檢視天台' : 'Satellite View')}</span>
                </button>
              </div>

              {solarDrawMode && (
                <div style={{ marginTop: 6, padding: '5px 8px', borderRadius: 7, background: '#fef2f2', border: '1px solid #fecaca', fontSize: 10.5, color: '#991b1b', fontWeight: 700 }}>
                  🎯 {isZh ? `請直接在地圖上點擊天台四個角位（已點 ${solarPolygon.length} 點，至少 3 點自動計算面積）` : `Click roof corners on map (${solarPolygon.length} pts, min 3)`}
                </div>
              )}

              {solarPolygon.length > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, gap: 6 }}>
                  <span style={{ fontSize: 11, fontWeight: 800, color: '#0f766e' }}>
                    📐 {isZh ? `實測多邊形面積：${drawnAreaSqM.toFixed(1)} m²（${Math.round(drawnAreaSqM * 10.7639)} 呎）` : `Drawn: ${drawnAreaSqM.toFixed(1)} m²`}
                  </span>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button type="button" className="btn btn-sm" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => onUndoSolarVertex?.()}>
                      <RotateCcw size={10} /> {isZh ? '撤銷' : 'Undo'}
                    </button>
                    <button type="button" className="btn btn-sm" style={{ padding: '2px 6px', fontSize: 10, color: '#dc2626' }} onClick={() => onClearSolarPolygon?.()}>
                      <Trash2 size={10} /> {isZh ? '清除' : 'Clear'}
                    </button>
                  </div>
                </div>
              )}

              {/* Manual / Preset Area */}
              <div style={{ marginTop: 7 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <label style={{ fontSize: 10.5, fontWeight: 700, color: '#78350f' }}>
                    {isZh ? '天台面積 (m²)（未繪多邊形時使用）' : 'Rooftop Area (m²)'}
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={20000}
                    value={drawnAreaSqM >= 1 ? Number(drawnAreaSqM.toFixed(1)) : manualAreaSqM}
                    disabled={drawnAreaSqM >= 1}
                    onChange={(e) => setManualAreaSqM(Math.max(0, Number(e.target.value) || 0))}
                    style={{ width: 82, padding: '2px 6px', borderRadius: 6, border: '1px solid #d97706', fontSize: 11.5, fontWeight: 800, textAlign: 'right' }}
                  />
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 5 }}>
                  {EMSD_ROOF_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`pill-btn ${drawnAreaSqM < 1 && manualAreaSqM === p.areaSqM ? 'active' : ''}`}
                      onClick={() => {
                        onClearSolarPolygon?.();
                        setManualAreaSqM(p.areaSqM);
                      }}
                      style={{ fontSize: 10, padding: '1px 6px' }}
                    >
                      {p.zh.split('（')[0]} ({p.areaSqM}m²)
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Step 2: Tilt Angle, Orientation, Shading & Panel Efficiency */}
            <div className="stat-card" style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              <div>
                <div style={{ fontSize: 10.8, fontWeight: 800, color: '#334155', marginBottom: 4 }}>
                  📐 {isZh ? `太陽能板傾角：${tiltDeg}°（香港年發電最佳約 20°）` : `Tilt Angle: ${tiltDeg}°`}
                </div>
                <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                  {EMSD_TILT_ANGLES.map((deg) => (
                    <button
                      key={deg}
                      type="button"
                      className={`pill-btn ${tiltDeg === deg ? 'active' : ''}`}
                      onClick={() => setTiltDeg(deg)}
                      style={{ fontSize: 10.2, padding: '2px 6px' }}
                    >
                      {deg}°
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 10.8, fontWeight: 800, color: '#334155', marginBottom: 4 }}>
                  🧭 {isZh ? '太陽能板朝向（8 方位）' : 'Panel Orientation (8 Directions)'}
                </div>
                <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                  {EMSD_ORIENTATIONS.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      className={`pill-btn ${orientationDeg === o.deg ? 'active' : ''}`}
                      onClick={() => setOrientationDeg(o.deg)}
                      style={{ fontSize: 10.2, padding: '2px 7px' }}
                    >
                      {isZh ? o.zh : o.en}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <div>
                  <label style={{ fontSize: 10.2, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 2 }}>
                    {isZh ? '周邊遮擋環境' : 'Shading Condition'}
                  </label>
                  <select
                    value={shadingId}
                    onChange={(e) => setShadingId(e.target.value)}
                    style={{ width: '100%', padding: '4px 6px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 10.8 }}
                  >
                    {EMSD_SHADING_LEVELS.map((s) => (
                      <option key={s.id} value={s.id}>{isZh ? s.zh : s.en}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 10.2, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 2 }}>
                    {isZh ? '太陽能板效率' : 'PV Efficiency'}
                  </label>
                  <select
                    value={panelEff}
                    onChange={(e) => setPanelEff(Number(e.target.value))}
                    style={{ width: '100%', padding: '4px 6px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 10.8 }}
                  >
                    <option value={0.18}>{isZh ? '標準多晶矽 (18%)' : 'Standard 18%'}</option>
                    <option value={0.21}>{isZh ? '高效單晶矽 (21% · 主流)' : 'Mono 21% (Common)'}</option>
                    <option value={0.225}>{isZh ? 'N-Type TOPCon (22.5%)' : 'N-Type 22.5%'}</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Warnings per EMSD Official Criteria */}
            {(pvResult.isShadowExcluded || pvResult.isTooSmall) && (
              <div style={{ padding: '7px 9px', borderRadius: 8, background: '#fef2f2', border: '1px solid #fca5a5', fontSize: 10.8, color: '#991b1b', fontWeight: 700 }}>
                ⚠️ {pvResult.isTooSmall
                  ? (isZh ? '所選面積小於 3 m²（EMSD 最低安裝門檻為 3 m² / 約 2 塊面板）。' : 'Area < 3 m² minimum threshold.')
                  : (isZh ? '年太陽輻照度低於 800 kWh/m²（屬 EMSD 嚴重陰影排除區，發電效益偏低）。' : 'Irradiation < 800 kWh/m²/yr shadow exclusion zone.')}
              </div>
            )}

            {/* Step 3: EMSD Official Output KPIs */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              <div className="stat-card" style={{ padding: '7px 9px', background: '#fffbeb', borderColor: '#fde68a' }}>
                <div style={{ fontSize: 10, color: '#92400e' }}>{isZh ? '年平均太陽輻照度' : 'Annual Irradiation'}</div>
                <div className="num" style={{ fontSize: 14, fontWeight: 900, color: '#b45309' }}>
                  {pvResult.annualIrr.toLocaleString()} <span style={{ fontSize: 10, fontWeight: 700 }}>kWh/m²</span>
                </div>
              </div>
              <div className="stat-card" style={{ padding: '7px 9px', background: '#f0fdfa', borderColor: '#99f6e4' }}>
                <div style={{ fontSize: 10, color: '#0f766e' }}>{isZh ? `適合安裝面積 (UF ${Math.round(pvResult.utilFactor * 100)}%)` : 'Suitable PV Area'}</div>
                <div className="num" style={{ fontSize: 14, fontWeight: 900, color: '#0f766e' }}>
                  {pvResult.suitableAreaSqM} m² <span style={{ fontSize: 10, fontWeight: 700 }}>({pvResult.panelCount}塊)</span>
                </div>
              </div>
              <div className="stat-card" style={{ padding: '7px 9px', background: '#eff6ff', borderColor: '#bfdbfe' }}>
                <div style={{ fontSize: 10, color: '#1d4ed8' }}>{isZh ? '預計裝機容量' : 'Installed Capacity'}</div>
                <div className="num" style={{ fontSize: 15, fontWeight: 900, color: '#1d4ed8' }}>
                  {pvResult.installedKw} <span style={{ fontSize: 10.5, fontWeight: 700 }}>kW</span>
                </div>
              </div>
              <div className="stat-card" style={{ padding: '7px 9px', background: '#ecfdf5', borderColor: '#a7f3d0' }}>
                <div style={{ fontSize: 10, color: '#047857' }}>{isZh ? '預計每年發電量 (PR 0.75)' : 'Annual Generation'}</div>
                <div className="num" style={{ fontSize: 15, fontWeight: 900, color: '#047857' }}>
                  {pvResult.annualKwh.toLocaleString()} <span style={{ fontSize: 10.5, fontWeight: 700 }}>度</span>
                </div>
              </div>
            </div>

            {/* 12-Month Generation Distribution Bar Chart */}
            <div className="stat-card" style={{ padding: '8px 10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 10.8, fontWeight: 800, color: '#334155' }}>
                  📊 {isZh ? '12 個月預計發電量分佈（度 / kWh）' : 'Monthly PV Generation (kWh)'}
                </span>
                <span style={{ fontSize: 10, color: '#15803d', fontWeight: 700 }}>
                  🌱 減碳 {pvResult.co2SavedKg.toLocaleString()} kg（≈{pvResult.equivTrees}棵樹）
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 3, alignItems: 'end', height: 58 }}>
                {pvResult.monthlyKwh.map((m) => {
                  const hPct = Math.max(12, Math.round((m.kwh / maxMonthlyKwh) * 100));
                  return (
                    <div key={m.m} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }} title={`${m.zh}: ${m.kwh.toLocaleString()} kWh`}>
                      <div style={{ width: '100%', height: `${hPct}%`, background: m.m >= 6 && m.m <= 9 ? '#f59e0b' : '#38bdf8', borderRadius: '3px 3px 0 0' }} />
                      <span style={{ fontSize: 8.5, color: '#64748b', marginTop: 2 }}>{m.m}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Step 4: Hong Kong FiT Income & Payback Calculator */}
            <div className="stat-card" style={{ background: 'linear-gradient(135deg, #ecfdf5 0%, #eff6ff 100%)', borderColor: '#6ee7b7' }}>
              <div style={{ fontSize: 11.8, fontWeight: 800, color: '#065f46', marginBottom: 5 }}>
                💰 {isZh ? '香港上網電價 (FiT) 收入與回本期計算機' : 'HK Feed-in Tariff (FiT) & Payback Calculator'}
              </div>
              <div style={{ fontSize: 10.5, color: '#334155', marginBottom: 6 }}>
                {isZh ? `適用中電／港燈現行費率（至 2033 年底）：` : 'Applicable FiT Tier: '}
                <strong>{pvResult.fitTierZh}</strong>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 7 }}>
                <div style={{ background: '#ffffff', borderRadius: 8, padding: '6px 8px', border: '1px solid #a7f3d0' }}>
                  <div style={{ fontSize: 10, color: '#047857' }}>{isZh ? '預計每年上網電價收入' : 'Annual FiT Income'}</div>
                  <div className="num" style={{ fontSize: 15, fontWeight: 900, color: '#047857' }}>
                    HK${pvResult.annualFitIncomeHkd.toLocaleString()}
                  </div>
                  <div style={{ fontSize: 9.8, color: '#64748b' }}>
                    ≈ HK${pvResult.monthlyFitIncomeHkd.toLocaleString()}／月
                  </div>
                </div>
                <div style={{ background: '#ffffff', borderRadius: 8, padding: '6px 8px', border: '1px solid #bfdbfe' }}>
                  <div style={{ fontSize: 10, color: '#1d4ed8' }}>{isZh ? '簡單投資回本期 / 年化回報' : 'Simple Payback / ROI'}</div>
                  <div className="num" style={{ fontSize: 15, fontWeight: 900, color: '#1d4ed8' }}>
                    {pvResult.paybackYears != null ? `${pvResult.paybackYears} 年` : '—'}
                  </div>
                  <div style={{ fontSize: 9.8, color: '#0f766e', fontWeight: 700 }}>
                    年化回報 ≈ {pvResult.annualRoiPct}%
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 5 }}>
                <label style={{ fontSize: 10.5, fontWeight: 700, color: '#334155' }}>
                  {isZh ? '安裝總成本 HK$（留空用市價估算）' : 'Install Cost HK$'}
                </label>
                <input
                  type="number"
                  placeholder={String(pvResult.estCostHkd)}
                  value={customCostInput}
                  onChange={(e) => setCustomCostInput(e.target.value)}
                  style={{ width: 108, padding: '3px 6px', borderRadius: 6, border: '1px solid #059669', fontSize: 11.2, fontWeight: 800, textAlign: 'right' }}
                />
              </div>
              <div style={{ fontSize: 10.4, color: '#065f46', fontWeight: 700 }}>
                📈 {isZh
                  ? `計至 2033 年底（尚餘約 ${pvResult.yearsTo2033} 年）累計淨收益：HK$${pvResult.netProfitTo2033Hkd.toLocaleString()}`
                  : `Est. net profit to end-2033 (${pvResult.yearsTo2033} yrs): HK$${pvResult.netProfitTo2033Hkd.toLocaleString()}`}
              </div>
              <div style={{ fontSize: 9.8, color: '#64748b', marginTop: 4, lineHeight: 1.45 }}>
                ※ 村屋天台支架連太陽能板高度不可逾 2.5 米（梯屋 1.5 米），面積一般建議不超過天台一半並須符合屋宇署及機電工程署指引。
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SOLAR DAYLIGHT & SHADOW GEOMETRY */}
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

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 7, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <label style={{ fontSize: 10.5, color: '#78350f', fontWeight: 700 }}>{isZh ? '日期' : 'Date'}</label>
                  <input
                    type="date"
                    value={simConfig.dateStr || new Date().toISOString().slice(0, 10)}
                    onChange={(e) => setSimConfig((p) => ({ ...p, dateStr: e.target.value }))}
                    style={{ padding: '2px 6px', borderRadius: 6, border: '1px solid #d97706', fontSize: 11, fontWeight: 700 }}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ padding: '2px 7px', fontSize: 10.4, fontWeight: 800, background: '#f59e0b', borderColor: '#d97706', color: '#fff' }}
                  onClick={() => {
                    const now = new Date();
                    const hkt = new Date(now.getTime() + (now.getTimezoneOffset() + 480) * 60000);
                    const dateStr = `${hkt.getFullYear()}-${String(hkt.getMonth() + 1).padStart(2, '0')}-${String(hkt.getDate()).padStart(2, '0')}`;
                    const hr = Number((hkt.getHours() + hkt.getMinutes() / 60).toFixed(2));
                    setSimConfig((p) => ({ ...p, dateStr, hour: hr }));
                  }}
                >
                  ☀️ {isZh ? '同步實時太陽位置' : 'Live HKT Sun'}
                </button>
              </div>

              <div style={{ marginTop: 7 }}>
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

        {/* TAB 3: LIVE WIND FIELD + WEATHER RADAR + WIND FLOW SIMULATION */}
        {tab === 'wind' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="stat-card" style={{ background: '#f0f9ff', borderColor: '#bae6fd' }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#0369a1', marginBottom: 4 }}>
                🌬️ {isZh ? '天文台 30 站實時風力場 & 實時降雨天氣雷達圖' : 'HKO 30-Station Live Wind Field & Weather Radar'}
              </div>
              <div style={{ fontSize: 10.8, color: '#334155', lineHeight: 1.5 }}>
                {isZh
                  ? '直接串接香港天文台 30 個自動氣象站 10 分鐘實時風向、風速與陣風，以 IDW 插值繪製全港動態風力流場，並可疊加多普勒降雨雷達動畫天氣圖。'
                  : 'Streams live 10-minute wind direction, speed & gusts from 30 HKO stations with IDW vector field + animated Doppler rain radar.'}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6, fontSize: 10, fontWeight: 700 }}>
                <span style={{ color: '#16a34a' }}>● &lt;12 km/h 微風</span>
                <span style={{ color: '#0d9488' }}>● 12–21 和緩</span>
                <span style={{ color: '#0284c7' }}>● 22–40 清勁</span>
                <span style={{ color: '#ea580c' }}>● 41–62 強風(3號)</span>
                <span style={{ color: '#dc2626' }}>● 63+ 烈風(8號)</span>
              </div>
            </div>

            <div className="stat-card" style={{ background: '#f8fafc', borderColor: '#cbd5e1' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 800, color: '#0f172a' }}>
                  <Wind size={14} color="#0284c7" />
                  {isZh ? '情景風向流場模擬（自訂吹來方向）' : 'Scenario Wind Direction Simulator'}
                </span>
                <span className="num" style={{ fontSize: 11.5, fontWeight: 800, color: '#0284c7' }}>
                  {simConfig.windDeg}° ({degToCompassZh(simConfig.windDeg).split(' ')[0]}) · {simConfig.windKts} kt
                </span>
              </div>

              <div style={{ marginTop: 8 }}>
                <label style={{ fontSize: 10.5, color: '#334155', fontWeight: 700, display: 'block', marginBottom: 3 }}>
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

        {/* TAB 4: HONG KONG FENG SHUI & 2026 NINE FLYING STARS */}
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
