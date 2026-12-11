/**
 * Live Hong Kong Observatory (HKO) Multi-Element Weather Field Service
 * Streams 4 official real-time HKO CSV feeds + RainViewer Doppler Radar:
 *   1. 10-Min Mean Wind & Gust (30 stations)
 *   2. 1-Min Air Temperature (40+ stations)
 *   3. 1-Min Relative Humidity (30+ stations)
 *   4. 1-Min Mean Sea-Level Pressure (10+ stations)
 */

export const HKO_WEATHER_STATION_COORDS = {
  中環碼頭: { lat: 22.2889, lng: 114.1558, en: 'Central Pier' },
  赤鱲角: { lat: 22.3094, lng: 113.9219, en: 'Chek Lap Kok' },
  長洲: { lat: 22.2011, lng: 114.0267, en: 'Cheung Chau' },
  長洲泳灘: { lat: 22.2108, lng: 114.0292, en: 'Cheung Chau Beach' },
  青洲: { lat: 22.2850, lng: 114.1128, en: 'Green Island' },
  香港航海學校: { lat: 22.2142, lng: 114.2186, en: 'HK Sea School' },
  啟德: { lat: 22.3097, lng: 114.2133, en: 'Kai Tak' },
  啟德跑道公園: { lat: 22.3065, lng: 114.2175, en: 'Kai Tak Runway Park' },
  京士柏: { lat: 22.3119, lng: 114.1728, en: "King's Park" },
  香港天文台: { lat: 22.3019, lng: 114.1742, en: 'HK Observatory' },
  天文台: { lat: 22.3019, lng: 114.1742, en: 'HK Observatory' },
  南丫島: { lat: 22.2261, lng: 114.1086, en: 'Lamma Island' },
  流浮山: { lat: 22.4689, lng: 113.9836, en: 'Lau Fau Shan' },
  昂坪: { lat: 22.2586, lng: 113.9128, en: 'Ngong Ping' },
  北角: { lat: 22.2944, lng: 114.1997, en: 'North Point' },
  坪洲: { lat: 22.2911, lng: 114.0433, en: 'Peng Chau' },
  西貢: { lat: 22.3756, lng: 114.2744, en: 'Sai Kung' },
  沙洲: { lat: 22.3458, lng: 113.8911, en: 'Sha Chau' },
  沙田: { lat: 22.4025, lng: 114.2100, en: 'Sha Tin' },
  石崗: { lat: 22.4361, lng: 114.0847, en: 'Shek Kong' },
  赤柱: { lat: 22.2142, lng: 114.2186, en: 'Stanley' },
  天星碼頭: { lat: 22.2931, lng: 114.1686, en: 'Star Ferry (TST)' },
  打鼓嶺: { lat: 22.5286, lng: 114.1567, en: 'Ta Kwu Ling' },
  大美督: { lat: 22.4753, lng: 114.2375, en: 'Tai Mei Tuk' },
  大埔滘: { lat: 22.4425, lng: 114.1842, en: 'Tai Po Kau' },
  大埔: { lat: 22.4461, lng: 114.1789, en: 'Tai Po' },
  塔門: { lat: 22.4714, lng: 114.3608, en: 'Tap Mun' },
  大老山: { lat: 22.3578, lng: 114.2178, en: "Tate's Cairn" },
  將軍澳: { lat: 22.3158, lng: 114.2556, en: 'Tseung Kwan O' },
  青衣: { lat: 22.3442, lng: 114.1100, en: 'Tsing Yi' },
  屯門: { lat: 22.3858, lng: 113.9642, en: 'Tuen Mun' },
  橫瀾島: { lat: 22.1822, lng: 114.3033, en: 'Waglan Island' },
  濕地公園: { lat: 22.4667, lng: 114.0089, en: 'Wetland Park' },
  黃竹坑: { lat: 22.2478, lng: 114.1736, en: 'Wong Chuk Hang' },
  清水灣: { lat: 22.2886, lng: 114.2981, en: 'Clear Water Bay' },
  跑馬地: { lat: 22.2706, lng: 114.1836, en: 'Happy Valley' },
  九龍城: { lat: 22.3350, lng: 114.1847, en: 'Kowloon City' },
  觀塘: { lat: 22.3186, lng: 114.2247, en: 'Kwun Tong' },
  深水埗: { lat: 22.3358, lng: 114.1589, en: 'Sham Shui Po' },
  筲箕灣: { lat: 22.2817, lng: 114.2361, en: 'Shau Kei Wan' },
  大帽山: { lat: 22.4106, lng: 114.1244, en: 'Tai Mo Shan' },
  山頂: { lat: 22.2642, lng: 114.1550, en: 'The Peak' },
  荃灣城門谷: { lat: 22.3756, lng: 114.1267, en: 'Tsuen Wan Shing Mun' },
  荃灣可觀: { lat: 22.3836, lng: 114.1078, en: 'Tsuen Wan Ho Koon' },
  黃大仙: { lat: 22.3394, lng: 114.2053, en: 'Wong Tai Sin' },
  元朗公園: { lat: 22.4408, lng: 114.0183, en: 'Yuen Long Park' },
  上水: { lat: 22.5019, lng: 114.1111, en: 'Sheung Shui' },
  香港公園: { lat: 22.2783, lng: 114.1622, en: 'Hong Kong Park' },
  滘西洲: { lat: 22.3703, lng: 114.3125, en: 'Kau Sai Chau' },
};

export const HKO_WIND_STATION_COORDS = HKO_WEATHER_STATION_COORDS;

const COMPASS_ZH_TO_DEG = {
  北: 0,
  北北東: 22.5,
  東北: 45,
  東東北: 67.5,
  東: 90,
  東東南: 112.5,
  東南: 135,
  南東南: 157.5,
  南: 180,
  南西南: 202.5,
  西南: 225,
  西西南: 247.5,
  西: 270,
  西西北: 292.5,
  西北: 315,
  北西北: 337.5,
};

export function windSpeedToColor(kmh) {
  if (kmh >= 63) return '#dc2626';
  if (kmh >= 41) return '#ea580c';
  if (kmh >= 22) return '#0284c7';
  if (kmh >= 12) return '#0d9488';
  return '#16a34a';
}

export function windSpeedToBeaufortZh(kmh) {
  if (kmh >= 118) return '12級 颶風';
  if (kmh >= 88) return '10–11級 暴風';
  if (kmh >= 63) return '8–9級 烈風';
  if (kmh >= 41) return '6–7級 強風';
  if (kmh >= 20) return '4–5級 清勁';
  if (kmh >= 12) return '3級 和緩';
  return '1–2級 微風';
}

const VERCEL_WEATHER_API = 'https://hongkonganalysis.kingaihome.org/api/weather-field';

const FALLBACK_GRID_POINTS = [
  { nameZh: '中環碼頭', nameEn: 'Central', lat: 22.2889, lng: 114.1558 },
  { nameZh: '京士柏', nameEn: "King's Park", lat: 22.3119, lng: 114.1728 },
  { nameZh: '赤鱲角', nameEn: 'Chek Lap Kok', lat: 22.3094, lng: 113.9219 },
  { nameZh: '長洲', nameEn: 'Cheung Chau', lat: 22.2011, lng: 114.0267 },
  { nameZh: '沙田', nameEn: 'Sha Tin', lat: 22.4025, lng: 114.2100 },
  { nameZh: '流浮山', nameEn: 'Lau Fau Shan', lat: 22.4689, lng: 113.9836 },
  { nameZh: '西貢', nameEn: 'Sai Kung', lat: 22.3756, lng: 114.2744 },
  { nameZh: '將軍澳', nameEn: 'Tseung Kwan O', lat: 22.3158, lng: 114.2556 },
  { nameZh: '橫瀾島', nameEn: 'Waglan Island', lat: 22.1822, lng: 114.3033 },
];

function degToCompassZh(deg) {
  const dirs = ['北', '東北', '東', '東南', '南', '西南', '西', '西北'];
  return dirs[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

async function fetchJsonWithTimeout(url, ms = 7000) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const tid = ctrl ? setTimeout(() => ctrl.abort(), ms) : null;
  try {
    const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    if (tid) clearTimeout(tid);
  }
}

export async function fetchLiveHkoWindField() {
  const baseUrl = (import.meta?.env?.BASE_URL || '/').replace(/\/?$/, '/');
  const isVercelOrigin =
    typeof window !== 'undefined' &&
    /kingaihome\.org|vercel\.app|localhost/i.test(window.location.hostname);

  // Tier 1: Live CORS-enabled Vercel serverless proxy (fetches live HKO 1-min/10-min CSVs)
  const apiUrl = isVercelOrigin ? '/api/weather-field' : VERCEL_WEATHER_API;
  const liveProxy = await fetchJsonWithTimeout(apiUrl, 6500);
  if (liveProxy?.stations?.length) {
    return liveProxy;
  }

  // Tier 2: Hourly GitHub Actions HKO live snapshot bundled in public/data/
  const staticSnap = await fetchJsonWithTimeout(`${baseUrl}data/hk-weather-field.json?t=${Math.floor(Date.now() / 300000)}`, 5000);
  if (staticSnap?.stations?.length) {
    return staticSnap;
  }

  // Tier 3: Open-Meteo Hong Kong multi-point live weather (100% CORS-enabled emergency fallback)
  try {
    const lats = FALLBACK_GRID_POINTS.map((p) => p.lat).join(',');
    const lngs = FALLBACK_GRID_POINTS.map((p) => p.lng).join(',');
    const omUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&current=temperature_2m,relative_humidity_2m,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m&timezone=Asia%2FHong_Kong`;
    const om = await fetchJsonWithTimeout(omUrl, 6000);
    const list = Array.isArray(om) ? om : om ? [om] : [];
    const stations = [];
    const temps = [];
    const humidities = [];
    const pressures = [];
    let updatedAt = '';
    list.forEach((row, i) => {
      const pt = FALLBACK_GRID_POINTS[i];
      const cur = row?.current;
      if (!pt || !cur) return;
      if (!updatedAt && cur.time) updatedAt = cur.time.replace('T', ' ');
      stations.push({
        id: `om_w_${i}`,
        nameZh: pt.nameZh,
        nameEn: pt.nameEn,
        lat: pt.lat,
        lng: pt.lng,
        dirZh: degToCompassZh(cur.wind_direction_10m || 0),
        deg: Number(cur.wind_direction_10m || 0),
        speedKmh: Math.round(Number(cur.wind_speed_10m || 12)),
        gustKmh: Math.round(Number(cur.wind_gusts_10m || cur.wind_speed_10m || 18)),
      });
      if (Number.isFinite(cur.temperature_2m)) {
        temps.push({ id: `om_t_${i}`, nameZh: pt.nameZh, nameEn: pt.nameEn, lat: pt.lat, lng: pt.lng, val: Number(cur.temperature_2m.toFixed(1)) });
      }
      if (Number.isFinite(cur.relative_humidity_2m)) {
        humidities.push({ id: `om_h_${i}`, nameZh: pt.nameZh, nameEn: pt.nameEn, lat: pt.lat, lng: pt.lng, val: Math.round(cur.relative_humidity_2m) });
      }
      if (Number.isFinite(cur.pressure_msl)) {
        pressures.push({ id: `om_p_${i}`, nameZh: pt.nameZh, nameEn: pt.nameEn, lat: pt.lat, lng: pt.lng, val: Number(cur.pressure_msl.toFixed(1)) });
      }
    });
    if (stations.length) {
      return { updatedAt, stations, temps, humidities, pressures };
    }
  } catch {
    // ignore
  }

  return { updatedAt: '', stations: [], temps: [], humidities: [], pressures: [] };
}

export function interpolateWindAt(lat, lng, stations = []) {
  let sumU = 0;
  let sumV = 0;
  let sumW = 0;
  for (const st of stations) {
    if (st.deg == null || !Number.isFinite(st.speedKmh)) continue;
    const dLat = lat - st.lat;
    const dLng = (lng - st.lng) * 0.925;
    const dist2 = dLat * dLat + dLng * dLng + 0.00018;
    const w = 1 / (dist2 * dist2);
    const toRad = (((st.deg + 180) % 360) * Math.PI) / 180;
    sumU += Math.sin(toRad) * st.speedKmh * w;
    sumV += Math.cos(toRad) * st.speedKmh * w;
    sumW += w;
  }
  if (sumW <= 0) return null;
  const u = sumU / sumW;
  const v = sumV / sumW;
  const speedKmh = Math.sqrt(u * u + v * v);
  const toDeg = ((Math.atan2(u, v) * 180) / Math.PI + 360) % 360;
  const fromDeg = (toDeg + 180) % 360;
  return { u, v, speedKmh: Number(speedKmh.toFixed(1)), toDeg: Math.round(toDeg), fromDeg: Math.round(fromDeg) };
}

export function interpolateScalarAt(lat, lng, points = []) {
  let sumVal = 0;
  let sumW = 0;
  for (const pt of points) {
    if (!Number.isFinite(pt.val)) continue;
    const dLat = lat - pt.lat;
    const dLng = (lng - pt.lng) * 0.925;
    const dist2 = dLat * dLat + dLng * dLng + 0.00025;
    const w = 1 / (dist2 * dist2);
    sumVal += pt.val * w;
    sumW += w;
  }
  return sumW > 0 ? sumVal / sumW : null;
}

export async function fetchLiveRadarFrames() {
  const res = await fetch('https://api.rainviewer.com/public/weather-maps.json');
  if (!res.ok) throw new Error(`RainViewer HTTP ${res.status}`);
  const data = await res.json();
  const host = data.host || 'https://tilecache.rainviewer.com';
  const past = (data.radar?.past || []).map((f) => ({ ...f, isForecast: false }));
  const nowcast = (data.radar?.nowcast || []).map((f) => ({ ...f, isForecast: true }));
  return {
    host,
    frames: [...past.slice(-6), ...nowcast.slice(0, 3)],
  };
}
