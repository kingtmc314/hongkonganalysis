import { useEffect, useMemo, useState } from 'react';
import {
  CloudSun,
  ExternalLink,
  MapPin,
  Plane,
  RefreshCw,
  TrainFront,
  X,
} from 'lucide-react';
import { getFacilityOpenStatus } from '../utils/clinicHours';

export default function AirportDrawer({
  lang,
  airportData,
  liveData,
  onFocusPoi,
  onSelectMtrStation,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [aelData, setAelData] = useState(null);
  const [loadingAel, setLoadingAel] = useState(true);

  const loadAel = async () => {
    setLoadingAel(true);
    try {
      const res = await fetch('https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line=AEL&sta=AIR');
      const json = await res.json();
      const entry = json?.data?.['AEL-AIR'] || {};
      setAelData({ down: entry.DOWN || [], up: entry.UP || [] });
    } catch {
      setAelData(null);
    } finally {
      setLoadingAel(false);
    }
  };

  useEffect(() => {
    loadAel();
  }, []);

  const airportWeather = useMemo(() => {
    const stations = liveData?.weatherStations || [];
    return (
      stations.find((w) => /Chek Lap Kok|赤鱲角/i.test(`${w.place} ${w.name_zh}`)) ||
      stations[0] ||
      null
    );
  }, [liveData]);

  const downTrains = aelData?.down || []; // Towards Hong Kong / Kowloon / Tsing Yi
  const upTrains = aelData?.up || []; // Towards AsiaWorld-Expo

  return (
    <aside className="inspector" aria-label="Hong Kong International Airport Hub">
      <div className="sheet-handle" />
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0369a1' }}>
            <Plane size={13} />
            {isZh ? 'HKIA 香港國際機場 · 實時航空與交通數據' : 'HKIA Hong Kong Airport · Live Hub'}
          </span>
          <button
            className="btn btn-sm"
            onClick={onClose}
            style={{ padding: '2px 5px' }}
            aria-label="Close airport hub"
          >
            <X size={14} />
          </button>
        </div>

        <div className="inspector-title-row">
          <div>
            <h2 className="inspector-title">
              {isZh ? '香港國際機場 (HKG)' : 'Hong Kong Intl Airport (HKG)'}
            </h2>
            <div className="inspector-subtitle">
              {isZh
                ? '赤鱲角三跑道系統 · 24小時運作 · 機場快綫/巴士/海天中轉/港珠澳口岸'
                : 'Three-Runway System · 24/7 Operations · AEL · Bus · SkyPier · HZMB'}
            </div>
          </div>
          <button className="btn btn-sm" onClick={loadAel} disabled={loadingAel}>
            <RefreshCw size={12} className={loadingAel ? 'spin' : ''} />
          </button>
        </div>

        {/* Official Live Flight Boards Quick Links */}
        <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
          <a
            href={
              isZh
                ? 'https://www.hongkongairport.com/tc/flights/arrivals/passenger.page'
                : 'https://www.hongkongairport.com/en/flights/arrivals/passenger.page'
            }
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-sm btn-primary"
            style={{ flex: 1, justifyContent: 'center', textDecoration: 'none' }}
          >
            <Plane size={12} />
            <span>{isZh ? '實時抵港航班' : 'Live Arrivals'}</span>
            <ExternalLink size={11} />
          </a>
          <a
            href={
              isZh
                ? 'https://www.hongkongairport.com/tc/flights/departures/passenger.page'
                : 'https://www.hongkongairport.com/en/flights/departures/passenger.page'
            }
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-sm"
            style={{ flex: 1, justifyContent: 'center', textDecoration: 'none' }}
          >
            <Plane size={12} />
            <span>{isZh ? '實時離港航班' : 'Live Departures'}</span>
            <ExternalLink size={11} />
          </a>
        </div>
      </div>

      <div className="inspector-body">
        {/* Live Chek Lap Kok Weather + AEL Status */}
        <div className="stat-grid">
          <div className="live-card">
            <div className="live-card-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <CloudSun size={12} color="#0284c7" />
              {isZh ? '赤鱲角機場實時氣溫' : 'Chek Lap Kok Live Temp'}
            </div>
            <div className="live-card-value num">
              {airportWeather?.temp != null ? `${airportWeather.temp}°C` : '—'}
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
              {isZh ? '天文台機場氣象站' : 'HKO Airport Station'}
            </div>
          </div>

          <div className="live-card">
            <div className="live-card-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <TrainFront size={12} color="#00888a" />
              {isZh ? '機場快綫 (往中環)' : 'Airport Express (to HK)'}
            </div>
            <div className="live-card-value num" style={{ color: '#00888a' }}>
              {loadingAel
                ? '…'
                : downTrains[0]
                ? downTrains[0].ttnt === '0'
                  ? isZh ? '即將開出' : 'Now'
                  : `${downTrains[0].ttnt}${isZh ? '分' : 'm'}`
                : '—'}
            </div>
            <button
              className="btn btn-sm"
              style={{ marginTop: 3, padding: '1px 6px', fontSize: 10.5 }}
              onClick={() => onSelectMtrStation('AIR')}
            >
              {isZh ? '查看全部實時班次 ›' : 'Full AEL Schedule ›'}
            </button>
          </div>
        </div>

        {/* Live Airport Express Next Trains List */}
        {(downTrains.length > 0 || upTrains.length > 0) && (
          <div className="stat-card" style={{ background: 'var(--bg-subtle)' }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#00888a', marginBottom: 5 }}>
              🚆 {isZh ? '機場快綫實時到站 (機場站)' : 'Airport Express Live Departures'}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }} className="num">
              {downTrains.slice(0, 3).map((t, i) => (
                <div key={`d-${i}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>→ {isZh ? '香港 / 九龍 / 青衣' : 'Hong Kong / Kowloon'} (P{t.plat})</span>
                  <strong style={{ color: '#00888a' }}>
                    {t.ttnt === '0' ? (isZh ? '即將開出' : 'Departing') : `${t.ttnt} ${isZh ? '分鐘' : 'min'}`}
                  </strong>
                </div>
              ))}
              {upTrains.slice(0, 2).map((t, i) => (
                <div key={`u-${i}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>→ {isZh ? '博覽館' : 'AsiaWorld-Expo'} (P{t.plat})</span>
                  <strong style={{ color: '#0284c7' }}>
                    {t.ttnt === '0' ? (isZh ? '即將開出' : 'Departing') : `${t.ttnt} ${isZh ? '分鐘' : 'min'}`}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Airport Facilities Directory */}
        <div>
          <div className="section-title">
            <span>{isZh ? `機場設施與交通樞紐 (${airportData?.facilities?.length || 13})` : 'Airport Terminals & Hubs'}</span>
          </div>
          <div className="child-list">
            {(airportData?.facilities || []).map((f, idx) => {
              const st = getFacilityOpenStatus('hospitals', f, lang);
              return (
                <button
                  key={idx}
                  className="child-row"
                  onClick={() => onFocusPoi(f.lat, f.lng, 'airport')}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="child-name">{isZh ? f.zh : f.en}</div>
                    <div className="child-sub">
                      <span style={{ color: '#0369a1', fontWeight: 600 }}>{f.cat}</span> ·{' '}
                      <span style={{ color: st.color }}>{f.hours}</span>
                    </div>
                  </div>
                  <MapPin size={14} color="#0369a1" style={{ flexShrink: 0 }} />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
}
