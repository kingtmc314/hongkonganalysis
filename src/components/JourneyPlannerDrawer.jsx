import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Clock,
  Footprints,
  LocateFixed,
  MapPin,
  Navigation,
  X,
} from 'lucide-react';
import { DISTRICTS, SUBDISTRICTS } from '../data/hkData';
import { MTR_STATION_LIST } from '../data/mtrData';
import { planHongKongJourney, resolveJourneyRealGeometry } from '../utils/journeyPlanner';

export default function JourneyPlannerDrawer({
  lang,
  userLocation,
  busStops,
  gmbStops,
  mtrGeoJson: mtrGeoJsonProp,
  initialDest,
  onSetJourneyOverlay,
  onLocateMe,
  onClose,
}) {
  const isZh = lang === 'zh';

  // Lazy-load curved MTR GeoJSON, Light Rail tracks/stations & Tram tracks
  const [loadedMtrGeo, setLoadedMtrGeo] = useState(null);
  const [lightRailData, setLightRailData] = useState(null);
  const [tramFerryData, setTramFerryData] = useState(null);
  const mtrGeoJson = mtrGeoJsonProp || loadedMtrGeo;

  useEffect(() => {
    let cancelled = false;
    if (!mtrGeoJsonProp && !loadedMtrGeo) {
      fetch('./data/hk-mtr-routes.geojson?v=7')
        .then((r) => (r.ok ? r.json() : null))
        .then((geo) => {
          if (!cancelled && geo) setLoadedMtrGeo(geo);
        })
        .catch(() => {});
    }
    if (!lightRailData) {
      fetch('./data/hk-light-rail.json?v=3')
        .then((r) => (r.ok ? r.json() : null))
        .then((lr) => {
          if (!cancelled && lr) setLightRailData(lr);
        })
        .catch(() => {});
    }
    if (!tramFerryData) {
      fetch('./data/hk-tram-ferry.json?v=4')
        .then((r) => (r.ok ? r.json() : null))
        .then((tf) => {
          if (!cancelled && tf) setTramFerryData(tf);
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [mtrGeoJsonProp, loadedMtrGeo, lightRailData, tramFerryData]);

  // Quick-searchable HK landmarks, MTR stations, 68 Light Rail stations, districts & subdistricts
  const places = useMemo(() => {
    const out = [];
    MTR_STATION_LIST.forEach((m) =>
      out.push({ id: `mtr-${m.code}`, zh: `港鐵${m.name_zh}站`, en: `MTR ${m.name_en}`, lat: m.lat, lng: m.lng })
    );
    (lightRailData?.stations || []).forEach((s) =>
      out.push({
        id: `lrt-${s.code}`,
        zh: `輕鐵${s.name_zh}站`,
        en: `LRT ${s.name_en}`,
        lat: s.lat,
        lng: s.lng,
      })
    );
    SUBDISTRICTS.forEach((s) =>
      out.push({ id: `sub-${s.id}`, zh: s.name_zh, en: s.name_en, lat: s.lat, lng: s.lng })
    );
    DISTRICTS.forEach((d) =>
      out.push({ id: `dist-${d.id}`, zh: d.name_zh, en: d.name_en, lat: d.center[0], lng: d.center[1] })
    );
    out.push(
      { id: 'hkia', zh: '香港國際機場 (一號客運大樓)', en: 'HK International Airport (T1)', lat: 22.3145, lng: 113.9365 },
      { id: 'hzmb', zh: '港珠澳大橋香港口岸', en: 'HZMB HK Port', lat: 22.3164, lng: 113.9511 },
      { id: 'szb', zh: '深圳灣口岸', en: 'Shenzhen Bay Control Point', lat: 22.50155, lng: 113.94518 },
      { id: 'hyw', zh: '香園圍 / 蓮塘口岸', en: 'Heung Yuen Wai Control Point', lat: 22.55188, lng: 114.15386 },
      { id: 'wek', zh: '香港高鐵西九龍站', en: 'West Kowloon High Speed Rail', lat: 22.3035, lng: 114.1652 }
    );
    return out;
  }, [lightRailData]);

  const [origin, setOrigin] = useState(() =>
    userLocation
      ? { zh: '📍 我的實時位置', en: '📍 My Live Location', lat: userLocation.lat, lng: userLocation.lng }
      : { zh: '港鐵中環站', en: 'MTR Central', lat: 22.2819, lng: 114.1592 }
  );
  const [dest, setDest] = useState(
    () =>
      initialDest || {
        zh: '港鐵旺角站',
        en: 'MTR Mong Kok',
        lat: 22.3193,
        lng: 114.1694,
      }
  );
  const [pickingFor, setPickingFor] = useState(null); // null | 'origin' | 'dest'
  const [placeQuery, setPlaceQuery] = useState('');
  const [modeFilter, setModeFilter] = useState('all'); // all | mixed | rail | road | private
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [resolvedMap, setResolvedMap] = useState({});
  const [resolvingKey, setResolvingKey] = useState(null);
  const resolvedRef = useRef({});

  useEffect(() => {
    if (initialDest) {
      setDest({
        zh: initialDest.name_zh || initialDest.zh || initialDest.name || '目的地',
        en: initialDest.name_en || initialDest.en || initialDest.name || 'Destination',
        lat: Number(initialDest.lat),
        lng: Number(initialDest.lng),
      });
    }
  }, [initialDest]);

  const placeMatches = useMemo(() => {
    const q = placeQuery.trim().toLowerCase();
    return places
      .filter((p) => !q || `${p.zh} ${p.en}`.toLowerCase().includes(q))
      .slice(0, 22);
  }, [places, placeQuery]);

  const plans = useMemo(
    () => planHongKongJourney({ origin, dest, busStops, gmbStops, lightRailData, tramFerryData, mtrGeoJson, lang }),
    [origin, dest, busStops, gmbStops, lightRailData, tramFerryData, mtrGeoJson, lang]
  );

  const filteredPlans = useMemo(() => {
    if (modeFilter === 'all') return plans;
    return plans.filter((p) => {
      const subs = p.subModes || [p.mode];
      if (modeFilter === 'mixed') return Boolean(p.isMixed);
      if (modeFilter === 'rail') {
        return subs.some((m) => m === 'mtr' || m === 'lrt' || m === 'tram');
      }
      if (modeFilter === 'road') {
        return subs.some((m) => m === 'bus' || m === 'gmb');
      }
      if (modeFilter === 'private') {
        return p.mode === 'taxi' || p.mode === 'walk';
      }
      return true;
    });
  }, [plans, modeFilter]);

  const buildPlanKey = (p) =>
    `${origin?.lat?.toFixed(5)},${origin?.lng?.toFixed(5)}|${dest?.lat?.toFixed(5)},${dest?.lng?.toFixed(5)}|${p.id}|${mtrGeoJson ? '1' : '0'}${lightRailData ? '1' : '0'}${tramFerryData ? '1' : '0'}|${lang}`;

  useEffect(() => {
    if (!plans.length) return;
    const pool = filteredPlans.length ? filteredPlans : plans;
    const chosen = pool.find((p) => p.id === selectedPlanId) || pool[0];
    setSelectedPlanId(chosen.id);

    const k = buildPlanKey(chosen);
    const cached = resolvedRef.current[k];
    if (cached) {
      onSetJourneyOverlay?.({ origin, dest, plan: cached });
      return;
    }

    onSetJourneyOverlay?.({ origin, dest, plan: chosen });
    let cancelled = false;
    setResolvingKey(k);
    resolveJourneyRealGeometry(chosen, { mtrGeoJson, lightRailData, tramFerryData, lang })
      .then((resolved) => {
        if (cancelled) return;
        resolvedRef.current[k] = resolved;
        setResolvedMap((prev) => ({ ...prev, [k]: resolved }));
        setResolvingKey((cur) => (cur === k ? null : cur));
        onSetJourneyOverlay?.({ origin, dest, plan: resolved });
      })
      .catch(() => {
        if (!cancelled) setResolvingKey((cur) => (cur === k ? null : cur));
      });

    return () => {
      cancelled = true;
    };
  }, [plans, filteredPlans, selectedPlanId, origin, dest, mtrGeoJson, lightRailData, tramFerryData, lang, onSetJourneyOverlay]);

  const [sheetPeek, setSheetPeek] = useState(false);

  const handleClose = () => {
    onSetJourneyOverlay?.(null);
    onClose();
  };

  const mixedCount = useMemo(() => plans.filter((p) => p.isMixed).length, [plans]);

  return (
    <aside className={`inspector ${sheetPeek ? 'sheet-peek' : ''}`} aria-label="Journey Time, Walking & Fare Calculator">
      <div
        className="sheet-handle"
        onClick={() => setSheetPeek((v) => !v)}
        title={isZh ? '點擊縮細／展開版面' : 'Tap to shrink or expand'}
      />
      <div className="inspector-header" style={sheetPeek ? { padding: '8px 12px 10px' } : undefined}>
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--accent-primary)', fontWeight: 700, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            <Navigation size={13} style={{ flexShrink: 0 }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {sheetPeek
                ? (isZh ? `${origin.zh} → ${dest.zh}` : `${origin.en} → ${dest.en}`)
                : (isZh ? '混合交通車程 · 輕鐵港鐵免費轉乘' : 'Multimodal Journey & Free Transfers')}
            </span>
          </span>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setSheetPeek((v) => !v)}
              style={{
                padding: '2px 7px',
                fontSize: 11,
                fontWeight: 700,
                background: sheetPeek ? '#0f172a' : '#eff6ff',
                color: sheetPeek ? '#ffffff' : '#1d4ed8',
                borderColor: sheetPeek ? '#0f172a' : '#93c5fd',
              }}
            >
              {sheetPeek ? (isZh ? '展開 ▴' : 'Expand ▴') : (isZh ? '🗺️ 縮細睇路線' : '🗺️ Shrink')}
            </button>
            <button className="btn btn-sm" onClick={handleClose} style={{ padding: '2px 5px' }}>
              <X size={14} />
            </button>
          </div>
        </div>

        {!sheetPeek && (
          <h2 className="inspector-title" style={{ fontSize: 16 }}>
            {isZh ? '🧭 車程 / 步行時間 / 車資計算' : '🧭 Travel Time & Fare Calculator'}
          </h2>
        )}

        {/* Origin & Destination Pickers */}
        <div style={{ display: sheetPeek ? 'none' : 'flex', flexDirection: 'column', gap: 5, marginTop: 8 }}>
          <div style={{ display: 'flex', gap: 5 }}>
            <button
              className="btn btn-sm"
              onClick={() => {
                setPickingFor(pickingFor === 'origin' ? null : 'origin');
                setPlaceQuery('');
              }}
              style={{ flex: 1, justifyContent: 'flex-start', textAlign: 'left', borderColor: pickingFor === 'origin' ? 'var(--accent-primary)' : undefined }}
            >
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#16a34a', flexShrink: 0 }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12 }}>
                {isZh ? `起點：${origin.zh}` : `From: ${origin.en}`}
              </span>
            </button>
            <button
              className="btn btn-sm"
              title={isZh ? '使用我的實時位置為起點' : 'Use Live GPS'}
              onClick={() => {
                if (userLocation) {
                  setOrigin({ zh: '📍 我的實時位置', en: '📍 My Live Location', lat: userLocation.lat, lng: userLocation.lng });
                  setPickingFor(null);
                } else {
                  onLocateMe?.(false);
                }
              }}
            >
              <LocateFixed size={13} color="#2563eb" />
            </button>
          </div>

          <div style={{ display: 'flex', gap: 5 }}>
            <button
              className="btn btn-sm"
              onClick={() => {
                setPickingFor(pickingFor === 'dest' ? null : 'dest');
                setPlaceQuery('');
              }}
              style={{ flex: 1, justifyContent: 'flex-start', textAlign: 'left', borderColor: pickingFor === 'dest' ? 'var(--accent-primary)' : undefined }}
            >
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#dc2626', flexShrink: 0 }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12 }}>
                {isZh ? `終點：${dest.zh}` : `To: ${dest.en}`}
              </span>
            </button>
            <button
              className="btn btn-sm"
              title={isZh ? '對調起點與終點' : 'Swap'}
              onClick={() => {
                const tmp = origin;
                setOrigin(dest);
                setDest(tmp);
              }}
            >
              <ArrowUpDown size={13} />
            </button>
          </div>
        </div>
      </div>

      <div className="inspector-body">
        {pickingFor ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <input
              type="text"
              value={placeQuery}
              onChange={(e) => setPlaceQuery(e.target.value)}
              placeholder={isZh ? `搜尋${pickingFor === 'origin' ? '起點' : '終點'}（港鐵/輕鐵/分區/口岸/機場）…` : 'Search MTR, LRT, area, airport, border…'}
              autoFocus
              style={{
                width: '100%',
                padding: '7px 10px',
                borderRadius: 8,
                border: '1px solid var(--border-med)',
                fontSize: 12.5,
                boxSizing: 'border-box',
              }}
            />
            {userLocation && pickingFor === 'origin' && (
              <button
                className="child-row"
                onClick={() => {
                  setOrigin({ zh: '📍 我的實時位置', en: '📍 My Live Location', lat: userLocation.lat, lng: userLocation.lng });
                  setPickingFor(null);
                }}
              >
                <span style={{ fontWeight: 700, color: '#2563eb' }}>📍 {isZh ? '使用現時裝置 GPS 位置' : 'Use Current GPS Location'}</span>
              </button>
            )}
            <div className="child-list">
              {placeMatches.map((p) => (
                <button
                  key={p.id}
                  className="child-row"
                  onClick={() => {
                    if (pickingFor === 'origin') setOrigin(p);
                    else setDest(p);
                    setPickingFor(null);
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <MapPin size={12} color="var(--accent-primary)" />
                    <span className="child-name">{isZh ? p.zh : p.en}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {isZh
                ? `共有 ${plans.length} 個方案（含混合轉乘、首尾步行及實時車費優惠）`
                : `${plans.length} multimodal options (walk + mixed transfers + fare)`}
            </div>

            {/* Category Filter Pills */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {[
                { key: 'all', label: isZh ? `全部 (${plans.length})` : `All (${plans.length})` },
                { key: 'mixed', label: isZh ? `🔀 混合轉乘 (${mixedCount})` : `🔀 Mixed (${mixedCount})` },
                { key: 'rail', label: isZh ? '🚇 鐵路/輕鐵' : '🚇 Rail/LRT' },
                { key: 'road', label: isZh ? '🚌 巴士/小巴' : '🚌 Bus/GMB' },
                { key: 'private', label: isZh ? '🚕 的士/步行' : '🚕 Taxi/Walk' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  className={`pill-btn ${modeFilter === tab.key ? 'active' : ''}`}
                  style={{ padding: '2px 7px', fontSize: 10.5 }}
                  onClick={() => setModeFilter(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {filteredPlans.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 18, fontSize: 12, color: 'var(--text-muted)' }}>
                <div>{isZh ? '此分類暫無合適路線方案' : 'No matching plans in this filter'}</div>
                <button className="btn btn-sm" style={{ marginTop: 6 }} onClick={() => setModeFilter('all')}>
                  {isZh ? '顯示全部方案' : 'Show All'}
                </button>
              </div>
            ) : (
              filteredPlans.map((rawPlan) => {
                const k = buildPlanKey(rawPlan);
                const p = resolvedMap[k] || rawPlan;
                const active = p.id === selectedPlanId;
                const isResolving = resolvingKey === k;
                return (
                  <div
                    key={p.id}
                    onClick={() => {
                      setSelectedPlanId(p.id);
                      onSetJourneyOverlay?.({ origin, dest, plan: p });
                    }}
                    style={{
                      borderRadius: 11,
                      padding: '9px 11px',
                      cursor: 'pointer',
                      border: active ? `2px solid ${p.color}` : '1px solid var(--border-subtle)',
                      background: active ? `${p.color}0a` : 'var(--bg-surface)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontWeight: 800, fontSize: 12.5, color: p.color }}>{p.badge}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                        <span className="num" style={{ fontWeight: 800, fontSize: 14, color: 'var(--text-primary)' }}>
                          <Clock size={12} style={{ verticalAlign: -1, marginRight: 2 }} />
                          {p.totalMins} {isZh ? '分' : 'm'}
                        </span>
                        <span style={{ fontSize: 10.5, fontWeight: 700, color: '#0f766e', background: '#f0fdfa', border: '1px solid #99f6e4', padding: '1px 7px', borderRadius: 999 }}>
                          {p.fareText}
                        </span>
                      </div>
                    </div>

                    {/* Mixed-Transport Leg Chain Chips */}
                    {p.modeChips?.length > 0 && (
                      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 4, marginTop: 5 }}>
                        {p.modeChips.map((chip, cIdx) => (
                          <span key={`${chip.label}-${cIdx}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            {cIdx > 0 && <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 700 }}>→</span>}
                            <span
                              style={{
                                background: chip.color,
                                color: '#ffffff',
                                fontSize: 10,
                                fontWeight: 700,
                                padding: '1px 6px',
                                borderRadius: 999,
                              }}
                            >
                              {chip.emoji} {chip.label}
                            </span>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Free Interchange / Discount Pill */}
                    {p.discountBadge && (
                      <div style={{ marginTop: 5, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 800,
                            color: '#15803d',
                            background: '#dcfce7',
                            border: '1px solid #86efac',
                            padding: '1px 7px',
                            borderRadius: 999,
                          }}
                        >
                          {p.discountBadge}
                        </span>
                      </div>
                    )}

                    {p.fareBreakdown && (
                      <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 3 }}>
                        {p.fareBreakdown}
                      </div>
                    )}

                    <div style={{ fontSize: 12, fontWeight: 600, marginTop: 4 }}>{p.summary}</div>

                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                      {p.walkMins > 0 && (
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10.5, color: '#0d9488', fontWeight: 700 }}>
                          <Footprints size={11} />
                          <span>
                            {isZh ? `共步行約 ${p.walkMins} 分鐘 (${p.walkMeters}m)` : `Total walk ${p.walkMins}m (${p.walkMeters}m)`}
                          </span>
                        </div>
                      )}
                      {isResolving ? (
                        <span style={{ fontSize: 10, fontWeight: 700, color: '#0369a1', background: '#e0f2fe', padding: '1px 6px', borderRadius: 999 }}>
                          {isZh ? '⏳ 計算真實路線中…' : '⏳ Routing real path…'}
                        </span>
                      ) : p.geometrySource === 'real' ? (
                        <span style={{ fontSize: 10, fontWeight: 700, color: '#15803d', background: '#dcfce7', padding: '1px 6px', borderRadius: 999 }}>
                          {p.mode === 'mixed'
                            ? isZh
                              ? '🛣️ 已貼合真實路面 / 輕鐵及港鐵路軌'
                              : '🛣️ Real Multi-Mode Track & Road'
                            : isZh
                              ? '🛣️ 已貼合真實路面/鐵路'
                              : '🛣️ Real Road & Rail'}
                        </span>
                      ) : null}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 6, paddingTop: 6, borderTop: '1px dashed var(--border-subtle)' }}>
                      {p.steps.map((s, idx) => (
                        <div key={idx} style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                          {s}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
