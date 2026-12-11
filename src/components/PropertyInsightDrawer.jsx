import { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ExternalLink,
  Home,
  MapPin,
  Plus,
  Search,
  ShieldAlert,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import {
  HK_HOS_GSH_PRICES,
  OBSTRUCTION_PRESETS,
  SAMPLE_ESTATES,
  WINDOW_FACINGS,
  computeWindowSunlightReport,
} from '../data/hkPropertyInsightData';
import { MTR_STATION_LIST } from '../data/mtrData';
import { searchHkGovAddress } from '../services/cityLiveApi';
import { haversineKm } from '../utils/metrics';

export default function PropertyInsightDrawer({
  lang,
  initialTab = 'sunlight',
  onFocusMap,
  onSyncSolarMap,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [tab, setTab] = useState(initialTab); // 'sunlight' | 'check' | 'hos'

  // Active target address / building
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [target, setTarget] = useState(SAMPLE_ESTATES[0]);

  // Unit sunlight parameters
  const [floor, setFloor] = useState(12);
  const [facingDeg, setFacingDeg] = useState(225); // SW default
  const [obsId, setObsId] = useState('mid');
  const [dateStr, setDateStr] = useState(() => new Date().toISOString().slice(0, 10));

  // Pre-purchase comparison list (up to 3 buildings)
  const [compareList, setCompareList] = useState([SAMPLE_ESTATES[0], SAMPLE_ESTATES[1]]);

  // HOS/GSH filter
  const [hosQuery, setHosQuery] = useState('');

  const obs = OBSTRUCTION_PRESETS.find((o) => o.id === obsId) || OBSTRUCTION_PRESETS[1];

  const report = useMemo(
    () =>
      computeWindowSunlightReport({
        lat: target.lat,
        lng: target.lng,
        floor,
        facingDeg,
        oppHeightAboveM: obs.oppHeightAboveM,
        oppDistM: obs.oppDistM,
        dateStr,
      }),
    [target.lat, target.lng, floor, facingDeg, obs.oppHeightAboveM, obs.oppDistM, dateStr]
  );

  const nearestMtr = useMemo(() => {
    let best = null;
    for (const st of MTR_STATION_LIST) {
      if (!Number.isFinite(st.lat) || !Number.isFinite(st.lng)) continue;
      const km = haversineKm([target.lat, target.lng], [st.lat, st.lng]);
      if (!best || km < best.km) best = { ...st, km };
    }
    return best;
  }, [target.lat, target.lng]);

  const maxMoHrs = useMemo(
    () => Math.max(1, ...report.monthly.map((m) => m.hrs)),
    [report.monthly]
  );

  const filteredHos = useMemo(() => {
    const q = hosQuery.trim().toLowerCase();
    if (!q) return HK_HOS_GSH_PRICES;
    return HK_HOS_GSH_PRICES.filter(
      (h) =>
        h.zh.toLowerCase().includes(q) ||
        h.en.toLowerCase().includes(q) ||
        h.distZh.toLowerCase().includes(q) ||
        h.type.toLowerCase().includes(q)
    );
  }, [hosQuery]);

  const handleSearch = async (e) => {
    e?.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    try {
      const res = await searchHkGovAddress(q);
      setSearchResults(res || []);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const selectAddress = (item) => {
    const picked = {
      zh: item.zh || item.nameZh || item.addrZh || '已選香港地址',
      en: item.en || item.nameEn || item.addrEn || 'Selected HK Address',
      lat: item.lat,
      lng: item.lng,
      distZh: item.distZh || '香港',
      schoolNet: item.schoolNet || '請查校網圖層',
      ageYr: item.ageYr || null,
      oc: item.oc || '可開啟全港樓宇圖層查核法團',
    };
    setTarget(picked);
    setSearchResults([]);
    if (Number.isFinite(picked.lat) && Number.isFinite(picked.lng)) {
      onFocusMap?.(picked.lat, picked.lng, 16);
      onSyncSolarMap?.(picked.lat, picked.lng, dateStr);
    }
  };

  const addToCompare = () => {
    setCompareList((prev) => {
      if (prev.some((x) => x.zh === target.zh)) return prev;
      return [...prev.slice(-2), target];
    });
  };

  const facingMeta = WINDOW_FACINGS.find((f) => f.deg === facingDeg) || WINDOW_FACINGS[5];

  return (
    <aside className="inspector" aria-label="HK Unit Sunlight, Building Due Diligence & HOS Price Explorer">
      <div className="sheet-handle" />
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0b5cab', fontWeight: 800 }}>
            <Building2 size={13} />
            {isZh ? '睇樓日照分析 · 落訂前查核 · 居屋成交價' : 'Unit Sunlight · Address Check · HOS Prices'}
          </span>
          <button className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }} aria-label="Close">
            <X size={14} />
          </button>
        </div>

        <h2 className="inspector-title" style={{ fontSize: 15.5 }}>
          {isZh ? '睇樓日照與大廈查核（全免費無限查）' : 'HK Property Sunlight & Due Diligence'}
        </h2>

        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
          {[
            { id: 'sunlight', zh: '☀️ 逐層日照/西斜', en: 'Unit Sunlight' },
            { id: 'check', zh: '🏢 落訂前查核/對比', en: 'Address Check' },
            { id: 'hos', zh: '🏠 居屋/綠置居價', en: 'HOS/GSH Prices' },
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
        {/* Universal HK Gov ALS Address Search (for Sunlight & Address Check tabs) */}
        {tab !== 'hos' && (
          <div className="stat-card" style={{ background: '#f8fafc', borderColor: '#cbd5e1', padding: '8px 9px' }}>
            <form onSubmit={handleSearch} style={{ display: 'flex', gap: 5 }}>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isZh ? '輸入任何香港屋苑、大廈或街道地址（地政總署 ALS）...' : 'Search any HK building or address (LandsD ALS)...'}
                style={{ flex: 1, padding: '5px 8px', borderRadius: 7, border: '1px solid #cbd5e1', fontSize: 11.5 }}
              />
              <button type="submit" className="btn btn-primary btn-sm" disabled={searching} style={{ padding: '4px 10px', fontSize: 11 }}>
                <Search size={12} /> {searching ? '...' : isZh ? '查' : 'Go'}
              </button>
            </form>

            {searchResults.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6, maxHeight: 140, overflowY: 'auto' }}>
                {searchResults.slice(0, 5).map((r, i) => (
                  <button
                    key={i}
                    type="button"
                    className="child-row"
                    onClick={() => selectAddress(r)}
                    style={{ textAlign: 'left', fontSize: 11, padding: '4px 7px' }}
                  >
                    <MapPin size={11} color="#0b5cab" style={{ flexShrink: 0 }} />
                    <span>{r.zh || r.addrZh || r.en}</span>
                  </button>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
              {SAMPLE_ESTATES.map((es) => (
                <button
                  key={es.zh}
                  type="button"
                  className={`pill-btn ${target.zh === es.zh ? 'active' : ''}`}
                  onClick={() => selectAddress(es)}
                  style={{ fontSize: 9.8, padding: '1px 6px' }}
                >
                  {es.zh.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* TAB 1: UNIT FLOOR & WINDOW SUNLIGHT + WEST-SUN REPORT */}
        {tab === 'sunlight' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div className="stat-card" style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <strong style={{ fontSize: 12.5, color: '#0f172a' }}>
                  📍 {isZh ? target.zh : target.en}
                </strong>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ padding: '2px 7px', fontSize: 10.2, color: '#b45309', borderColor: '#fcd34d', background: '#fffbeb' }}
                  onClick={() => onSyncSolarMap?.(target.lat, target.lng, dateStr)}
                >
                  <Sun size={11} /> {isZh ? '地圖顯示太陽射線' : 'Show on Map'}
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>
                  <label style={{ fontSize: 10.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 2 }}>
                    {isZh ? `單位樓層：${floor} 樓` : `Floor: ${floor}/F`}
                  </label>
                  <input
                    type="range"
                    min={1}
                    max={60}
                    value={floor}
                    onChange={(e) => setFloor(Number(e.target.value))}
                    style={{ width: '100%', accentColor: '#0b5cab' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 10.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 2 }}>
                    {isZh ? '分析日期' : 'Date'}
                  </label>
                  <input
                    type="date"
                    value={dateStr}
                    onChange={(e) => setDateStr(e.target.value)}
                    style={{ width: '100%', padding: '3px 6px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 11 }}
                  />
                </div>
              </div>

              <div>
                <div style={{ fontSize: 10.5, fontWeight: 700, color: '#475569', marginBottom: 4 }}>
                  🧭 {isZh ? `單位窗戶朝向：向${facingMeta.zh} (${facingDeg}°)` : `Window Facing: ${facingMeta.en}`}
                </div>
                <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                  {WINDOW_FACINGS.map((f) => (
                    <button
                      key={f.deg}
                      type="button"
                      className={`pill-btn ${facingDeg === f.deg ? 'active' : ''}`}
                      onClick={() => setFacingDeg(f.deg)}
                      style={{ fontSize: 10.2, padding: '2px 7px' }}
                    >
                      {isZh ? f.zh : f.en}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label style={{ fontSize: 10.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 3 }}>
                  🏙️ {isZh ? '對面鄰廈遮擋環境' : 'Surrounding Building Obstruction'}
                </label>
                <select
                  value={obsId}
                  onChange={(e) => setObsId(e.target.value)}
                  style={{ width: '100%', padding: '4px 7px', borderRadius: 7, border: '1px solid #cbd5e1', fontSize: 11 }}
                >
                  {OBSTRUCTION_PRESETS.map((o) => (
                    <option key={o.id} value={o.id}>{isZh ? o.zh : o.en}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* KongInsight-style Direct Sunlight Report Card */}
            <div className="stat-card" style={{ background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)', borderColor: '#f59e0b' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontSize: 11, fontWeight: 800, color: '#92400e' }}>
                  ☀️ {isZh ? `${floor} 樓 · 向${facingMeta.zh} 今日直射日照` : `${floor}/F ${facingMeta.en} Direct Sun`}
                </span>
                <span style={{ fontSize: 10, color: '#78350f' }}>
                  此朝向理論最多 {report.todayMaxZh}
                </span>
              </div>
              <div className="num" style={{ fontSize: 22, fontWeight: 900, color: '#b45309', marginTop: 2 }}>
                {report.todayDirectZh}
              </div>

              {/* 06:00 - 18:00 Direct Sunlight Bar */}
              <div style={{ marginTop: 8 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(24, 1fr)', gap: 1, height: 16, borderRadius: 4, overflow: 'hidden', background: '#e2e8f0' }}>
                  {report.timelineSlots.map((s) => (
                    <div
                      key={s.mins}
                      title={`${s.label} — ${s.state === 'sun' ? '直射陽光' : s.state === 'blocked' ? '鄰廈遮擋' : '太陽在牆後'}`}
                      style={{
                        background:
                          s.state === 'sun'
                            ? '#f59e0b'
                            : s.state === 'blocked'
                            ? '#ef4444'
                            : '#cbd5e1',
                      }}
                    />
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9.5, color: '#78350f', marginTop: 2 }}>
                  <span>06:00</span><span>09:00</span><span>12:00</span><span>15:00</span><span>18:00</span>
                </div>
                <div style={{ display: 'flex', gap: 10, fontSize: 9.8, marginTop: 4, color: '#475569' }}>
                  <span><b style={{ color: '#f59e0b' }}>■</b> 直射陽光</span>
                  <span><b style={{ color: '#ef4444' }}>■</b> 鄰廈遮擋 ({report.todayBlockedZh})</span>
                  <span><b style={{ color: '#94a3b8' }}>■</b> 太陽在牆後</span>
                </div>
              </div>

              <div style={{ fontSize: 11, color: '#0f172a', marginTop: 7, fontWeight: 700 }}>
                有直射陽光時段：{report.todayRanges.length ? report.todayRanges.join(' · ') : '全日無直射陽光'}
              </div>
            </div>

            {/* Summer West-Sun & Solstices */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              <div className="stat-card" style={{ padding: '7px 9px', background: report.westSunGrade.bg, borderColor: report.westSunGrade.color }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: report.westSunGrade.color }}>🔥 夏天 6–9 月下晝西斜</div>
                <div style={{ fontSize: 11.5, fontWeight: 800, color: '#0f172a', marginTop: 2 }}>{report.westSunGrade.zh}</div>
                <div style={{ fontSize: 10, color: '#475569', marginTop: 2 }}>午後直射約 {report.westMinsZh}</div>
              </div>
              <div className="stat-card" style={{ padding: '7px 9px' }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: '#0b5cab' }}>❄️ 冬至 vs ☀️ 夏至日照</div>
                <div style={{ fontSize: 11.5, fontWeight: 800, color: '#0f172a', marginTop: 2 }}>冬至 (12/21)：{report.winterSolsticeZh}</div>
                <div style={{ fontSize: 11.5, fontWeight: 800, color: '#b45309', marginTop: 2 }}>夏至 (06/21)：{report.summerSolsticeZh}</div>
              </div>
            </div>

            {/* Full 12-Month Direct Sunlight Chart */}
            <div className="stat-card" style={{ padding: '8px 10px' }}>
              <div style={{ fontSize: 10.8, fontWeight: 800, color: '#334155', marginBottom: 6 }}>
                📅 {isZh ? '全年 12 個月直射日照時數變化（小時／日）' : '12-Month Direct Sunlight (hrs/day)'}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 3, alignItems: 'end', height: 56 }}>
                {report.monthly.map((m) => {
                  const hPct = Math.max(8, Math.round((m.hrs / maxMoHrs) * 100));
                  return (
                    <div key={m.m} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }} title={`${m.m}月：${m.hrs} 小時/日`}>
                      <div style={{ width: '100%', height: `${hPct}%`, background: m.m >= 6 && m.m <= 9 ? '#ea580c' : '#f59e0b', borderRadius: '3px 3px 0 0' }} />
                      <span style={{ fontSize: 8.5, color: '#64748b', marginTop: 2 }}>{m.m}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PRE-PURCHASE ADDRESS DUE-DILIGENCE & SIDE-BY-SIDE COMPARE */}
        {tab === 'check' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div className="stat-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <strong style={{ fontSize: 12.8, color: '#0f172a' }}>🏢 {target.zh}</strong>
                <button type="button" className="btn btn-sm" onClick={addToCompare} style={{ fontSize: 10.2, padding: '2px 7px' }}>
                  <Plus size={11} /> 加入對比清單
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 11.2 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', paddingTop: 5 }}>
                  <span style={{ color: '#475569' }}>🚇 最近港鐵站</span>
                  <strong>{nearestMtr ? `${nearestMtr.zh}站（約 ${Math.round(nearestMtr.km * 1000)} 米）` : '—'}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', paddingTop: 5 }}>
                  <span style={{ color: '#475569' }}>🎓 地區／小學校網</span>
                  <strong>{target.distZh} · {target.schoolNet}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', paddingTop: 5 }}>
                  <span style={{ color: '#475569' }}>🏛️ 業主組織 / 法團</span>
                  <span style={{ color: '#15803d', fontWeight: 700 }}><CheckCircle2 size={11} style={{ verticalAlign: -1 }} /> {target.oc}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', paddingTop: 5 }}>
                  <span style={{ color: '#475569' }}>📅 估計入伙年份／樓齡</span>
                  <strong>{target.ageYr ? `${target.ageYr} 年（樓齡約 ${new Date().getFullYear() - target.ageYr} 年）` : '請查屋宇署百樓圖網'}</strong>
                </div>
              </div>

              {/* Official HK Gov Deep Verification Links */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5, marginTop: 4 }}>
                <a href="https://bravo.bd.gov.hk/" target="_blank" rel="noreferrer" className="btn btn-sm" style={{ justifyContent: 'center', fontSize: 10.4, textDecoration: 'none' }}>
                  屋宇署百樓圖網 / 命令 <ExternalLink size={10} />
                </a>
                <a href={`https://www.map.gov.hk/gm/map/s/3d`} target="_blank" rel="noreferrer" className="btn btn-sm" style={{ justifyContent: 'center', fontSize: 10.4, textDecoration: 'none' }}>
                  地政總署 3D 實景 <ExternalLink size={10} />
                </a>
                <a href="https://www.ozp.tpb.gov.hk/" target="_blank" rel="noreferrer" className="btn btn-sm" style={{ justifyContent: 'center', fontSize: 10.4, textDecoration: 'none' }}>
                  城規會法定圖則 OZP <ExternalLink size={10} />
                </a>
                <a href="https://konginsight.com/tc/" target="_blank" rel="noreferrer" className="btn btn-sm" style={{ justifyContent: 'center', fontSize: 10.4, textDecoration: 'none' }}>
                  KongInsight 原站 <ExternalLink size={10} />
                </a>
              </div>
            </div>

            {/* Side-by-Side Comparison List */}
            <div className="stat-card">
              <div style={{ fontSize: 11.5, fontWeight: 800, color: '#0f172a', marginBottom: 6 }}>
                📋 落訂前並排比較清單（{compareList.length}/3）
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {compareList.map((c) => (
                  <div key={c.zh} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '5px 8px', borderRadius: 7, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 11 }}>
                    <div>
                      <div style={{ fontWeight: 800 }}>{c.zh}</div>
                      <div style={{ fontSize: 10, color: '#64748b' }}>
                        {c.distZh} · {c.schoolNet} · {c.ageYr ? `${new Date().getFullYear() - c.ageYr}年樓齡` : '樓齡待查'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCompareList((prev) => prev.filter((x) => x.zh !== c.zh))}
                      style={{ border: 'none', background: 'transparent', color: '#dc2626', cursor: 'pointer' }}
                      aria-label="Remove"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Public Data Limitations Warning */}
            <div style={{ padding: '8px 10px', borderRadius: 8, background: '#fef2f2', border: '1px solid #fecaca', fontSize: 10.5, color: '#991b1b', lineHeight: 1.55 }}>
              <div style={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 4, marginBottom: 3 }}>
                <ShieldAlert size={13} /> 落訂前必睇：公開數據查唔到嘅關鍵事項
              </div>
              1. <b>土地查冊（田土廳）</b>：按揭、押記、釘契、業權人及遺產承辦。<br />
              2. <b>屋宇署批准圖則</b>：單位內部有否拆主力牆、改廚廁位（影響銀行估價及按揭批核）。<br />
              3. <b>大廈公契 (DMC)</b>：可否養寵物、商業用途限制及大維修分攤比例。
            </div>
          </div>
        )}

        {/* TAB 3: HOS / GSH FIRST-SALE PRICE EXPLORER */}
        {tab === 'hos' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <input
              type="text"
              value={hosQuery}
              onChange={(e) => setHosQuery(e.target.value)}
              placeholder={isZh ? '搜尋居屋／綠置居屋苑名或地區（如：啟德、兆湖苑、屯門）...' : 'Filter HOS/GSH estate or district...'}
              style={{ width: '100%', padding: '6px 9px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 11.5 }}
            />
            <div style={{ fontSize: 10.3, color: '#64748b' }}>
              資料來源：香港房屋委員會 2019–2024 期居屋及綠置居首次出售價目參考（非二手市價）
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {filteredHos.map((h) => (
                <div key={h.id} className="stat-card" style={{ padding: '8px 10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                    <div>
                      <div style={{ fontSize: 12.2, fontWeight: 800, color: '#0f172a' }}>
                        <Home size={12} style={{ verticalAlign: -1, marginRight: 4, color: '#0f766e' }} />
                        {isZh ? h.zh : h.en}{' '}
                        <span style={{ fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 999, background: '#eef2ff', color: '#4338ca' }}>
                          {h.type} · {h.discount}
                        </span>
                      </div>
                      <div style={{ fontSize: 10.5, color: '#475569', marginTop: 2 }}>
                        {h.distZh} · 面積 {h.areaSqFt} 呎 · 共 {h.units.toLocaleString()} 伙
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div className="num" style={{ fontSize: 12, fontWeight: 800, color: '#0b5cab' }}>HK${h.priceWan}</div>
                      <div className="num" style={{ fontSize: 10, color: '#64748b' }}>平均 ${h.psf}/呎</div>
                    </div>
                  </div>
                  <div style={{ marginTop: 5, textAlign: 'right' }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ padding: '2px 7px', fontSize: 10, color: '#0369a1' }}
                      onClick={() => onFocusMap?.(h.lat, h.lng, 16)}
                    >
                      <MapPin size={10} /> {isZh ? '地圖定位' : 'Map'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
