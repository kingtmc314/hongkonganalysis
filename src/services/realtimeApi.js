import { AQHI_STATIONS, DISTRICTS, HKO_STATIONS, HOSPITALS } from '../data/hkData';

const HKO_BASE = 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php';
const EPD_AQHI_URL = 'https://dashboard.data.gov.hk/api/aqhi-individual?format=json';
const HA_AED_URL = 'https://www.ha.org.hk/opendata/aed/aedwtdata2-en.json';

async function fetchJson(url, timeoutMs = 9000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(id);
  }
}

// Parse HA wait time text like "28 minutes", "1 hour", "Over 2 hours", "less than 15 minutes"
export function parseWaitHours(str) {
  if (!str || typeof str !== 'string') return null;
  const s = str.toLowerCase();
  const numMatch = s.match(/(\d+(\.\d+)?)/);
  if (!numMatch) return null;
  const val = parseFloat(numMatch[1]);
  if (s.includes('minute')) return Number((val / 60).toFixed(2));
  return Number(val.toFixed(2));
}

export async function fetchAllRealtimeData() {
  const results = await Promise.allSettled([
    fetchJson(`${HKO_BASE}?dataType=rhrread&lang=en`),
    fetchJson(`${HKO_BASE}?dataType=warnsum&lang=en`),
    fetchJson(`${HKO_BASE}?dataType=fnd&lang=en`),
    fetchJson(EPD_AQHI_URL),
    fetchJson(HA_AED_URL),
  ]);

  const [rhrRes, warnRes, fndRes, aqhiRes, aedRes] = results;

  const status = {
    hko: rhrRes.status === 'fulfilled',
    epd: aqhiRes.status === 'fulfilled',
    ha: aedRes.status === 'fulfilled',
    fetchedAt: new Date().toISOString(),
  };

  // 1. Parse HKO real-time weather
  const hkoRaw = rhrRes.status === 'fulfilled' ? rhrRes.value : null;
  const tempMap = {};
  const rainMap = {};
  let humidity = null;
  let uvIndex = null;
  let hkoUpdateTime = null;

  if (hkoRaw) {
    hkoUpdateTime = hkoRaw.updateTime || null;
    (hkoRaw.temperature?.data || []).forEach((t) => {
      tempMap[t.place] = t.value;
    });
    (hkoRaw.rainfall?.data || []).forEach((r) => {
      rainMap[r.place] = r.max ?? r.min ?? 0;
    });
    humidity = hkoRaw.humidity?.data?.[0]?.value ?? null;
    uvIndex = hkoRaw.uvindex?.data?.[0]?.value ?? null;
  }

  const weatherStations = HKO_STATIONS.map((st) => ({
    ...st,
    temp: tempMap[st.place] ?? null,
  })).filter((st) => st.temp !== null);

  // 2. Parse HKO warnings
  const warnRaw = warnRes.status === 'fulfilled' ? warnRes.value : {};
  const warnings = Object.values(warnRaw || {}).filter((w) => w && w.name);

  // 3. Parse HKO 9-day forecast
  const fndRaw = fndRes.status === 'fulfilled' ? fndRes.value : null;
  const forecast = (fndRaw?.weatherForecast || []).slice(0, 7).map((d) => ({
    date: d.forecastDate,
    week: d.week,
    weather: d.forecastWeather,
    maxTemp: d.forecastMaxtemp?.value,
    minTemp: d.forecastMintemp?.value,
    maxRh: d.forecastMaxrh?.value,
    minRh: d.forecastMinrh?.value,
    psr: d.PSR,
  }));

  // 4. Parse EPD AQHI
  const aqhiRaw = aqhiRes.status === 'fulfilled' && Array.isArray(aqhiRes.value) ? aqhiRes.value : [];
  const aqhiByName = {};
  aqhiRaw.forEach((item) => {
    aqhiByName[item.station] = item;
  });

  const aqhiStations = AQHI_STATIONS.map((st) => {
    const live = aqhiByName[st.station];
    return {
      ...st,
      aqhi: live?.aqhi ?? null,
      healthRisk: live?.health_risk ?? null,
      publishDate: live?.publish_date ?? null,
    };
  });

  // 5. Parse Hospital Authority A&E
  const aedRaw = aedRes.status === 'fulfilled' ? aedRes.value : null;
  const aedByHosp = {};
  (aedRaw?.waitTime || []).forEach((row) => {
    aedByHosp[row.hospName] = row;
  });

  const hospitals = HOSPITALS.map((h) => {
    const live = aedByHosp[h.apiName];
    const t45p50 = live?.t45p50 || live?.topWait || null;
    const t45p95 = live?.t45p95 || null;
    const t3p50 = live?.t3p50 || null;
    const waitHours = parseWaitHours(t45p50) ?? parseWaitHours(t3p50);
    return {
      ...h,
      t1wt: live?.t1wt || null,
      t2wt: live?.t2wt || null,
      t3p50,
      t45p50,
      t45p95,
      waitHours,
      updateTime: aedRaw?.updateTime || null,
    };
  });

  // 6. Enrich 18 Districts with live metrics
  const districtLiveMap = {};
  DISTRICTS.forEach((d) => {
    const liveTemp =
      tempMap[d.hkoStation] ??
      tempMap['Hong Kong Observatory'] ??
      null;
    const liveRainfall = rainMap[d.hkoRainPlace] ?? 0;
    const aqhiEntry = aqhiByName[d.aqhiStation];
    const liveAqhi = aqhiEntry?.aqhi ?? null;
    const liveAqhiRisk = aqhiEntry?.health_risk ?? null;

    const distHospitals = hospitals.filter((h) => h.districtId === d.id && h.waitHours !== null);
    const liveAedWaitHrs = distHospitals.length
      ? Number((distHospitals.reduce((s, h) => s + h.waitHours, 0) / distHospitals.length).toFixed(2))
      : null;

    districtLiveMap[d.id] = {
      liveTemp,
      liveRainfall,
      liveAqhi,
      liveAqhiRisk,
      liveAedWaitHrs,
      hospitals: hospitals.filter((h) => h.districtId === d.id),
    };
  });

  return {
    status,
    hkoUpdateTime,
    humidity,
    uvIndex,
    warnings,
    forecast,
    weatherStations,
    aqhiStations,
    hospitals,
    districtLiveMap,
  };
}
