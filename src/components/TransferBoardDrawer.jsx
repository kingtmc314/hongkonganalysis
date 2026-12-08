import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronRight, RefreshCw, TrainFront, X } from 'lucide-react';
import { ALL_MTR_LINES, MTR_STATIONS, fetchMtrStationSchedule } from '../data/mtrData';

export const HK_TRANSFER_HUBS = [
  {
    id: 'adm',
    zh: '金鐘（4線轉乘）',
    en: 'Admiralty (4 Lines)',
    shortZh: '金鐘',
    shortEn: 'Admiralty',
    lat: 22.279,
    lng: 114.1655,
    mtrStations: [{ code: 'ADM', walkMin: 0 }],
  },
  {
    id: 'cen_hok',
    zh: '中環 / 香港站（4線聯運）',
    en: 'Central / Hong Kong',
    shortZh: '中環/香港',
    shortEn: 'CEN/HOK',
    lat: 22.282,
    lng: 114.1583,
    mtrStations: [
      { code: 'CEN', walkMin: 0 },
      { code: 'HOK', walkMin: 4 },
    ],
  },
  {
    id: 'tst_ets',
    zh: '尖沙咀 / 尖東站',
    en: 'Tsim Sha Tsui / East TST',
    shortZh: '尖沙咀/尖東',
    shortEn: 'TST/ETS',
    lat: 22.2976,
    lng: 114.1722,
    mtrStations: [
      { code: 'TST', walkMin: 0 },
      { code: 'ETS', walkMin: 5 },
    ],
  },
  {
    id: 'kow_aus',
    zh: '九龍 / 柯士甸 / 西九龍',
    en: 'Kowloon / Austin / W.Kln',
    shortZh: '西九/九龍',
    shortEn: 'KOW/AUS',
    lat: 22.3048,
    lng: 114.1615,
    mtrStations: [
      { code: 'KOW', walkMin: 0 },
      { code: 'AUS', walkMin: 6 },
    ],
  },
  {
    id: 'huh',
    zh: '紅磡站（東鐵＋屯馬）',
    en: 'Hung Hom (EAL + TML)',
    shortZh: '紅磡',
    shortEn: 'Hung Hom',
    lat: 22.3029,
    lng: 114.1816,
    mtrStations: [{ code: 'HUH', walkMin: 0 }],
  },
  {
    id: 'mok',
    zh: '旺角站（觀塘＋荃灣）',
    en: 'Mong Kok',
    shortZh: '旺角',
    shortEn: 'Mong Kok',
    lat: 22.3193,
    lng: 114.1694,
    mtrStations: [{ code: 'MOK', walkMin: 0 }],
  },
  {
    id: 'pre',
    zh: '太子站（觀塘＋荃灣）',
    en: 'Prince Edward',
    shortZh: '太子',
    shortEn: 'Prince Edw',
    lat: 22.3245,
    lng: 114.1683,
    mtrStations: [{ code: 'PRE', walkMin: 0 }],
  },
  {
    id: 'mef',
    zh: '美孚站（荃灣＋屯馬）',
    en: 'Mei Foo',
    shortZh: '美孚',
    shortEn: 'Mei Foo',
    lat: 22.3378,
    lng: 114.1376,
    mtrStations: [{ code: 'MEF', walkMin: 0 }],
  },
  {
    id: 'nac',
    zh: '南昌站（東涌＋屯馬）',
    en: 'Nam Cheong',
    shortZh: '南昌',
    shortEn: 'Nam Cheong',
    lat: 22.3266,
    lng: 114.1533,
    mtrStations: [{ code: 'NAC', walkMin: 0 }],
  },
  {
    id: 'kot',
    zh: '九龍塘站（觀塘＋東鐵）',
    en: 'Kowloon Tong',
    shortZh: '九龍塘',
    shortEn: 'Kln Tong',
    lat: 22.3369,
    lng: 114.1761,
    mtrStations: [{ code: 'KOT', walkMin: 0 }],
  },
  {
    id: 'taw',
    zh: '大圍站（東鐵＋屯馬）',
    en: 'Tai Wai',
    shortZh: '大圍',
    shortEn: 'Tai Wai',
    lat: 22.3731,
    lng: 114.1786,
    mtrStations: [{ code: 'TAW', walkMin: 0 }],
  },
  {
    id: 'dih',
    zh: '鑽石山站（觀塘＋屯馬）',
    en: 'Diamond Hill',
    shortZh: '鑽石山',
    shortEn: 'Diamond Hill',
    lat: 22.3401,
    lng: 114.2017,
    mtrStations: [{ code: 'DIH', walkMin: 0 }],
  },
  {
    id: 'yat',
    zh: '油塘站（觀塘＋將軍澳）',
    en: 'Yau Tong',
    shortZh: '油塘',
    shortEn: 'Yau Tong',
    lat: 22.2978,
    lng: 114.2372,
    mtrStations: [{ code: 'YAT', walkMin: 0 }],
  },
  {
    id: 'tik',
    zh: '調景嶺站（觀塘＋將軍澳）',
    en: 'Tiu Keng Leng',
    shortZh: '調景嶺',
    shortEn: 'TKL',
    lat: 22.3042,
    lng: 114.2525,
    mtrStations: [{ code: 'TIK', walkMin: 0 }],
  },
  {
    id: 'nop',
    zh: '北角站（港島＋將軍澳）',
    en: 'North Point',
    shortZh: '北角',
    shortEn: 'North Pt',
    lat: 22.2912,
    lng: 114.2007,
    mtrStations: [{ code: 'NOP', walkMin: 0 }],
  },
  {
    id: 'qub',
    zh: '鰂魚涌站（港島＋將軍澳）',
    en: 'Quarry Bay',
    shortZh: '鰂魚涌',
    shortEn: 'Quarry Bay',
    lat: 22.2879,
    lng: 114.2097,
    mtrStations: [{ code: 'QUB', walkMin: 0 }],
  },
  {
    id: 'tsy',
    zh: '青衣站（東涌＋機場快綫）',
    en: 'Tsing Yi (TCL + AEL)',
    shortZh: '青衣',
    shortEn: 'Tsing Yi',
    lat: 22.3585,
    lng: 114.1072,
    mtrStations: [{ code: 'TSY', walkMin: 0 }],
  },
  {
    id: 'yul',
    zh: '元朗站（屯馬＋輕鐵）',
    en: 'Yuen Long (TML + LRT)',
    shortZh: '元朗(輕鐵)',
    shortEn: 'Yuen Long',
    lat: 22.4461,
    lng: 114.0352,
    mtrStations: [{ code: 'YUL', walkMin: 0 }],
    lrtStation: { id: 600, zh: '元朗輕鐵', en: 'Yuen Long LRT', walkMin: 2 },
  },
  {
    id: 'tis',
    zh: '天水圍站（屯馬＋輕鐵）',
    en: 'Tin Shui Wai (TML + LRT)',
    shortZh: '天水圍(輕鐵)',
    shortEn: 'Tin Shui Wai',
    lat: 22.4481,
    lng: 114.0043,
    mtrStations: [{ code: 'TIS', walkMin: 0 }],
    lrtStation: { id: 430, zh: '天水圍輕鐵', en: 'TSW LRT', walkMin: 2 },
  },
  {
    id: 'sih',
    zh: '兆康站（屯馬＋輕鐵）',
    en: 'Siu Hong (TML + LRT)',
    shortZh: '兆康(輕鐵)',
    shortEn: 'Siu Hong',
    lat: 22.4119,
    lng: 113.9788,
    mtrStations: [{ code: 'SIH', walkMin: 0 }],
    lrtStation: { id: 100, zh: '兆康輕鐵', en: 'Siu Hong LRT', walkMin: 2 },
  },
  {
    id: 'tum',
    zh: '屯門站（屯馬＋輕鐵）',
    en: 'Tuen Mun (TML + LRT)',
    shortZh: '屯門(輕鐵)',
    shortEn: 'Tuen Mun',
    lat: 22.3953,
    lng: 113.9731,
    mtrStations: [{ code: 'TUM', walkMin: 0 }],
    lrtStation: { id: 295, zh: '屯門輕鐵', en: 'Tuen Mun LRT', walkMin: 2 },
  },
];

function parseClockHHMM(timeStr, minsFromNow) {
  if (timeStr && /\d{2}:\d{2}/.test(timeStr)) {
    const m = timeStr.match(/(\d{2}:\d{2})/);
    if (m) return m[1];
  }
  const now = new Date();
  const hkt = new Date(now.getTime() + (now.getTimezoneOffset() + 480) * 60000 + (minsFromNow || 0) * 60000);
  return `${String(hkt.getHours()).padStart(2, '0')}:${String(hkt.getMinutes()).padStart(2, '0')}`;
}

function parseLrtMins(timeEn) {
  const s = String(timeEn || '').trim();
  if (!s || s === '-') return 0;
  if (/arriving|departing/i.test(s)) return 0;
  const m = s.match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 99;
}

export default function TransferBoardDrawer({
  lang,
  onSelectMtrStation,
  onFocusHub,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [hubId, setHubId] = useState('adm');
  const [lineFilter, setLineFilter] = useState('all');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState('');

  const activeHub = useMemo(
    () => HK_TRANSFER_HUBS.find((h) => h.id === hubId) || HK_TRANSFER_HUBS[0],
    [hubId]
  );

  const loadBoard = useCallback(async () => {
    setLoading(true);
    try {
      const allRows = [];

      // 1. Fetch all MTR stations in this hub in parallel
      const mtrPromises = activeHub.mtrStations.map(async ({ code, walkMin }) => {
        const st = MTR_STATIONS[code];
        if (!st) return;
        const lines = ALL_MTR_LINES.filter((l) => (st.lines || []).includes(l.code));
        if (!lines.length) return;
        const scheds = await fetchMtrStationSchedule(code, lines);
        scheds.forEach((sc) => {
          const addTrains = (arr, dirLabelZh, dirLabelEn) => {
            (arr || []).slice(0, 3).forEach((t, idx) => {
              const destSt = MTR_STATIONS[t.dest];
              const destName = destSt ? (isZh ? destSt.name_zh : destSt.name_en) : t.dest;
              const mins = Number.isFinite(Number(t.ttnt)) ? Number(t.ttnt) : 99;
              allRows.push({
                id: `${code}-${sc.lineCode}-${dirLabelEn}-${t.plat || ''}-${t.seq || idx}-${t.time || ''}`,
                mode: 'mtr',
                lineCode: sc.lineCode,
                lineLabel: isZh ? sc.lineZh : sc.lineEn,
                color: sc.color,
                plat: t.plat ? (isZh ? `${t.plat}號月台` : `Plat ${t.plat}`) : '',
                dirLabel: isZh ? dirLabelZh : dirLabelEn,
                dest: destName,
                stationCode: code,
                stationName: isZh ? st.name_zh : st.name_en,
                walkMin,
                mins,
                clock: parseClockHHMM(t.time, mins),
                isDelay: sc.isDelay,
                carInfo: t.route === 'RAC' ? (isZh ? '經馬場' : 'via Racecourse') : '',
              });
            });
          };
          addTrains(sc.up, '上行', 'UP');
          addTrains(sc.down, '下行', 'DOWN');
        });
      });

      // 2. Fetch Light Rail if hub has an LRT interchange
      const lrtPromise = activeHub.lrtStation
        ? (async () => {
            try {
              const res = await fetch(
                `https://rt.data.gov.hk/v1/transport/mtr/lrt/getSchedule?station_id=${activeHub.lrtStation.id}`
              );
              if (!res.ok) return;
              const json = await res.json();
              (json.platform_list || []).forEach((plat) => {
                (plat.route_list || []).slice(0, 3).forEach((r, idx) => {
                  if (!r.route_no || r.stop === 1) return;
                  const mins = parseLrtMins(r.time_en);
                  allRows.push({
                    id: `lrt-${activeHub.lrtStation.id}-${plat.platform_id}-${r.route_no}-${idx}`,
                    mode: 'lrt',
                    lineCode: `LRT_${r.route_no}`,
                    lineLabel: isZh ? `輕鐵 ${r.route_no}` : `LRT ${r.route_no}`,
                    color: '#d97706',
                    plat: isZh ? `${plat.platform_id}號月台` : `Plat ${plat.platform_id}`,
                    dirLabel: r.train_length === 2 ? (isZh ? '雙卡' : '2-Car') : (isZh ? '單卡' : '1-Car'),
                    dest: isZh ? r.dest_ch : r.dest_en,
                    stationCode: activeHub.mtrStations[0]?.code,
                    stationName: isZh ? activeHub.lrtStation.zh : activeHub.lrtStation.en,
                    walkMin: activeHub.lrtStation.walkMin || 2,
                    mins,
                    clock: parseClockHHMM('', mins),
                    isDelay: false,
                    carInfo: '',
                  });
                });
              });
            } catch {
              // ignore LRT transient errors
            }
          })()
        : Promise.resolve();

      await Promise.all([...mtrPromises, lrtPromise]);

      allRows.sort((a, b) => a.mins - b.mins || a.lineLabel.localeCompare(b.lineLabel));
      setRows(allRows);
      const now = new Date();
      const hkt = new Date(now.getTime() + (now.getTimezoneOffset() + 480) * 60000);
      setUpdatedAt(
        `${String(hkt.getHours()).padStart(2, '0')}:${String(hkt.getMinutes()).padStart(2, '0')}:${String(hkt.getSeconds()).padStart(2, '0')}`
      );
    } finally {
      setLoading(false);
    }
  }, [activeHub, isZh]);

  useEffect(() => {
    setLineFilter('all');
    loadBoard();
    const timer = setInterval(loadBoard, 30000);
    return () => clearInterval(timer);
  }, [loadBoard]);

  const availableLines = useMemo(() => {
    const map = new Map();
    rows.forEach((r) => {
      if (!map.has(r.lineCode)) {
        map.set(r.lineCode, { code: r.lineCode, label: r.lineLabel, color: r.color });
      }
    });
    return Array.from(map.values());
  }, [rows]);

  const visibleRows = useMemo(
    () => (lineFilter === 'all' ? rows : rows.filter((r) => r.lineCode === lineFilter)),
    [rows, lineFilter]
  );

  return (
    <aside className="inspector" aria-label="Hong Kong Multi-Modal Transfer Departure Board">
      <div className="sheet-handle" />
      <div className="inspector-header" style={{ paddingBottom: 10 }}>
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0b5cab', fontWeight: 800 }}>
            <TrainFront size={13} />
            {isZh ? '全港 21 大轉乘樞紐 · 實時發車看板' : '21 HK Transfer Hubs · Live Departure Board'}
          </span>
          <div style={{ display: 'flex', gap: 4 }}>
            <button className="btn btn-sm" onClick={loadBoard} style={{ padding: '2px 6px' }} title="Refresh">
              <RefreshCw size={12} className={loading ? 'spin' : ''} />
            </button>
            <button className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }} aria-label="Close">
              <X size={14} />
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 }}>
          <h2 className="inspector-title" style={{ fontSize: 16 }}>
            {isZh ? activeHub.zh : activeHub.en}
          </h2>
          {updatedAt && (
            <span className="num" style={{ fontSize: 10, color: '#16a34a', fontWeight: 700, flexShrink: 0 }}>
              LIVE {updatedAt}
            </span>
          )}
        </div>

        {/* Horizontal Swipeable 21-Hub Selector */}
        <div
          style={{
            display: 'flex',
            gap: 5,
            overflowX: 'auto',
            scrollbarWidth: 'none',
            paddingBottom: 2,
            marginTop: 8,
          }}
        >
          {HK_TRANSFER_HUBS.map((h) => {
            const act = h.id === hubId;
            return (
              <button
                key={h.id}
                type="button"
                className={`pill-btn ${act ? 'active' : ''}`}
                onClick={() => {
                  setHubId(h.id);
                  onFocusHub?.(h.lat, h.lng);
                }}
                style={{ fontSize: 11, padding: '3px 9px', whiteSpace: 'nowrap', flexShrink: 0 }}
              >
                {isZh ? h.shortZh : h.shortEn}
              </button>
            );
          })}
        </div>

        {/* Line Filter Pills */}
        {availableLines.length > 1 && (
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 7 }}>
            <button
              type="button"
              className={`pill-btn ${lineFilter === 'all' ? 'active' : ''}`}
              onClick={() => setLineFilter('all')}
              style={{ fontSize: 10.2, padding: '1px 7px' }}
            >
              {isZh ? `全部 (${rows.length})` : `All (${rows.length})`}
            </button>
            {availableLines.map((ln) => {
              const sel = lineFilter === ln.code;
              return (
                <button
                  key={ln.code}
                  type="button"
                  onClick={() => setLineFilter(sel ? 'all' : ln.code)}
                  style={{
                    fontSize: 10.2,
                    fontWeight: 800,
                    padding: '1px 7px',
                    borderRadius: 999,
                    border: `1.5px solid ${ln.color}`,
                    background: sel ? ln.color : `${ln.color}14`,
                    color: sel ? '#ffffff' : ln.color,
                    cursor: 'pointer',
                  }}
                >
                  {ln.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Ultra-Clean Chronological Multi-Modal Departure List (Taiwan/Japan Board Style) */}
      <div className="inspector-body" style={{ padding: '6px 12px 18px', gap: 0 }}>
        {loading && rows.length === 0 ? (
          <div className="stat-card" style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>
            {isZh ? '正在同步港鐵及輕鐵官方實時列車時間表…' : 'Loading official MTR & Light Rail live departures…'}
          </div>
        ) : visibleRows.length === 0 ? (
          <div className="stat-card" style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>
            {isZh ? '暫無實時班次資料（或屬非服務時間）' : 'No live departures currently available'}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {visibleRows.map((r) => {
              const isArriving = r.mins <= 1;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    if (r.stationCode) onSelectMtrStation?.(r.stationCode);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 4px',
                    background: 'transparent',
                    border: 'none',
                    borderBottom: '1px solid #e2e8f0',
                    textAlign: 'left',
                    cursor: 'pointer',
                    width: '100%',
                  }}
                >
                  {/* Vertical Line Accent Bar */}
                  <span
                    style={{
                      width: 4,
                      alignSelf: 'stretch',
                      borderRadius: 999,
                      background: r.color,
                      flexShrink: 0,
                    }}
                  />

                  {/* Left: Line Pill + Platform Pill */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 88, flexShrink: 0 }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: r.color,
                        color: '#ffffff',
                        fontSize: 11,
                        fontWeight: 800,
                        padding: '2px 8px',
                        borderRadius: 999,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {r.lineLabel}
                    </span>
                    {r.plat && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          border: `1.2px solid ${r.color}`,
                          color: '#0f172a',
                          fontSize: 10.5,
                          fontWeight: 700,
                          padding: '1px 7px',
                          borderRadius: 999,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {r.plat}
                      </span>
                    )}
                  </div>

                  {/* Middle: Direction + Destination + Transfer Walk Time */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 800,
                          padding: '1px 6px',
                          borderRadius: 6,
                          border: `1px solid ${r.color}66`,
                          color: r.color,
                          background: `${r.color}10`,
                        }}
                      >
                        {r.dirLabel}
                      </span>
                      {r.carInfo && (
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            padding: '1px 6px',
                            borderRadius: 6,
                            background: '#fef3c7',
                            color: '#92400e',
                          }}
                        >
                          {r.carInfo}
                        </span>
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: 13.5,
                        fontWeight: 800,
                        color: '#0f172a',
                        marginTop: 3,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {isZh ? `往 ${r.dest}` : `To ${r.dest}`}
                    </div>
                    {r.walkMin > 0 && (
                      <div style={{ fontSize: 10.5, color: '#64748b', marginTop: 1 }}>
                        {isZh ? `${r.stationName} · 步行 ${r.walkMin} 分` : `${r.stationName} · Walk ${r.walkMin}m`}
                      </div>
                    )}
                  </div>

                  {/* Right: Exact Clock + Live Countdown */}
                  <div style={{ textAlign: 'right', flexShrink: 0, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <div>
                      <div className="num" style={{ fontSize: 14, fontWeight: 800, color: '#15803d', lineHeight: 1.2 }}>
                        {r.clock}
                      </div>
                      <div
                        className="num"
                        style={{
                          fontSize: 11.5,
                          fontWeight: 800,
                          marginTop: 2,
                          color: r.isDelay ? '#dc2626' : isArriving ? '#15803d' : '#0f766e',
                        }}
                      >
                        {r.mins === 0
                          ? isZh ? '進站中' : 'Arriving'
                          : r.mins === 1
                          ? isZh ? '即將到站' : '1 min'
                          : isZh ? `${r.mins} 分鐘` : `${r.mins} min`}
                        {r.isDelay ? (isZh ? ' 延誤' : ' Delay') : ''}
                      </div>
                    </div>
                    <ChevronRight size={14} color="#94a3b8" />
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
