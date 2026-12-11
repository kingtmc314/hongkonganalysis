/**
 * Live Hong Kong Observatory (HKO) 10-Min Wind Field (30 Automatic Weather Stations)
 * + Live Weather Precipitation Radar (RainViewer Doppler Tiles) Service.
 */

export const HKO_WIND_STATION_COORDS = {
  中環碼頭: { lat: 22.2889, lng: 114.1558, en: 'Central Pier' },
  赤鱲角: { lat: 22.3094, lng: 113.9219, en: 'Chek Lap Kok' },
  長洲: { lat: 22.2011, lng: 114.0267, en: 'Cheung Chau' },
  長洲泳灘: { lat: 22.2108, lng: 114.0292, en: 'Cheung Chau Beach' },
  青洲: { lat: 22.2850, lng: 114.1128, en: 'Green Island' },
  香港航海學校: { lat: 22.2142, lng: 114.2186, en: 'HK Sea School (Stanley)' },
  啟德: { lat: 22.3097, lng: 114.2133, en: 'Kai Tak' },
  京士柏: { lat: 22.3119, lng: 114.1728, en: "King's Park" },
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
  塔門: { lat: 22.4714, lng: 114.3608, en: 'Tap Mun' },
  大老山: { lat: 22.3578, lng: 114.2178, en: "Tate's Cairn" },
  將軍澳: { lat: 22.3158, lng: 114.2556, en: 'Tseung Kwan O' },
  青衣: { lat: 22.3442, lng: 114.1100, en: 'Tsing Yi' },
  屯門: { lat: 22.3858, lng: 113.9642, en: 'Tuen Mun' },
  橫瀾島: { lat: 22.1822, lng: 114.3033, en: 'Waglan Island' },
  濕地公園: { lat: 22.4667, lng: 114.0089, en: 'Wetland Park' },
  黃竹坑: { lat: 22.2478, lng: 114.1736, en: 'Wong Chuk Hang' },
};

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
  if (kmh >= 63) return '#dc2626'; // Gale / Storm (8號風球級)
  if (kmh >= 41) return '#ea580c'; // Strong wind (3號風球級)
  if (kmh >= 22) return '#0284c7'; // Fresh / Moderate-strong
  if (kmh >= 12) return '#0d9488'; // Moderate
  return '#16a34a'; // Light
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

export async function fetchLiveHkoWindField() {
  const url = 'https://data.weather.gov.hk/weatherAPI/hko_data/regional-weather/latest_10min_wind_uc.csv';
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HKO Wind HTTP ${res.status}`);
  const text = (await res.text()).replace(/^\uFEFF/, '');
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return { updatedAt: '', stations: [] };

  let updatedAt = '';
  const stations = [];
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split(',').map((s) => s.trim());
    if (parts.length < 4) continue;
    const [dt, nameZh, dirZh, speedStr, gustStr] = parts;
    if (dt && !updatedAt) {
      updatedAt = `${dt.slice(0, 4)}-${dt.slice(4, 6)}-${dt.slice(6, 8)} ${dt.slice(8, 10)}:${dt.slice(10, 12)}`;
    }
    const meta = HKO_WIND_STATION_COORDS[nameZh];
    if (!meta) continue;
    const speedKmh = Number(speedStr);
    const gustKmh = Number(gustStr);
    const deg = COMPASS_ZH_TO_DEG[dirZh];
    if (!Number.isFinite(speedKmh)) continue;
    stations.push({
      id: `hko_w_${i}`,
      nameZh,
      nameEn: meta.en,
      lat: meta.lat,
      lng: meta.lng,
      dirZh: dirZh || '無風',
      deg: Number.isFinite(deg) ? deg : null,
      speedKmh,
      gustKmh: Number.isFinite(gustKmh) ? gustKmh : speedKmh,
    });
  }
  return { updatedAt, stations };
}

/**
 * Inverse-Distance-Weighting (IDW) 2D wind vector interpolation at (lat, lng)
 * from the 30 live HKO wind stations.
 */
export function interpolateWindAt(lat, lng, stations = []) {
  let sumU = 0;
  let sumV = 0;
  let sumW = 0;
  for (const st of stations) {
    if (st.deg == null || !Number.isFinite(st.speedKmh)) continue;
    const dLat = lat - st.lat;
    const dLng = (lng - st.lng) * 0.925;
    const dist2 = dLat * dLat + dLng * dLng + 0.00015;
    const w = 1 / (dist2 * dist2);
    // Meteorological wind blows FROM deg, so vector points toward (deg + 180)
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
  return { speedKmh: Number(speedKmh.toFixed(1)), toDeg: Math.round(toDeg), fromDeg: Math.round(fromDeg) };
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
