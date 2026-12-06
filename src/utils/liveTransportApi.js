// Shared live public transport ETA fetchers (KMB/LWB, Citybus, NLB, MTR Bus, Light Rail, Tram/Ferry info)

export const MTR_BUS_DESTS = {
  '506': { U: ['兆麟', 'Siu Lun'], D: ['屯門碼頭', 'Tuen Mun Ferry Pier'] },
  K12: { U: ['八號花園', 'Eightland Garden'], D: ['大埔墟站', 'Tai Po Market Stn'] },
  K14: { U: ['大埔墟站', 'Tai Po Market Stn'] },
  K17: { U: ['富善', 'Fu Shin'], D: ['大埔墟站', 'Tai Po Market Stn'] },
  K18: { U: ['大埔墟站', 'Tai Po Market Stn'] },
  K51: { U: ['大欖', 'Tai Lam'], D: ['富泰', 'Fu Tai'] },
  K51A: { U: ['掃管笏村', 'So Kwun Wat'], D: ['富泰', 'Fu Tai'] },
  K52: { U: ['龍鼓灘', 'Lung Kwu Tan'], D: ['悅湖山莊', 'Yuet Wu Villa'] },
  K52A: { U: ['曾咀', 'Tsang Tsui'], D: ['屯門站', 'Tuen Mun Stn'] },
  K52P: { U: ['屯門站', 'Tuen Mun Stn'] },
  K53: { U: ['屯門站 (循環線)', 'Tuen Mun Stn (Circular)'] },
  K53S: { U: ['屯門站', 'Tuen Mun Stn'] },
  K54: { U: ['和田邨 (循環線)', 'Wo Tin Estate (Circular)'] },
  K54A: { U: ['兆康站 (北)', 'Siu Hong Stn (N)'], D: ['和田邨', 'Wo Tin Estate'] },
  K58: { U: ['管翠路', 'Kwun Chui Rd'], D: ['富泰', 'Fu Tai'] },
  K65: { U: ['流浮山', 'Lau Fau Shan'], D: ['元朗站', 'Yuen Long Stn'] },
  K65A: { U: ['流浮山', 'Lau Fau Shan'], D: ['天水圍站', 'Tin Shui Wai Stn'] },
  K66: { U: ['大棠黃泥墩村', 'Tai Tong'], D: ['朗屏', 'Long Ping'] },
  K68: { U: ['元朗工業邨 (循環線)', 'Yuen Long Ind. Est.'] },
  K73: { U: ['元朗西', 'Yuen Long West'], D: ['天恆', 'Tin Heng'] },
  K74: { U: ['天水圍市中心 (循環線)', 'TSW Town Centre'] },
  K75A: { U: ['天水圍站 (循環線)', 'Tin Shui Wai Stn'] },
  K75P: { U: ['天瑞 (循環線)', 'Tin Shui (Circular)'] },
  K75S: { U: ['天水圍站', 'Tin Shui Wai Stn'] },
  K76: { U: ['天水圍站', 'Tin Shui Wai Stn'], D: ['天恆', 'Tin Heng'] },
  K76S: { U: ['天盛苑', 'Tin Shing Court'], D: ['濕地公園路', 'Wetland Park Rd'] },
};

export const BUS_OP_META = {
  kmb: { zh: '九巴', en: 'KMB', bg: '#dc2626' },
  ctb: { zh: '城巴', en: 'CTB', bg: '#d97706' },
  nlb: { zh: '嶼巴', en: 'NLB', bg: '#059669' },
  mtrb: { zh: '港鐵巴士', en: 'MTR Bus', bg: '#0284c7' },
};

export function formatBearingDir(deg, lang = 'zh') {
  if (deg == null || Number.isNaN(Number(deg))) return '';
  const dirsZh = ['北行 ↑', '東北行 ↗', '東行 →', '東南行 ↘', '南行 ↓', '西南行 ↙', '西行 ←', '西北行 ↖'];
  const dirsEn = ['NB ↑', 'NEB ↗', 'EB →', 'SEB ↘', 'SB ↓', 'SWB ↙', 'WB ←', 'NWB ↖'];
  const idx = Math.round((((Number(deg) % 360) + 360) % 360) / 45) % 8;
  return lang === 'zh' ? dirsZh[idx] : dirsEn[idx];
}

export function fmtHktClock(isoStr) {
  if (!isoStr) return '';
  try {
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Hong_Kong',
    });
  } catch {
    return '';
  }
}

/**
 * Fetch all live bus ETAs + complete route list for a unified bus stop (KMB/LWB, Citybus, NLB, MTR Bus).
 * Returns { cards: [{ op, route, dest, arrivals: [{ mins, clock, rmk }] }], inactiveRoutes: [{ op, route, dest, rmk }] }
 */
export async function fetchBusStopLiveEtas(stop, lang = 'zh') {
  const isZh = lang === 'zh';
  const now = Date.now();
  const op = stop.op || 'kmb';
  const targets = stop.subStops?.length
    ? stop.subStops
    : [{ op, id: stop.id, routes: stop.routes, rid: stop.rid, rno: stop.rno, mtrStops: stop.mtrStops }];

  const fetches = [];
  const seenCtbPairs = new Set();
  const knownStatic = new Map(); // `${op}|${route}` -> { op, route, dest, rmk }

  targets.forEach((sub) => {
    if (sub.op === 'kmb') {
      fetches.push(
        fetch(`https://data.etabus.gov.hk/v1/transport/kmb/stop-eta/${sub.id}`)
          .then((r) => r.json())
          .then((d) => ({ op: 'kmb', rows: d?.data || [] }))
      );
    } else if (sub.op === 'ctb' && sub.routes?.length) {
      sub.routes.forEach((rt) => {
        knownStatic.set(`ctb|${rt}`, { op: 'ctb', route: rt, dest: '', rmk: '' });
      });
      sub.routes.slice(0, 40).forEach((rt) => {
        const pairKey = `${sub.id}|${rt}`;
        if (seenCtbPairs.has(pairKey)) return;
        seenCtbPairs.add(pairKey);
        fetches.push(
          fetch(`https://rt.data.gov.hk/v2/transport/citybus/eta/CTB/${sub.id}/${rt}`)
            .then((r) => r.json())
            .then((d) => ({ op: 'ctb', route: rt, rows: d?.data || [] }))
        );
      });
    } else if (sub.op === 'nlb' && sub.rid) {
      const rno = sub.rno || 'NLB';
      knownStatic.set(`nlb|${rno}`, { op: 'nlb', route: rno, dest: '', rmk: '' });
      fetches.push(
        fetch(
          `https://rt.data.gov.hk/v2/transport/nlb/stop.php?action=estimatedArrivals&routeId=${sub.rid}&stopId=${sub.id}&language=${isZh ? 'zh' : 'en'}`
        )
          .then((r) => r.json())
          .then((d) => ({ op: 'nlb', rno, rows: d?.estimatedArrivals || [] }))
      );
    } else if (sub.op === 'mtrb' && sub.mtrStops?.length) {
      const byRoute = {};
      sub.mtrStops.forEach((ms) => {
        if (!byRoute[ms.r]) byRoute[ms.r] = [];
        byRoute[ms.r].push(ms.id);
        const dirKey = /-U\d/.test(ms.id) ? 'U' : 'D';
        const dPair = MTR_BUS_DESTS[ms.r]?.[dirKey] || MTR_BUS_DESTS[ms.r]?.U;
        knownStatic.set(`mtrb|${ms.r}`, {
          op: 'mtrb',
          route: ms.r,
          dest: dPair ? (isZh ? dPair[0] : dPair[1]) : '',
          rmk: '',
        });
      });
      Object.entries(byRoute)
        .slice(0, 12)
        .forEach(([rt, stopIds]) => {
          fetches.push(
            fetch('https://rt.data.gov.hk/v1/transport/mtr/bus/getSchedule', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ language: isZh ? 'zh' : 'en', routeName: rt }),
            })
              .then((r) => r.json())
              .then((d) => ({ op: 'mtrb', route: rt, stopIds, data: d }))
          );
        });
    }
  });

  const settled = await Promise.allSettled(fetches);
  const grouped = new Map();
  const activeRouteKeys = new Set();

  const pushArrival = (opCode, route, dest, mins, clockStr, rmk) => {
    if (mins < -1 || mins > 100) return;
    const cleanMins = Math.max(0, mins);
    const gKey = `${opCode}|${route}|${dest}`;
    activeRouteKeys.add(`${opCode}|${route}`);
    if (!grouped.has(gKey)) {
      grouped.set(gKey, { op: opCode, route, dest, arrivals: [] });
    }
    const bucket = grouped.get(gKey);
    if (!bucket.arrivals.some((a) => a.mins === cleanMins)) {
      bucket.arrivals.push({ mins: cleanMins, clock: clockStr, rmk: rmk || '' });
    }
  };

  settled.forEach((res) => {
    if (res.status !== 'fulfilled') return;
    const { op: opCode, rows, rno, route: mtrRoute, stopIds, data: mtrData } = res.value;
    if (opCode === 'kmb' || opCode === 'ctb') {
      rows.forEach((e) => {
        const dest = isZh ? (e.dest_tc || e.dest_en || '') : (e.dest_en || e.dest_tc || '');
        const rmk = isZh ? (e.rmk_tc || '') : (e.rmk_en || '');
        if (!e.eta) {
          if (e.route && !knownStatic.has(`${opCode}|${e.route}`)) {
            knownStatic.set(`${opCode}|${e.route}`, { op: opCode, route: e.route, dest, rmk });
          } else if (e.route && dest) {
            const cur = knownStatic.get(`${opCode}|${e.route}`);
            if (cur && !cur.dest) cur.dest = dest;
            if (cur && !cur.rmk && rmk) cur.rmk = rmk;
          }
          return;
        }
        if (e.eta_seq > 3) return;
        const mins = Math.round((new Date(e.eta).getTime() - now) / 60000);
        pushArrival(opCode, e.route, dest, mins, fmtHktClock(e.eta), rmk);
      });
    } else if (opCode === 'nlb') {
      rows.forEach((e) => {
        if (!e.estimatedArrivalTime) return;
        const iso = e.estimatedArrivalTime.replace(' ', 'T') + '+08:00';
        const mins = Math.round((new Date(iso).getTime() - now) / 60000);
        pushArrival(
          'nlb',
          rno,
          e.routeVariantName || (isZh ? '嶼巴班次' : 'NLB'),
          mins,
          fmtHktClock(iso),
          e.departed === '1' ? (isZh ? '已開出' : 'Departed') : ''
        );
      });
    } else if (opCode === 'mtrb' && mtrData?.busStop?.length) {
      const idSet = new Set(stopIds || []);
      mtrData.busStop.forEach((bs) => {
        if (!idSet.has(bs.busStopId)) return;
        const dirKey = /-U\d/.test(bs.busStopId) ? 'U' : 'D';
        const dPair = MTR_BUS_DESTS[mtrRoute]?.[dirKey] || MTR_BUS_DESTS[mtrRoute]?.U;
        const destLabel = dPair
          ? isZh ? dPair[0] : dPair[1]
          : isZh ? `港鐵巴士 (${dirKey === 'U' ? '去程' : '回程'})` : `MTR Bus (${dirKey})`;
        (bs.bus || []).slice(0, 3).forEach((b) => {
          const arrSec = Number(b.arrivalTimeInSecond);
          const depSec = Number(b.departureTimeInSecond);
          const sec = arrSec > 0 && arrSec < 7200 ? arrSec : depSec > 0 && depSec < 7200 ? depSec : null;
          if (sec == null) return;
          const mins = Math.round(sec / 60);
          const clockStr = fmtHktClock(new Date(now + sec * 1000).toISOString());
          const rmk = b.busRemark || (b.isScheduled === '1' ? (isZh ? '原定班次' : 'Scheduled') : '');
          pushArrival('mtrb', mtrRoute, destLabel, mins, clockStr, rmk);
        });
      });
    }
  });

  const cards = Array.from(grouped.values()).map((g) => {
    g.arrivals.sort((a, b) => a.mins - b.mins);
    g.arrivals = g.arrivals.slice(0, 3);
    return g;
  });
  cards.sort((a, b) => (a.arrivals[0]?.mins ?? 999) - (b.arrivals[0]?.mins ?? 999));

  const inactiveRoutes = Array.from(knownStatic.entries())
    .filter(([k]) => !activeRouteKeys.has(k))
    .map(([, v]) => v);

  return { cards, inactiveRoutes };
}

/**
 * Fetch live Light Rail platform arrivals for a station ID.
 */
export async function fetchLightRailLiveEtas(stationId) {
  try {
    const res = await fetch(
      `https://rt.data.gov.hk/v1/transport/mtr/lrt/getSchedule?station_id=${stationId}`
    );
    const data = await res.json();
    const plats = data.platform_list || [];
    const trains = [];
    plats.forEach((p) => {
      (p.route_list || []).slice(0, 3).forEach((r) => {
        if (!r.route_no) return;
        trains.push({
          platform: p.platform_id,
          routeNo: r.route_no,
          destZh: r.dest_ch || '',
          destEn: r.dest_en || '',
          timeZh: r.time_ch || '',
          timeEn: r.time_en || '',
          cars: r.train_length || 1,
        });
      });
    });
    return trains;
  } catch {
    return [];
  }
}

/**
 * Helpful route & headway summary for HK Tramways stops.
 */
export function getTramServiceSummary(stop, lang = 'zh') {
  const isZh = lang === 'zh';
  const name = `${stop.name_zh || ''} ${stop.name_en || ''}`;
  const isEast = /東行|East/i.test(name);
  const isWest = /西行|West/i.test(name);
  const isHv = /跑馬地|Happy Valley/i.test(name);
  if (isHv) {
    return isZh
      ? '路線：跑馬地循環線 (往筲箕灣/堅尼地城) · 約 4-8 分鐘一班 (06:00–00:00)'
      : 'Happy Valley Loop (to SKW/KT) · Every 4-8 min (06:00–00:00)';
  }
  if (isEast) {
    return isZh
      ? '東行方向 (往北角 / 銅鑼灣 / 跑馬地 / 筲箕灣) · 約 2-5 分鐘一班'
      : 'Eastbound (North Point / Causeway Bay / SKW) · Every 2-5 min';
  }
  if (isWest) {
    return isZh
      ? '西行方向 (往中環 / 上環 / 石塘咀 / 堅尼地城) · 約 2-5 分鐘一班'
      : 'Westbound (Central / Sheung Wan / Kennedy Town) · Every 2-5 min';
  }
  return isZh
    ? '港島電車幹線 (堅尼地城 ↔ 筲箕灣 / 跑馬地) · 約 2-5 分鐘一班 (06:00–00:00)'
    : 'HK Tramways Main Line · Every 2-5 min (06:00–00:00)';
}

/**
 * Helpful route & headway summary for HK Ferry Piers.
 */
export function getFerryServiceSummary(stop, lang = 'zh') {
  const isZh = lang === 'zh';
  const n = `${stop.name_zh || ''} ${stop.name_en || ''}`;
  if (/中環|Central/i.test(n) && /天星|Star|7號|Pier 7/i.test(n)) {
    return isZh ? '天星小輪：中環 ↔ 尖沙咀 · 約 6-12 分鐘一班 (06:30–23:30)' : 'Star Ferry: Central ↔ TST · Every 6-12 min';
  }
  if (/尖沙咀|Tsim Sha Tsui/i.test(n)) {
    return isZh ? '天星小輪：尖沙咀 ↔ 中環 / 灣仔 · 約 6-12 分鐘一班' : 'Star Ferry: TST ↔ Central / Wan Chai · Every 6-12 min';
  }
  if (/灣仔|Wan Chai/i.test(n)) {
    return isZh ? '天星小輪：灣仔 ↔ 尖沙咀 · 約 8-12 分鐘一班 (07:20–23:00)' : 'Star Ferry: Wan Chai ↔ TST · Every 8-12 min';
  }
  if (/中環|Central/i.test(n)) {
    return isZh ? '離島及港內渡輪：往長洲/梅窩/坪洲/南丫島/愉景灣/馬灣/紅磡' : 'Outlying & Inner Harbour: Cheung Chau/Mui Wo/Lamma/DB/Hung Hom';
  }
  if (/北角|North Point/i.test(n)) {
    return isZh ? '港內渡輪：北角 ↔ 紅磡 / 九龍城 / 觀塘 · 約 15-30 分鐘一班' : 'Inner Harbour: North Point ↔ Hung Hom / Kowloon City / Kwun Tong';
  }
  if (/紅磡|Hung Hom/i.test(n)) {
    return isZh ? '港內渡輪：紅磡 ↔ 中環 / 北角 · 約 20-30 分鐘一班' : 'Inner Harbour: Hung Hom ↔ Central / North Point · Every 20-30 min';
  }
  if (/西灣河|Sai Wan Ho/i.test(n)) {
    return isZh ? '街渡渡輪：西灣河 ↔ 觀塘 / 三家村 · 約 15-30 分鐘一班' : 'Kaito Ferry: Sai Wan Ho ↔ Kwun Tong / Sam Ka Tsuen · Every 15-30 min';
  }
  if (/長洲|Cheung Chau/i.test(n)) {
    return isZh ? '新渡輪：長洲 ↔ 中環 (高速/普通船) · 約 30 分鐘一班 (24小時)' : 'Sun Ferry: Cheung Chau ↔ Central · Every ~30 min (24h)';
  }
  if (/愉景灣|Discovery Bay/i.test(n)) {
    return isZh ? '愉景灣航運：愉景灣 ↔ 中環 3 號碼頭 · 約 20-30 分鐘一班 (24小時)' : 'DB Ferry: Discovery Bay ↔ Central Pier 3 · Every 20-30 min (24h)';
  }
  if (/南丫|榕樹灣|索罟灣|Lamma/i.test(n)) {
    return isZh ? '港九小輪：南丫島 ↔ 中環 4 號碼頭 · 約 25-45 分鐘一班' : 'HKKF: Lamma Island ↔ Central Pier 4 · Every 25-45 min';
  }
  if (/梅窩|Mui Wo/i.test(n)) {
    return isZh ? '新渡輪：梅窩 ↔ 中環 6 號碼頭 · 約 30-45 分鐘一班' : 'Sun Ferry: Mui Wo ↔ Central Pier 6 · Every 30-45 min';
  }
  if (/坪洲|Peng Chau/i.test(n)) {
    return isZh ? '港九小輪：坪洲 ↔ 中環 6 號碼頭 · 約 30-45 分鐘一班' : 'HKKF: Peng Chau ↔ Central Pier 6 · Every 30-45 min';
  }
  return isZh ? '持牌渡輪 / 街渡碼頭 · 按官方班次表行駛' : 'Licensed Ferry / Kaito Pier · Scheduled service';
}
