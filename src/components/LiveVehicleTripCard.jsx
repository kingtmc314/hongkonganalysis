import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellOff, Compass, Navigation, Volume2, VolumeX } from 'lucide-react';
import { MTR_STATION_LIST } from '../data/mtrData';
import { haversineKm } from '../utils/metrics';
import { getBusRouteFare, getFerryFare, LIGHT_RAIL_FARE, TRAM_FARE } from '../utils/transportFares';
import { degToCompassZh } from '../utils/solarWindFengShui';

const MODE_INFO = {
  mtr: { zh: '港鐵重鐵列車', en: 'MTR Heavy Rail', opZh: '香港鐵路有限公司 (MTR)', specZh: '8 卡冷氣電動列車（實時列車推算）' },
  lrt: { zh: '輕鐵列車', en: 'MTR Light Rail', opZh: '香港鐵路有限公司 (輕鐵)', specZh: '單卡／雙卡輕鐵列車（單程 $5.5–$7.5）' },
  bus: { zh: '專營巴士', en: 'Franchised Bus', opZh: '九巴 / 城巴 / 龍運 / 嶼巴', specZh: '雙層低地台空調巴士（實時 ETA 推算）' },
  gmb: { zh: '綠色專線小巴', en: 'Green Minibus', opZh: '運輸署專線小巴營辦商', specZh: '16–19 座空調專線小巴（實時 ETA 推算）' },
  tram: { zh: '香港電車', en: 'HK Tramways', opZh: '香港電車有限公司', specZh: '雙層傳統電車（全線劃一成人 $3.3）' },
  ferry: { zh: '渡輪航線', en: 'HK Ferry', opZh: '天星 / 新渡輪 / 港九小輪 / 富裕小輪', specZh: '客運渡輪（海面推算航速）' },
};

export default function LiveVehicleTripCard({ poi, isZh, busStops, gmbStops, onSelectRoute }) {
  const mode = poi.mode || 'bus';
  const meta = MODE_INFO[mode] || MODE_INFO.bus;

  // EnRoute-style Departure Countdown Alarm
  const [alarmSecs, setAlarmSecs] = useState(null);
  const [alarmRinging, setAlarmRinging] = useState(false);

  // EnRoute-style Commuter White Noise (Pure Web Audio API gentle pink noise)
  const [noiseOn, setNoiseOn] = useState(false);
  const audioCtxRef = useRef(null);

  useEffect(() => {
    if (alarmSecs == null) return undefined;
    if (alarmSecs <= 0) {
      setAlarmRinging(true);
      setAlarmSecs(null);
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          [523.25, 659.25, 783.99].forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.18, ctx.currentTime + idx * 0.16);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.16 + 0.45);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime + idx * 0.16);
            osc.stop(ctx.currentTime + idx * 0.16 + 0.48);
          });
        }
      } catch {
        // ignore audio block
      }
      return undefined;
    }
    const tid = setTimeout(() => setAlarmSecs((s) => (s != null ? s - 1 : null)), 1000);
    return () => clearTimeout(tid);
  }, [alarmSecs]);

  const toggleWhiteNoise = () => {
    if (noiseOn) {
      try {
        audioCtxRef.current?.close();
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
      setNoiseOn(false);
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const bufferSize = 2 * ctx.sampleRate;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      // Soft pink noise filter for soothing rain/cabin hum
      let b0 = 0; let b1 = 0; let b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + white * 0.0990460;
        b1 = 0.96300 * b1 + white * 0.2965164;
        b2 = 0.57000 * b2 + white * 1.0526913;
        output[i] = (b0 + b1 + b2 + white * 0.1848) * 0.04;
      }
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 950;
      src.connect(filter);
      filter.connect(ctx.destination);
      src.start();
      audioCtxRef.current = ctx;
      setNoiseOn(true);
    } catch {
      setNoiseOn(false);
    }
  };

  useEffect(() => {
    return () => {
      try {
        audioCtxRef.current?.close();
      } catch {
        // ignore
      }
    };
  }, []);

  const speedKmh = Number.isFinite(poi.speedMps) ? Math.round(poi.speedMps * 3.6) : mode === 'mtr' ? 42 : 26;
  const pct =
    Number.isFinite(poi.distM) && Number.isFinite(poi.pathLenM) && poi.pathLenM > 0
      ? Math.max(0, Math.min(100, Math.round((poi.distM / poi.pathLenM) * 100)))
      : null;
  const remKm =
    Number.isFinite(poi.distM) && Number.isFinite(poi.pathLenM) && poi.pathLenM > poi.distM
      ? ((poi.pathLenM - poi.distM) / 1000).toFixed(1)
      : null;

  const fareLabel = useMemo(() => {
    if (mode === 'tram') return `HK$${TRAM_FARE?.adult ?? '3.3'}`;
    if (mode === 'lrt') return `HK$${LIGHT_RAIL_FARE?.min ?? '5.5'}–$${LIGHT_RAIL_FARE?.max ?? '7.5'}`;
    if (mode === 'bus' && poi.route) {
      const f = getBusRouteFare?.(poi.route);
      if (f) return `HK$${f}`;
    }
    if (mode === 'ferry' && poi.route) {
      const f = getFerryFare?.(poi.route);
      if (f) return `HK$${f}`;
    }
    return isZh ? '按八達通／分段收費' : 'Octopus / Section Fare';
  }, [mode, poi.route, isZh]);

  // Nearby upcoming stops around the vehicle's current position
  const nearbyStops = useMemo(() => {
    if (!Number.isFinite(poi.lat) || !Number.isFinite(poi.lng)) return [];
    const pool =
      mode === 'mtr'
        ? MTR_STATION_LIST.map((s) => ({ zh: `${s.name_zh}站`, en: s.name_en, lat: s.lat, lng: s.lng }))
        : mode === 'gmb' && Array.isArray(gmbStops)
        ? gmbStops.slice(0, 600).map((s) => ({ zh: s.name_zh || s.zh, en: s.name_en || s.en, lat: s.lat, lng: s.lng }))
        : Array.isArray(busStops)
        ? busStops.slice(0, 800).map((s) => ({ zh: s.name_zh || s.zh, en: s.name_en || s.en, lat: s.lat, lng: s.lng }))
        : [];
    return pool
      .filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng))
      .map((s) => ({ ...s, km: haversineKm([poi.lat, poi.lng], [s.lat, s.lng]) }))
      .filter((s) => s.km <= 1.2)
      .sort((a, b) => a.km - b.km)
      .slice(0, 4);
  }, [mode, poi.lat, poi.lng, busStops, gmbStops]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
      {/* Live Trip Telemetry Banner */}
      <div
        className="stat-card"
        style={{
          background: 'linear-gradient(135deg, #eef2ff 0%, #f0f9ff 100%)',
          borderColor: poi.color || '#4f46e5',
          borderLeftWidth: 4,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 11, fontWeight: 800, color: poi.color || '#4f46e5' }}>
            {poi.emoji || '🚌'} {isZh ? meta.zh : meta.en} · {poi.route || 'LIVE'}
          </span>
          <span
            className="num"
            style={{
              background: '#dcfce7',
              color: '#15803d',
              fontSize: 10.5,
              fontWeight: 800,
              padding: '1px 7px',
              borderRadius: 999,
            }}
          >
            {poi.etaMins != null
              ? poi.etaMins <= 0
                ? isZh
                  ? '即將到站'
                  : 'Arriving'
                : isZh
                ? `預計 ${poi.etaMins} 分鐘到下站`
                : `~${poi.etaMins} min ETA`
              : 'LIVE'}
          </span>
        </div>

        <div style={{ fontSize: 14.5, fontWeight: 900, color: '#0f172a', marginTop: 4 }}>
          {isZh ? `往：${poi.dest || poi.name_zh || '總站'}` : `To: ${poi.dest || poi.name_en || 'Terminus'}`}
        </div>
        <div style={{ fontSize: 10.5, color: '#475569', marginTop: 2 }}>
          {meta.opZh} · {meta.specZh}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginTop: 8 }}>
          <div style={{ background: '#fff', borderRadius: 7, padding: '5px 7px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: 9.5, color: '#64748b' }}>推算車速</div>
            <div className="num" style={{ fontSize: 12.5, fontWeight: 800, color: '#0f172a' }}>{speedKmh} km/h</div>
          </div>
          <div style={{ background: '#fff', borderRadius: 7, padding: '5px 7px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: 9.5, color: '#64748b' }}>行駛方向</div>
            <div className="num" style={{ fontSize: 12, fontWeight: 800, color: '#0f172a' }}>
              <Compass size={10} style={{ verticalAlign: -1 }} /> {Number.isFinite(poi.bearing) ? `${Math.round(poi.bearing)}° ${degToCompassZh(poi.bearing).split(' ')[0]}` : '—'}
            </div>
          </div>
          <div style={{ background: '#fff', borderRadius: 7, padding: '5px 7px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: 9.5, color: '#64748b' }}>參考車費</div>
            <div className="num" style={{ fontSize: 11.5, fontWeight: 800, color: '#0f766e' }}>{fareLabel}</div>
          </div>
        </div>

        {pct != null && (
          <div style={{ marginTop: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#475569', marginBottom: 3 }}>
              <span>行程進度：{pct}%</span>
              {remKm && <span>尚餘約 {remKm} km</span>}
            </div>
            <div style={{ height: 6, borderRadius: 999, background: '#cbd5e1', overflow: 'hidden' }}>
              <div style={{ width: `${pct}%`, height: '100%', background: poi.color || '#4f46e5' }} />
            </div>
          </div>
        )}
      </div>

      {/* Nearby / Upcoming Stops */}
      {nearbyStops.length > 0 && (
        <div className="stat-card" style={{ padding: '7px 9px' }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#334155', marginBottom: 5 }}>
            📍 {isZh ? '目前駛經／附近車站' : 'Current / Nearby Stops'}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {nearbyStops.map((s, idx) => (
              <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, borderTop: idx ? '1px dashed #e2e8f0' : 'none', paddingTop: idx ? 4 : 0 }}>
                <span style={{ fontWeight: 700, color: '#0f172a' }}>{isZh ? s.zh : s.en}</span>
                <span className="num" style={{ color: '#64748b', fontSize: 10.2 }}>{Math.round(s.km * 1000)} m</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* EnRoute-Style Commuter Utilities: Departure Countdown Alarm + Focus White Noise */}
      <div className="stat-card" style={{ background: '#f8fafc', borderColor: '#cbd5e1', display: 'flex', flexDirection: 'column', gap: 7 }}>
        <div style={{ fontSize: 11.2, fontWeight: 800, color: '#0f172a' }}>
          ⏱️ {isZh ? '出門提醒鬧鐘 & 乘車降噪（在途實用工具）' : 'Departure Reminder & Commuter White Noise'}
        </div>

        {alarmRinging && (
          <div style={{ padding: '6px 8px', borderRadius: 7, background: '#fef2f2', border: '1px solid #fca5a5', color: '#dc2626', fontSize: 11, fontWeight: 800, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>🔔 時間到！準備出門搭 {poi.route} 往 {poi.dest}！</span>
            <button type="button" className="btn btn-sm" onClick={() => setAlarmRinging(false)}>知道了</button>
          </div>
        )}

        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
          {alarmSecs != null ? (
            <button
              type="button"
              className="btn btn-sm"
              style={{ background: '#dc2626', borderColor: '#dc2626', color: '#fff', fontSize: 10.8, fontWeight: 800 }}
              onClick={() => setAlarmSecs(null)}
            >
              <BellOff size={11} /> 取消倒數 ({Math.floor(alarmSecs / 60)}:{String(alarmSecs % 60).padStart(2, '0')})
            </button>
          ) : (
            [1, 3, 5].map((m) => (
              <button
                key={m}
                type="button"
                className="btn btn-sm"
                style={{ fontSize: 10.6, padding: '3px 8px' }}
                onClick={() => {
                  setAlarmRinging(false);
                  setAlarmSecs(m * 60);
                }}
              >
                <Bell size={10} /> {m} 分鐘後提醒
              </button>
            ))
          )}
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-sm"
            style={{
              flex: 1,
              justifyContent: 'center',
              fontSize: 10.8,
              fontWeight: 700,
              background: noiseOn ? '#0f766e' : '#ffffff',
              borderColor: '#0f766e',
              color: noiseOn ? '#ffffff' : '#0f766e',
            }}
            onClick={toggleWhiteNoise}
          >
            {noiseOn ? <VolumeX size={12} /> : <Volume2 size={12} />}
            <span>{noiseOn ? (isZh ? '停止柔和防嘈白噪音' : 'Stop White Noise') : (isZh ? '播放柔和防嘈白噪音' : 'Commute White Noise')}</span>
          </button>
          {poi.route && onSelectRoute && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ flex: 1, justifyContent: 'center', fontSize: 10.8 }}
              onClick={() => onSelectRoute(poi.route)}
            >
              <Navigation size={11} />
              <span>{isZh ? '查完整路線及車站' : 'Full Route & Stops'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
