import { MTR_STATION_LIST } from '../data/mtrData';

const CACHE = {
  busStops: null,
  gmbStops: null,
  lightRail: null,
  tramFerry: null,
  banks: null,
  support: null,
  extra: null,
  fitness: null,
};

let pendingLoadPromise = null;

export function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatWalkMeta(meters, lang = 'zh') {
  const m = Math.round(meters);
  const mins = Math.max(1, Math.round(m / 72));
  const distStr = m >= 1000 ? `${(m / 1000).toFixed(2)}km` : `${m}m`;
  return lang === 'zh' ? `${distStr} · 約 ${mins} 分鐘` : `${distStr} · ~${mins}m walk`;
}

async function fetchJsonSafe(url) {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

export async function loadStationNearbyDatasets(existing = {}) {
  if (existing.busStops?.length && !CACHE.busStops) CACHE.busStops = existing.busStops;
  if (existing.gmbStops?.length && !CACHE.gmbStops) CACHE.gmbStops = existing.gmbStops;
  if (existing.lightRail?.stations?.length && !CACHE.lightRail) CACHE.lightRail = existing.lightRail;
  if (existing.tramFerry?.stops?.length && !CACHE.tramFerry) CACHE.tramFerry = existing.tramFerry;
  if (existing.banks?.length && !CACHE.banks) CACHE.banks = existing.banks;
  if (existing.support && !CACHE.support) CACHE.support = existing.support;
  if (existing.extra && !CACHE.extra) CACHE.extra = existing.extra;
  if (existing.fitness && !CACHE.fitness) CACHE.fitness = existing.fitness;

  const missing =
    !CACHE.busStops ||
    !CACHE.gmbStops ||
    !CACHE.lightRail ||
    !CACHE.tramFerry ||
    !CACHE.banks ||
    !CACHE.support ||
    !CACHE.extra ||
    !CACHE.fitness;

  if (!missing) return { ...CACHE };

  if (!pendingLoadPromise) {
    pendingLoadPromise = Promise.all([
      CACHE.busStops ? Promise.resolve(CACHE.busStops) : fetchJsonSafe('./data/hk-bus-stops.json?v=9'),
      CACHE.gmbStops ? Promise.resolve(CACHE.gmbStops) : fetchJsonSafe('./data/hk-gmb-stops.json?v=1'),
      CACHE.lightRail ? Promise.resolve(CACHE.lightRail) : fetchJsonSafe('./data/hk-light-rail.json?v=3'),
      CACHE.tramFerry ? Promise.resolve(CACHE.tramFerry) : fetchJsonSafe('./data/hk-tram-ferry.json?v=4'),
      CACHE.banks ? Promise.resolve(CACHE.banks) : fetchJsonSafe('./data/hk-banks.json'),
      CACHE.support ? Promise.resolve(CACHE.support) : fetchJsonSafe('./data/hk-runner-support.json?v=4'),
      CACHE.extra ? Promise.resolve(CACHE.extra) : fetchJsonSafe('./data/hk-extra-pois.json'),
      CACHE.fitness ? Promise.resolve(CACHE.fitness) : fetchJsonSafe('./data/hk-fitness-running.json?v=4'),
    ])
      .then(([busStops, gmbStops, lightRail, tramFerry, banks, support, extra, fitness]) => {
        if (busStops) CACHE.busStops = busStops;
        if (gmbStops) CACHE.gmbStops = gmbStops;
        if (lightRail) CACHE.lightRail = lightRail;
        if (tramFerry) CACHE.tramFerry = tramFerry;
        if (banks) CACHE.banks = banks;
        if (support) CACHE.support = support;
        if (extra) CACHE.extra = extra;
        if (fitness) CACHE.fitness = fitness;
        pendingLoadPromise = null;
        return { ...CACHE };
      })
      .catch(() => {
        pendingLoadPromise = null;
        return { ...CACHE };
      });
  }

  return pendingLoadPromise;
}

function collectNearest(list, lat, lng, maxDistM, limit, filterFn, mapFn) {
  if (!Array.isArray(list) || !list.length) return [];
  // Fast lat/lng bounding box prefilter (~1.2x maxDistM)
  const dLatDeg = (maxDistM / 110540) * 1.15;
  const dLngDeg = (maxDistM / 102000) * 1.15;
  const hits = [];

  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    const ilat = Number(item?.lat);
    const ilng = Number(item?.lng);
    if (!Number.isFinite(ilat) || !Number.isFinite(ilng)) continue;
    if (Math.abs(ilat - lat) > dLatDeg || Math.abs(ilng - lng) > dLngDeg) continue;
    if (filterFn && !filterFn(item)) continue;
    const distM = haversineMeters(lat, lng, ilat, ilng);
    if (distM <= maxDistM) {
      hits.push({ item, distM: Math.round(distM) });
    }
  }

  hits.sort((a, b) => a.distM - b.distM);
  return hits.slice(0, limit).map(({ item, distM }) => mapFn(item, distM));
}

export function findStationNearbyItems({
  lat,
  lng,
  radiusM = 500,
  currentType = '',
  currentId = '',
  datasets = {},
  carparks = [],
}) {
  const empty = {
    transport: { mtr: [], bus: [], gmb: [], lrt: [], tram: [], ferry: [], carparks: [] },
    amenities: { banks: [], toilets: [], stores: [], pharmacies: [], water: [] },
    transportTotal: 0,
    amenitiesTotal: 0,
  };
  if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) return empty;

  const baseLat = Number(lat);
  const baseLng = Number(lng);
  const r = Number(radiusM) || 500;
  const curIdStr = String(currentId || '');
  const isSameCoord = (a, b) => Math.abs(a - baseLat) < 1e-5 && Math.abs(b - baseLng) < 1e-5;

  const mtr = collectNearest(
    MTR_STATION_LIST,
    baseLat,
    baseLng,
    Math.max(r, 700),
    4,
    (st) => !(currentType === 'mtr' && st.code === curIdStr),
    (st, distM) => ({
      id: `mtr-${st.code}`,
      kind: 'mtr',
      code: st.code,
      overlayKey: 'mtr',
      zh: st.name_zh,
      en: st.name_en,
      lines: st.lines || [],
      lat: st.lat,
      lng: st.lng,
      distM,
      raw: st,
    })
  );

  const bus = collectNearest(
    datasets.busStops,
    baseLat,
    baseLng,
    r,
    6,
    (st) => !(currentType === 'bus_stops' && (String(st.id) === curIdStr || isSameCoord(st.lat, st.lng))),
    (st, distM) => ({
      id: `bus-${st.id}`,
      kind: 'bus',
      overlayKey: 'bus_stops',
      zh: st.zh,
      en: st.en,
      op: st.op,
      ops: st.ops,
      routes: Array.isArray(st.routes) ? st.routes : [],
      lat: st.lat,
      lng: st.lng,
      distM,
      raw: st,
    })
  );

  const gmb = collectNearest(
    datasets.gmbStops,
    baseLat,
    baseLng,
    r,
    5,
    (st) => !(currentType === 'gmb_stops' && (String(st.id) === curIdStr || isSameCoord(st.lat, st.lng))),
    (st, distM) => {
      const rnos = Array.from(
        new Set((st.routes || []).map((x) => (typeof x === 'string' ? x : x.rno)).filter(Boolean))
      );
      return {
        id: `gmb-${st.id}`,
        kind: 'gmb',
        overlayKey: 'gmb_stops',
        zh: st.zh,
        en: st.en,
        routes: rnos,
        lat: st.lat,
        lng: st.lng,
        distM,
        raw: st,
      };
    }
  );

  const lrt = collectNearest(
    datasets.lightRail?.stations,
    baseLat,
    baseLng,
    Math.max(r, 600),
    4,
    (st) => !(currentType === 'light_rail' && (String(st.id) === curIdStr || String(st.code) === curIdStr)),
    (st, distM) => ({
      id: `lrt-${st.code || st.id}`,
      kind: 'lrt',
      overlayKey: 'light_rail',
      zh: st.name_zh,
      en: st.name_en,
      routes: Array.isArray(st.routes) ? st.routes : [],
      lat: st.lat,
      lng: st.lng,
      distM,
      raw: st,
    })
  );

  const tfStops = datasets.tramFerry?.stops || [];
  const tram = collectNearest(
    tfStops,
    baseLat,
    baseLng,
    r,
    4,
    (st) => st.mode === 'tram' && !(currentType === 'tram' && isSameCoord(st.lat, st.lng)),
    (st, distM) => ({
      id: `tram-${st.lat}-${st.lng}-${st.name_zh}`,
      kind: 'tram',
      overlayKey: 'tram',
      zh: st.name_zh,
      en: st.name_en,
      lat: st.lat,
      lng: st.lng,
      distM,
      raw: st,
    })
  );

  const ferry = collectNearest(
    tfStops,
    baseLat,
    baseLng,
    Math.max(r, 700),
    3,
    (st) => st.mode === 'ferry' && !(currentType === 'ferry' && isSameCoord(st.lat, st.lng)),
    (st, distM) => ({
      id: `ferry-${st.lat}-${st.lng}-${st.name_zh}`,
      kind: 'ferry',
      overlayKey: 'ferry',
      zh: st.name_zh,
      en: st.name_en,
      lat: st.lat,
      lng: st.lng,
      distM,
      raw: st,
    })
  );

  const cpList = collectNearest(
    carparks,
    baseLat,
    baseLng,
    r,
    3,
    (cp) => !(currentType === 'carparks' && String(cp.park_id || cp.id) === curIdStr),
    (cp, distM) => {
      const vac = cp.vacancy ?? cp.privateCarVacancy ?? cp.spaces ?? null;
      return {
        id: `cp-${cp.park_id || cp.id || cp.lat}-${cp.lng}`,
        kind: 'carpark',
        overlayKey: 'carparks',
        zh: cp.name_zh || cp.zh || cp.name || '停車場',
        en: cp.name_en || cp.en || cp.address || 'Carpark',
        vacancy: vac,
        lat: cp.lat,
        lng: cp.lng,
        distM,
        raw: cp,
      };
    }
  );

  const banks = collectNearest(
    datasets.banks,
    baseLat,
    baseLng,
    r,
    6,
    null,
    (b, distM) => ({
      id: `bank-${b.bank}-${b.lat}-${b.lng}-${b.name}`,
      kind: 'bank',
      overlayKey: 'banks',
      zh: `${b.bank || ''}${b.name ? ` · ${b.name}` : ''}`.trim() || b.addr || '銀行分行',
      en: b.bank ? `${b.bank} - ${b.name || b.addr || 'Branch'}` : (b.name || b.addr || 'Bank Branch'),
      subZh: b.addr || b.hours || b.dist || '',
      subEn: b.hours || b.addr || b.dist || '',
      hours: b.hours || '',
      lat: b.lat,
      lng: b.lng,
      distM,
      raw: b,
    })
  );

  const toilets = collectNearest(
    datasets.support?.toilets,
    baseLat,
    baseLng,
    r,
    6,
    null,
    (t, distM) => ({
      id: `toilet-${t.lat}-${t.lng}-${t.name_zh}`,
      kind: 'toilet',
      overlayKey: 'toilets',
      zh: t.name_zh || t.name_en || '公廁',
      en: t.name_en || t.name_zh || 'Public Restroom',
      subZh: t.access ? `無障礙：${t.access}` : '公共洗手間',
      subEn: t.access ? `Access: ${t.access}` : 'Public Toilet',
      lat: t.lat,
      lng: t.lng,
      distM,
      raw: t,
    })
  );

  const stores = collectNearest(
    datasets.support?.supply_stations,
    baseLat,
    baseLng,
    r,
    6,
    null,
    (s, distM) => ({
      id: `store-${s.lat}-${s.lng}-${s.name_zh}`,
      kind: 'store',
      overlayKey: 'supply_stations',
      zh: s.name_zh || s.brand || '便利店 / 補給站',
      en: s.name_en || s.brand || 'Convenience / Supply Store',
      subZh: s.brand || '便利店 / 飲料補給',
      subEn: s.brand || '24h Store / Supply',
      lat: s.lat,
      lng: s.lng,
      distM,
      raw: s,
    })
  );

  const pharmacies = collectNearest(
    datasets.extra?.pharmacies,
    baseLat,
    baseLng,
    r,
    4,
    null,
    (p, distM) => ({
      id: `pharm-${p.lat}-${p.lng}-${p.zh}`,
      kind: 'pharmacy',
      overlayKey: 'pharmacies',
      zh: p.zh || p.en || '藥房',
      en: p.en || p.zh || 'Pharmacy',
      subZh: p.is24 ? '24 小時營業 · 藥房' : (p.sub || '社區藥房'),
      subEn: p.is24 ? 'Open 24 Hours' : (p.sub || 'Pharmacy'),
      lat: p.lat,
      lng: p.lng,
      distM,
      raw: p,
    })
  );

  const water = collectNearest(
    datasets.fitness?.water_stations,
    baseLat,
    baseLng,
    r,
    4,
    null,
    (w, distM) => ({
      id: `water-${w.lat}-${w.lng}-${w.name_zh}`,
      kind: 'water',
      overlayKey: w.paid ? 'water_paid' : 'water_free',
      zh: w.name_zh || w.name_en || '飲水機 / 加水站',
      en: w.name_en || w.name_zh || 'Water Station',
      subZh: w.paid ? '智能加水站（付款）' : '免費飲水機 / 添水站',
      subEn: w.paid ? 'Paid Water Dispenser' : 'Free Water Fountain',
      lat: w.lat,
      lng: w.lng,
      distM,
      raw: w,
    })
  );

  const transportTotal = mtr.length + bus.length + gmb.length + lrt.length + tram.length + ferry.length + cpList.length;
  const amenitiesTotal = banks.length + toilets.length + stores.length + pharmacies.length + water.length;

  return {
    transport: { mtr, bus, gmb, lrt, tram, ferry, carparks: cpList },
    amenities: { banks, toilets, stores, pharmacies, water },
    transportTotal,
    amenitiesTotal,
  };
}
