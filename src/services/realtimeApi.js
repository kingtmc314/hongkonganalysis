import { AQHI_STATIONS, DISTRICTS, HKO_STATIONS, HOSPITALS } from '../data/hkData';

const HKO_BASE = 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php';
const EPD_AQHI_URL = 'https://dashboard.data.gov.hk/api/aqhi-individual?format=json';
const HA_AED_URL = 'https://www.ha.org.hk/opendata/aed/aedwtdata2-en.json';
const TD_CARPARK_INFO_URL =
  'https://api.data.gov.hk/v1/carpark-info-vacancy?data=info&vehicleTypes=privateCar&lang=zh_TW';
const TD_CARPARK_VACANCY_URL =
  'https://api.data.gov.hk/v1/carpark-info-vacancy?data=vacancy&vehicleTypes=privateCar&lang=en_US';

async function fetchJson(url, timeoutMs = 10000) {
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

export function parseWaitHours(str) {
  if (!str || typeof str !== 'string') return null;
  const s = str.toLowerCase();
  const numMatch = s.match(/(\d+(\.\d+)?)/);
  if (!numMatch) return null;
  const val = parseFloat(numMatch[1]);
  if (s.includes('minute')) return Number((val / 60).toFixed(2));
  return Number(val.toFixed(2));
}

function matchTdDistrictId(districtStr) {
  if (!districtStr) return null;
  const s = districtStr.trim().toLowerCase();
  for (const d of DISTRICTS) {
    if (
      d.name_zh === districtStr.trim() ||
      d.name_en.toLowerCase() === s ||
      (d.tdDistrictNames || []).some((n) => n.toLowerCase() === s)
    ) {
      return d.id;
    }
  }
  return null;
}

export async function fetchAllRealtimeData() {
  const results = await Promise.allSettled([
    fetchJson(`${HKO_BASE}?dataType=rhrread&lang=en`),
    fetchJson(`${HKO_BASE}?dataType=warnsum&lang=en`),
    fetchJson(`${HKO_BASE}?dataType=fnd&lang=en`),
    fetchJson(`${HKO_BASE}?dataType=flw&lang=tc`),
    fetchJson(`${HKO_BASE}?dataType=flw&lang=en`),
    fetchJson(EPD_AQHI_URL),
    fetchJson(HA_AED_URL),
    fetchJson(TD_CARPARK_INFO_URL),
    fetchJson(TD_CARPARK_VACANCY_URL),
  ]);

  const [
    rhrRes,
    warnRes,
    fndRes,
    flwTcRes,
    flwEnRes,
    aqhiRes,
    aedRes,
    cpInfoRes,
    cpVacRes,
  ] = results;

  const status = {
    hko: rhrRes.status === 'fulfilled',
    epd: aqhiRes.status === 'fulfilled',
    ha: aedRes.status === 'fulfilled',
    td: cpInfoRes.status === 'fulfilled' && cpVacRes.status === 'fulfilled',
    fetchedAt: new Date().toISOString(),
  };

  // 1. HKO current weather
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

  // 2. HKO warnings & local forecast bulletin
  const warnRaw = warnRes.status === 'fulfilled' ? warnRes.value : {};
  const warnings = Object.values(warnRaw || {}).filter((w) => w && w.name);

  const localForecast = {
    zh: flwTcRes.status === 'fulfilled' ? flwTcRes.value : null,
    en: flwEnRes.status === 'fulfilled' ? flwEnRes.value : null,
  };

  // 3. HKO 7-day forecast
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

  // 4. EPD AQHI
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

  // 5. Hospital Authority A&E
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
    const t3p95 = live?.t3p95 || null;
    const waitHours = parseWaitHours(t45p50) ?? parseWaitHours(t3p50);
    return {
      ...h,
      t1wt: live?.t1wt || null,
      manageT1case: live?.manageT1case || 'N',
      t2wt: live?.t2wt || null,
      manageT2case: live?.manageT2case || 'N',
      t3p50,
      t3p95,
      t45p50,
      t45p95,
      waitHours,
      updateTime: aedRaw?.updateTime || null,
    };
  });

  // 6. Transport Department Live Carparks (576 carparks)
  const carparks = [];
  const parkingByDistrict = {};
  if (status.td) {
    const vacMap = {};
    (cpVacRes.value?.results || []).forEach((v) => {
      const pc = v.privateCar?.[0];
      if (pc && typeof pc.vacancy === 'number' && pc.vacancy >= 0) {
        vacMap[v.park_Id] = {
          vacancy: pc.vacancy,
          lastupdate: pc.lastupdate,
        };
      }
    });

    (cpInfoRes.value?.results || []).forEach((info) => {
      const vac = vacMap[info.park_Id];
      if (!vac || !info.latitude || !info.longitude) return;
      const districtId = matchTdDistrictId(info.district);
      const cp = {
        id: info.park_Id,
        name: info.name,
        district: info.district,
        districtId,
        lat: Number(info.latitude),
        lng: Number(info.longitude),
        vacancy: vac.vacancy,
        lastupdate: vac.lastupdate,
      };
      carparks.push(cp);
      if (districtId) {
        parkingByDistrict[districtId] = (parkingByDistrict[districtId] || 0) + vac.vacancy;
      }
    });
  }

  // 7. Enrich 18 Districts with all 4 live data sources
  const districtLiveMap = {};
  DISTRICTS.forEach((d) => {
    const liveTemp =
      tempMap[d.hkoStation] ?? tempMap['Hong Kong Observatory'] ?? null;
    const liveRainfall = rainMap[d.hkoRainPlace] ?? 0;
    const aqhiEntry = aqhiByName[d.aqhiStation];
    const liveAqhi = aqhiEntry?.aqhi ?? null;
    const liveAqhiRisk = aqhiEntry?.health_risk ?? null;

    const distHospitals = hospitals.filter(
      (h) => h.districtId === d.id && h.waitHours !== null
    );
    const liveAedWaitHrs = distHospitals.length
      ? Number(
          (
            distHospitals.reduce((s, h) => s + h.waitHours, 0) /
            distHospitals.length
          ).toFixed(2)
        )
      : null;

    const liveParkingSpaces =
      parkingByDistrict[d.id] !== undefined ? parkingByDistrict[d.id] : null;

    districtLiveMap[d.id] = {
      liveTemp,
      liveRainfall,
      liveAqhi,
      liveAqhiRisk,
      liveAedWaitHrs,
      liveParkingSpaces,
      hospitals: hospitals.filter((h) => h.districtId === d.id),
      carparkCount: carparks.filter((c) => c.districtId === d.id).length,
    };
  });

  return {
    status,
    hkoUpdateTime,
    humidity,
    uvIndex,
    warnings,
    localForecast,
    forecast,
    weatherStations,
    aqhiStations,
    hospitals,
    carparks,
    districtLiveMap,
  };
}

export function formatHaWait(val, lang = 'zh') {
  if (!val) return '—';
  if (lang !== 'zh') return val;
  const s = String(val).trim();
  if (/^0\s*minute/i.test(s)) return '即時 (0 分鐘)';
  return s
    .replace(/less than\s*/i, '少於 ')
    .replace(/over\s*/i, '超過 ')
    .replace(/\bhours?\b/i, '小時')
    .replace(/\bminutes?\b/i, '分鐘');
}

