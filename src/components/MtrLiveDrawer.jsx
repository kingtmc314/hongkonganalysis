import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, TrainFront, X } from 'lucide-react';
import {
  ALL_MTR_LINES,
  MTR_STATIONS,
  MTR_STATION_LIST,
  fetchMtrStationSchedule,
} from '../data/mtrData';
import { getMtrStationFare } from '../utils/transportFares';
import { getFacilityOpenStatus } from '../utils/clinicHours';
import StationNearbyHub from './StationNearbyHub';

export default function MtrLiveDrawer({
  lang,
  stationCode,
  busStops,
  gmbStops,
  fitnessData,
  supportData,
  carparks,
  onSelectStation,
  onInspectRoute,
  onFocusPoi,
  onEnableNearbyOverlays,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedLineFilter, setSelectedLineFilter] = useState('ALL');

  const station =
    MTR_STATION_LIST.find((s) => s.code === stationCode) || MTR_STATION_LIST[4];
  const fareText = getMtrStationFare({ code: station.code, lines: station.lines.map((l) => l.code) }, lang);
  const serviceStatus = getFacilityOpenStatus('mtr', station, lang);

  const openMtrLine = (lineCode, preferredDest = '') => {
    if (!onInspectRoute || !lineCode) return;
    onInspectRoute({
      op: 'mtr',
      route: lineCode,
      preferredDest,
      stopId: station.code,
      stopIds: [station.code],
      stopName: isZh ? `${station.name_zh}站` : `${station.name_en} Stn`,
      returnContext: {
        type: 'mtr',
        stationCode: station.code,
        label: isZh ? `${station.name_zh}站` : `${station.name_en} Stn`,
      },
    });
  };

  useEffect(() => {
    if (
      selectedLineFilter !== 'ALL' &&
      !station.lines.some((l) => l.code === selectedLineFilter)
    ) {
      setSelectedLineFilter('ALL');
    }
  }, [station, selectedLineFilter]);

  const loadSchedule = useCallback(async (clearFirst = false) => {
    if (!station) return;
    if (clearFirst) setSchedules([]);
    setLoading(true);
    try {
      const data = await fetchMtrStationSchedule(station.code, station.lines);
      setSchedules(data);
    } finally {
      setLoading(false);
    }
  }, [station]);

  useEffect(() => {
    loadSchedule(true);
    const timer = setInterval(() => loadSchedule(false), 20000);
    return () => clearInterval(timer);
  }, [loadSchedule]);

  const formatDest = (destCode) => {
    const st = MTR_STATIONS[destCode];
    if (!st) return destCode;
    return isZh ? st.name_zh : st.name_en;
  };

  const formatTtnt = (ttnt) => {
    const n = Number(ttnt);
    if (Number.isNaN(n)) return ttnt;
    if (n <= 0) return isZh ? '即將到達' : 'Arriving';
    return isZh ? `${n} 分鐘` : `${n} min`;
  };

  const stationsForDropdown =
    selectedLineFilter === 'ALL'
      ? MTR_STATION_LIST
      : MTR_STATION_LIST.filter((s) =>
          s.lines.some((l) => l.code === selectedLineFilter)
        );

  return (
    <aside className="inspector" aria-label="MTR Real-Time Next Train">
      <div className="sheet-handle" />
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <TrainFront size={13} color="var(--accent-primary)" />
            {isZh ? '港鐵實時列車到站 (全部 10 線)' : 'MTR Live Next Train (All 10 Lines)'}
          </span>
          <button
            className="btn btn-sm"
            onClick={onClose}
            style={{ padding: '2px 5px' }}
            aria-label="Close MTR drawer"
          >
            <X size={14} />
          </button>
        </div>

        <div className="inspector-title-row">
          <div>
            <h2 className="inspector-title">
              {isZh ? `${station.name_zh}站` : `${station.name_en} Station`}
            </h2>
            <div className="inspector-subtitle">
              {isZh ? station.name_en : station.name_zh} · {station.code}
            </div>
          </div>
          <button
            className="btn btn-sm"
            onClick={() => loadSchedule(false)}
            disabled={loading}
            title={isZh ? '立即刷新班次' : 'Refresh arrivals'}
          >
            <RefreshCw size={13} className={loading ? 'spin' : ''} />
            <span>{isZh ? '刷新' : 'Refresh'}</span>
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 10 }}>
          {station.lines.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => openMtrLine(l.code)}
              title={isZh ? `瀏覽${l.name_zh}全部車站與地圖走線` : `View all ${l.name_en} stations`}
              style={{
                background: l.color,
                color: '#ffffff',
                fontSize: 11,
                fontWeight: 700,
                padding: '2px 9px',
                borderRadius: 999,
                border: 'none',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                boxShadow: '0 1px 3px rgba(15,23,42,0.18)',
              }}
            >
              <span>{isZh ? l.name_zh : l.name_en}</span>
              <span style={{ opacity: 0.9, fontSize: 11 }}>›</span>
            </button>
          ))}
        </div>

        {/* Official Fare & Live Service Status Bar */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 8 }}>
          <span className="fare-pill num">💰 {fareText}</span>
          <span
            style={{
              padding: '2px 7px',
              borderRadius: 999,
              fontSize: 10.5,
              fontWeight: 700,
              background: serviceStatus.bg,
              color: serviceStatus.color,
            }}
          >
            {serviceStatus.badge}
          </span>
        </div>
      </div>

      <div className="inspector-body">
        {/* Quick Line & Station Switcher for Effortless UX */}
        <div className="stat-card" style={{ background: 'var(--bg-subtle)' }}>
          <div className="section-title" style={{ marginBottom: 6 }}>
            <span>{isZh ? '快速切換路線 / 車站' : 'Quick Switch Line / Station'}</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8 }}>
            <button
              className={`pill-btn ${selectedLineFilter === 'ALL' ? 'active' : ''}`}
              style={{ padding: '2px 7px', fontSize: 11 }}
              onClick={() => setSelectedLineFilter('ALL')}
            >
              {isZh ? '全部10線' : 'All 10'}
            </button>
            {ALL_MTR_LINES.map((l) => (
              <button
                key={l.code}
                className={`pill-btn ${selectedLineFilter === l.code ? 'active' : ''}`}
                style={{
                  padding: '2px 7px',
                  fontSize: 11,
                  borderColor: selectedLineFilter === l.code ? l.color : undefined,
                  background: selectedLineFilter === l.code ? l.color : undefined,
                }}
                onClick={() => {
                  setSelectedLineFilter(l.code);
                  const firstSt = l.stations[Math.floor(l.stations.length / 2)];
                  if (firstSt) onSelectStation(firstSt);
                }}
              >
                <span
                  className="region-swatch"
                  style={{ background: selectedLineFilter === l.code ? '#fff' : l.color }}
                />
                {isZh ? l.name_zh : l.code}
              </button>
            ))}
          </div>

          <select
            className="slot-select"
            value={station.code}
            onChange={(e) => onSelectStation(e.target.value)}
          >
            {stationsForDropdown.map((s) => (
              <option key={s.code} value={s.code}>
                {isZh ? `${s.name_zh} (${s.name_en})` : `${s.name_en} (${s.name_zh})`}
              </option>
            ))}
          </select>
        </div>

        {/* Live Schedules per Line */}
        {loading && schedules.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)', fontSize: 13 }}>
            {isZh ? '正在連線港鐵官方實時 API…' : 'Connecting to MTR Next Train API…'}
          </div>
        ) : (
          schedules.map((sch) => {
            const hasTrains = sch.up.length > 0 || sch.down.length > 0;
            return (
              <div
                key={sch.lineCode}
                className="stat-card"
                style={{ borderTop: `3px solid ${sch.color}` }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 6,
                    marginBottom: 8,
                  }}
                >
                  <strong style={{ fontSize: 13.5, color: sch.color }}>
                    {isZh ? sch.lineZh : sch.lineEn}
                  </strong>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {onInspectRoute && (
                      <button
                        type="button"
                        onClick={() => openMtrLine(sch.lineCode)}
                        style={{
                          fontSize: 10.5,
                          fontWeight: 700,
                          padding: '2px 7px',
                          borderRadius: 999,
                          border: `1px solid ${sch.color}55`,
                          background: `${sch.color}12`,
                          color: sch.color,
                          cursor: 'pointer',
                        }}
                      >
                        🗺️ {isZh ? '全線車站 ›' : 'Line Stops ›'}
                      </button>
                    )}
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }} className="num">
                      {sch.isDelay
                        ? isZh
                          ? '⚠ 列車延誤'
                          : '⚠ Delayed'
                        : sch.currTime && sch.currTime !== '-'
                        ? sch.currTime.slice(11, 19)
                        : isZh
                        ? '實時連線'
                        : 'Live'}
                    </span>
                  </div>
                </div>

                {!hasTrains ? (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '6px 0' }}>
                    {isZh
                      ? '此路線車站現時未有開放實時班次或非服務時段（港鐵實時 API 支援 ISL / EAL / TML / TCL / TKL / SIL / AEL 等大部分路線）。'
                      : 'No live train departures returned for this line/station right now (outside service hours or line not publishing live ETA).'}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {[
                      { dir: 'UP', trains: sch.up },
                      { dir: 'DOWN', trains: sch.down },
                    ]
                      .filter((g) => g.trains.length > 0)
                      .map((grp) => (
                        <div key={grp.dir}>
                          <button
                            type="button"
                            onClick={() => openMtrLine(sch.lineCode, formatDest(grp.trains[0].dest))}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              fontSize: 11,
                              fontWeight: 700,
                              color: sch.color,
                              background: 'transparent',
                              border: 'none',
                              padding: '0 0 4px',
                              cursor: onInspectRoute ? 'pointer' : 'default',
                            }}
                          >
                            <span>
                              {isZh ? '往 ' : 'To '}
                              {formatDest(grp.trains[0].dest)}
                            </span>
                            {onInspectRoute && <span style={{ opacity: 0.85 }}>›</span>}
                          </button>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            {grp.trains.map((t, i) => (
                              <div
                                key={`${grp.dir}-${i}`}
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  background: 'var(--bg-subtle)',
                                  padding: '6px 9px',
                                  borderRadius: 6,
                                  fontSize: 12.5,
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <span
                                    style={{
                                      background: sch.color,
                                      color: '#fff',
                                      fontSize: 10.5,
                                      fontWeight: 700,
                                      width: 18,
                                      height: 18,
                                      borderRadius: '50%',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                    }}
                                  >
                                    {t.plat}
                                  </span>
                                  <span style={{ fontWeight: 600 }}>
                                    {formatDest(t.dest)}
                                  </span>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                  <strong
                                    className="num"
                                    style={{
                                      color: Number(t.ttnt) <= 2 ? '#0d9468' : 'var(--text-primary)',
                                    }}
                                  >
                                    {formatTtnt(t.ttnt)}
                                  </strong>
                                  <span
                                    className="num"
                                    style={{ fontSize: 10.5, color: 'var(--text-muted)', marginLeft: 6 }}
                                  >
                                    {t.time?.slice(11, 16)}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            );
          })
        )}

        <StationNearbyHub
          lang={lang}
          lat={station.lat}
          lng={station.lng}
          currentType="mtr"
          currentId={station.code}
          busStops={busStops}
          gmbStops={gmbStops}
          fitnessData={fitnessData}
          supportData={supportData}
          carparks={carparks}
          onSelectMtrStation={onSelectStation}
          onFocusPoi={onFocusPoi}
          onEnableNearbyOverlays={onEnableNearbyOverlays}
        />

        <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.45 }}>
          {isZh
            ? '數據來源：香港政府「資料一線通」港鐵實時列車到站 API (rt.data.gov.hk)，每 20 秒自動更新。'
            : 'Source: HKSAR DATA.GOV.HK MTR Next Train API (rt.data.gov.hk), auto-refreshes every 20s.'}
        </div>
      </div>
    </aside>
  );
}
