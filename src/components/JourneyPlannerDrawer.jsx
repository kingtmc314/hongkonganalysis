import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Clock,
  Footprints,
  LocateFixed,
  MapPin,
  Navigation,
  TrainFront,
  X,
} from 'lucide-react';
import { DISTRICTS, SUBDISTRICTS } from '../data/hkData';
import { MTR_STATION_LIST } from '../data/mtrData';
import { planHongKongJourney } from '../utils/journeyPlanner';

export default function JourneyPlannerDrawer({
  lang,
  userLocation,
  busStops,
  gmbStops,
  initialDest,
  onSetJourneyOverlay,
  onLocateMe,
  onClose,
}) {
  const isZh = lang === 'zh';

  // Quick-searchable HK landmarks, MTR stations, districts & subdistricts
  const places = useMemo(() => {
    const out = [];
    MTR_STATION_LIST.forEach((m) =>
      out.push({ id: `mtr-${m.code}`, zh: `港鐵${m.name_zh}站`, en: `MTR ${m.name_en}`, lat: m.lat, lng: m.lng })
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
      { id: 'szb', zh: '深圳灣口岸', en: 'Shenzhen Bay Control Point', lat: 22.4995, lng: 113.9448 },
      { id: 'hyw', zh: '香園圍 / 蓮塘口岸', en: 'Heung Yuen Wai Control Point', lat: 22.5535, lng: 114.1526 },
      { id: 'wek', zh: '香港高鐵西九龍站', en: 'West Kowloon High Speed Rail', lat: 22.3035, lng: 114.1652 }
    );
    return out;
  }, []);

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
  const [selectedPlanId, setSelectedPlanId] = useState(null);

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
      .slice(0, 18);
  }, [places, placeQuery]);

  const plans = useMemo(
    () => planHongKongJourney({ origin, dest, busStops, gmbStops, lang }),
    [origin, dest, busStops, gmbStops, lang]
  );

  useEffect(() => {
    if (!plans.length) return;
    const chosen = plans.find((p) => p.id === selectedPlanId) || plans[0];
    setSelectedPlanId(chosen.id);
    onSetJourneyOverlay?.({ origin, dest, plan: chosen });
  }, [plans, selectedPlanId, origin, dest, onSetJourneyOverlay]);

  const handleClose = () => {
    onSetJourneyOverlay?.(null);
    onClose();
  };

  return (
    <aside className="inspector" aria-label="Journey Time, Walking & Fare Calculator">
      <div className="sheet-handle" />
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--accent-primary)', fontWeight: 700 }}>
            <Navigation size={13} />
            {isZh ? '智能車程 · 步行時間與車資估算' : 'Journey, Walk & Fare Planner'}
          </span>
          <button className="btn btn-sm" onClick={handleClose} style={{ padding: '2px 5px' }}>
            <X size={14} />
          </button>
        </div>

        <h2 className="inspector-title" style={{ fontSize: 16 }}>
          {isZh ? '🧭 車程 / 步行時間 / 車資計算' : '🧭 Travel Time & Fare Calculator'}
        </h2>

        {/* Origin & Destination Pickers */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 8 }}>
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
              placeholder={isZh ? `搜尋${pickingFor === 'origin' ? '起點' : '終點'}（港鐵/分區/口岸/機場）…` : 'Search MTR station, area, airport, border…'}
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
                ? `共有 ${plans.length} 個交通方案（含首尾步行、乘車時間及預計車費 · 點擊切換地圖路線）`
                : `${plans.length} multimodal options (walk + transit + fare)`}
            </div>

            {plans.map((p) => {
              const active = p.id === selectedPlanId;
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <span className="num" style={{ fontWeight: 800, fontSize: 14, color: 'var(--text-primary)' }}>
                        <Clock size={12} style={{ verticalAlign: -1, marginRight: 2 }} />
                        {p.totalMins} {isZh ? '分' : 'm'}
                      </span>
                      <span style={{ fontSize: 10.5, fontWeight: 700, color: '#0f766e', background: '#f0fdfa', border: '1px solid #99f6e4', padding: '1px 7px', borderRadius: 999 }}>
                        {p.fareText}
                      </span>
                    </div>
                  </div>

                  <div style={{ fontSize: 12, fontWeight: 600, marginTop: 4 }}>{p.summary}</div>

                  {p.walkMins > 0 && (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10.5, color: '#0d9488', fontWeight: 700, marginTop: 4 }}>
                      <Footprints size={11} />
                      <span>
                        {isZh ? `共步行約 ${p.walkMins} 分鐘 (${p.walkMeters}m)` : `Total walk ${p.walkMins}m (${p.walkMeters}m)`}
                      </span>
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 6, paddingTop: 6, borderTop: '1px dashed var(--border-subtle)' }}>
                    {p.steps.map((s, idx) => (
                      <div key={idx} style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                        {s}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
