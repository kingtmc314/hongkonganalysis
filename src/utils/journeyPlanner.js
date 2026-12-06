// Hong Kong Multimodal Journey Time, Walking & Fare Estimator (Req #5)
// Supports: MTR Shortest Path (10 Lines), Direct CTB/KMB/GMB Routes, 1-Transfer Bus, Taxi & Walking.
import { ALL_MTR_LINES, MTR_STATION_LIST, MTR_STATIONS } from '../data/mtrData';
import { haversineKm } from './metrics';
import { getBusRouteFare } from './transportFares';

function buildMtrGraph() {
  const adj = {};
  const addEdge = (a, b, lineCode) => {
    const sa = MTR_STATIONS[a];
    const sb = MTR_STATIONS[b];
    if (!sa || !sb) return;
    const distKm = haversineKm([sa.lat, sa.lng], [sb.lat, sb.lng]);
    const rideMins = Math.max(1.8, (distKm / 42) * 60 + 0.7); // avg 42 km/h + dwell
    adj[a] = adj[a] || [];
    adj[b] = adj[b] || [];
    adj[a].push({ to: b, line: lineCode, mins: rideMins, distKm });
    adj[b].push({ to: a, line: lineCode, mins: rideMins, distKm });
  };
  ALL_MTR_LINES.forEach((line) => {
    for (let i = 0; i < line.stations.length - 1; i++) {
      addEdge(line.stations[i], line.stations[i + 1], line.code);
    }
    (line.branches || []).forEach((br) => {
      for (let i = 0; i < br.length - 1; i++) {
        addEdge(br[i], br[i + 1], line.code);
      }
    });
  });
  return adj;
}

const MTR_GRAPH = buildMtrGraph();

function findShortestMtrPath(startCode, endCode) {
  if (startCode === endCode) return { codes: [startCode], rideMins: 0, linesUsed: [], transfers: 0, distKm: 0 };
  const dist = {};
  const prev = {};
  const visited = new Set();
  const queue = [{ code: startCode, line: null, cost: 0, distKm: 0 }];
  dist[startCode] = 0;

  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    const stateKey = `${cur.code}|${cur.line || ''}`;
    if (visited.has(stateKey)) continue;
    visited.add(stateKey);
    if (cur.code === endCode) {
      const path = [];
      let trace = stateKey;
      while (trace) {
        const [c, l] = trace.split('|');
        path.push({ code: c, line: l });
        trace = prev[trace];
      }
      path.reverse();
      const codes = path.map((p) => p.code);
      const linesUsed = [];
      path.forEach((p) => {
        if (p.line && linesUsed[linesUsed.length - 1] !== p.line) linesUsed.push(p.line);
      });
      return {
        codes,
        linesUsed,
        transfers: Math.max(0, linesUsed.length - 1),
        rideMins: Math.round(cur.cost),
        distKm: cur.distKm,
      };
    }

    (MTR_GRAPH[cur.code] || []).forEach((edge) => {
      const xferPenalty = cur.line && cur.line !== edge.line ? 4.0 : 0.0;
      const nextCost = cur.cost + edge.mins + xferPenalty;
      const nKey = `${edge.to}|${edge.line}`;
      if (dist[nKey] == null || nextCost < dist[nKey]) {
        dist[nKey] = nextCost;
        prev[nKey] = stateKey;
        queue.push({ code: edge.to, line: edge.line, cost: nextCost, distKm: cur.distKm + edge.distKm });
      }
    });
  }
  return null;
}

function estimateMtrFare(codes, linesUsed, straightKm) {
  if (linesUsed.includes('AEL')) {
    if (codes.includes('HOK')) return 'HK$115.0';
    if (codes.includes('KOW')) return 'HK$105.0';
    if (codes.includes('TSY')) return 'HK$73.0';
    return 'HK$6.0–$115.0';
  }
  if (codes.includes('LOW') || codes.includes('LMC')) {
    return straightKm > 15 ? 'HK$45.5–$53.5' : 'HK$25.5–$36.0';
  }
  // Cross harbour heuristic
  const crossesHarbour = codes.some((c) => {
    const s = MTR_STATIONS[c];
    return s && s.lat < 22.293;
  }) && codes.some((c) => {
    const s = MTR_STATIONS[c];
    return s && s.lat >= 22.296;
  });
  let base = 4.9 + Math.min(18, straightKm * 0.72);
  if (crossesHarbour) base = Math.max(base, 11.4);
  if (linesUsed.includes('TCL') && codes.includes('TUC')) base = Math.max(base, 24.5);
  return `HK$${base.toFixed(1)}`;
}

export function estimateTaxiFare(km, crossesHarbour, lang = 'zh') {
  const isZh = lang === 'zh';
  const roadKm = km * 1.32;
  let meter = 29; // HK urban red taxi flagfall (2km)
  if (roadKm > 2) {
    const extraMeters = (roadKm - 2) * 1000;
    const jumps = extraMeters / 200;
    if (roadKm <= 9) {
      meter += jumps * 2.1;
    } else {
      const lowJumps = (7 * 1000) / 200;
      const hiJumps = ((roadKm - 9) * 1000) / 200;
      meter += lowJumps * 2.1 + hiJumps * 1.4;
    }
  }
  const toll = crossesHarbour ? 50 : 0; // HKeToll $25 + return $25 or $50 CHT/EHC/WHC round-trip convention
  const total = Math.round(meter + toll);
  const mins = Math.max(5, Math.round((roadKm / 34) * 60));
  return {
    mins,
    fareNum: total,
    fareText: crossesHarbour
      ? `約 HK$${total}（含過海隧道費）`
      : `約 HK$${total}`,
    fareEn: crossesHarbour ? `~HK$${total} (incl. tunnel toll)` : `~HK$${total}`,
  };
}

export function planHongKongJourney({ origin, dest, busStops, gmbStops, lang = 'zh' }) {
  const isZh = lang === 'zh';
  if (!origin || !dest) return [];

  const oPt = [origin.lat, origin.lng];
  const dPt = [dest.lat, dest.lng];
  const straightKm = haversineKm(oPt, dPt);
  const walkAllKm = straightKm * 1.28;
  const walkAllMins = Math.max(1, Math.round((walkAllKm * 1000) / 75));
  const options = [];

  // Option 1: MTR (find best origin + dest MTR stations within reasonable distance)
  const nearMtrO = MTR_STATION_LIST.map((s) => ({ ...s, distKm: haversineKm(oPt, [s.lat, s.lng]) }))
    .sort((a, b) => a.distKm - b.distKm)
    .slice(0, 2);
  const nearMtrD = MTR_STATION_LIST.map((s) => ({ ...s, distKm: haversineKm(dPt, [s.lat, s.lng]) }))
    .sort((a, b) => a.distKm - b.distKm)
    .slice(0, 2);

  if (nearMtrO.length && nearMtrD.length && nearMtrO[0].distKm < 8 && nearMtrD[0].distKm < 8) {
    let bestMtr = null;
    for (const so of nearMtrO) {
      for (const sd of nearMtrD) {
        if (so.code === sd.code) continue;
        const p = findShortestMtrPath(so.code, sd.code);
        if (!p) continue;
        const w1 = Math.max(1, Math.round((so.distKm * 1.25 * 1000) / 75));
        const w2 = Math.max(1, Math.round((sd.distKm * 1.25 * 1000) / 75));
        const tot = w1 + 3 + p.rideMins + w2;
        if (!bestMtr || tot < bestMtr.totalMins) {
          bestMtr = { so, sd, p, w1, w2, totalMins: tot };
        }
      }
    }

    if (bestMtr && bestMtr.so.distKm < 4.5 && bestMtr.sd.distKm < 4.5) {
      const { so, sd, p, w1, w2, totalMins } = bestMtr;
      const fareText = estimateMtrFare(p.codes, p.linesUsed, straightKm);
      const rideCoords = p.codes.map((c) => [MTR_STATIONS[c].lat, MTR_STATIONS[c].lng]);
      const lineZhNames = p.linesUsed
        .map((lc) => ALL_MTR_LINES.find((l) => l.code === lc))
        .filter(Boolean)
        .map((l) => (isZh ? l.name_zh : l.name_en))
        .join(' → ');

      options.push({
        id: 'mtr-best',
        mode: 'mtr',
        badge: isZh ? '🚇 港鐵最快建議' : '🚇 Fastest MTR',
        color: '#0075c2',
        totalMins,
        walkMins: w1 + w2,
        walkMeters: Math.round((so.distKm + sd.distKm) * 1250),
        rideMins: p.rideMins,
        waitMins: 3,
        fareText,
        summary: isZh
          ? `${so.name_zh}站 上車 → ${sd.name_zh}站 下車（途經 ${p.codes.length - 1} 站${p.transfers ? ` · 轉線 ${p.transfers} 次` : ''}）`
          : `Board ${so.name_en} → Alight ${sd.name_en} (${p.codes.length - 1} stops)`,
        steps: [
          isZh
            ? `🚶 步行約 ${w1} 分鐘 (${Math.round(so.distKm * 1250)}m) 至港鐵${so.name_zh}站`
            : `🚶 Walk ${w1}m to MTR ${so.name_en}`,
          isZh
            ? `🚇 乘搭 ${lineZhNames} 約 ${p.rideMins} 分鐘（共 ${p.codes.length - 1} 站）至${sd.name_zh}站`
            : `🚇 Ride ${lineZhNames} (~${p.rideMins} min, ${p.codes.length - 1} stops) to ${sd.name_en}`,
          isZh
            ? `🚶 出閘步行約 ${w2} 分鐘 (${Math.round(sd.distKm * 1250)}m) 抵達目的地`
            : `🚶 Walk ${w2}m to destination`,
        ],
        legs: [
          { type: 'walk', color: '#0d9488', coords: [oPt, [so.lat, so.lng]] },
          { type: 'transit', color: '#0075c2', coords: rideCoords },
          { type: 'walk', color: '#0d9488', coords: [[sd.lat, sd.lng], dPt] },
        ],
      });
    }
  }

  // Option 2: Direct Bus / Shared CTB Route Matching within 650m of Origin & Dest
  if (busStops?.length && straightKm >= 0.6) {
    const oBus = busStops
      .map((s) => ({ ...s, distKm: haversineKm(oPt, [s.lat, s.lng]) }))
      .filter((s) => s.distKm <= 0.65)
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 14);
    const dBus = busStops
      .map((s) => ({ ...s, distKm: haversineKm(dPt, [s.lat, s.lng]) }))
      .filter((s) => s.distKm <= 0.65)
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 14);

    // Check shared CTB routes appearing near both origin & dest
    const extractCtb = (st) => {
      const set = new Set(st.routes || []);
      (st.subStops || []).forEach((sub) => {
        if (sub.op === 'ctb') (sub.routes || []).forEach((r) => set.add(r));
      });
      return Array.from(set);
    };

    let matchedBus = null;
    for (const bsO of oBus) {
      const rtsO = extractCtb(bsO);
      if (!rtsO.length) continue;
      for (const bsD of dBus) {
        const rtsD = extractCtb(bsD);
        const common = rtsO.find((r) => rtsD.includes(r));
        if (common) {
          const w1 = Math.max(1, Math.round((bsO.distKm * 1.25 * 1000) / 75));
          const w2 = Math.max(1, Math.round((bsD.distKm * 1.25 * 1000) / 75));
          const rideMins = Math.max(4, Math.round(((straightKm * 1.32) / 24) * 60));
          const tot = w1 + 6 + rideMins + w2;
          if (!matchedBus || tot < matchedBus.totalMins) {
            matchedBus = { route: common, op: 'CTB', bsO, bsD, w1, w2, rideMins, totalMins: tot };
          }
        }
      }
    }

    if (matchedBus) {
      const { route, op, bsO, bsD, w1, w2, rideMins, totalMins } = matchedBus;
      options.push({
        id: `bus-direct-${route}`,
        mode: 'bus',
        badge: isZh ? `🚌 直達巴士 ${route}` : `🚌 Direct Bus ${route}`,
        color: '#dc2626',
        totalMins,
        walkMins: w1 + w2,
        walkMeters: Math.round((bsO.distKm + bsD.distKm) * 1250),
        rideMins,
        waitMins: 6,
        fareText: getBusRouteFare(route, op, lang),
        summary: isZh
          ? `${bsO.zh} 乘 ${route} 直達 ${bsD.zh}`
          : `Board ${route} at ${bsO.en} to ${bsD.en}`,
        steps: [
          isZh ? `🚶 步行 ${w1} 分鐘至「${bsO.zh}」巴士站` : `🚶 Walk ${w1}m to ${bsO.en}`,
          isZh ? `🚌 乘搭城巴 ${route} 號（車程約 ${rideMins} 分鐘）至「${bsD.zh}」` : `🚌 Ride CTB ${route} (~${rideMins}m) to ${bsD.en}`,
          isZh ? `🚶 落車步行 ${w2} 分鐘到達目的地` : `🚶 Walk ${w2}m to destination`,
        ],
        legs: [
          { type: 'walk', color: '#0d9488', coords: [oPt, [bsO.lat, bsO.lng]] },
          { type: 'transit', color: '#dc2626', coords: [[bsO.lat, bsO.lng], [bsD.lat, bsD.lng]] },
          { type: 'walk', color: '#0d9488', coords: [[bsD.lat, bsD.lng], dPt] },
        ],
      });
    } else if (oBus.length && dBus.length) {
      const bsO = oBus[0];
      const bsD = dBus[0];
      const w1 = Math.max(1, Math.round((bsO.distKm * 1.25 * 1000) / 75));
      const w2 = Math.max(1, Math.round((bsD.distKm * 1.25 * 1000) / 75));
      const rideMins = Math.max(6, Math.round(((straightKm * 1.35) / 22) * 60));
      const cross = (oPt[0] < 22.293) !== (dPt[0] < 22.293);
      options.push({
        id: 'bus-est',
        mode: 'bus',
        badge: isZh ? '🚌 巴士方案（估算）' : '🚌 Bus Option (Est.)',
        color: '#ea580c',
        totalMins: w1 + 8 + rideMins + w2,
        walkMins: w1 + w2,
        walkMeters: Math.round((bsO.distKm + bsD.distKm) * 1250),
        rideMins,
        waitMins: 8,
        fareText: cross ? 'HK$11.4–$24.7' : 'HK$5.8–$14.5',
        summary: isZh
          ? `由 ${bsO.zh} 出發前往 ${bsD.zh}（視實時路線/轉乘）`
          : `${bsO.en} → ${bsD.en} (by bus route/transfer)`,
        steps: [
          isZh ? `🚶 步行 ${w1} 分鐘至最近巴士站「${bsO.zh}」` : `🚶 Walk ${w1}m to ${bsO.en}`,
          isZh ? `🚌 乘搭巴士約 ${rideMins} 分鐘前往「${bsD.zh}」` : `🚌 Bus ride ~${rideMins}m to ${bsD.en}`,
          isZh ? `🚶 步行 ${w2} 分鐘至目的地` : `🚶 Walk ${w2}m to destination`,
        ],
        legs: [
          { type: 'walk', color: '#0d9488', coords: [oPt, [bsO.lat, bsO.lng]] },
          { type: 'transit', color: '#ea580c', coords: [[bsO.lat, bsO.lng], [bsD.lat, bsD.lng]] },
          { type: 'walk', color: '#0d9488', coords: [[bsD.lat, bsD.lng], dPt] },
        ],
      });
    }
  }

  // Option 3: Direct Green Minibus (GMB) matching
  if (gmbStops?.length && straightKm >= 0.4) {
    const oGmb = gmbStops
      .map((s) => ({ ...s, distKm: haversineKm(oPt, [s.lat, s.lng]) }))
      .filter((s) => s.distKm <= 0.55)
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 12);
    const dGmb = gmbStops
      .map((s) => ({ ...s, distKm: haversineKm(dPt, [s.lat, s.lng]) }))
      .filter((s) => s.distKm <= 0.55)
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 12);

    let matchedGmb = null;
    for (const gsO of oGmb) {
      for (const gsD of dGmb) {
        const hit = (gsO.routes || []).find((ro) =>
          (gsD.routes || []).some((rd) => rd.rid === ro.rid && rd.seq === ro.seq)
        );
        if (hit) {
          const w1 = Math.max(1, Math.round((gsO.distKm * 1.25 * 1000) / 75));
          const w2 = Math.max(1, Math.round((gsD.distKm * 1.25 * 1000) / 75));
          const rideMins = Math.max(3, Math.round(((straightKm * 1.3) / 28) * 60));
          const tot = w1 + 5 + rideMins + w2;
          if (!matchedGmb || tot < matchedGmb.totalMins) {
            matchedGmb = { rno: hit.rno, dest: isZh ? hit.destZh : hit.destEn, gsO, gsD, w1, w2, rideMins, totalMins: tot };
          }
        }
      }
    }

    if (matchedGmb) {
      const { rno, dest: gDest, gsO, gsD, w1, w2, rideMins, totalMins } = matchedGmb;
      options.push({
        id: `gmb-direct-${rno}`,
        mode: 'gmb',
        badge: isZh ? `🚐 直達專線小巴 ${rno}` : `🚐 Green Minibus ${rno}`,
        color: '#16a34a',
        totalMins,
        walkMins: w1 + w2,
        walkMeters: Math.round((gsO.distKm + gsD.distKm) * 1250),
        rideMins,
        waitMins: 5,
        fareText: straightKm > 8 ? 'HK$8.5–$14.8' : 'HK$4.8–$8.8',
        summary: isZh ? `${gsO.zh} 乘 ${rno} 號小巴（往 ${gDest}）直達 ${gsD.zh}` : `GMB ${rno} from ${gsO.en} to ${gsD.en}`,
        steps: [
          isZh ? `🚶 步行 ${w1} 分鐘至「${gsO.zh}」小巴站` : `🚶 Walk ${w1}m to ${gsO.en}`,
          isZh ? `🚐 乘搭專線小巴 ${rno} 號約 ${rideMins} 分鐘至「${gsD.zh}」` : `🚐 Ride GMB ${rno} (~${rideMins}m) to ${gsD.en}`,
          isZh ? `🚶 步行 ${w2} 分鐘到達目的地` : `🚶 Walk ${w2}m to destination`,
        ],
        legs: [
          { type: 'walk', color: '#0d9488', coords: [oPt, [gsO.lat, gsO.lng]] },
          { type: 'transit', color: '#16a34a', coords: [[gsO.lat, gsO.lng], [gsD.lat, gsD.lng]] },
          { type: 'walk', color: '#0d9488', coords: [[gsD.lat, gsD.lng], dPt] },
        ],
      });
    }
  }

  // Option 4: Taxi / Driving Estimate
  const cross = (oPt[0] < 22.293) !== (dPt[0] < 22.293);
  const taxi = estimateTaxiFare(straightKm, cross, lang);
  options.push({
    id: 'taxi-drive',
    mode: 'taxi',
    badge: isZh ? '🚕 的士 / 駕車最快' : '🚕 Taxi / Drive',
    color: '#e11d48',
    totalMins: taxi.mins,
    walkMins: 0,
    walkMeters: 0,
    rideMins: taxi.mins,
    waitMins: 0,
    fareText: isZh ? taxi.fareText : taxi.fareEn,
    summary: isZh
      ? `點對點路面車程約 ${(straightKm * 1.32).toFixed(1)} km（${cross ? '過海路線' : '不經海隧'}）`
      : `Point-to-point road ~${(straightKm * 1.32).toFixed(1)} km`,
    steps: [
      isZh
        ? `🚕 上車直達約 ${taxi.mins} 分鐘，預估車資 ${taxi.fareText}`
        : `🚕 Direct ride ~${taxi.mins} min, est. ${taxi.fareEn}`,
    ],
    legs: [{ type: 'transit', color: '#e11d48', coords: [oPt, dPt] }],
  });

  // Option 5: Full Walking (always useful if <= 4 km)
  if (straightKm <= 4.0) {
    options.push({
      id: 'walk-only',
      mode: 'walk',
      badge: isZh ? '🚶 全程步行' : '🚶 Walk All Way',
      color: '#0d9488',
      totalMins: walkAllMins,
      walkMins: walkAllMins,
      walkMeters: Math.round(walkAllKm * 1000),
      rideMins: 0,
      waitMins: 0,
      fareText: 'HK$0',
      summary: isZh
        ? `全程步行約 ${walkAllKm < 1 ? `${Math.round(walkAllKm * 1000)} 米` : `${walkAllKm.toFixed(2)} 公里`}`
        : `Walk ${walkAllKm.toFixed(2)} km door-to-door`,
      steps: [
        isZh
          ? `🚶 步行約 ${walkAllMins} 分鐘即可直達目的地`
          : `🚶 Direct walk ~${walkAllMins} min`,
      ],
      legs: [{ type: 'walk', color: '#0d9488', coords: [oPt, dPt] }],
    });
  }

  options.sort((a, b) => a.totalMins - b.totalMins);
  return options;
}
