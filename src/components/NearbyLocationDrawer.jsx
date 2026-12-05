import { useMemo } from 'react';
import {
  Car,
  CloudSun,
  Cross,
  LocateFixed,
  MapPin,
  Navigation,
  TrainFront,
  Wind,
  X,
} from 'lucide-react';
import { DISTRICT_BY_ID } from '../data/hkData';
import { MTR_STATION_LIST } from '../data/mtrData';
import { getAqhiBadgeStyle, haversineKm } from '../utils/metrics';

function formatDist(km) {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(2)} km`;
}

export default function NearbyLocationDrawer({
  lang,
  userLocation,
  locLoading,
  locError,
  onLocateMe,
  onSimulateLocation,
  districts,
  subdistricts,
  liveData,
  onSelectEntity,
  onSelectMtrStation,
  onClose,
}) {
  const isZh = lang === 'zh';

  const nearby = useMemo(() => {
    if (!userLocation) return null;
    const pt = [userLocation.lat, userLocation.lng];

    // Check if inside Hong Kong bounding box roughly
    const inHK =
      userLocation.lat >= 22.12 &&
      userLocation.lat <= 22.58 &&
      userLocation.lng >= 113.80 &&
      userLocation.lng <= 114.45;

    const nearestSub = [...subdistricts]
      .map((s) => ({ ...s, distKm: haversineKm(pt, [s.lat, s.lng]) }))
      .sort((a, b) => a.distKm - b.distKm)[0];

    const nearestDistrict =
      (nearestSub && districts.find((d) => d.id === nearestSub.districtId)) ||
      [...districts]
        .map((d) => ({ ...d, distKm: haversineKm(pt, d.center) }))
        .sort((a, b) => a.distKm - b.distKm)[0];

    const nearestStations = MTR_STATION_LIST.map((s) => ({
      ...s,
      distKm: haversineKm(pt, [s.lat, s.lng]),
    }))
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 4);

    const nearestWeather = (liveData?.weatherStations || [])
      .map((w) => ({ ...w, distKm: haversineKm(pt, [w.lat, w.lng]) }))
      .sort((a, b) => a.distKm - b.distKm)[0];

    const nearestAqhi = (liveData?.aqhiStations || [])
      .filter((a) => a.aqhi != null)
      .map((a) => ({ ...a, distKm: haversineKm(pt, [a.lat, a.lng]) }))
      .sort((a, b) => a.distKm - b.distKm)[0];

    const nearestHospitals = (liveData?.hospitals || [])
      .map((h) => ({ ...h, distKm: haversineKm(pt, [h.lat, h.lng]) }))
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 2);

    const nearestCarparks = (liveData?.carparks || [])
      .map((c) => ({ ...c, distKm: haversineKm(pt, [c.lat, c.lng]) }))
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 4);

    return {
      inHK,
      nearestSub,
      nearestDistrict,
      nearestStations,
      nearestWeather,
      nearestAqhi,
      nearestHospitals,
      nearestCarparks,
    };
  }, [userLocation, districts, subdistricts, liveData]);

  const aqhiStyle = getAqhiBadgeStyle(nearby?.nearestAqhi?.aqhi);

  return (
    <aside className="inspector" aria-label="My Real-Time Location Snapshot">
      <div className="sheet-handle" />
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--accent-primary)' }}>
            <Navigation size={13} />
            {isZh ? '實時定位 · 附近當刻數據' : 'Live GPS · Nearby Now'}
          </span>
          <button
            className="btn btn-sm"
            onClick={onClose}
            style={{ padding: '2px 5px' }}
            aria-label="Close location panel"
          >
            <X size={14} />
          </button>
        </div>

        <div className="inspector-title-row">
          <div>
            <h2 className="inspector-title">
              {nearby?.nearestSub
                ? isZh
                  ? `${nearby.nearestSub.name_zh} 附近`
                  : `Near ${nearby.nearestSub.name_en}`
                : isZh
                ? '我的實時位置'
                : 'My Live Location'}
            </h2>
            <div className="inspector-subtitle num">
              {userLocation
                ? `${userLocation.lat.toFixed(4)}, ${userLocation.lng.toFixed(4)}${
                    userLocation.accuracy ? ` (±${Math.round(userLocation.accuracy)}m)` : ''
                  }${userLocation.simulated ? (isZh ? ' · 模擬位置' : ' · Simulated') : ''}`
                : isZh
                ? '點擊下方按鈕啟用 GPS 定位'
                : 'Tap below to enable GPS'}
            </div>
          </div>
          <button
            className="btn btn-sm btn-primary"
            onClick={onLocateMe}
            disabled={locLoading}
          >
            <LocateFixed size={13} className={locLoading ? 'spin' : ''} />
            <span>{isZh ? '重新定位' : 'Locate'}</span>
          </button>
        </div>
      </div>

      <div className="inspector-body">
        {locError && (
          <div
            className="stat-card"
            style={{
              background: 'var(--warn-amber-bg)',
              borderColor: '#f59e0b',
              color: 'var(--warn-amber)',
              fontSize: 12.5,
            }}
          >
            <strong>{isZh ? '定位提示：' : 'Location Note: '}</strong>
            {locError}
          </div>
        )}

        {nearby && !nearby.inHK && (
          <div
            className="stat-card"
            style={{
              background: 'var(--bg-active)',
              borderColor: 'var(--accent-primary)',
              fontSize: 12,
            }}
          >
            <div style={{ fontWeight: 600, marginBottom: 6 }}>
              {isZh
                ? '偵測到你現時身處香港範圍外，以下顯示最接近香港嘅數據，或可一鍵體驗香港實時定位：'
                : 'You appear to be outside Hong Kong. Try a simulated HK spot:'}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {[
                { zh: '中環', en: 'Central', lat: 22.2819, lng: 114.1582 },
                { zh: '旺角', en: 'Mong Kok', lat: 22.3193, lng: 114.1694 },
                { zh: '沙田', en: 'Sha Tin', lat: 22.3826, lng: 114.1872 },
                { zh: '將軍澳', en: 'TKO', lat: 22.3075, lng: 114.2598 },
              ].map((s) => (
                <button
                  key={s.en}
                  className="pill-btn"
                  onClick={() => onSimulateLocation(s.lat, s.lng)}
                >
                  <MapPin size={11} />
                  {isZh ? s.zh : s.en}
                </button>
              ))}
            </div>
          </div>
        )}

        {nearby && (
          <>
            {/* Current Area & District Quick Jump */}
            {nearby.nearestDistrict && (
              <div className="stat-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {isZh ? '所屬行政區 / 最近分區' : 'Current District / Sub-District'}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    {isZh
                      ? `${nearby.nearestDistrict.name_zh} · ${nearby.nearestSub?.name_zh || ''}`
                      : `${nearby.nearestDistrict.name_en} · ${nearby.nearestSub?.name_en || ''}`}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }} className="num">
                    {isZh ? '平均呎價' : 'Price'}: HK$
                    {nearby.nearestDistrict.propertyPriceSqft.toLocaleString()} ·{' '}
                    {isZh ? `${nearby.nearestDistrict.schoolNet}校網` : `Net ${nearby.nearestDistrict.schoolNet}`}
                  </div>
                </div>
                <button
                  className="btn btn-sm"
                  onClick={() => onSelectEntity(nearby.nearestDistrict)}
                >
                  {isZh ? '睇該區數據' : 'District Stats'}
                </button>
              </div>
            )}

            {/* Nearby Live Weather & Air Quality */}
            <div>
              <div className="section-title">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <CloudSun size={13} color="var(--accent-primary)" />
                  {isZh ? '當刻最近天氣與空氣質素' : 'Nearest Live Weather & AQHI'}
                </span>
                <span className="live-tag">{isZh ? '實時' : 'LIVE'}</span>
              </div>
              <div className="stat-grid">
                <div className="live-card">
                  <div className="live-card-label">
                    {nearby.nearestWeather
                      ? `${isZh ? nearby.nearestWeather.name_zh : nearby.nearestWeather.place} (${formatDist(nearby.nearestWeather.distKm)})`
                      : isZh
                      ? '實時氣溫'
                      : 'Live Temp'}
                  </div>
                  <div className="live-card-value num">
                    {nearby.nearestWeather?.temp != null
                      ? `${nearby.nearestWeather.temp}°C`
                      : '—'}
                  </div>
                  <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                    {isZh ? '該區雨量' : 'Rain'}: {nearby.nearestDistrict?.liveRainfall ?? 0} mm
                  </div>
                </div>

                <div className="live-card">
                  <div className="live-card-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Wind size={11} />
                    {nearby.nearestAqhi
                      ? `${isZh ? nearby.nearestAqhi.name_zh : nearby.nearestAqhi.station} (${formatDist(nearby.nearestAqhi.distKm)})`
                      : 'AQHI'}
                  </div>
                  <div className="live-card-value num">
                    {nearby.nearestAqhi?.aqhi ?? '—'}
                  </div>
                  <div style={{ fontSize: 10.5, fontWeight: 600, color: aqhiStyle.color }}>
                    {isZh ? aqhiStyle.label_zh : aqhiStyle.label_en}
                  </div>
                </div>
              </div>
            </div>

            {/* Nearest 4 MTR Stations -> Tap for Live Next Train! */}
            <div>
              <div className="section-title">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <TrainFront size={13} color="#0075c2" />
                  {isZh ? '最近港鐵站 (點擊即睇實時到站)' : 'Nearest MTR Stations (Tap for Live ETA)'}
                </span>
              </div>
              <div className="child-list">
                {nearby.nearestStations.map((st) => (
                  <button
                    key={st.code}
                    className="child-row"
                    onClick={() => onSelectMtrStation(st.code)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span
                        className="region-swatch"
                        style={{ width: 10, height: 10, background: st.lines[0]?.color || '#0b5cab' }}
                      />
                      <div>
                        <div className="child-name">
                          {isZh ? `${st.name_zh}站` : `${st.name_en} Stn`}
                        </div>
                        <div className="child-sub">
                          {st.lines.map((l) => (isZh ? l.name_zh : l.code)).join(' · ')}
                        </div>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="num" style={{ fontWeight: 700, fontSize: 12.5, color: 'var(--accent-primary)' }}>
                        {formatDist(st.distKm)}
                      </div>
                      <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                        {isZh ? '實時班次 ›' : 'Live ETA ›'}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Nearest Live Carparks */}
            {nearby.nearestCarparks.length > 0 && (
              <div>
                <div className="section-title">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Car size={13} color="#0284c7" />
                    {isZh ? '附近實時空置停車場 (運輸署)' : 'Nearest Live Carparks (TD)'}
                  </span>
                </div>
                <div className="child-list">
                  {nearby.nearestCarparks.map((cp) => {
                    const color =
                      cp.vacancy >= 30 ? '#0d9468' : cp.vacancy > 0 ? '#d97706' : '#dc2626';
                    return (
                      <div
                        key={cp.id}
                        className="stat-card"
                        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 12.5 }}>{cp.name}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }} className="num">
                            {formatDist(cp.distKm)} · {cp.district || ''}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <strong className="num" style={{ color, fontSize: 15 }}>
                            {cp.vacancy}
                          </strong>
                          <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                            {isZh ? '空位' : 'free'}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Nearest Public Hospital A&E */}
            {nearby.nearestHospitals.length > 0 && (
              <div>
                <div className="section-title">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Cross size={13} color="#b91c1c" />
                    {isZh ? '最近公立醫院急症室輪候' : 'Nearest Public Hospital A&E'}
                  </span>
                </div>
                <div className="child-list">
                  {nearby.nearestHospitals.map((h) => {
                    const dName = DISTRICT_BY_ID[h.districtId];
                    return (
                      <div
                        key={h.apiName}
                        className="stat-card"
                        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 12.5 }}>
                            {isZh ? h.name_zh : h.apiName}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }} className="num">
                            {formatDist(h.distKm)} · {dName ? (isZh ? dName.name_zh : dName.name_en) : ''}
                          </div>
                        </div>
                        <strong className="num" style={{ color: '#b91c1c', fontSize: 13 }}>
                          {h.t45p50 || '—'}
                        </strong>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
