// Hong Kong Multimodal & Mixed-Transport Journey Time, Walking & Fare Estimator
// Supports:
// - Official Light Rail <-> MTR Free Octopus Interchange & MTR Bus Free Interchange
// - Bus + MTR, GMB + MTR, Tram + MTR mixed transfers (first-mile, last-mile & dual-feeder)
// - Direct MTR (10 Lines curved OSM), Direct Light Rail (11 Lines curved OSM), Direct Tram (12-dir OSM), Direct Bus/GMB, Taxi & Walking via OSRM
import { ALL_MTR_LINES, MTR_STATION_LIST, MTR_STATIONS } from '../data/mtrData';
import { haversineKm } from './metrics';
import { getBusRouteFare } from './transportFares';
import { clipMtrTrackSegment, polylineLengthMeters } from './vehicleEstimator';

export const LRT_MTR_INTERCHANGES = [
  { lrtCode: 'TML', mtrCode: 'TUM', zh: '屯門', en: 'Tuen Mun' },
  { lrtCode: 'SHL', mtrCode: 'SIH', zh: '兆康', en: 'Siu Hong' },
  { lrtCode: 'TSL', mtrCode: 'TIS', zh: '天水圍', en: 'Tin Shui Wai' },
  { lrtCode: 'YLL', mtrCode: 'YUL', zh: '元朗', en: 'Yuen Long' },
];

export const MTR_WALK_INTERCHANGES = [
  { a: 'CEN', b: 'HOK', mins: 4.0, paidArea: true, zh: '中環↔香港', en: 'Central ↔ Hong Kong' },
  { a: 'TST', b: 'ETS', mins: 4.5, paidArea: false, zh: '尖沙咀↔尖東', en: 'TST ↔ East TST' },
];

function buildMtrGraph() {
  const adj = {};
  const addEdge = (a, b, lineCode, fixedMins = null) => {
    const sa = MTR_STATIONS[a];
    const sb = MTR_STATIONS[b];
    if (!sa || !sb) return;
    const distKm = haversineKm([sa.lat, sa.lng], [sb.lat, sb.lng]);
    const rideMins = fixedMins != null ? fixedMins : Math.max(1.8, (distKm / 42) * 60 + 0.7); // avg 42 km/h + dwell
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
  // Direct paid-area / subway pedestrian interchanges (CEN <-> HOK, TST <-> ETS)
  MTR_WALK_INTERCHANGES.forEach((x) => {
    addEdge(x.a, x.b, 'WALK_XFER', x.mins);
  });
  return adj;
}

const MTR_GRAPH = buildMtrGraph();

function findShortestMtrPath(startCode, endCode) {
  if (startCode === endCode) {
    return { codes: [startCode], hops: [{ code: startCode, line: null }], rideMins: 0, linesUsed: [], transfers: 0, distKm: 0 };
  }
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
        if (p.line && p.line !== 'WALK_XFER' && linesUsed[linesUsed.length - 1] !== p.line) {
          linesUsed.push(p.line);
        }
      });
      return {
        codes,
        hops: path,
        linesUsed,
        transfers: Math.max(0, linesUsed.length - 1),
        rideMins: Math.round(cur.cost),
        distKm: cur.distKm,
      };
    }

    (MTR_GRAPH[cur.code] || []).forEach((edge) => {
      // Avoid consecutive WALK_XFER edges; WALK_XFER edge.mins already accounts for transfer walking time
      if (cur.line === 'WALK_XFER' && edge.line === 'WALK_XFER') return;
      const xferPenalty =
        cur.line && cur.line !== 'WALK_XFER' && edge.line !== 'WALK_XFER' && cur.line !== edge.line ? 4.0 : 0.0;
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

function estimateMtrFareInfo(codes, linesUsed, spanKm) {
  if (linesUsed.includes('AEL')) {
    if (codes.includes('HOK')) return { amount: 115.0, text: 'HK$115.0' };
    if (codes.includes('KOW')) return { amount: 105.0, text: 'HK$105.0' };
    if (codes.includes('TSY')) return { amount: 73.0, text: 'HK$73.0' };
    return { amount: 73.0, text: 'HK$6.0–$115.0' };
  }
  if (codes.includes('LOW') || codes.includes('LMC')) {
    const amt = spanKm > 15 ? 49.5 : 29.5;
    return { amount: amt, text: spanKm > 15 ? 'HK$45.5–$53.5' : 'HK$25.5–$36.0' };
  }
  const crossesHarbour =
    codes.some((c) => {
      const s = MTR_STATIONS[c];
      return s && s.lat < 22.293;
    }) &&
    codes.some((c) => {
      const s = MTR_STATIONS[c];
      return s && s.lat >= 22.296;
    });
  let base = 4.9 + Math.min(18, spanKm * 0.72);
  if (crossesHarbour) base = Math.max(base, 11.4);
  if (linesUsed.includes('TCL') && codes.includes('TUC')) base = Math.max(base, 24.5);
  const rounded = Number(base.toFixed(1));
  return { amount: rounded, text: `HK$${rounded.toFixed(1)}` };
}

function estimateLrtFareAmount(distKm) {
  if (distKm <= 2.4) return 5.4;
  if (distKm <= 4.6) return 5.8;
  if (distKm <= 7.0) return 6.7;
  return 7.4;
}

export function computeLrtMtrInterchangeFare(mtrFareNum, lrtFareNum, lang = 'zh') {
  const isZh = lang === 'zh';
  const mtr = Number(mtrFareNum || 0);
  const lrt = Number(lrtFareNum || 0);
  const rebate = Number(Math.min(lrt, 5.8).toFixed(1));
  const lrtPaid = Math.max(0, Number((lrt - 5.8).toFixed(1)));
  const isFree = lrtPaid === 0;
  const totalFare = Number((mtr + lrtPaid).toFixed(1));
  const fareText = `HK$${totalFare.toFixed(1)}`;
  const discountBadge = isFree
    ? isZh
      ? `🎁 輕鐵免費轉乘港鐵（省 $${rebate.toFixed(1)}）`
      : `🎁 Free LRT↔MTR Transfer (Save $${rebate.toFixed(1)})`
    : isZh
      ? '🎁 輕鐵轉乘優惠 -$5.8'
      : '🎁 LRT↔MTR Rebate -$5.8';
  const breakdown = isFree
    ? isZh
      ? `輕鐵 $0（免費轉乘）+ 港鐵 $${mtr.toFixed(1)}`
      : `LRT $0 (Free xfer) + MTR $${mtr.toFixed(1)}`
    : isZh
      ? `輕鐵 $${lrtPaid.toFixed(1)}（已減 $5.8）+ 港鐵 $${mtr.toFixed(1)}`
      : `LRT $${lrtPaid.toFixed(1)} (-$5.8) + MTR $${mtr.toFixed(1)}`;

  return { totalFare, lrtPaid, rebate, isFree, fareText, discountBadge, breakdown };
}

function extractBusStopRouteEntries(st) {
  const map = new Map();
  const add = (route, op) => {
    const r = String(route || '').trim().toUpperCase();
    if (!r) return;
    const normOp = String(op || 'KMB').toUpperCase();
    // Prefer MTRB tag if a K-route is listed on a shared stop
    if (!map.has(r) || normOp === 'MTRB') {
      map.set(r, { route: r, op: normOp });
    }
  };
  (st.mtrStops || []).forEach((m) => add(m.r, 'MTRB'));
  (st.subStops || []).forEach((sub) => {
    const subOp = (sub.op || st.op || 'KMB').toUpperCase();
    (sub.mtrStops || []).forEach((m) => add(m.r, 'MTRB'));
    (sub.routes || []).forEach((r) => add(r, subOp));
    if (sub.rno) add(sub.rno, subOp);
  });
  const baseOp =
    st.op && st.op !== 'shared'
      ? st.op.toUpperCase()
      : ((st.ops && st.ops[0]) || 'KMB').toUpperCase();
  (st.routes || []).forEach((r) => {
    const isK = /^K\d+[A-Z]?$/i.test(String(r)) && (st.op === 'mtrb' || (st.ops || []).includes('mtrb'));
    add(r, isK ? 'MTRB' : baseOp);
  });
  return Array.from(map.values());
}

function estimateBusFareNum(route, op = 'KMB') {
  const r = String(route || '').trim().toUpperCase();
  const normOp = String(op || 'KMB').toUpperCase();
  const isMtrBus = normOp === 'MTRB' || (/^K\d+[A-Z]?$/.test(r) && !['KMB'].includes(normOp));
  if (isMtrBus || /^K\d+[A-Z]?$/.test(r)) {
    return { amount: 5.1, isMtrBus: true };
  }
  const str = getBusRouteFare(r, normOp, 'zh');
  const m = String(str).match(/(\d+(?:\.\d+)?)/);
  return { amount: m ? Number(m[1]) : 7.5, isMtrBus: false };
}

function formatMtrLineNames(linesUsed, lang = 'zh') {
  const isZh = lang === 'zh';
  return (linesUsed || [])
    .map((lc) => ALL_MTR_LINES.find((l) => l.code === lc))
    .filter(Boolean)
    .map((l) => (isZh ? l.name_zh : l.name_en))
    .join(' → ');
}

function extractGmbStopFare(st, rid, seq) {
  const entry = (st?.routes || []).find((r) => r.rid === rid && r.seq === seq);
  const f = Number(entry?.fare);
  return Number.isFinite(f) && f > 0 ? f : 6.5;
}

function buildOrderedGmbWaypoints(gmbStops, gsO, gsD, rid, seq) {
  let gmbWaypoints = [[gsO.lat, gsO.lng], [gsD.lat, gsD.lng]];
  const seqEntries = [];
  (gmbStops || []).forEach((st) => {
    const meta = (st.routes || []).find((r) => r.rid === rid && r.seq === seq);
    if (meta) seqEntries.push({ sseq: meta.sseq || 0, st });
  });
  seqEntries.sort((a, b) => a.sseq - b.sseq);
  const iO = seqEntries.findIndex((x) => x.st.id === gsO.id);
  const iD = seqEntries.findIndex((x) => x.st.id === gsD.id);
  if (iO !== -1 && iD !== -1 && iO < iD) {
    const slice = seqEntries.slice(iO, iD + 1);
    const step = Math.max(1, Math.ceil((slice.length - 1) / 5));
    const sampled = [];
    for (let i = 0; i < slice.length; i += step) sampled.push([slice[i].st.lat, slice[i].st.lng]);
    const lastPt = [slice[slice.length - 1].st.lat, slice[slice.length - 1].st.lng];
    if (sampled[sampled.length - 1][0] !== lastPt[0] || sampled[sampled.length - 1][1] !== lastPt[1]) {
      sampled.push(lastPt);
    }
    if (sampled.length >= 2) gmbWaypoints = sampled.slice(0, 6);
  }
  return gmbWaypoints;
}

export function estimateTaxiFare(km, crossesHarbour, lang = 'zh', alreadyRoadKm = false) {
  const roadKm = alreadyRoadKm ? km : km * 1.32;
  let meter = 29;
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
  const toll = crossesHarbour ? 50 : 0;
  const total = Math.round(meter + toll);
  const mins = Math.max(5, Math.round((roadKm / 34) * 60));
  return {
    mins,
    fareNum: total,
    fareText: crossesHarbour ? `約 HK$${total}（含過海隧道費）` : `約 HK$${total}`,
    fareEn: crossesHarbour ? `~HK$${total} (incl. tunnel toll)` : `~HK$${total}`,
  };
}

// ---------- CURVED OSM TRACK CLIPPERS FOR LIGHT RAIL & TRAM ----------
const LRT_GRAPH_CACHE = new WeakMap();

const MTR_LINE_BY_CODE = Object.fromEntries(ALL_MTR_LINES.map((l) => [l.code, l]));

export function extractMtrInterchangeStations(mtrHops) {
  if (!Array.isArray(mtrHops) || mtrHops.length < 3) return [];
  const xfers = [];
  for (let i = 1; i < mtrHops.length; i++) {
    const prev = mtrHops[i - 1];
    const cur = mtrHops[i];
    if (cur.line === 'WALK_XFER') {
      const next = mtrHops[i + 1];
      const stA = MTR_STATIONS[prev.code];
      const stB = MTR_STATIONS[cur.code];
      const lFrom = prev.line ? MTR_LINE_BY_CODE[prev.line] : null;
      const lTo = next?.line ? MTR_LINE_BY_CODE[next.line] : null;
      if (stA && stB && lFrom && lTo) {
        xfers.push({
          code: stA.code,
          lat: (stA.lat + stB.lat) / 2,
          lng: (stA.lng + stB.lng) / 2,
          zh: `${stA.name_zh}↔${stB.name_zh}`,
          en: `${stA.name_en} ↔ ${stB.name_en}`,
          fromLine: prev.line,
          toLine: next.line,
          fromColor: lFrom.color,
          toColor: lTo.color,
          fromNameZh: lFrom.name_zh,
          toNameZh: lTo.name_zh,
          fromNameEn: lFrom.name_en,
          toNameEn: lTo.name_en,
        });
      }
      continue;
    }
    if (prev.line === 'WALK_XFER') continue;
    if (prev.line && cur.line && prev.line !== cur.line) {
      const st = MTR_STATIONS[prev.code];
      const lFrom = MTR_LINE_BY_CODE[prev.line];
      const lTo = MTR_LINE_BY_CODE[cur.line];
      if (!st || !lFrom || !lTo) continue;
      xfers.push({
        code: st.code,
        lat: st.lat,
        lng: st.lng,
        zh: st.name_zh,
        en: st.name_en,
        fromLine: prev.line,
        toLine: cur.line,
        fromColor: lFrom.color,
        toColor: lTo.color,
        fromNameZh: lFrom.name_zh,
        toNameZh: lTo.name_zh,
        fromNameEn: lFrom.name_en,
        toNameEn: lTo.name_en,
      });
    }
  }
  return xfers;
}

export function enrichMtrStopsWithLineColor(mtrHops) {
  if (!Array.isArray(mtrHops) || !mtrHops.length) return [];
  const xfers = extractMtrInterchangeStations(mtrHops);
  const xferCodes = new Set(xfers.map((x) => x.code));
  return mtrHops
    .map((hop, idx) => {
      const st = MTR_STATIONS[hop.code];
      if (!st) return null;
      const lc = hop.line || mtrHops[idx + 1]?.line || null;
      const lineObj = lc ? MTR_LINE_BY_CODE[lc] : null;
      return {
        ...st,
        lineCode: lc,
        lineColor: lineObj?.color || st.lines?.[0]?.color || '#0075c2',
        isInterchangeOnRoute: xferCodes.has(st.code),
      };
    })
    .filter(Boolean);
}

function getLrtTrackGraph(lightRailData) {
  if (!lightRailData) return null;
  if (LRT_GRAPH_CACHE.has(lightRailData)) return LRT_GRAPH_CACHE.get(lightRailData);

  const feats = lightRailData?.tracks?.features || [];
  const chains = [];
  feats.forEach((f) => {
    const g = f.geometry;
    if (!g) return;
    if (g.type === 'LineString' && g.coordinates?.length >= 2) chains.push(g.coordinates);
    else if (g.type === 'MultiLineString' && g.coordinates?.length) {
      g.coordinates.forEach((c) => {
        if (c.length >= 2) chains.push(c);
      });
    }
  });
  if (!chains.length) return null;

  const nodes = []; // [lat, lng]
  const adj = [];
  const grid = new Map();
  const cellKey = (lat, lng) => `${Math.floor(lat / 0.0007)}|${Math.floor(lng / 0.0007)}`;

  const linkNodes = (u, v) => {
    const w = haversineKm(nodes[u], nodes[v]) * 1000;
    adj[u].push({ to: v, w });
    adj[v].push({ to: u, w });
  };

  chains.forEach((ch) => {
    let prevIdx = -1;
    let prevPt = null;
    ch.forEach(([lng, lat]) => {
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      const curPt = [lat, lng];
      if (prevPt) {
        const dM = haversineKm(prevPt, curPt) * 1000;
        if (dM > 90) {
          const steps = Math.ceil(dM / 90);
          for (let k = 1; k < steps; k++) {
            const t = k / steps;
            const midPt = [prevPt[0] + (lat - prevPt[0]) * t, prevPt[1] + (lng - prevPt[1]) * t];
            const midIdx = nodes.length;
            nodes.push(midPt);
            adj.push([]);
            const mck = cellKey(midPt[0], midPt[1]);
            if (!grid.has(mck)) grid.set(mck, []);
            grid.get(mck).push(midIdx);
            if (prevIdx !== -1) linkNodes(prevIdx, midIdx);
            prevIdx = midIdx;
          }
        }
      }
      const idx = nodes.length;
      nodes.push(curPt);
      adj.push([]);
      const ck = cellKey(lat, lng);
      if (!grid.has(ck)) grid.set(ck, []);
      grid.get(ck).push(idx);
      if (prevIdx !== -1) linkNodes(prevIdx, idx);
      prevIdx = idx;
      prevPt = curPt;
    });
  });

  // Connect nearby vertices across the 96 OSM track chains (junctions & switches <= 65m)
  for (let i = 0; i < nodes.length; i++) {
    const [lat, lng] = nodes[i];
    const cy = Math.floor(lat / 0.0007);
    const cx = Math.floor(lng / 0.0007);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const bucket = grid.get(`${cy + dy}|${cx + dx}`);
        if (!bucket) continue;
        for (const j of bucket) {
          if (j <= i || Math.abs(j - i) === 1) continue;
          const dM = haversineKm(nodes[i], nodes[j]) * 1000;
          if (dM <= 65) linkNodes(i, j);
        }
      }
    }
  }

  const graph = { nodes, adj };
  LRT_GRAPH_CACHE.set(lightRailData, graph);
  return graph;
}

export function clipLrtSegmentToTracks(startPt, endPt, lightRailData) {
  const fallback = [startPt, endPt];
  const graph = getLrtTrackGraph(lightRailData);
  if (!graph || !graph.nodes.length) return fallback;

  const { nodes, adj } = graph;
  let startIdx = -1;
  let startMin = Infinity;
  let endIdx = -1;
  let endMin = Infinity;

  for (let i = 0; i < nodes.length; i++) {
    const ds = haversineKm(startPt, nodes[i]) * 1000;
    if (ds < startMin) {
      startMin = ds;
      startIdx = i;
    }
    const de = haversineKm(endPt, nodes[i]) * 1000;
    if (de < endMin) {
      endMin = de;
      endIdx = i;
    }
  }

  if (startIdx === -1 || endIdx === -1 || startIdx === endIdx || startMin > 280 || endMin > 280) {
    return fallback;
  }

  const dist = new Float64Array(nodes.length).fill(Infinity);
  const prev = new Int32Array(nodes.length).fill(-1);
  const visited = new Uint8Array(nodes.length);
  const pq = [{ idx: startIdx, d: 0 }];
  dist[startIdx] = 0;

  while (pq.length) {
    pq.sort((a, b) => a.d - b.d);
    const cur = pq.shift();
    if (visited[cur.idx]) continue;
    visited[cur.idx] = 1;
    if (cur.idx === endIdx) break;

    for (const e of adj[cur.idx]) {
      const nd = cur.d + e.w;
      if (nd < dist[e.to]) {
        dist[e.to] = nd;
        prev[e.to] = cur.idx;
        pq.push({ idx: e.to, d: nd });
      }
    }
  }

  if (!Number.isFinite(dist[endIdx])) return fallback;

  const coords = [];
  let trace = endIdx;
  while (trace !== -1) {
    coords.push(nodes[trace]);
    if (trace === startIdx) break;
    trace = prev[trace];
  }
  coords.reverse();
  if (coords.length < 2) return fallback;

  if (haversineKm(startPt, coords[0]) * 1000 > 12) coords.unshift(startPt);
  if (haversineKm(coords[coords.length - 1], endPt) * 1000 > 12) coords.push(endPt);
  return coords;
}

export function clipTramSegmentToTracks(startPt, endPt, tramFerryData) {
  const fallback = [startPt, endPt];
  const feats = (tramFerryData?.routes?.features || []).filter((f) => f.properties?.mode === 'tram');
  if (!feats.length) return fallback;

  let bestSlice = null;
  let bestScore = Infinity;

  feats.forEach((f) => {
    const raw = f.geometry?.coordinates;
    if (!raw || raw.length < 2) return;
    const pts = (f.geometry.type === 'MultiLineString' ? raw[0] : raw).map(([lng, lat]) => [lat, lng]);
    let sIdx = -1;
    let sMin = Infinity;
    let eIdx = -1;
    let eMin = Infinity;
    pts.forEach((p, idx) => {
      const ds = haversineKm(startPt, p) * 1000;
      if (ds < sMin) {
        sMin = ds;
        sIdx = idx;
      }
      const de = haversineKm(endPt, p) * 1000;
      if (de < eMin) {
        eMin = de;
        eIdx = idx;
      }
    });

    if (sMin <= 180 && eMin <= 180 && sIdx !== eIdx) {
      if (sIdx < eIdx) {
        const slice = pts.slice(sIdx, eIdx + 1);
        const lenM = polylineLengthMeters(slice);
        const score = sMin + eMin + lenM * 0.01;
        if (score < bestScore) {
          bestScore = score;
          bestSlice = slice;
        }
      } else if (!f.properties?.directional) {
        const slice = pts.slice(eIdx, sIdx + 1).reverse();
        const lenM = polylineLengthMeters(slice);
        const score = sMin + eMin + lenM * 0.01;
        if (score < bestScore) {
          bestScore = score;
          bestSlice = slice;
        }
      }
    }
  });

  if (!bestSlice || bestSlice.length < 2) return fallback;
  const out = [...bestSlice];
  if (haversineKm(startPt, out[0]) * 1000 > 12) out.unshift(startPt);
  if (haversineKm(out[out.length - 1], endPt) * 1000 > 12) out.push(endPt);
  return out;
}

function attachSynchronousTrackGeometry(opt, { mtrGeoJson, lightRailData, tramFerryData }) {
  if (!opt?.legs?.length) return opt;
  const nextLegs = [];
  opt.legs.forEach((leg) => {
    if (leg.routeProfile === 'rail' && mtrGeoJson && (leg.mtrHops?.length >= 2 || opt.mtrHops?.length >= 2)) {
      const railLegs = clipMtrHopsToTracks(leg.mtrHops || opt.mtrHops, mtrGeoJson);
      if (railLegs.length) {
        railLegs.forEach((rl) => nextLegs.push({ ...rl, clippedReal: (rl.coords?.length || 0) > 2 }));
        return;
      }
    }
    if (leg.routeProfile === 'lrt' && lightRailData) {
      const fromPt = leg.lrtFrom || leg.coords?.[0];
      const toPt = leg.lrtTo || leg.coords?.[leg.coords.length - 1];
      const lrtCoords = clipLrtSegmentToTracks(fromPt, toPt, lightRailData);
      if (lrtCoords.length >= 2) {
        nextLegs.push({ ...leg, coords: lrtCoords, clippedReal: lrtCoords.length > 2 });
        return;
      }
    }
    if (leg.routeProfile === 'tram' && tramFerryData) {
      const fromPt = leg.tramFrom || leg.coords?.[0];
      const toPt = leg.tramTo || leg.coords?.[leg.coords.length - 1];
      const tramCoords = clipTramSegmentToTracks(fromPt, toPt, tramFerryData);
      if (tramCoords.length >= 2) {
        nextLegs.push({ ...leg, coords: tramCoords, clippedReal: tramCoords.length > 2 });
        return;
      }
    }
    nextLegs.push(leg);
  });
  return { ...opt, legs: nextLegs };
}

// ---------- MAIN MULTIMODAL & MIXED-TRANSPORT JOURNEY PLANNER ----------
export function planHongKongJourney({
  origin,
  dest,
  busStops,
  gmbStops,
  lightRailData,
  tramFerryData,
  mtrGeoJson,
  lang = 'zh',
}) {
  const isZh = lang === 'zh';
  if (!origin || !dest) return [];

  const oPt = [origin.lat, origin.lng];
  const dPt = [dest.lat, dest.lng];
  const straightKm = haversineKm(oPt, dPt);
  const walkAllKm = straightKm * 1.28;
  const walkAllMins = Math.max(1, Math.round((walkAllKm * 1000) / 75));
  const options = [];

  const mtrByO = MTR_STATION_LIST.map((s) => ({ ...s, distKm: haversineKm(oPt, [s.lat, s.lng]) })).sort(
    (a, b) => a.distKm - b.distKm
  );
  const mtrByD = MTR_STATION_LIST.map((s) => ({ ...s, distKm: haversineKm(dPt, [s.lat, s.lng]) })).sort(
    (a, b) => a.distKm - b.distKm
  );
  const nearestMtrDistO = mtrByO[0]?.distKm ?? Infinity;
  const nearestMtrDistD = mtrByD[0]?.distKm ?? Infinity;
  let mtrDirectBestTotalMins = Infinity;

  // Option 1: Direct MTR (within 4.5km of origin & dest)
  const nearMtrO = mtrByO.slice(0, 2);
  const nearMtrD = mtrByD.slice(0, 2);
  if (nearMtrO.length && nearMtrD.length && nearMtrO[0].distKm < 4.5 && nearMtrD[0].distKm < 4.5) {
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
      mtrDirectBestTotalMins = totalMins;
      const fareInfo = estimateMtrFareInfo(p.codes, p.linesUsed, straightKm);
      const mtrStops = p.codes.map((c) => MTR_STATIONS[c]).filter(Boolean);
      const rideCoords = mtrStops.map((st) => [st.lat, st.lng]);
      const lineZhNames = formatMtrLineNames(p.linesUsed, lang);
      const w1M = Math.round(so.distKm * 1250);
      const w2M = Math.round(sd.distKm * 1250);

      options.push({
        id: 'mtr-best',
        mode: 'mtr',
        subModes: ['mtr'],
        badge: isZh ? '🚇 港鐵最快建議' : '🚇 Fastest MTR',
        color: '#0075c2',
        totalMins,
        walkMins: w1 + w2,
        walkMeters: w1M + w2M,
        rideMins: p.rideMins,
        waitMins: 3,
        fareText: fareInfo.text,
        mtrHops: p.hops,
        mtrStops,
        _meta: { so, sd, stopCount: p.codes.length - 1, lineZhNames, w1M, w2M },
        summary: isZh
          ? `${so.name_zh}站 上車 → ${sd.name_zh}站 下車（途經 ${p.codes.length - 1} 站${p.transfers ? ` · 轉線 ${p.transfers} 次` : ''}）`
          : `Board ${so.name_en} → Alight ${sd.name_en} (${p.codes.length - 1} stops)`,
        steps: [
          isZh ? `🚶 步行約 ${w1} 分鐘 (${w1M}m) 至港鐵${so.name_zh}站` : `🚶 Walk ${w1} min (${w1M}m) to MTR ${so.name_en}`,
          isZh ? `🚇 乘搭 ${lineZhNames} 約 ${p.rideMins} 分鐘（共 ${p.codes.length - 1} 站）至${sd.name_zh}站` : `🚇 Ride ${lineZhNames} (~${p.rideMins} min, ${p.codes.length - 1} stops) to ${sd.name_en}`,
          isZh ? `🚶 出閘步行約 ${w2} 分鐘 (${w2M}m) 抵達目的地` : `🚶 Walk ${w2} min (${w2M}m) to destination`,
        ],
        legs: [
          { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [oPt, [so.lat, so.lng]] },
          { type: 'transit', routeProfile: 'rail', color: '#0075c2', coords: rideCoords, mtrHops: p.hops },
          { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [[sd.lat, sd.lng], dPt] },
        ],
      });
    }
  }

  // Option 1b: Direct Light Rail + Mixed Light Rail <-> MTR Free Interchange
  const lrtStations = lightRailData?.stations || [];
  if (lrtStations.length && straightKm >= 0.4) {
    const lrtByCode = Object.fromEntries(lrtStations.map((s) => [s.code, s]));
    const nearLrtO = lrtStations
      .map((s) => ({ ...s, distKm: haversineKm(oPt, [s.lat, s.lng]) }))
      .filter((s) => s.distKm <= 1.0)
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 5);
    const nearLrtD = lrtStations
      .map((s) => ({ ...s, distKm: haversineKm(dPt, [s.lat, s.lng]) }))
      .filter((s) => s.distKm <= 1.0)
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 5);

    // Direct Light Rail (when both origin & dest near LRT stations sharing a direct route)
    let bestDirectLrt = null;
    for (const lo of nearLrtO) {
      for (const ld of nearLrtD) {
        if (lo.code === ld.code) continue;
        const sharedRoute = (lo.routes || []).find((r) => (ld.routes || []).includes(r));
        if (!sharedRoute) continue;
        const w1 = Math.max(1, Math.round((lo.distKm * 1.25 * 1000) / 75));
        const w2 = Math.max(1, Math.round((ld.distKm * 1.25 * 1000) / 75));
        const lrtKm = haversineKm([lo.lat, lo.lng], [ld.lat, ld.lng]) * 1.25;
        const rideMins = Math.max(3, Math.round((lrtKm / 21) * 60) + 1);
        const tot = w1 + 4 + rideMins + w2;
        if (!bestDirectLrt || tot < bestDirectLrt.totalMins) {
          bestDirectLrt = { lo, ld, route: sharedRoute, w1, w2, lrtKm, rideMins, totalMins: tot };
        }
      }
    }
    if (bestDirectLrt) {
      const { lo, ld, route, w1, w2, lrtKm, rideMins, totalMins } = bestDirectLrt;
      const w1M = Math.round(lo.distKm * 1250);
      const w2M = Math.round(ld.distKm * 1250);
      const fare = estimateLrtFareAmount(lrtKm);
      options.push({
        id: `lrt-direct-${route}`,
        mode: 'lrt',
        subModes: ['lrt'],
        badge: isZh ? `🚊 直達輕鐵 ${route}` : `🚊 Direct Light Rail ${route}`,
        color: '#d97706',
        totalMins,
        walkMins: w1 + w2,
        walkMeters: w1M + w2M,
        rideMins,
        waitMins: 4,
        fareText: `HK$${fare.toFixed(1)}`,
        lrtStops: [lo, ld],
        _meta: { lo, ld, route, w1M, w2M },
        summary: isZh ? `輕鐵 ${lo.name_zh}站 乘 ${route} 線直達 ${ld.name_zh}站` : `LRT ${route} from ${lo.name_en} to ${ld.name_en}`,
        steps: [
          isZh ? `🚶 步行 ${w1} 分鐘 (${w1M}m) 至輕鐵${lo.name_zh}站` : `🚶 Walk ${w1} min (${w1M}m) to LRT ${lo.name_en}`,
          isZh ? `🚊 乘搭輕鐵 ${route} 線約 ${rideMins} 分鐘至${ld.name_zh}站（八達通 $${fare.toFixed(1)}）` : `🚊 Ride LRT ${route} (~${rideMins}m) to ${ld.name_en} ($${fare.toFixed(1)})`,
          isZh ? `🚶 步行 ${w2} 分鐘 (${w2M}m) 到達目的地` : `🚶 Walk ${w2} min (${w2M}m) to destination`,
        ],
        legs: [
          { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [oPt, [lo.lat, lo.lng]] },
          {
            type: 'transit',
            routeProfile: 'lrt',
            color: '#d97706',
            coords: [[lo.lat, lo.lng], [ld.lat, ld.lng]],
            lrtFrom: [lo.lat, lo.lng],
            lrtTo: [ld.lat, ld.lng],
          },
          { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [[ld.lat, ld.lng], dPt] },
        ],
      });
    }

    // Mixed Light Rail <-> MTR Free Octopus Interchange (LRT->MTR, MTR->LRT, LRT->MTR->LRT)
    let bestLrtMtr = null;
    const validHubs = LRT_MTR_INTERCHANGES.filter((h) => lrtByCode[h.lrtCode] && MTR_STATIONS[h.mtrCode]);

    // Pattern 1: Origin LRT -> Hub -> MTR -> Dest MTR
    if (nearLrtO.length && mtrByD.length && mtrByD[0].distKm <= 4.5 && (nearestMtrDistO > 0.35 || nearLrtO[0].distKm < nearestMtrDistO * 0.55)) {
      for (const lo of nearLrtO) {
        for (const h of validHubs) {
          if (lo.code === h.lrtCode) continue;
          const hl = lrtByCode[h.lrtCode];
          const lrtRoute = (lo.routes || []).find((r) => (hl.routes || []).includes(r));
          if (!lrtRoute) continue;
          const lrtKm = haversineKm([lo.lat, lo.lng], [hl.lat, hl.lng]) * 1.25;
          const lrtRideMins = Math.max(3, Math.round((lrtKm / 21) * 60) + 1);

          for (const sd of mtrByD.slice(0, 2)) {
            if (sd.code === h.mtrCode || sd.distKm > 4.5) continue;
            const mtrPath = findShortestMtrPath(h.mtrCode, sd.code);
            if (!mtrPath) continue;
            const w1 = Math.max(1, Math.round((lo.distKm * 1.25 * 1000) / 75));
            const w2 = Math.max(1, Math.round((sd.distKm * 1.25 * 1000) / 75));
            const totalMins = w1 + 4 + lrtRideMins + 4 + mtrPath.rideMins + w2;
            const hubMtr = MTR_STATIONS[h.mtrCode];
            const mtrSpanKm = haversineKm([hubMtr.lat, hubMtr.lng], [sd.lat, sd.lng]);
            const mtrFare = estimateMtrFareInfo(mtrPath.codes, mtrPath.linesUsed, mtrSpanKm);
            const lrtFare = estimateLrtFareAmount(lrtKm);
            const xfer = computeLrtMtrInterchangeFare(mtrFare.amount, lrtFare, lang);

            if (!bestLrtMtr || totalMins < bestLrtMtr.totalMins) {
              bestLrtMtr = {
                pattern: 'lrt-mtr',
                lo,
                hl,
                h,
                sd,
                lrtRoute,
                lrtKm,
                lrtRideMins,
                mtrPath,
                w1,
                w2,
                totalMins,
                xfer,
              };
            }
          }
        }
      }
    }

    // Pattern 2: Origin MTR -> Hub -> LRT -> Dest LRT
    if (mtrByO.length && mtrByO[0].distKm <= 4.5 && nearLrtD.length && (nearestMtrDistD > 0.35 || nearLrtD[0].distKm < nearestMtrDistD * 0.55)) {
      for (const so of mtrByO.slice(0, 2)) {
        if (so.distKm > 4.5) continue;
        for (const h of validHubs) {
          if (so.code === h.mtrCode) continue;
          const hl = lrtByCode[h.lrtCode];
          const mtrPath = findShortestMtrPath(so.code, h.mtrCode);
          if (!mtrPath) continue;

          for (const ld of nearLrtD) {
            if (ld.code === h.lrtCode) continue;
            const lrtRoute = (hl.routes || []).find((r) => (ld.routes || []).includes(r));
            if (!lrtRoute) continue;
            const lrtKm = haversineKm([hl.lat, hl.lng], [ld.lat, ld.lng]) * 1.25;
            const lrtRideMins = Math.max(3, Math.round((lrtKm / 21) * 60) + 1);
            const w1 = Math.max(1, Math.round((so.distKm * 1.25 * 1000) / 75));
            const w2 = Math.max(1, Math.round((ld.distKm * 1.25 * 1000) / 75));
            const totalMins = w1 + 3 + mtrPath.rideMins + 4 + lrtRideMins + w2;
            const hubMtr = MTR_STATIONS[h.mtrCode];
            const mtrSpanKm = haversineKm([so.lat, so.lng], [hubMtr.lat, hubMtr.lng]);
            const mtrFare = estimateMtrFareInfo(mtrPath.codes, mtrPath.linesUsed, mtrSpanKm);
            const lrtFare = estimateLrtFareAmount(lrtKm);
            const xfer = computeLrtMtrInterchangeFare(mtrFare.amount, lrtFare, lang);

            if (!bestLrtMtr || totalMins < bestLrtMtr.totalMins) {
              bestLrtMtr = {
                pattern: 'mtr-lrt',
                so,
                h,
                hl,
                ld,
                lrtRoute,
                lrtKm,
                lrtRideMins,
                mtrPath,
                w1,
                w2,
                totalMins,
                xfer,
              };
            }
          }
        }
      }
    }

    // Pattern 3: Dual-feeder LRT -> MTR -> LRT when both ends are away from MTR hubs
    if (nearLrtO.length && nearLrtD.length && nearestMtrDistO > 0.5 && nearestMtrDistD > 0.5) {
      for (const lo of nearLrtO.slice(0, 3)) {
        for (const h1 of validHubs) {
          if (lo.code === h1.lrtCode) continue;
          const hl1 = lrtByCode[h1.lrtCode];
          const r1 = (lo.routes || []).find((r) => (hl1.routes || []).includes(r));
          if (!r1) continue;
          const k1 = haversineKm([lo.lat, lo.lng], [hl1.lat, hl1.lng]) * 1.25;
          const m1 = Math.max(3, Math.round((k1 / 21) * 60) + 1);

          for (const h2 of validHubs) {
            if (h1.mtrCode === h2.mtrCode) continue;
            const hl2 = lrtByCode[h2.lrtCode];
            const mtrPath = findShortestMtrPath(h1.mtrCode, h2.mtrCode);
            if (!mtrPath) continue;

            for (const ld of nearLrtD.slice(0, 3)) {
              if (ld.code === h2.lrtCode) continue;
              const r2 = (hl2.routes || []).find((r) => (ld.routes || []).includes(r));
              if (!r2) continue;
              const k2 = haversineKm([hl2.lat, hl2.lng], [ld.lat, ld.lng]) * 1.25;
              const m2 = Math.max(3, Math.round((k2 / 21) * 60) + 1);
              const w1 = Math.max(1, Math.round((lo.distKm * 1.25 * 1000) / 75));
              const w2 = Math.max(1, Math.round((ld.distKm * 1.25 * 1000) / 75));
              const totalMins = w1 + 4 + m1 + 4 + mtrPath.rideMins + 4 + m2 + w2;
              const hm1 = MTR_STATIONS[h1.mtrCode];
              const hm2 = MTR_STATIONS[h2.mtrCode];
              const mtrFare = estimateMtrFareInfo(mtrPath.codes, mtrPath.linesUsed, haversineKm([hm1.lat, hm1.lng], [hm2.lat, hm2.lng]));
              const xfer = computeLrtMtrInterchangeFare(mtrFare.amount, estimateLrtFareAmount(k1 + k2), lang);
              // Prefer single-feeder unless dual-feeder beats or no single-feeder exists
              if (!bestLrtMtr || (bestLrtMtr.pattern === 'lrt-mtr-lrt' && totalMins < bestLrtMtr.totalMins) || totalMins + 3 < bestLrtMtr.totalMins) {
                bestLrtMtr = {
                  pattern: 'lrt-mtr-lrt',
                  lo,
                  ld,
                  h1,
                  h2,
                  hl1,
                  hl2,
                  r1,
                  r2,
                  m1,
                  m2,
                  mtrPath,
                  w1,
                  w2,
                  totalMins,
                  xfer,
                };
              }
            }
          }
        }
      }
    }

    if (bestLrtMtr) {
      const m = bestLrtMtr;
      const mtrStops = m.mtrPath.codes.map((c) => MTR_STATIONS[c]).filter(Boolean);
      const railCoords = mtrStops.map((s) => [s.lat, s.lng]);
      const lineNames = formatMtrLineNames(m.mtrPath.linesUsed, lang);

      if (m.pattern === 'lrt-mtr') {
        const w1M = Math.round(m.lo.distKm * 1250);
        const w2M = Math.round(m.sd.distKm * 1250);
        const hubMtr = MTR_STATIONS[m.h.mtrCode];
        options.push({
          id: `mixed-lrt-${m.lrtRoute}-mtr`,
          mode: 'mixed',
          isMixed: true,
          subModes: ['lrt', 'mtr'],
          freeInterchange: m.xfer.isFree,
          discountBadge: m.xfer.discountBadge,
          fareBreakdown: m.xfer.breakdown,
          badge: isZh ? `🚊+🚇 輕鐵免費轉港鐵（${m.h.zh}站）` : `🚊+🚇 LRT Free→MTR (${m.h.en})`,
          color: '#7c3aed',
          totalMins: m.totalMins,
          walkMins: m.w1 + m.w2,
          walkMeters: w1M + w2M,
          rideMins: m.lrtRideMins + m.mtrPath.rideMins,
          waitMins: 8,
          fareText: m.xfer.fareText,
          mtrHops: m.mtrPath.hops,
          mtrStops,
          lrtStops: [m.lo, m.hl],
          transferPoints: [{ lat: hubMtr.lat, lng: hubMtr.lng, zh: m.h.zh, en: m.h.en, type: 'lrt-mtr' }],
          modeChips: [
            { emoji: '🚊', label: isZh ? `輕鐵 ${m.lrtRoute}` : `LRT ${m.lrtRoute}`, color: '#d97706' },
            { emoji: '🚇', label: lineNames, color: '#0075c2' },
          ],
          _meta: { ...m, w1M, w2M, lineNames },
          summary: isZh
            ? `輕鐵${m.lo.name_zh}站 乘 ${m.lrtRoute} → 屯馬綫${m.h.zh}站免費轉港鐵 → ${m.sd.name_zh}站`
            : `LRT ${m.lrtRoute} (${m.lo.name_en}→${m.h.en}) free xfer MTR → ${m.sd.name_en}`,
          steps: [
            isZh ? `🚶 步行 ${m.w1} 分鐘 (${w1M}m) 至輕鐵${m.lo.name_zh}站` : `🚶 Walk ${m.w1}m (${w1M}m) to LRT ${m.lo.name_en}`,
            isZh ? `🚊 乘搭輕鐵 ${m.lrtRoute} 線約 ${m.lrtRideMins} 分鐘至${m.hl.name_zh}站` : `🚊 Ride LRT ${m.lrtRoute} (~${m.lrtRideMins}m) to ${m.hl.name_en}`,
            isZh
              ? `🔄 於${m.h.zh}站出站轉乘港鐵（八達通${m.xfer.isFree ? '免費轉乘優惠' : '扣減 $5.8'}）→ ${lineNames} 約 ${m.mtrPath.rideMins} 分鐘（${m.mtrPath.codes.length - 1} 站）至${m.sd.name_zh}站`
              : `🔄 Free LRT↔MTR Octopus interchange at ${m.h.en} → ${lineNames} (~${m.mtrPath.rideMins}m) to ${m.sd.name_en}`,
            isZh ? `🚶 出閘步行 ${m.w2} 分鐘 (${w2M}m) 抵達目的地` : `🚶 Walk ${m.w2}m (${w2M}m) to destination`,
          ],
          legs: [
            { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [oPt, [m.lo.lat, m.lo.lng]] },
            {
              type: 'transit',
              routeProfile: 'lrt',
              color: '#d97706',
              coords: [[m.lo.lat, m.lo.lng], [m.hl.lat, m.hl.lng]],
              lrtFrom: [m.lo.lat, m.lo.lng],
              lrtTo: [m.hl.lat, m.hl.lng],
            },
            { type: 'transit', routeProfile: 'rail', color: '#0075c2', coords: railCoords, mtrHops: m.mtrPath.hops },
            { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [[m.sd.lat, m.sd.lng], dPt] },
          ],
        });
      } else if (m.pattern === 'mtr-lrt') {
        const w1M = Math.round(m.so.distKm * 1250);
        const w2M = Math.round(m.ld.distKm * 1250);
        const hubMtr = MTR_STATIONS[m.h.mtrCode];
        options.push({
          id: `mixed-mtr-lrt-${m.lrtRoute}`,
          mode: 'mixed',
          isMixed: true,
          subModes: ['mtr', 'lrt'],
          freeInterchange: m.xfer.isFree,
          discountBadge: m.xfer.discountBadge,
          fareBreakdown: m.xfer.breakdown,
          badge: isZh ? `🚇+🚊 港鐵免費轉輕鐵（${m.h.zh}站）` : `🚇+🚊 MTR Free→LRT (${m.h.en})`,
          color: '#7c3aed',
          totalMins: m.totalMins,
          walkMins: m.w1 + m.w2,
          walkMeters: w1M + w2M,
          rideMins: m.mtrPath.rideMins + m.lrtRideMins,
          waitMins: 7,
          fareText: m.xfer.fareText,
          mtrHops: m.mtrPath.hops,
          mtrStops,
          lrtStops: [m.hl, m.ld],
          transferPoints: [{ lat: hubMtr.lat, lng: hubMtr.lng, zh: m.h.zh, en: m.h.en, type: 'lrt-mtr' }],
          modeChips: [
            { emoji: '🚇', label: lineNames, color: '#0075c2' },
            { emoji: '🚊', label: isZh ? `輕鐵 ${m.lrtRoute}` : `LRT ${m.lrtRoute}`, color: '#d97706' },
          ],
          _meta: { ...m, w1M, w2M, lineNames },
          summary: isZh
            ? `港鐵${m.so.name_zh}站 → ${m.h.zh}站免費轉輕鐵 ${m.lrtRoute} → 輕鐵${m.ld.name_zh}站`
            : `MTR ${m.so.name_en} → Free LRT ${m.lrtRoute} at ${m.h.en} → ${m.ld.name_en}`,
          steps: [
            isZh ? `🚶 步行 ${m.w1} 分鐘 (${w1M}m) 至港鐵${m.so.name_zh}站` : `🚶 Walk ${m.w1}m (${w1M}m) to MTR ${m.so.name_en}`,
            isZh ? `🚇 乘搭 ${lineNames} 約 ${m.mtrPath.rideMins} 分鐘（${m.mtrPath.codes.length - 1} 站）至${m.h.zh}站` : `🚇 Ride ${lineNames} (~${m.mtrPath.rideMins}m) to ${m.h.en}`,
            isZh
              ? `🔄 於${m.h.zh}站免費轉乘輕鐵 ${m.lrtRoute} 線約 ${m.lrtRideMins} 分鐘至${m.ld.name_zh}站（八達通${m.xfer.isFree ? '免費轉乘' : '扣減 $5.8'}）`
              : `🔄 Free MTR↔LRT interchange at ${m.h.en} → LRT ${m.lrtRoute} (~${m.lrtRideMins}m) to ${m.ld.name_en}`,
            isZh ? `🚶 步行 ${m.w2} 分鐘 (${w2M}m) 抵達目的地` : `🚶 Walk ${m.w2}m (${w2M}m) to destination`,
          ],
          legs: [
            { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [oPt, [m.so.lat, m.so.lng]] },
            { type: 'transit', routeProfile: 'rail', color: '#0075c2', coords: railCoords, mtrHops: m.mtrPath.hops },
            {
              type: 'transit',
              routeProfile: 'lrt',
              color: '#d97706',
              coords: [[m.hl.lat, m.hl.lng], [m.ld.lat, m.ld.lng]],
              lrtFrom: [m.hl.lat, m.hl.lng],
              lrtTo: [m.ld.lat, m.ld.lng],
            },
            { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [[m.ld.lat, m.ld.lng], dPt] },
          ],
        });
      } else if (m.pattern === 'lrt-mtr-lrt') {
        const w1M = Math.round(m.lo.distKm * 1250);
        const w2M = Math.round(m.ld.distKm * 1250);
        const hm1 = MTR_STATIONS[m.h1.mtrCode];
        const hm2 = MTR_STATIONS[m.h2.mtrCode];
        options.push({
          id: `mixed-lrt-${m.r1}-mtr-lrt-${m.r2}`,
          mode: 'mixed',
          isMixed: true,
          subModes: ['lrt', 'mtr'],
          freeInterchange: m.xfer.isFree,
          discountBadge: m.xfer.discountBadge,
          fareBreakdown: m.xfer.breakdown,
          badge: isZh ? `🚊+🚇+🚊 輕鐵屯馬免費轉乘` : `🚊+🚇+🚊 LRT-MTR-LRT Free Xfer`,
          color: '#7c3aed',
          totalMins: m.totalMins,
          walkMins: m.w1 + m.w2,
          walkMeters: w1M + w2M,
          rideMins: m.m1 + m.mtrPath.rideMins + m.m2,
          waitMins: 12,
          fareText: m.xfer.fareText,
          mtrHops: m.mtrPath.hops,
          mtrStops,
          lrtStops: [m.lo, m.hl1, m.hl2, m.ld],
          transferPoints: [
            { lat: hm1.lat, lng: hm1.lng, zh: m.h1.zh, en: m.h1.en, type: 'lrt-mtr' },
            { lat: hm2.lat, lng: hm2.lng, zh: m.h2.zh, en: m.h2.en, type: 'lrt-mtr' },
          ],
          modeChips: [
            { emoji: '🚊', label: isZh ? `輕鐵 ${m.r1}` : `LRT ${m.r1}`, color: '#d97706' },
            { emoji: '🚇', label: lineNames, color: '#0075c2' },
            { emoji: '🚊', label: isZh ? `輕鐵 ${m.r2}` : `LRT ${m.r2}`, color: '#d97706' },
          ],
          _meta: { ...m, w1M, w2M, lineNames },
          summary: isZh
            ? `輕鐵 ${m.r1} (${m.lo.name_zh}→${m.h1.zh}) → 屯馬綫 → 輕鐵 ${m.r2} (→${m.ld.name_zh})`
            : `LRT ${m.r1} (${m.lo.name_en}→${m.h1.en}) → TML → LRT ${m.r2} (→${m.ld.name_en})`,
          steps: [
            isZh ? `🚶 步行 ${m.w1} 分鐘 (${w1M}m) 至輕鐵${m.lo.name_zh}站` : `🚶 Walk ${m.w1}m (${w1M}m) to LRT ${m.lo.name_en}`,
            isZh ? `🚊 乘輕鐵 ${m.r1} 線約 ${m.m1} 分鐘至${m.h1.zh}站免費轉港鐵` : `🚊 Ride LRT ${m.r1} (~${m.m1}m) to ${m.h1.en}`,
            isZh ? `🚇 乘搭 ${lineNames} 約 ${m.mtrPath.rideMins} 分鐘至${m.h2.zh}站轉輕鐵 ${m.r2} 線（約 ${m.m2} 分鐘）至${m.ld.name_zh}站` : `🚇 Ride ${lineNames} (~${m.mtrPath.rideMins}m) to ${m.h2.en} → LRT ${m.r2} (~${m.m2}m)`,
            isZh ? `🚶 步行 ${m.w2} 分鐘 (${w2M}m) 抵達目的地` : `🚶 Walk ${m.w2}m (${w2M}m) to destination`,
          ],
          legs: [
            { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [oPt, [m.lo.lat, m.lo.lng]] },
            {
              type: 'transit',
              routeProfile: 'lrt',
              color: '#d97706',
              coords: [[m.lo.lat, m.lo.lng], [m.hl1.lat, m.hl1.lng]],
              lrtFrom: [m.lo.lat, m.lo.lng],
              lrtTo: [m.hl1.lat, m.hl1.lng],
            },
            { type: 'transit', routeProfile: 'rail', color: '#0075c2', coords: railCoords, mtrHops: m.mtrPath.hops },
            {
              type: 'transit',
              routeProfile: 'lrt',
              color: '#d97706',
              coords: [[m.hl2.lat, m.hl2.lng], [m.ld.lat, m.ld.lng]],
              lrtFrom: [m.hl2.lat, m.hl2.lng],
              lrtTo: [m.ld.lat, m.ld.lng],
            },
            { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [[m.ld.lat, m.ld.lng], dPt] },
          ],
        });
      }
    }
  }

  // Option 2: Direct Bus + Mixed Bus <-> MTR (including Free MTR Bus K-Route Interchange)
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

    let matchedBus = null;
    for (const bsO of oBus) {
      const rtsO = extractBusStopRouteEntries(bsO);
      if (!rtsO.length) continue;
      for (const bsD of dBus) {
        if (bsO.id === bsD.id) continue;
        const rtsD = extractBusStopRouteEntries(bsD);
        const common = rtsO.find((ro) => rtsD.some((rd) => rd.route === ro.route));
        if (common) {
          const w1 = Math.max(1, Math.round((bsO.distKm * 1.25 * 1000) / 75));
          const w2 = Math.max(1, Math.round((bsD.distKm * 1.25 * 1000) / 75));
          const rideKm = haversineKm([bsO.lat, bsO.lng], [bsD.lat, bsD.lng]) * 1.32;
          const rideMins = Math.max(4, Math.round((rideKm / 24) * 60));
          const tot = w1 + 6 + rideMins + w2;
          if (!matchedBus || tot < matchedBus.totalMins) {
            matchedBus = { route: common.route, op: common.op, bsO, bsD, w1, w2, rideMins, totalMins: tot };
          }
        }
      }
    }

    if (matchedBus) {
      const { route, op, bsO, bsD, w1, w2, rideMins, totalMins } = matchedBus;
      const w1M = Math.round(bsO.distKm * 1250);
      const w2M = Math.round(bsD.distKm * 1250);
      options.push({
        id: `bus-direct-${route}`,
        mode: 'bus',
        subModes: ['bus'],
        badge: isZh ? `🚌 直達巴士 ${route}` : `🚌 Direct Bus ${route}`,
        color: '#dc2626',
        totalMins,
        walkMins: w1 + w2,
        walkMeters: w1M + w2M,
        rideMins,
        waitMins: 6,
        fareText: getBusRouteFare(route, op, lang),
        _meta: { bsO, bsD, route, op },
        summary: isZh ? `${bsO.zh} 乘 ${route} 直達 ${bsD.zh}` : `Board ${route} at ${bsO.en} to ${bsD.en}`,
        steps: [
          isZh ? `🚶 步行 ${w1} 分鐘 (${w1M}m) 至「${bsO.zh}」巴士站` : `🚶 Walk ${w1} min (${w1M}m) to ${bsO.en}`,
          isZh ? `🚌 乘搭 ${route} 號巴士（車程約 ${rideMins} 分鐘）至「${bsD.zh}」` : `🚌 Ride Bus ${route} (~${rideMins}m) to ${bsD.en}`,
          isZh ? `🚶 落車步行 ${w2} 分鐘 (${w2M}m) 到達目的地` : `🚶 Walk ${w2} min (${w2M}m) to destination`,
        ],
        legs: [
          { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [oPt, [bsO.lat, bsO.lng]] },
          { type: 'transit', routeProfile: 'driving', color: '#dc2626', coords: [[bsO.lat, bsO.lng], [bsD.lat, bsD.lng]] },
          { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [[bsD.lat, bsD.lng], dPt] },
        ],
      });
    } else if (oBus.length && dBus.length && nearestMtrDistO <= 4.5 && nearestMtrDistD <= 4.5) {
      const bsO = oBus[0];
      const bsD = dBus[0];
      const w1 = Math.max(1, Math.round((bsO.distKm * 1.25 * 1000) / 75));
      const w2 = Math.max(1, Math.round((bsD.distKm * 1.25 * 1000) / 75));
      const rideMins = Math.max(6, Math.round(((straightKm * 1.35) / 22) * 60));
      const cross = (oPt[0] < 22.293) !== (dPt[0] < 22.293);
      const w1M = Math.round(bsO.distKm * 1250);
      const w2M = Math.round(bsD.distKm * 1250);
      options.push({
        id: 'bus-est',
        mode: 'bus',
        subModes: ['bus'],
        badge: isZh ? '🚌 巴士方案（估算）' : '🚌 Bus Option (Est.)',
        color: '#ea580c',
        totalMins: w1 + 8 + rideMins + w2,
        walkMins: w1 + w2,
        walkMeters: w1M + w2M,
        rideMins,
        waitMins: 8,
        fareText: cross ? 'HK$11.4–$24.7' : 'HK$5.8–$14.5',
        _meta: { bsO, bsD, isEstimate: true },
        summary: isZh ? `由 ${bsO.zh} 出發前往 ${bsD.zh}（視實時路線/轉乘）` : `${bsO.en} → ${bsD.en} (by bus route/transfer)`,
        steps: [
          isZh ? `🚶 步行 ${w1} 分鐘 (${w1M}m) 至最近巴士站「${bsO.zh}」` : `🚶 Walk ${w1} min (${w1M}m) to ${bsO.en}`,
          isZh ? `🚌 乘搭巴士約 ${rideMins} 分鐘前往「${bsD.zh}」` : `🚌 Bus ride ~${rideMins}m to ${bsD.en}`,
          isZh ? `🚶 步行 ${w2} 分鐘 (${w2M}m) 至目的地` : `🚶 Walk ${w2} min (${w2M}m) to destination`,
        ],
        legs: [
          { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [oPt, [bsO.lat, bsO.lng]] },
          { type: 'transit', routeProfile: 'driving', color: '#ea580c', coords: [[bsO.lat, bsO.lng], [bsD.lat, bsD.lng]] },
          { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [[bsD.lat, bsD.lng], dPt] },
        ],
      });
    }

    // Mixed Bus + MTR (first-mile feeder, last-mile feeder, or dual-feeder)
    const findBusFeederToHubs = (stopsNearPt, hubMtrs) => {
      const candidates = [];
      for (const hub of hubMtrs) {
        const stopsNearHub = busStops
          .map((s) => ({ ...s, hubDist: haversineKm([hub.lat, hub.lng], [s.lat, s.lng]) }))
          .filter((s) => s.hubDist <= 0.42)
          .sort((a, b) => a.hubDist - b.hubDist)
          .slice(0, 12);
        for (const stA of stopsNearPt.slice(0, 10)) {
          const rtsA = extractBusStopRouteEntries(stA);
          for (const stB of stopsNearHub) {
            if (stA.id === stB.id || haversineKm([stA.lat, stA.lng], [stB.lat, stB.lng]) < 0.7) continue;
            const rtsB = extractBusStopRouteEntries(stB);
            const commons = rtsA.filter((ra) => rtsB.some((rb) => rb.route === ra.route));
            for (const c of commons) {
              const fareInfo = estimateBusFareNum(c.route, c.op);
              const busKm = haversineKm([stA.lat, stA.lng], [stB.lat, stB.lng]) * 1.32;
              const busRideMins = Math.max(4, Math.round((busKm / 26) * 60));
              candidates.push({
                hub,
                stA,
                stB,
                route: c.route,
                op: c.op,
                fareInfo,
                busRideMins,
              });
            }
          }
        }
      }
      return candidates;
    };

    let bestBusMtr = null;
    const candHubsO = mtrByO.filter((m) => m.distKm <= 15).slice(0, 6);
    const candHubsD = mtrByD.filter((m) => m.distKm <= 15).slice(0, 6);

    // Case A: Bus -> MTR
    if (nearestMtrDistO > 0.55 && oBus.length && candHubsO.length && nearestMtrDistD <= 4.5) {
      const feedersO = findBusFeederToHubs(oBus, candHubsO);
      for (const f of feedersO) {
        for (const sd of nearMtrD) {
          if (f.hub.code === sd.code || sd.distKm > 4.5) continue;
          const mtrPath = findShortestMtrPath(f.hub.code, sd.code);
          if (!mtrPath) continue;
          const w1 = Math.max(1, Math.round((f.stA.distKm * 1.25 * 1000) / 75));
          const w2 = Math.max(1, Math.round((sd.distKm * 1.25 * 1000) / 75));
          const totalMins = w1 + 5 + f.busRideMins + 4 + mtrPath.rideMins + w2;
          const rankScore = totalMins - (f.fareInfo.isMtrBus ? 2.5 : 0);
          if (
            (nearestMtrDistO > 0.9 || totalMins < mtrDirectBestTotalMins + 12) &&
            (!bestBusMtr || rankScore < bestBusMtr.rankScore)
          ) {
            bestBusMtr = { pattern: 'bus-mtr', f, sd, mtrPath, w1, w2, totalMins, rankScore };
          }
        }
      }
    }

    // Case B: MTR -> Bus
    if (nearestMtrDistD > 0.55 && dBus.length && candHubsD.length && nearestMtrDistO <= 4.5) {
      const feedersD = findBusFeederToHubs(dBus, candHubsD);
      for (const f of feedersD) {
        for (const so of nearMtrO) {
          if (f.hub.code === so.code || so.distKm > 4.5) continue;
          const mtrPath = findShortestMtrPath(so.code, f.hub.code);
          if (!mtrPath) continue;
          const w1 = Math.max(1, Math.round((so.distKm * 1.25 * 1000) / 75));
          const w2 = Math.max(1, Math.round((f.stA.distKm * 1.25 * 1000) / 75));
          const totalMins = w1 + 3 + mtrPath.rideMins + 5 + f.busRideMins + w2;
          const rankScore = totalMins - (f.fareInfo.isMtrBus ? 2.5 : 0);
          if (
            (nearestMtrDistD > 0.9 || totalMins < mtrDirectBestTotalMins + 12) &&
            (!bestBusMtr || rankScore < bestBusMtr.rankScore)
          ) {
            bestBusMtr = { pattern: 'mtr-bus', f, so, mtrPath, w1, w2, totalMins, rankScore };
          }
        }
      }
    }

    // Case C: Bus -> MTR -> Bus when both origin & dest > 850m from MTR
    if (nearestMtrDistO > 0.85 && nearestMtrDistD > 0.85 && oBus.length && dBus.length) {
      const feedersO = findBusFeederToHubs(oBus, candHubsO).sort((a, b) => a.busRideMins - b.busRideMins).slice(0, 6);
      const feedersD = findBusFeederToHubs(dBus, candHubsD).sort((a, b) => a.busRideMins - b.busRideMins).slice(0, 6);
      for (const fO of feedersO) {
        for (const fD of feedersD) {
          if (fO.hub.code === fD.hub.code) continue;
          const mtrPath = findShortestMtrPath(fO.hub.code, fD.hub.code);
          if (!mtrPath) continue;
          const w1 = Math.max(1, Math.round((fO.stA.distKm * 1.25 * 1000) / 75));
          const w2 = Math.max(1, Math.round((fD.stA.distKm * 1.25 * 1000) / 75));
          const totalMins = w1 + 5 + fO.busRideMins + 4 + mtrPath.rideMins + 5 + fD.busRideMins + w2;
          if (!bestBusMtr || (bestBusMtr.pattern === 'bus-mtr-bus' && totalMins < bestBusMtr.totalMins)) {
            bestBusMtr = { pattern: 'bus-mtr-bus', fO, fD, mtrPath, w1, w2, totalMins, rankScore: totalMins };
          }
        }
      }
    }

    if (bestBusMtr) {
      const m = bestBusMtr;
      const mtrStops = m.mtrPath.codes.map((c) => MTR_STATIONS[c]).filter(Boolean);
      const railCoords = mtrStops.map((s) => [s.lat, s.lng]);
      const lineNames = formatMtrLineNames(m.mtrPath.linesUsed, lang);

      if (m.pattern === 'bus-mtr') {
        const w1M = Math.round(m.f.stA.distKm * 1250);
        const w2M = Math.round(m.sd.distKm * 1250);
        const mtrFare = estimateMtrFareInfo(m.mtrPath.codes, m.mtrPath.linesUsed, haversineKm([m.f.hub.lat, m.f.hub.lng], [m.sd.lat, m.sd.lng]));
        const busPaid = m.f.fareInfo.isMtrBus ? 0 : m.f.fareInfo.amount;
        const totFare = Number((mtrFare.amount + busPaid).toFixed(1));
        const discountBadge = m.f.fareInfo.isMtrBus
          ? isZh
            ? '🎁 港鐵巴士免費轉乘（省 $5.1）'
            : '🎁 Free MTR Bus Interchange (Save $5.1)'
          : null;
        const breakdown = m.f.fareInfo.isMtrBus
          ? isZh
            ? `港鐵巴士 $0（免費轉乘）+ 港鐵 $${mtrFare.amount.toFixed(1)}`
            : `MTR Bus $0 (Free xfer) + MTR $${mtrFare.amount.toFixed(1)}`
          : isZh
            ? `巴士 $${busPaid.toFixed(1)} + 港鐵 $${mtrFare.amount.toFixed(1)}`
            : `Bus $${busPaid.toFixed(1)} + MTR $${mtrFare.amount.toFixed(1)}`;
        options.push({
          id: `mixed-bus-${m.f.route}-mtr`,
          mode: 'mixed',
          isMixed: true,
          subModes: ['bus', 'mtr'],
          freeInterchange: m.f.fareInfo.isMtrBus,
          discountBadge,
          fareBreakdown: breakdown,
          badge: m.f.fareInfo.isMtrBus
            ? isZh
              ? `🚌+🚇 ${m.f.route} 免費轉港鐵`
              : `🚌+🚇 ${m.f.route} Free→MTR`
            : isZh
              ? `🚌+🚇 ${m.f.route} 轉港鐵（${m.f.hub.name_zh}）`
              : `🚌+🚇 Bus ${m.f.route} + MTR`,
          color: '#7c3aed',
          totalMins: m.totalMins,
          walkMins: m.w1 + m.w2,
          walkMeters: w1M + w2M,
          rideMins: m.f.busRideMins + m.mtrPath.rideMins,
          waitMins: 9,
          fareText: `HK$${totFare.toFixed(1)}`,
          mtrHops: m.mtrPath.hops,
          mtrStops,
          transferPoints: [{ lat: m.f.hub.lat, lng: m.f.hub.lng, zh: m.f.hub.name_zh, en: m.f.hub.name_en, type: 'bus-mtr' }],
          modeChips: [
            { emoji: '🚌', label: m.f.route, color: '#dc2626' },
            { emoji: '🚇', label: lineNames, color: '#0075c2' },
          ],
          _meta: { ...m, w1M, w2M, lineNames },
          summary: isZh
            ? `${m.f.stA.zh} 乘 ${m.f.route} → 港鐵${m.f.hub.name_zh}站轉 ${lineNames} → ${m.sd.name_zh}站`
            : `Bus ${m.f.route} (${m.f.stA.en}) → MTR ${m.f.hub.name_en} → ${m.sd.name_en}`,
          steps: [
            isZh ? `🚶 步行 ${m.w1} 分鐘 (${w1M}m) 至「${m.f.stA.zh}」巴士站` : `🚶 Walk ${m.w1}m (${w1M}m) to ${m.f.stA.en}`,
            isZh ? `🚌 乘搭 ${m.f.route} 約 ${m.f.busRideMins} 分鐘至「${m.f.stB.zh}」` : `🚌 Ride Bus ${m.f.route} (~${m.f.busRideMins}m) to ${m.f.stB.en}`,
            isZh ? `🔄 於${m.f.hub.name_zh}站轉乘 ${lineNames} 約 ${m.mtrPath.rideMins} 分鐘（${m.mtrPath.codes.length - 1} 站）至${m.sd.name_zh}站` : `🔄 Transfer at ${m.f.hub.name_en} → ${lineNames} (~${m.mtrPath.rideMins}m) to ${m.sd.name_en}`,
            isZh ? `🚶 出閘步行 ${m.w2} 分鐘 (${w2M}m) 至目的地` : `🚶 Walk ${m.w2}m (${w2M}m) to destination`,
          ],
          legs: [
            { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [oPt, [m.f.stA.lat, m.f.stA.lng]] },
            { type: 'transit', routeProfile: 'driving', color: '#dc2626', coords: [[m.f.stA.lat, m.f.stA.lng], [m.f.stB.lat, m.f.stB.lng]] },
            { type: 'transit', routeProfile: 'rail', color: '#0075c2', coords: railCoords, mtrHops: m.mtrPath.hops },
            { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [[m.sd.lat, m.sd.lng], dPt] },
          ],
        });
      } else if (m.pattern === 'mtr-bus') {
        const w1M = Math.round(m.so.distKm * 1250);
        const w2M = Math.round(m.f.stA.distKm * 1250);
        const mtrFare = estimateMtrFareInfo(m.mtrPath.codes, m.mtrPath.linesUsed, haversineKm([m.so.lat, m.so.lng], [m.f.hub.lat, m.f.hub.lng]));
        const busPaid = m.f.fareInfo.isMtrBus ? 0 : m.f.fareInfo.amount;
        const totFare = Number((mtrFare.amount + busPaid).toFixed(1));
        const discountBadge = m.f.fareInfo.isMtrBus
          ? isZh
            ? '🎁 港鐵免費轉乘港鐵巴士（省 $5.1）'
            : '🎁 Free MTR↔MTR Bus Transfer (Save $5.1)'
          : null;
        const breakdown = m.f.fareInfo.isMtrBus
          ? isZh
            ? `港鐵 $${mtrFare.amount.toFixed(1)} + 港鐵巴士 $0（免費轉乘）`
            : `MTR $${mtrFare.amount.toFixed(1)} + MTR Bus $0 (Free)`
          : isZh
            ? `港鐵 $${mtrFare.amount.toFixed(1)} + 巴士 $${busPaid.toFixed(1)}`
            : `MTR $${mtrFare.amount.toFixed(1)} + Bus $${busPaid.toFixed(1)}`;
        options.push({
          id: `mixed-mtr-bus-${m.f.route}`,
          mode: 'mixed',
          isMixed: true,
          subModes: ['mtr', 'bus'],
          freeInterchange: m.f.fareInfo.isMtrBus,
          discountBadge,
          fareBreakdown: breakdown,
          badge: m.f.fareInfo.isMtrBus
            ? isZh
              ? `🚇+🚌 港鐵免費轉 ${m.f.route}`
              : `🚇+🚌 MTR Free→${m.f.route}`
            : isZh
              ? `🚇+🚌 港鐵轉 ${m.f.route}（${m.f.hub.name_zh}）`
              : `🚇+🚌 MTR + Bus ${m.f.route}`,
          color: '#7c3aed',
          totalMins: m.totalMins,
          walkMins: m.w1 + m.w2,
          walkMeters: w1M + w2M,
          rideMins: m.mtrPath.rideMins + m.f.busRideMins,
          waitMins: 8,
          fareText: `HK$${totFare.toFixed(1)}`,
          mtrHops: m.mtrPath.hops,
          mtrStops,
          transferPoints: [{ lat: m.f.hub.lat, lng: m.f.hub.lng, zh: m.f.hub.name_zh, en: m.f.hub.name_en, type: 'mtr-bus' }],
          modeChips: [
            { emoji: '🚇', label: lineNames, color: '#0075c2' },
            { emoji: '🚌', label: m.f.route, color: '#dc2626' },
          ],
          _meta: { ...m, w1M, w2M, lineNames },
          summary: isZh
            ? `港鐵${m.so.name_zh}站 → ${m.f.hub.name_zh}站轉巴士 ${m.f.route} → ${m.f.stA.zh}`
            : `MTR ${m.so.name_en} → ${m.f.hub.name_en} → Bus ${m.f.route} → ${m.f.stA.en}`,
          steps: [
            isZh ? `🚶 步行 ${m.w1} 分鐘 (${w1M}m) 至港鐵${m.so.name_zh}站` : `🚶 Walk ${m.w1}m (${w1M}m) to MTR ${m.so.name_en}`,
            isZh ? `🚇 乘搭 ${lineNames} 約 ${m.mtrPath.rideMins} 分鐘（${m.mtrPath.codes.length - 1} 站）至${m.f.hub.name_zh}站` : `🚇 Ride ${lineNames} (~${m.mtrPath.rideMins}m) to ${m.f.hub.name_en}`,
            isZh ? `🔄 於「${m.f.stB.zh}」轉乘巴士 ${m.f.route} 約 ${m.f.busRideMins} 分鐘至「${m.f.stA.zh}」` : `🔄 Transfer Bus ${m.f.route} at ${m.f.stB.en} (~${m.f.busRideMins}m) to ${m.f.stA.en}`,
            isZh ? `🚶 步行 ${m.w2} 分鐘 (${w2M}m) 至目的地` : `🚶 Walk ${m.w2}m (${w2M}m) to destination`,
          ],
          legs: [
            { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [oPt, [m.so.lat, m.so.lng]] },
            { type: 'transit', routeProfile: 'rail', color: '#0075c2', coords: railCoords, mtrHops: m.mtrPath.hops },
            { type: 'transit', routeProfile: 'driving', color: '#dc2626', coords: [[m.f.stB.lat, m.f.stB.lng], [m.f.stA.lat, m.f.stA.lng]] },
            { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [[m.f.stA.lat, m.f.stA.lng], dPt] },
          ],
        });
      } else if (m.pattern === 'bus-mtr-bus') {
        const w1M = Math.round(m.fO.stA.distKm * 1250);
        const w2M = Math.round(m.fD.stA.distKm * 1250);
        const mtrFare = estimateMtrFareInfo(m.mtrPath.codes, m.mtrPath.linesUsed, haversineKm([m.fO.hub.lat, m.fO.hub.lng], [m.fD.hub.lat, m.fD.hub.lng]));
        const b1 = m.fO.fareInfo.isMtrBus ? 0 : m.fO.fareInfo.amount;
        const b2 = m.fD.fareInfo.isMtrBus ? 0 : m.fD.fareInfo.amount;
        const totFare = Number((mtrFare.amount + b1 + b2).toFixed(1));
        const hasFree = m.fO.fareInfo.isMtrBus || m.fD.fareInfo.isMtrBus;
        options.push({
          id: `mixed-bus-${m.fO.route}-mtr-bus-${m.fD.route}`,
          mode: 'mixed',
          isMixed: true,
          subModes: ['bus', 'mtr'],
          freeInterchange: hasFree,
          discountBadge: hasFree ? (isZh ? '🎁 含港鐵巴士免費轉乘' : '🎁 Incl. Free MTR Bus Xfer') : null,
          fareBreakdown: isZh
            ? `巴士 ${m.fO.route} $${b1.toFixed(1)} + 港鐵 $${mtrFare.amount.toFixed(1)} + 巴士 ${m.fD.route} $${b2.toFixed(1)}`
            : `Bus ${m.fO.route} $${b1.toFixed(1)} + MTR $${mtrFare.amount.toFixed(1)} + Bus ${m.fD.route} $${b2.toFixed(1)}`,
          badge: isZh ? `🚌+🚇+🚌 ${m.fO.route}→港鐵→${m.fD.route}` : `🚌+🚇+🚌 ${m.fO.route}→MTR→${m.fD.route}`,
          color: '#7c3aed',
          totalMins: m.totalMins,
          walkMins: m.w1 + m.w2,
          walkMeters: w1M + w2M,
          rideMins: m.fO.busRideMins + m.mtrPath.rideMins + m.fD.busRideMins,
          waitMins: 14,
          fareText: `HK$${totFare.toFixed(1)}`,
          mtrHops: m.mtrPath.hops,
          mtrStops,
          transferPoints: [
            { lat: m.fO.hub.lat, lng: m.fO.hub.lng, zh: m.fO.hub.name_zh, en: m.fO.hub.name_en, type: 'bus-mtr' },
            { lat: m.fD.hub.lat, lng: m.fD.hub.lng, zh: m.fD.hub.name_zh, en: m.fD.hub.name_en, type: 'mtr-bus' },
          ],
          modeChips: [
            { emoji: '🚌', label: m.fO.route, color: '#dc2626' },
            { emoji: '🚇', label: lineNames, color: '#0075c2' },
            { emoji: '🚌', label: m.fD.route, color: '#dc2626' },
          ],
          _meta: { ...m, w1M, w2M, lineNames },
          summary: isZh
            ? `巴士 ${m.fO.route} (${m.fO.hub.name_zh}轉港鐵) → ${m.fD.hub.name_zh}轉巴士 ${m.fD.route}`
            : `Bus ${m.fO.route} → MTR (${m.fO.hub.name_en}–${m.fD.hub.name_en}) → Bus ${m.fD.route}`,
          steps: [
            isZh ? `🚶 步行 ${m.w1} 分鐘 (${w1M}m) 至「${m.fO.stA.zh}」` : `🚶 Walk ${m.w1}m (${w1M}m) to ${m.fO.stA.en}`,
            isZh ? `🚌 乘 ${m.fO.route}（約 ${m.fO.busRideMins} 分鐘）至${m.fO.hub.name_zh}站` : `🚌 Bus ${m.fO.route} (~${m.fO.busRideMins}m) to ${m.fO.hub.name_en}`,
            isZh ? `🚇 乘 ${lineNames} 約 ${m.mtrPath.rideMins} 分鐘至${m.fD.hub.name_zh}站 → 轉 ${m.fD.route}（約 ${m.fD.busRideMins} 分鐘）` : `🚇 Ride ${lineNames} (~${m.mtrPath.rideMins}m) to ${m.fD.hub.name_en} → Bus ${m.fD.route} (~${m.fD.busRideMins}m)`,
            isZh ? `🚶 步行 ${m.w2} 分鐘 (${w2M}m) 至目的地` : `🚶 Walk ${m.w2}m (${w2M}m) to destination`,
          ],
          legs: [
            { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [oPt, [m.fO.stA.lat, m.fO.stA.lng]] },
            { type: 'transit', routeProfile: 'driving', color: '#dc2626', coords: [[m.fO.stA.lat, m.fO.stA.lng], [m.fO.stB.lat, m.fO.stB.lng]] },
            { type: 'transit', routeProfile: 'rail', color: '#0075c2', coords: railCoords, mtrHops: m.mtrPath.hops },
            { type: 'transit', routeProfile: 'driving', color: '#dc2626', coords: [[m.fD.stB.lat, m.fD.stB.lng], [m.fD.stA.lat, m.fD.stA.lng]] },
            { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [[m.fD.stA.lat, m.fD.stA.lng], dPt] },
          ],
        });
      }
    }
  }

  // Option 3: Direct Green Minibus (GMB) + Mixed GMB <-> MTR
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
        if (gsO.id === gsD.id) continue;
        const hit = (gsO.routes || []).find((ro) =>
          (gsD.routes || []).some(
            (rd) =>
              rd.rid === ro.rid &&
              rd.seq === ro.seq &&
              (ro.sseq == null || rd.sseq == null || ro.sseq < rd.sseq)
          )
        );
        if (hit) {
          const w1 = Math.max(1, Math.round((gsO.distKm * 1.25 * 1000) / 75));
          const w2 = Math.max(1, Math.round((gsD.distKm * 1.25 * 1000) / 75));
          const rideKm = haversineKm([gsO.lat, gsO.lng], [gsD.lat, gsD.lng]) * 1.3;
          const rideMins = Math.max(3, Math.round((rideKm / 28) * 60));
          const tot = w1 + 5 + rideMins + w2;
          if (!matchedGmb || tot < matchedGmb.totalMins) {
            matchedGmb = {
              rno: hit.rno,
              rid: hit.rid,
              seq: hit.seq,
              fareNum: extractGmbStopFare(gsO, hit.rid, hit.seq),
              dest: isZh ? hit.destZh : hit.destEn,
              gsO,
              gsD,
              w1,
              w2,
              rideMins,
              totalMins: tot,
            };
          }
        }
      }
    }

    if (matchedGmb) {
      const { rno, rid, seq, fareNum, dest: gDest, gsO, gsD, w1, w2, rideMins, totalMins } = matchedGmb;
      const gmbWaypoints = buildOrderedGmbWaypoints(gmbStops, gsO, gsD, rid, seq);
      const w1M = Math.round(gsO.distKm * 1250);
      const w2M = Math.round(gsD.distKm * 1250);
      options.push({
        id: `gmb-direct-${rno}`,
        mode: 'gmb',
        subModes: ['gmb'],
        badge: isZh ? `🚐 直達專線小巴 ${rno}` : `🚐 Green Minibus ${rno}`,
        color: '#16a34a',
        totalMins,
        walkMins: w1 + w2,
        walkMeters: w1M + w2M,
        rideMins,
        waitMins: 5,
        fareText: `HK$${fareNum.toFixed(1)}`,
        _meta: { gsO, gsD, rno, gDest },
        summary: isZh ? `${gsO.zh} 乘 ${rno} 號小巴（往 ${gDest}）直達 ${gsD.zh}` : `GMB ${rno} from ${gsO.en} to ${gsD.en}`,
        steps: [
          isZh ? `🚶 步行 ${w1} 分鐘 (${w1M}m) 至「${gsO.zh}」小巴站` : `🚶 Walk ${w1} min (${w1M}m) to ${gsO.en}`,
          isZh ? `🚐 乘搭專線小巴 ${rno} 號約 ${rideMins} 分鐘至「${gsD.zh}」` : `🚐 Ride GMB ${rno} (~${rideMins}m) to ${gsD.en}`,
          isZh ? `🚶 步行 ${w2} 分鐘 (${w2M}m) 到達目的地` : `🚶 Walk ${w2} min (${w2M}m) to destination`,
        ],
        legs: [
          { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [oPt, [gsO.lat, gsO.lng]] },
          { type: 'transit', routeProfile: 'driving', color: '#16a34a', coords: gmbWaypoints, waypoints: gmbWaypoints },
          { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [[gsD.lat, gsD.lng], dPt] },
        ],
      });
    }

    // Mixed GMB + MTR (first-mile or last-mile when end is > 500m from nearest MTR)
    let bestGmbMtr = null;
    const candHubsO = mtrByO.filter((m) => m.distKm <= 15).slice(0, 6);
    const candHubsD = mtrByD.filter((m) => m.distKm <= 15).slice(0, 6);

    const findGmbFeeder = (stopsNearPt, hubMtrs, reverseDir) => {
      const out = [];
      for (const hub of hubMtrs) {
        const stopsNearHub = gmbStops
          .map((s) => ({ ...s, hubDist: haversineKm([hub.lat, hub.lng], [s.lat, s.lng]) }))
          .filter((s) => s.hubDist <= 0.38)
          .sort((a, b) => a.hubDist - b.hubDist)
          .slice(0, 10);
        for (const stPt of stopsNearPt.slice(0, 8)) {
          for (const stHub of stopsNearHub) {
            if (stPt.id === stHub.id || haversineKm([stPt.lat, stPt.lng], [stHub.lat, stHub.lng]) < 0.6) continue;
            const stFrom = reverseDir ? stHub : stPt;
            const stTo = reverseDir ? stPt : stHub;
            const hit = (stFrom.routes || []).find((ro) =>
              (stTo.routes || []).some(
                (rd) =>
                  rd.rid === ro.rid &&
                  rd.seq === ro.seq &&
                  (ro.sseq == null || rd.sseq == null || ro.sseq < rd.sseq)
              )
            );
            if (!hit) continue;
            const gmbKm = haversineKm([stFrom.lat, stFrom.lng], [stTo.lat, stTo.lng]) * 1.3;
            const gmbRideMins = Math.max(3, Math.round((gmbKm / 28) * 60));
            out.push({
              hub,
              stPt,
              stHub,
              stFrom,
              stTo,
              rno: hit.rno,
              rid: hit.rid,
              seq: hit.seq,
              fareNum: extractGmbStopFare(stFrom, hit.rid, hit.seq),
              gmbRideMins,
            });
          }
        }
      }
      return out;
    };

    if (nearestMtrDistO > 0.5 && oGmb.length && candHubsO.length && nearestMtrDistD <= 4.5) {
      const feedersO = findGmbFeeder(oGmb, candHubsO, false);
      for (const f of feedersO) {
        for (const sd of nearMtrD) {
          if (f.hub.code === sd.code || sd.distKm > 4.5) continue;
          const mtrPath = findShortestMtrPath(f.hub.code, sd.code);
          if (!mtrPath) continue;
          const w1 = Math.max(1, Math.round((f.stPt.distKm * 1.25 * 1000) / 75));
          const w2 = Math.max(1, Math.round((sd.distKm * 1.25 * 1000) / 75));
          const totalMins = w1 + 4 + f.gmbRideMins + 4 + mtrPath.rideMins + w2;
          if (!bestGmbMtr || totalMins < bestGmbMtr.totalMins) {
            bestGmbMtr = { pattern: 'gmb-mtr', f, sd, mtrPath, w1, w2, totalMins };
          }
        }
      }
    }

    if (nearestMtrDistD > 0.5 && dGmb.length && candHubsD.length && nearestMtrDistO <= 4.5) {
      const feedersD = findGmbFeeder(dGmb, candHubsD, true);
      for (const f of feedersD) {
        for (const so of nearMtrO) {
          if (f.hub.code === so.code || so.distKm > 4.5) continue;
          const mtrPath = findShortestMtrPath(so.code, f.hub.code);
          if (!mtrPath) continue;
          const w1 = Math.max(1, Math.round((so.distKm * 1.25 * 1000) / 75));
          const w2 = Math.max(1, Math.round((f.stPt.distKm * 1.25 * 1000) / 75));
          const totalMins = w1 + 3 + mtrPath.rideMins + 4 + f.gmbRideMins + w2;
          if (!bestGmbMtr || totalMins < bestGmbMtr.totalMins) {
            bestGmbMtr = { pattern: 'mtr-gmb', f, so, mtrPath, w1, w2, totalMins };
          }
        }
      }
    }

    if (bestGmbMtr) {
      const m = bestGmbMtr;
      const mtrStops = m.mtrPath.codes.map((c) => MTR_STATIONS[c]).filter(Boolean);
      const railCoords = mtrStops.map((s) => [s.lat, s.lng]);
      const lineNames = formatMtrLineNames(m.mtrPath.linesUsed, lang);
      const gmbWps = buildOrderedGmbWaypoints(gmbStops, m.f.stFrom, m.f.stTo, m.f.rid, m.f.seq);

      if (m.pattern === 'gmb-mtr') {
        const w1M = Math.round(m.f.stPt.distKm * 1250);
        const w2M = Math.round(m.sd.distKm * 1250);
        const mtrFare = estimateMtrFareInfo(m.mtrPath.codes, m.mtrPath.linesUsed, haversineKm([m.f.hub.lat, m.f.hub.lng], [m.sd.lat, m.sd.lng]));
        const totFare = Number((m.f.fareNum + mtrFare.amount).toFixed(1));
        options.push({
          id: `mixed-gmb-${m.f.rno}-mtr`,
          mode: 'mixed',
          isMixed: true,
          subModes: ['gmb', 'mtr'],
          fareBreakdown: isZh ? `小巴 $${m.f.fareNum.toFixed(1)} + 港鐵 $${mtrFare.amount.toFixed(1)}` : `GMB $${m.f.fareNum.toFixed(1)} + MTR $${mtrFare.amount.toFixed(1)}`,
          badge: isZh ? `🚐+🚇 小巴 ${m.f.rno} 轉港鐵` : `🚐+🚇 GMB ${m.f.rno} + MTR`,
          color: '#7c3aed',
          totalMins: m.totalMins,
          walkMins: m.w1 + m.w2,
          walkMeters: w1M + w2M,
          rideMins: m.f.gmbRideMins + m.mtrPath.rideMins,
          waitMins: 8,
          fareText: `HK$${totFare.toFixed(1)}`,
          mtrHops: m.mtrPath.hops,
          mtrStops,
          transferPoints: [{ lat: m.f.hub.lat, lng: m.f.hub.lng, zh: m.f.hub.name_zh, en: m.f.hub.name_en, type: 'gmb-mtr' }],
          modeChips: [
            { emoji: '🚐', label: isZh ? `小巴 ${m.f.rno}` : `GMB ${m.f.rno}`, color: '#16a34a' },
            { emoji: '🚇', label: lineNames, color: '#0075c2' },
          ],
          _meta: { ...m, w1M, w2M, lineNames },
          summary: isZh
            ? `${m.f.stPt.zh} 乘小巴 ${m.f.rno} → ${m.f.hub.name_zh}站轉 ${lineNames} → ${m.sd.name_zh}站`
            : `GMB ${m.f.rno} (${m.f.stPt.en}) → MTR ${m.f.hub.name_en} → ${m.sd.name_en}`,
          steps: [
            isZh ? `🚶 步行 ${m.w1} 分鐘 (${w1M}m) 至「${m.f.stPt.zh}」小巴站` : `🚶 Walk ${m.w1}m (${w1M}m) to ${m.f.stPt.en}`,
            isZh ? `🚐 乘專線小巴 ${m.f.rno} 約 ${m.f.gmbRideMins} 分鐘至「${m.f.stHub.zh}」` : `🚐 Ride GMB ${m.f.rno} (~${m.f.gmbRideMins}m) to ${m.f.stHub.en}`,
            isZh ? `🔄 於${m.f.hub.name_zh}站轉乘 ${lineNames} 約 ${m.mtrPath.rideMins} 分鐘至${m.sd.name_zh}站` : `🔄 Transfer at ${m.f.hub.name_en} → ${lineNames} (~${m.mtrPath.rideMins}m) to ${m.sd.name_en}`,
            isZh ? `🚶 出閘步行 ${m.w2} 分鐘 (${w2M}m) 至目的地` : `🚶 Walk ${m.w2}m (${w2M}m) to destination`,
          ],
          legs: [
            { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [oPt, [m.f.stPt.lat, m.f.stPt.lng]] },
            { type: 'transit', routeProfile: 'driving', color: '#16a34a', coords: gmbWps, waypoints: gmbWps },
            { type: 'transit', routeProfile: 'rail', color: '#0075c2', coords: railCoords, mtrHops: m.mtrPath.hops },
            { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [[m.sd.lat, m.sd.lng], dPt] },
          ],
        });
      } else {
        const w1M = Math.round(m.so.distKm * 1250);
        const w2M = Math.round(m.f.stPt.distKm * 1250);
        const mtrFare = estimateMtrFareInfo(m.mtrPath.codes, m.mtrPath.linesUsed, haversineKm([m.so.lat, m.so.lng], [m.f.hub.lat, m.f.hub.lng]));
        const totFare = Number((mtrFare.amount + m.f.fareNum).toFixed(1));
        options.push({
          id: `mixed-mtr-gmb-${m.f.rno}`,
          mode: 'mixed',
          isMixed: true,
          subModes: ['mtr', 'gmb'],
          fareBreakdown: isZh ? `港鐵 $${mtrFare.amount.toFixed(1)} + 小巴 $${m.f.fareNum.toFixed(1)}` : `MTR $${mtrFare.amount.toFixed(1)} + GMB $${m.f.fareNum.toFixed(1)}`,
          badge: isZh ? `🚇+🚐 港鐵轉小巴 ${m.f.rno}` : `🚇+🚐 MTR + GMB ${m.f.rno}`,
          color: '#7c3aed',
          totalMins: m.totalMins,
          walkMins: m.w1 + m.w2,
          walkMeters: w1M + w2M,
          rideMins: m.mtrPath.rideMins + m.f.gmbRideMins,
          waitMins: 7,
          fareText: `HK$${totFare.toFixed(1)}`,
          mtrHops: m.mtrPath.hops,
          mtrStops,
          transferPoints: [{ lat: m.f.hub.lat, lng: m.f.hub.lng, zh: m.f.hub.name_zh, en: m.f.hub.name_en, type: 'mtr-gmb' }],
          modeChips: [
            { emoji: '🚇', label: lineNames, color: '#0075c2' },
            { emoji: '🚐', label: isZh ? `小巴 ${m.f.rno}` : `GMB ${m.f.rno}`, color: '#16a34a' },
          ],
          _meta: { ...m, w1M, w2M, lineNames },
          summary: isZh
            ? `港鐵${m.so.name_zh}站 → ${m.f.hub.name_zh}站轉小巴 ${m.f.rno} → ${m.f.stPt.zh}`
            : `MTR ${m.so.name_en} → ${m.f.hub.name_en} → GMB ${m.f.rno} → ${m.f.stPt.en}`,
          steps: [
            isZh ? `🚶 步行 ${m.w1} 分鐘 (${w1M}m) 至港鐵${m.so.name_zh}站` : `🚶 Walk ${m.w1}m (${w1M}m) to MTR ${m.so.name_en}`,
            isZh ? `🚇 乘 ${lineNames} 約 ${m.mtrPath.rideMins} 分鐘至${m.f.hub.name_zh}站` : `🚇 Ride ${lineNames} (~${m.mtrPath.rideMins}m) to ${m.f.hub.name_en}`,
            isZh ? `🔄 於「${m.f.stHub.zh}」轉乘專線小巴 ${m.f.rno} 約 ${m.f.gmbRideMins} 分鐘至「${m.f.stPt.zh}」` : `🔄 Transfer GMB ${m.f.rno} at ${m.f.stHub.en} (~${m.f.gmbRideMins}m) to ${m.f.stPt.en}`,
            isZh ? `🚶 步行 ${m.w2} 分鐘 (${w2M}m) 至目的地` : `🚶 Walk ${m.w2}m (${w2M}m) to destination`,
          ],
          legs: [
            { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [oPt, [m.so.lat, m.so.lng]] },
            { type: 'transit', routeProfile: 'rail', color: '#0075c2', coords: railCoords, mtrHops: m.mtrPath.hops },
            { type: 'transit', routeProfile: 'driving', color: '#16a34a', coords: gmbWps, waypoints: gmbWps },
            { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [[m.f.stPt.lat, m.f.stPt.lng], dPt] },
          ],
        });
      }
    }
  }

  // Option 3b: Direct HK Tramways & Mixed Tram + MTR (HK Island)
  const tramStops = (tramFerryData?.stops || []).filter((s) => s.mode === 'tram');
  if (tramStops.length && straightKm >= 0.6) {
    const oTrams = tramStops
      .map((s) => ({ ...s, distKm: haversineKm(oPt, [s.lat, s.lng]) }))
      .filter((s) => s.distKm <= 0.45)
      .sort((a, b) => a.distKm - b.distKm);
    const dTrams = tramStops
      .map((s) => ({ ...s, distKm: haversineKm(dPt, [s.lat, s.lng]) }))
      .filter((s) => s.distKm <= 0.45)
      .sort((a, b) => a.distKm - b.distKm);

    if (oTrams.length && dTrams.length) {
      const tsO = oTrams[0];
      const tsD = dTrams[0];
      const tramKm = haversineKm([tsO.lat, tsO.lng], [tsD.lat, tsD.lng]) * 1.15;
      if (tramKm >= 0.5) {
        const w1 = Math.max(1, Math.round((tsO.distKm * 1.25 * 1000) / 75));
        const w2 = Math.max(1, Math.round((tsD.distKm * 1.25 * 1000) / 75));
        const rideMins = Math.max(4, Math.round((tramKm / 12) * 60));
        const w1M = Math.round(tsO.distKm * 1250);
        const w2M = Math.round(tsD.distKm * 1250);
        options.push({
          id: 'tram-direct',
          mode: 'tram',
          subModes: ['tram'],
          badge: isZh ? '🚃 香港電車叮叮' : '🚃 HK Tramways',
          color: '#047857',
          totalMins: w1 + 4 + rideMins + w2,
          walkMins: w1 + w2,
          walkMeters: w1M + w2M,
          rideMins,
          waitMins: 4,
          fareText: 'HK$3.3',
          _meta: { tsO, tsD, w1M, w2M },
          summary: isZh ? `${tsO.name_zh} 乘電車沿路軌直達 ${tsD.name_zh}（均一 $3.3）` : `Tram from ${tsO.name_en} to ${tsD.name_en} ($3.3 flat)`,
          steps: [
            isZh ? `🚶 步行 ${w1} 分鐘 (${w1M}m) 至電車「${tsO.name_zh}」站` : `🚶 Walk ${w1}m (${w1M}m) to Tram ${tsO.name_en}`,
            isZh ? `🚃 乘搭電車約 ${rideMins} 分鐘至「${tsD.name_zh}」（固定收費 HK$3.3）` : `🚃 Ride Tram (~${rideMins}m) to ${tsD.name_en} (HK$3.3)`,
            isZh ? `🚶 步行 ${w2} 分鐘 (${w2M}m) 至目的地` : `🚶 Walk ${w2}m (${w2M}m) to destination`,
          ],
          legs: [
            { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [oPt, [tsO.lat, tsO.lng]] },
            {
              type: 'transit',
              routeProfile: 'tram',
              color: '#047857',
              coords: [[tsO.lat, tsO.lng], [tsD.lat, tsD.lng]],
              tramFrom: [tsO.lat, tsO.lng],
              tramTo: [tsD.lat, tsD.lng],
            },
            { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [[tsD.lat, tsD.lng], dPt] },
          ],
        });
      }
    } else if (oTrams.length && nearestMtrDistO > 0.5 && nearMtrD.length && nearMtrD[0].distKm <= 4.5) {
      const tsO = oTrams[0];
      const candHkiMtr = mtrByO.filter((m) => m.distKm <= 5 && m.lat < 22.3).slice(0, 4);
      let bestTramMtr = null;
      for (const hub of candHkiMtr) {
        const tsHub = tramStops
          .map((s) => ({ ...s, hDist: haversineKm([hub.lat, hub.lng], [s.lat, s.lng]) }))
          .filter((s) => s.hDist <= 0.25)
          .sort((a, b) => a.hDist - b.hDist)[0];
        if (!tsHub || haversineKm([tsO.lat, tsO.lng], [tsHub.lat, tsHub.lng]) < 0.6) continue;
        for (const sd of nearMtrD) {
          if (sd.code === hub.code || sd.distKm > 4.5) continue;
          const mtrPath = findShortestMtrPath(hub.code, sd.code);
          if (!mtrPath) continue;
          const tramRideMins = Math.max(4, Math.round((haversineKm([tsO.lat, tsO.lng], [tsHub.lat, tsHub.lng]) * 1.15 / 12) * 60));
          const w1 = Math.max(1, Math.round((tsO.distKm * 1.25 * 1000) / 75));
          const w2 = Math.max(1, Math.round((sd.distKm * 1.25 * 1000) / 75));
          const totalMins = w1 + 4 + tramRideMins + 4 + mtrPath.rideMins + w2;
          if (!bestTramMtr || totalMins < bestTramMtr.totalMins) {
            bestTramMtr = { tsO, tsHub, hub, sd, tramRideMins, mtrPath, w1, w2, totalMins };
          }
        }
      }
      if (bestTramMtr) {
        const m = bestTramMtr;
        const mtrStops = m.mtrPath.codes.map((c) => MTR_STATIONS[c]).filter(Boolean);
        const lineNames = formatMtrLineNames(m.mtrPath.linesUsed, lang);
        const mtrFare = estimateMtrFareInfo(m.mtrPath.codes, m.mtrPath.linesUsed, haversineKm([m.hub.lat, m.hub.lng], [m.sd.lat, m.sd.lng]));
        const totFare = Number((3.3 + mtrFare.amount).toFixed(1));
        const w1M = Math.round(m.tsO.distKm * 1250);
        const w2M = Math.round(m.sd.distKm * 1250);
        options.push({
          id: 'mixed-tram-mtr',
          mode: 'mixed',
          isMixed: true,
          subModes: ['tram', 'mtr'],
          fareBreakdown: isZh ? `電車 $3.3 + 港鐵 $${mtrFare.amount.toFixed(1)}` : `Tram $3.3 + MTR $${mtrFare.amount.toFixed(1)}`,
          badge: isZh ? `🚃+🚇 電車轉港鐵（${m.hub.name_zh}）` : `🚃+🚇 Tram + MTR (${m.hub.name_en})`,
          color: '#7c3aed',
          totalMins: m.totalMins,
          walkMins: m.w1 + m.w2,
          walkMeters: w1M + w2M,
          rideMins: m.tramRideMins + m.mtrPath.rideMins,
          waitMins: 8,
          fareText: `HK$${totFare.toFixed(1)}`,
          mtrHops: m.mtrPath.hops,
          mtrStops,
          transferPoints: [{ lat: m.hub.lat, lng: m.hub.lng, zh: m.hub.name_zh, en: m.hub.name_en, type: 'tram-mtr' }],
          modeChips: [
            { emoji: '🚃', label: isZh ? '電車' : 'Tram', color: '#047857' },
            { emoji: '🚇', label: lineNames, color: '#0075c2' },
          ],
          _meta: { ...m, w1M, w2M, lineNames },
          summary: isZh
            ? `電車 (${m.tsO.name_zh}→${m.hub.name_zh}站) 轉 ${lineNames} → ${m.sd.name_zh}站`
            : `Tram (${m.tsO.name_en}→${m.hub.name_en}) + MTR → ${m.sd.name_en}`,
          steps: [
            isZh ? `🚶 步行 ${m.w1} 分鐘 (${w1M}m) 至電車「${m.tsO.name_zh}」站` : `🚶 Walk ${m.w1}m (${w1M}m) to Tram ${m.tsO.name_en}`,
            isZh ? `🚃 乘電車約 ${m.tramRideMins} 分鐘至${m.hub.name_zh}站（$3.3）` : `🚃 Ride Tram (~${m.tramRideMins}m) to ${m.hub.name_en} ($3.3)`,
            isZh ? `🔄 於${m.hub.name_zh}站轉乘 ${lineNames} 約 ${m.mtrPath.rideMins} 分鐘至${m.sd.name_zh}站` : `🔄 Transfer MTR ${lineNames} (~${m.mtrPath.rideMins}m) to ${m.sd.name_en}`,
            isZh ? `🚶 出閘步行 ${m.w2} 分鐘 (${w2M}m) 至目的地` : `🚶 Walk ${m.w2}m (${w2M}m) to destination`,
          ],
          legs: [
            { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [oPt, [m.tsO.lat, m.tsO.lng]] },
            {
              type: 'transit',
              routeProfile: 'tram',
              color: '#047857',
              coords: [[m.tsO.lat, m.tsO.lng], [m.tsHub.lat, m.tsHub.lng]],
              tramFrom: [m.tsO.lat, m.tsO.lng],
              tramTo: [m.tsHub.lat, m.tsHub.lng],
            },
            { type: 'transit', routeProfile: 'rail', color: '#0075c2', coords: mtrStops.map((s) => [s.lat, s.lng]), mtrHops: m.mtrPath.hops },
            { type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [[m.sd.lat, m.sd.lng], dPt] },
          ],
        });
      }
    }
  }

  // Option 4: Taxi / Driving Estimate
  const cross = (oPt[0] < 22.293) !== (dPt[0] < 22.293);
  const taxi = estimateTaxiFare(straightKm, cross, lang);
  options.push({
    id: 'taxi-drive',
    mode: 'taxi',
    subModes: ['taxi'],
    badge: isZh ? '🚕 的士 / 駕車最快' : '🚕 Taxi / Drive',
    color: '#e11d48',
    totalMins: taxi.mins,
    walkMins: 0,
    walkMeters: 0,
    rideMins: taxi.mins,
    waitMins: 0,
    crossesHarbour: cross,
    fareText: isZh ? taxi.fareText : taxi.fareEn,
    summary: isZh
      ? `點對點路面車程約 ${(straightKm * 1.32).toFixed(1)} km（${cross ? '過海路線' : '不經海隧'}）`
      : `Point-to-point road ~${(straightKm * 1.32).toFixed(1)} km`,
    steps: [
      isZh ? `🚕 上車直達約 ${taxi.mins} 分鐘，預估車資 ${taxi.fareText}` : `🚕 Direct ride ~${taxi.mins} min, est. ${taxi.fareEn}`,
    ],
    legs: [{ type: 'transit', routeProfile: 'driving', color: '#e11d48', coords: [oPt, dPt] }],
  });

  // Option 5: Full Walking (always useful if <= 4 km)
  if (straightKm <= 4.0) {
    options.push({
      id: 'walk-only',
      mode: 'walk',
      subModes: ['walk'],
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
        isZh ? `🚶 步行約 ${walkAllMins} 分鐘即可直達目的地` : `🚶 Direct walk ~${walkAllMins} min`,
      ],
      legs: [{ type: 'walk', routeProfile: 'foot', color: '#0d9488', coords: [oPt, dPt] }],
    });
  }

  const enrichedOptions = options.map((rawOpt) => {
    let opt = rawOpt;
    if (opt.mtrHops?.length >= 2) {
      const railTransfers = extractMtrInterchangeStations(opt.mtrHops);
      const mtrStops = enrichMtrStopsWithLineColor(opt.mtrHops);
      const activeLines = [];
      opt.mtrHops.forEach((h) => {
        if (h.line && activeLines[activeLines.length - 1] !== h.line) activeLines.push(h.line);
      });
      const firstLineColor = MTR_LINE_BY_CODE[activeLines[0]]?.color || '#0075c2';
      const lastLineColor = MTR_LINE_BY_CODE[activeLines[activeLines.length - 1]]?.color || firstLineColor;
      const transferPoints = (opt.transferPoints || []).map((tp, tIdx) => ({
        ...tp,
        mtrColor: tIdx === 0 && !String(tp.type || '').startsWith('mtr-') ? firstLineColor : lastLineColor,
      }));
      let nextSteps = opt.steps;
      if (opt.mode === 'mtr' && railTransfers.length > 0 && Array.isArray(opt.steps) && opt.steps.length >= 2) {
        nextSteps = [...opt.steps];
        const xferNote = isZh
          ? `（於${railTransfers.map((t) => `${t.zh}站`).join('、')}轉線）`
          : ` (transfer at ${railTransfers.map((t) => t.en).join(', ')})`;
        if (!nextSteps[1].includes('轉線') && !nextSteps[1].includes('transfer at')) {
          nextSteps[1] = `${nextSteps[1]}${xferNote}`;
        }
      }
      opt = { ...opt, railTransfers, mtrStops, transferPoints, steps: nextSteps };
    }
    return attachSynchronousTrackGeometry(opt, { mtrGeoJson, lightRailData, tramFerryData });
  });

  enrichedOptions.sort((a, b) => a.totalMins - b.totalMins);
  return enrichedOptions;
}

const OSRM_CACHE = new Map();

async function fetchSingleOsrmUrl(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8500);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    const route = data?.routes?.[0];
    const coords = route?.geometry?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) return null;
    return {
      coords: coords.map(([lng, lat]) => [lat, lng]),
      distanceM: Number(route.distance || 0),
      durationS: Number(route.duration || 0),
    };
  } catch {
    clearTimeout(timer);
    return null;
  }
}

export async function fetchOsrmLeg(profile, waypoints) {
  if (!waypoints || waypoints.length < 2) return null;
  const clean = waypoints.filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
  if (clean.length < 2) return null;

  const coordStr = clean.map(([lat, lng]) => `${lng.toFixed(5)},${lat.toFixed(5)}`).join(';');
  const cacheKey = `${profile}|${coordStr}`;
  if (OSRM_CACHE.has(cacheKey)) return OSRM_CACHE.get(cacheKey);

  const compassDeg = (a, b) => {
    const p1 = (a[0] * Math.PI) / 180;
    const p2 = (b[0] * Math.PI) / 180;
    const dl = ((b[1] - a[1]) * Math.PI) / 180;
    const y = Math.sin(dl) * Math.cos(p2);
    const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
    return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  };

  let hit = null;
  if (profile === 'driving' && clean.length >= 3) {
    let straightSumM = 0;
    for (let i = 1; i < clean.length; i++) {
      straightSumM += haversineKm(clean[i - 1], clean[i]) * 1000;
    }
    const bearings = clean.map((_, i) => {
      const b =
        i === 0
          ? compassDeg(clean[0], clean[1])
          : i === clean.length - 1
          ? compassDeg(clean[clean.length - 2], clean[clean.length - 1])
          : compassDeg(clean[i - 1], clean[i + 1]);
      return `${Math.round(b) % 360},70`;
    });
    const radiuses = clean.map(() => '65').join(';');
    const guidedUrl = `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coordStr}?overview=full&geometries=geojson&bearings=${bearings.join(';')}&radiuses=${radiuses}`;
    const candidate = await fetchSingleOsrmUrl(guidedUrl);
    if (candidate && (!straightSumM || candidate.distanceM <= Math.max(2000, straightSumM * 3.5))) {
      hit = candidate;
    }
  }

  if (!hit) {
    const primaryUrl =
      profile === 'foot'
        ? `https://routing.openstreetmap.de/routed-foot/route/v1/foot/${coordStr}?overview=full&geometries=geojson`
        : `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coordStr}?overview=full&geometries=geojson`;
    hit = await fetchSingleOsrmUrl(primaryUrl);
  }
  if (!hit && profile !== 'foot') {
    const fallbackUrl = `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson`;
    hit = await fetchSingleOsrmUrl(fallbackUrl);
  }
  if (hit) OSRM_CACHE.set(cacheKey, hit);
  return hit;
}

export function clipMtrHopsToTracks(mtrHops, mtrGeoJson) {
  if (!mtrHops || mtrHops.length < 2) return [];
  const lineMap = Object.fromEntries(ALL_MTR_LINES.map((l) => [l.code, l]));
  const runs = [];

  for (let i = 1; i < mtrHops.length; i++) {
    const prevHop = mtrHops[i - 1];
    const curHop = mtrHops[i];
    const stA = MTR_STATIONS[prevHop.code];
    const stB = MTR_STATIONS[curHop.code];
    const lineCode = curHop.line;
    if (!stA || !stB || !lineCode) continue;

    if (lineCode === 'WALK_XFER') {
      runs.push({
        type: 'walk',
        lineCode: 'WALK_XFER',
        color: '#475569',
        coords: [
          [stA.lat, stA.lng],
          [stB.lat, stB.lng],
        ],
      });
      continue;
    }

    const segPts = clipMtrTrackSegment(mtrGeoJson, lineCode, stA, stB);
    let currentRun = runs[runs.length - 1];
    if (!currentRun || currentRun.lineCode !== lineCode) {
      currentRun = { type: 'rail', lineCode, color: lineMap[lineCode]?.color || '#0075c2', coords: [] };
      runs.push(currentRun);
    }
    segPts.forEach((pt, idx) => {
      if (idx === 0 && currentRun.coords.length > 0) {
        const last = currentRun.coords[currentRun.coords.length - 1];
        if (Math.abs(last[0] - pt[0]) < 1e-5 && Math.abs(last[1] - pt[1]) < 1e-5) return;
      }
      currentRun.coords.push(pt);
    });
  }

  return runs
    .filter((r) => r.coords.length >= 2)
    .map((r) => ({
      type: r.type || 'rail',
      lineCode: r.lineCode,
      color: r.color,
      coords: r.coords,
    }));
}

export async function resolveJourneyRealGeometry(
  plan,
  { mtrGeoJson, lightRailData, tramFerryData, lang = 'zh' } = {}
) {
  if (!plan?.legs?.length) return plan;
  const isZh = lang === 'zh';

  // Resolve foot and driving legs via OSRM in parallel, and rail/LRT/tram legs from curved OSM tracks
  const legResults = await Promise.all(
    plan.legs.map(async (leg) => {
      if (leg.routeProfile === 'foot' || leg.routeProfile === 'driving') {
        const wps = leg.waypoints?.length >= 2 ? leg.waypoints : leg.coords;
        const osrm = await fetchOsrmLeg(leg.routeProfile, wps);
        return { leg, osrm };
      }
      return { leg, osrm: null };
    })
  );

  let usedReal = false;
  const nextLegs = [];
  legResults.forEach(({ leg, osrm }) => {
    if (leg.clippedReal && leg.coords?.length > 2) {
      usedReal = true;
      nextLegs.push(leg);
      return;
    }
    if (leg.routeProfile === 'rail' && (leg.mtrHops?.length >= 2 || plan.mtrHops?.length >= 2)) {
      const railLegs = clipMtrHopsToTracks(leg.mtrHops || plan.mtrHops, mtrGeoJson);
      if (railLegs.length) {
        usedReal = true;
        railLegs.forEach((rl) => nextLegs.push({ ...rl, clippedReal: rl.coords.length > 2 }));
        return;
      }
    }
    if (leg.routeProfile === 'lrt' && lightRailData) {
      const fromPt = leg.lrtFrom || leg.coords?.[0];
      const toPt = leg.lrtTo || leg.coords?.[leg.coords.length - 1];
      const lrtCoords = clipLrtSegmentToTracks(fromPt, toPt, lightRailData);
      if (lrtCoords.length >= 2) {
        if (lrtCoords.length > 2) usedReal = true;
        nextLegs.push({ ...leg, coords: lrtCoords, clippedReal: lrtCoords.length > 2 });
        return;
      }
    }
    if (leg.routeProfile === 'tram' && tramFerryData) {
      const fromPt = leg.tramFrom || leg.coords?.[0];
      const toPt = leg.tramTo || leg.coords?.[leg.coords.length - 1];
      const tramCoords = clipTramSegmentToTracks(fromPt, toPt, tramFerryData);
      if (tramCoords.length >= 2) {
        if (tramCoords.length > 2) usedReal = true;
        nextLegs.push({ ...leg, coords: tramCoords, clippedReal: tramCoords.length > 2 });
        return;
      }
    }
    if (osrm?.coords?.length >= 2) {
      usedReal = true;
      nextLegs.push({
        ...leg,
        coords: osrm.coords,
        distanceM: osrm.distanceM,
        durationS: osrm.durationS,
      });
    } else {
      nextLegs.push(leg);
    }
  });

  // Recalculate authentic walking meters/minutes & road transit duration/fare
  let walkMeters = 0;
  let w1Meters = 0;
  let w2Meters = 0;
  let walkLegsSeen = 0;
  let roadKm = null;

  nextLegs.forEach((leg) => {
    if (leg.type === 'walk') {
      const m =
        leg.distanceM ||
        (leg.coords?.length >= 2 ? Math.round(haversineKm(leg.coords[0], leg.coords[leg.coords.length - 1]) * 1250) : 0);
      walkMeters += m;
      if (walkLegsSeen === 0) w1Meters = m;
      else w2Meters = m;
      walkLegsSeen += 1;
    } else if (leg.routeProfile === 'driving' && leg.distanceM) {
      roadKm = (roadKm || 0) + leg.distanceM / 1000;
    }
  });

  const walkMins = walkMeters > 0 ? Math.max(1, Math.round(walkMeters / 75)) : 0;
  const w1Mins = w1Meters > 0 ? Math.max(1, Math.round(w1Meters / 75)) : 0;
  const w2Mins = w2Meters > 0 ? Math.max(1, Math.round(w2Meters / 75)) : 0;

  let rideMins = plan.rideMins;
  let fareText = plan.fareText;
  let summary = plan.summary;
  let steps = plan.steps;
  const m = plan._meta || {};

  if (plan.mode === 'mtr' && m.so && m.sd) {
    const xferNote =
      plan.railTransfers?.length > 0
        ? isZh
          ? `（於${plan.railTransfers.map((t) => `${t.zh}站`).join('、')}轉線）`
          : ` (transfer at ${plan.railTransfers.map((t) => t.en).join(', ')})`
        : '';
    steps = [
      isZh
        ? `🚶 沿行人路步行約 ${w1Mins} 分鐘 (${w1Meters}m) 至港鐵${m.so.name_zh}站`
        : `🚶 Walk ${w1Mins} min (${w1Meters}m) to MTR ${m.so.name_en}`,
      isZh
        ? `🚇 乘搭 ${m.lineZhNames} 約 ${plan.rideMins} 分鐘（共 ${m.stopCount} 站）至${m.sd.name_zh}站${xferNote}`
        : `🚇 Ride ${m.lineZhNames} (~${plan.rideMins} min, ${m.stopCount} stops) to ${m.sd.name_en}${xferNote}`,
      isZh
        ? `🚶 出閘步行約 ${w2Mins} 分鐘 (${w2Meters}m) 抵達目的地`
        : `🚶 Walk ${w2Mins} min (${w2Meters}m) to destination`,
    ];
  } else if (plan.mode === 'bus' && m.bsO && m.bsD) {
    if (roadKm != null) rideMins = Math.max(4, Math.round((roadKm / 24) * 60));
    const kmNote = roadKm != null ? ` · ${roadKm.toFixed(1)} km` : '';
    steps = m.isEstimate
      ? [
          isZh ? `🚶 沿行人路步行 ${w1Mins} 分鐘 (${w1Meters}m) 至「${m.bsO.zh}」` : `🚶 Walk ${w1Mins} min (${w1Meters}m) to ${m.bsO.en}`,
          isZh ? `🚌 沿行車路乘搭巴士約 ${rideMins} 分鐘${kmNote}至「${m.bsD.zh}」` : `🚌 Bus ride ~${rideMins}m${kmNote} to ${m.bsD.en}`,
          isZh ? `🚶 步行 ${w2Mins} 分鐘 (${w2Meters}m) 至目的地` : `🚶 Walk ${w2Mins} min (${w2Meters}m) to destination`,
        ]
      : [
          isZh ? `🚶 沿行人路步行 ${w1Mins} 分鐘 (${w1Meters}m) 至「${m.bsO.zh}」巴士站` : `🚶 Walk ${w1Mins} min (${w1Meters}m) to ${m.bsO.en}`,
          isZh ? `🚌 乘搭 ${m.route} 號巴士約 ${rideMins} 分鐘${kmNote}至「${m.bsD.zh}」` : `🚌 Ride Bus ${m.route} (~${rideMins}m${kmNote}) to ${m.bsD.en}`,
          isZh ? `🚶 落車步行 ${w2Mins} 分鐘 (${w2Meters}m) 到達目的地` : `🚶 Walk ${w2Mins} min (${w2Meters}m) to destination`,
        ];
  } else if (plan.mode === 'gmb' && m.gsO && m.gsD) {
    if (roadKm != null) rideMins = Math.max(3, Math.round((roadKm / 28) * 60));
    const kmNote = roadKm != null ? ` · ${roadKm.toFixed(1)} km` : '';
    steps = [
      isZh ? `🚶 沿行人路步行 ${w1Mins} 分鐘 (${w1Meters}m) 至「${m.gsO.zh}」小巴站` : `🚶 Walk ${w1Mins} min (${w1Meters}m) to ${m.gsO.en}`,
      isZh ? `🚐 乘搭專線小巴 ${m.rno} 號約 ${rideMins} 分鐘${kmNote}至「${m.gsD.zh}」` : `🚐 Ride GMB ${m.rno} (~${rideMins}m${kmNote}) to ${m.gsD.en}`,
      isZh ? `🚶 步行 ${w2Mins} 分鐘 (${w2Meters}m) 到達目的地` : `🚶 Walk ${w2Mins} min (${w2Meters}m) to destination`,
    ];
  } else if (plan.mode === 'mixed' && Array.isArray(plan.steps) && plan.steps.length >= 3) {
    // Update first and last walking step with real OSRM footpath meters/minutes
    const updated = [...plan.steps];
    if (w1Meters > 0) {
      updated[0] = updated[0].replace(/\d+\s*分鐘?\s*\(\d+m\)|\d+\s*m\s*\(\d+m\)/i, isZh ? `${w1Mins} 分鐘 (${w1Meters}m)` : `${w1Mins}m (${w1Meters}m)`);
    }
    if (w2Meters > 0) {
      updated[updated.length - 1] = updated[updated.length - 1].replace(
        /\d+\s*分鐘?\s*\(\d+m\)|\d+\s*m\s*\(\d+m\)/i,
        isZh ? `${w2Mins} 分鐘 (${w2Meters}m)` : `${w2Mins}m (${w2Meters}m)`
      );
    }
    steps = updated;
  } else if (plan.mode === 'taxi' && roadKm != null) {
    const realTaxi = estimateTaxiFare(roadKm, !!plan.crossesHarbour, lang, true);
    rideMins = realTaxi.mins;
    fareText = isZh ? realTaxi.fareText : realTaxi.fareEn;
    summary = isZh
      ? `真實路面車程約 ${roadKm.toFixed(1)} km（${plan.crossesHarbour ? '過海路線' : '市區路面'}）`
      : `Real road distance ~${roadKm.toFixed(1)} km`;
    steps = [
      isZh ? `🚕 沿真實車路直達約 ${rideMins} 分鐘 (${roadKm.toFixed(1)} km)，預估車資 ${fareText}` : `🚕 Drive ~${rideMins} min (${roadKm.toFixed(1)} km), est. ${fareText}`,
    ];
  } else if (plan.mode === 'walk' && walkMeters > 0) {
    summary = isZh
      ? `真實行人路步程約 ${walkMeters < 1000 ? `${walkMeters} 米` : `${(walkMeters / 1000).toFixed(2)} 公里`}`
      : `Real footpath walk ~${(walkMeters / 1000).toFixed(2)} km`;
    steps = [
      isZh ? `🚶 沿真實行人路步行約 ${walkMins} 分鐘 (${walkMeters}m) 直達目的地` : `🚶 Walk ~${walkMins} min (${walkMeters}m) via footpaths`,
    ];
  }

  const totalMins =
    plan.mode === 'walk'
      ? walkMins
      : plan.mode === 'taxi'
      ? rideMins
      : walkMins + (plan.waitMins || 0) + rideMins;

  return {
    ...plan,
    legs: nextLegs,
    walkMeters,
    walkMins,
    roadKm,
    rideMins,
    totalMins,
    fareText,
    summary,
    steps,
    geometrySource: usedReal ? 'real' : 'fallback',
  };
}
