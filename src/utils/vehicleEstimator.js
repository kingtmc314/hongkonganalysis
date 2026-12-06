// Live Transit Vehicle Position Estimator across Hong Kong (Path-Locked v3.2.0)
// Projects approaching MTR trains, Light Rail trams, Buses, Green Minibuses, and Ferries
// strictly onto verified OSM rail tracks, marine sea-lanes, and street stop-to-stop segments.
import { ALL_MTR_LINES, MTR_STATIONS } from '../data/mtrData';
import { haversineKm } from './metrics';

export function isValidHkCoord(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= 22.14 &&
    lat <= 22.56 &&
    lng >= 113.83 &&
    lng <= 114.43
  );
}

function bearingBetween(p1, p2) {
  const lat1 = (p1[0] * Math.PI) / 180;
  const lat2 = (p2[0] * Math.PI) / 180;
  const dl = ((p2[1] - p1[1]) * Math.PI) / 180;
  const y = Math.sin(dl) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dl);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function angleDiff(a, b) {
  return Math.abs(((a - b + 540) % 360) - 180);
}

function movePointByBearing(lat, lng, bearingDeg, meters) {
  const R = 6371000;
  const br = (bearingDeg * Math.PI) / 180;
  const lat1 = (lat * Math.PI) / 180;
  const lng1 = (lng * Math.PI) / 180;
  const dR = meters / R;
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(dR) + Math.cos(lat1) * Math.sin(dR) * Math.cos(br));
  const lng2 =
    lng1 +
    Math.atan2(Math.sin(br) * Math.sin(dR) * Math.cos(lat1), Math.cos(dR) - Math.sin(lat1) * Math.sin(lat2));
  return [(lat2 * 180) / Math.PI, (lng2 * 180) / Math.PI];
}

export function polylineLengthMeters(path) {
  if (!Array.isArray(path) || path.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    total += haversineKm(path[i], path[i + 1]) * 1000;
  }
  return total;
}

export function samplePointAlongPath(path, distM) {
  if (!Array.isArray(path) || path.length === 0) return null;
  if (path.length === 1) return { lat: path[0][0], lng: path[0][1], bearing: 0 };

  const totalLen = polylineLengthMeters(path);
  if (totalLen <= 0.5) {
    return {
      lat: path[0][0],
      lng: path[0][1],
      bearing: bearingBetween(path[0], path[path.length - 1]),
    };
  }

  const target = Math.max(0, Math.min(totalLen, distM));
  let acc = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const segM = haversineKm(a, b) * 1000;
    if (acc + segM >= target || i === path.length - 2) {
      const t = segM > 0.01 ? Math.max(0, Math.min(1, (target - acc) / segM)) : 0;
      return {
        lat: a[0] + (b[0] - a[0]) * t,
        lng: a[1] + (b[1] - a[1]) * t,
        bearing: bearingBetween(a, b),
      };
    }
    acc += segM;
  }
  const last = path[path.length - 1];
  return { lat: last[0], lng: last[1], bearing: bearingBetween(path[path.length - 2], last) };
}

const MTR_LINE_GRAPH_CACHE = new WeakMap();

function densifyLatLngChain(rawChain, maxStepM = 100) {
  const pts = [];
  for (let i = 0; i < rawChain.length; i++) {
    const [lng, lat] = rawChain[i];
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (pts.length > 0) {
      const prev = pts[pts.length - 1];
      const dM = haversineKm(prev, [lat, lng]) * 1000;
      if (dM > maxStepM) {
        const steps = Math.ceil(dM / maxStepM);
        for (let k = 1; k < steps; k++) {
          const t = k / steps;
          pts.push([prev[0] + (lat - prev[0]) * t, prev[1] + (lng - prev[1]) * t]);
        }
      }
    }
    pts.push([lat, lng]);
  }
  return pts;
}

function getMtrLineTrackGraph(mtrGeoJson, lineCode) {
  if (!mtrGeoJson?.features?.length || !lineCode) return null;
  let lineMap = MTR_LINE_GRAPH_CACHE.get(mtrGeoJson);
  if (!lineMap) {
    lineMap = new Map();
    MTR_LINE_GRAPH_CACHE.set(mtrGeoJson, lineMap);
  }
  if (lineMap.has(lineCode)) return lineMap.get(lineCode);

  const feat = mtrGeoJson.features.find((f) => f.properties?.code === lineCode);
  if (!feat?.geometry?.coordinates) {
    lineMap.set(lineCode, null);
    return null;
  }

  const chains =
    feat.geometry.type === 'MultiLineString' ? feat.geometry.coordinates : [feat.geometry.coordinates];
  const nodes = [];
  const adj = [];
  const chainRanges = [];
  const grid = new Map();
  const cellKey = (lat, lng) => `${Math.floor(lat / 0.0008)}|${Math.floor(lng / 0.0008)}`;

  const linkNodes = (u, v, weight) => {
    adj[u].push({ to: v, w: weight });
    adj[v].push({ to: u, w: weight });
  };

  chains.forEach((rawChain) => {
    if (!rawChain || rawChain.length < 2) return;
    const pts = densifyLatLngChain(rawChain, 100);
    if (pts.length < 2) return;
    const startIdx = nodes.length;
    const chainId = chainRanges.length;
    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      const ni = nodes.length;
      nodes.push([pt[0], pt[1], chainId]);
      adj.push([]);
      const ck = cellKey(pt[0], pt[1]);
      if (!grid.has(ck)) grid.set(ck, []);
      grid.get(ck).push(ni);
      if (i > 0) {
        const w = haversineKm(nodes[ni - 1], pt) * 1000;
        linkNodes(ni - 1, ni, w);
      }
    }
    chainRanges.push([startIdx, nodes.length - 1]);
  });

  if (!nodes.length) {
    lineMap.set(lineCode, null);
    return null;
  }

  // Bridge cross-chain intersections & same-chain parallel opposing tracks via 0.0008° grid
  for (let i = 0; i < nodes.length; i++) {
    const [lat, lng, ci] = nodes[i];
    const cy = Math.floor(lat / 0.0008);
    const cx = Math.floor(lng / 0.0008);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const bucket = grid.get(`${cy + dy}|${cx + dx}`);
        if (!bucket) continue;
        for (const j of bucket) {
          if (j <= i) continue;
          const sameChain = nodes[j][2] === ci;
          if (sameChain && Math.abs(j - i) < 8) continue;
          const dM = haversineKm(nodes[i], nodes[j]) * 1000;
          if (sameChain ? dM <= 85 : dM <= 65) {
            linkNodes(i, j, sameChain ? dM + 6 : dM);
          }
        }
      }
    }
  }

  // Bridge chain endpoints to nearest vertex on another chain within 1,250m (e.g., TWL LAK–KWF & EAL/TCL/AEL splits)
  for (let ci = 0; ci < chainRanges.length; ci++) {
    const [s1, e1] = chainRanges[ci];
    for (const ep of [s1, e1]) {
      for (let cj = 0; cj < chainRanges.length; cj++) {
        if (ci === cj) continue;
        const [s2, e2] = chainRanges[cj];
        let bestJ = -1;
        let bestD = Infinity;
        for (let j = s2; j <= e2; j++) {
          const d = haversineKm(nodes[ep], nodes[j]) * 1000;
          if (d < bestD) {
            bestD = d;
            bestJ = j;
          }
        }
        if (bestJ !== -1 && bestD <= 1250) {
          linkNodes(ep, bestJ, bestD * 1.4);
        }
      }
    }
  }

  const graph = {
    nodes: nodes.map(([lat, lng]) => [lat, lng]),
    adj,
  };
  lineMap.set(lineCode, graph);
  return graph;
}

export function clipMtrTrackSegment(mtrGeoJson, lineCode, prevSt, curSt) {
  const prevPt = [prevSt.lat, prevSt.lng];
  const curPt = [curSt.lat, curSt.lng];
  const fallback = [prevPt, curPt];
  const graph = getMtrLineTrackGraph(mtrGeoJson, lineCode);
  if (!graph?.nodes?.length) return fallback;

  const { nodes, adj } = graph;
  const straightM = haversineKm(prevPt, curPt) * 1000;
  let startIdx = -1;
  let startMin = Infinity;
  let endIdx = -1;
  let endMin = Infinity;

  for (let i = 0; i < nodes.length; i++) {
    const dp = haversineKm(prevPt, nodes[i]) * 1000;
    if (dp < startMin) {
      startMin = dp;
      startIdx = i;
    }
    const dc = haversineKm(curPt, nodes[i]) * 1000;
    if (dc < endMin) {
      endMin = dc;
      endIdx = i;
    }
  }

  if (startIdx === -1 || endIdx === -1 || startIdx === endIdx || startMin > 400 || endMin > 400) {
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

  const path = [];
  let trace = endIdx;
  while (trace !== -1) {
    path.push(nodes[trace]);
    if (trace === startIdx) break;
    trace = prev[trace];
  }
  path.reverse();
  if (path.length < 2) return fallback;

  const pathLenM = polylineLengthMeters(path);
  if (pathLenM <= 20 || pathLenM > Math.max(straightM * 2.5, straightM + 600)) {
    return fallback;
  }

  const out = [...path];
  if (haversineKm(prevPt, out[0]) * 1000 > 15) out.unshift(prevPt);
  if (haversineKm(out[out.length - 1], curPt) * 1000 > 15) out.push(curPt);
  return out;
}

function extractLrtTrackSubpath(lrtChains, stPt, maxLenM, reverseSide) {
  if (!lrtChains?.length) return null;

  let bestChain = null;
  let bestIdx = -1;
  let bestDistM = Infinity;

  lrtChains.forEach((pts) => {
    if (!pts || pts.length < 2) return;
    pts.forEach((pt, idx) => {
      const dM = haversineKm(pt, stPt) * 1000;
      if (dM < bestDistM) {
        bestDistM = dM;
        bestChain = pts;
        bestIdx = idx;
      }
    });
  });

  if (!bestChain || bestDistM > 80) return null;

  // Walk backward or forward from bestIdx along the real curved OSM track so the path ends AT station
  const canForward = bestIdx < bestChain.length - 1;
  const canBackward = bestIdx > 0;
  let walkForward = reverseSide ? canForward : !canBackward;
  if (walkForward && !canForward) walkForward = false;
  if (!walkForward && !canBackward) walkForward = true;

  const collected = [bestChain[bestIdx]];
  let accumM = 0;
  if (walkForward) {
    for (let i = bestIdx + 1; i < bestChain.length; i++) {
      const segM = haversineKm(collected[collected.length - 1], bestChain[i]) * 1000;
      accumM += segM;
      collected.push(bestChain[i]);
      if (accumM >= maxLenM) break;
    }
  } else {
    for (let i = bestIdx - 1; i >= 0; i--) {
      const segM = haversineKm(collected[collected.length - 1], bestChain[i]) * 1000;
      accumM += segM;
      collected.push(bestChain[i]);
      if (accumM >= maxLenM) break;
    }
  }

  if (collected.length < 2) return null;
  // Reverse so index 0 is away from station and last point is AT the station
  return collected.reverse();
}

// Strategic MTR anchor stations covering all 10 MTR lines in minimal calls
const MTR_ANCHORS = [
  { line: 'ISL', code: 'CEN' },
  { line: 'ISL', code: 'NOP' },
  { line: 'ISL', code: 'SKW' },
  { line: 'TWL', code: 'MOK' },
  { line: 'TWL', code: 'LAK' },
  { line: 'KTL', code: 'DIH' },
  { line: 'KTL', code: 'YAT' },
  { line: 'EAL', code: 'SHT' },
  { line: 'EAL', code: 'FAN' },
  { line: 'TML', code: 'TAW' },
  { line: 'TML', code: 'AUS' },
  { line: 'TML', code: 'YUL' },
  { line: 'TCL', code: 'TSY' },
  { line: 'TKL', code: 'TKO' },
  { line: 'SIL', code: 'WCH' },
  { line: 'AEL', code: 'AIR' },
];

const LRT_ANCHORS = [1, 100, 212, 260, 380, 460, 520, 600];

export async function estimateAllLiveVehicles({
  mtrGeoJson,
  tramFerryData,
  lightRailData,
  busStops,
  gmbStops,
  mapBounds,
  zoom = 12,
  lang = 'zh',
  enabledModes,
  selectedMtrLines,
}) {
  const isZh = lang === 'zh';
  const modes = enabledModes || { mtr: true, lrt: true, ferry: true, tram: true, bus: true, gmb: true };
  const vehicles = [];
  const lineMap = Object.fromEntries(ALL_MTR_LINES.map((l) => [l.code, l]));

  // 1. Project live MTR trains strictly onto rail track polylines between stations
  if (modes.mtr) {
    const mtrLineSet = selectedMtrLines?.length ? new Set(selectedMtrLines) : null;
    const mtrAnchors = mtrLineSet ? MTR_ANCHORS.filter((a) => mtrLineSet.has(a.line)) : MTR_ANCHORS;
    const mtrSettled = await Promise.allSettled(
      mtrAnchors.map((a) =>
        fetch(`https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line=${a.line}&sta=${a.code}&lang=TC`)
          .then((r) => r.json())
          .then((d) => ({ anchor: a, data: d }))
      )
    );

    const seenMtrKeys = new Set();
    mtrSettled.forEach((res) => {
      if (res.status !== 'fulfilled') return;
      const { anchor, data } = res.value;
      const slot = data?.data?.[`${anchor.line}-${anchor.code}`];
      if (!slot) return;
      const lineDef = lineMap[anchor.line];
      const stCur = MTR_STATIONS[anchor.code];
      if (!lineDef || !stCur) return;
      const seq = lineDef.stations;
      const idx = seq.indexOf(anchor.code);
      if (idx === -1) return;

      const processDir = (trains, dir) => {
        const prevCode = dir === 'UP' ? seq[Math.max(0, idx - 1)] : seq[Math.min(seq.length - 1, idx + 1)];
        const stPrev = MTR_STATIONS[prevCode];
        if (!stPrev || prevCode === anchor.code) return;
        const trackPath = clipMtrTrackSegment(mtrGeoJson, anchor.line, stPrev, stCur);
        const pathLenM = polylineLengthMeters(trackPath);

        (trains || []).slice(0, 2).forEach((t, tIdx) => {
          const mins = Math.max(0, Number(t.ttnt || 0));
          if (mins > 5) return;
          const key = `${anchor.line}-${anchor.code}-${dir}-${mins}`;
          if (seenMtrKeys.has(key)) return;
          seenMtrKeys.add(key);

          const frac = Math.max(0.08, 1 - Math.min(0.92, mins / 4.5));
          const distM = pathLenM * frac;
          const pos = samplePointAlongPath(trackPath, distM);
          if (!pos || !isValidHkCoord(pos.lat, pos.lng)) return;

          const destSt = MTR_STATIONS[t.dest];
          vehicles.push({
            id: `mtr-${key}-${tIdx}`,
            mode: 'mtr',
            lineCode: anchor.line,
            emoji: '🚇',
            route: isZh ? lineDef.name_zh.replace('線', '') : lineDef.code,
            dest: destSt ? (isZh ? destSt.name_zh : destSt.name_en) : t.dest,
            lat: pos.lat,
            lng: pos.lng,
            bearing: pos.bearing,
            speedMps: 11.5,
            color: lineDef.color,
            etaMins: mins,
            path: trackPath,
            pathLenM,
            distM,
            loop: false,
            label: `${isZh ? lineDef.name_zh : lineDef.code} → ${destSt ? (isZh ? destSt.name_zh : destSt.name_en) : t.dest} (${mins <= 0 ? (isZh ? '到站' : 'Arr') : `${mins}m`})`,
          });
        });
      };
      processDir(slot.UP, 'UP');
      processDir(slot.DOWN, 'DOWN');
    });
  }

  // 2. Project live Light Rail trains strictly onto genuine curved OSM light-rail tracks
  if (modes.lrt && lightRailData?.stations?.length) {
    const lrtChains = [];
    (lightRailData.tracks?.features || []).forEach((f) => {
      const coords = f.geometry?.coordinates;
      if (!coords?.length) return;
      if (f.geometry.type === 'MultiLineString') {
        coords.forEach((line) => {
          if (line.length >= 2) lrtChains.push(line.map(([lng, lat]) => [lat, lng]));
        });
      } else {
        lrtChains.push(coords.map(([lng, lat]) => [lat, lng]));
      }
    });

    const lrtSettled = await Promise.allSettled(
      LRT_ANCHORS.map((id) =>
        fetch(`https://rt.data.gov.hk/v1/transport/mtr/lrt/getSchedule?station_id=${id}`)
          .then((r) => r.json())
          .then((d) => ({ id, data: d }))
      )
    );
    lrtSettled.forEach((res) => {
      if (res.status !== 'fulfilled') return;
      const st = lightRailData.stations.find((s) => s.id === res.value.id);
      if (!st) return;
      const stPt = [st.lat, st.lng];

      (res.value.data?.platform_list || []).forEach((p) => {
        const t = (p.route_list || [])[0];
        if (!t?.route_no) return;
        const minsMatch = String(t.time_en || '').match(/(\d+)/);
        const mins = minsMatch ? Number(minsMatch[1]) : 1;
        if (mins > 5) return;

        let trackPath = extractLrtTrackSubpath(
          lrtChains,
          stPt,
          Math.max(120, Math.min(650, mins * 140)),
          p.platform_id % 2 === 0
        );

        if (!trackPath) {
          // Fallback: nearest adjacent Light Rail stop within 900m rather than guessing angle
          const adj = lightRailData.stations
            .filter((s) => s.id !== st.id)
            .map((s) => ({ ...s, distM: haversineKm(stPt, [s.lat, s.lng]) * 1000 }))
            .filter((s) => s.distM >= 80 && s.distM <= 900)
            .sort((a, b) => a.distM - b.distM)[p.platform_id % 2 === 0 ? 0 : 1];
          if (!adj) return;
          trackPath = [[adj.lat, adj.lng], stPt];
        }

        const pathLenM = polylineLengthMeters(trackPath);
        const distM = mins === 0 ? pathLenM : Math.max(0, pathLenM - Math.min(pathLenM * 0.9, mins * 120));
        const pos = samplePointAlongPath(trackPath, distM);
        if (!pos || !isValidHkCoord(pos.lat, pos.lng)) return;

        vehicles.push({
          id: `lrt-${st.id}-${p.platform_id}-${t.route_no}`,
          mode: 'lrt',
          emoji: '🚊',
          route: t.route_no,
          dest: isZh ? t.dest_ch : t.dest_en,
          lat: pos.lat,
          lng: pos.lng,
          bearing: pos.bearing,
          speedMps: 7.0,
          color: '#d97706',
          etaMins: mins,
          path: trackPath,
          pathLenM,
          distM,
          loop: false,
          label: `🚊 ${t.route_no} → ${isZh ? t.dest_ch : t.dest_en} (${isZh ? t.time_ch : t.time_en})`,
        });
      });
    });
  }

  // 3. Project Ferries smoothly along corrected maritime sea-lane polylines (0 land crossings)
  if (modes.ferry && tramFerryData?.routes?.features?.length) {
    const nowPhase = ((Date.now() / 1000) % 900) / 900; // 15-min cycle
    const ferryFeatures = tramFerryData.routes.features.filter((f) => f.properties?.mode === 'ferry');
    ferryFeatures.slice(0, 24).forEach((f, idx) => {
      const raw = f.geometry?.coordinates;
      if (!raw || raw.length < 2) return;
      const basePts = raw.map(([lng, lat]) => [lat, lng]);
      const forward = idx % 2 === 0;
      const seaPath = forward ? basePts : [...basePts].reverse();
      const pathLenM = polylineLengthMeters(seaPath);
      if (pathLenM < 50) return;

      const phase = (nowPhase + idx * 0.17) % 1;
      const distM = phase * pathLenM;
      const pos = samplePointAlongPath(seaPath, distM);
      if (!pos || !isValidHkCoord(pos.lat, pos.lng)) return;

      const routeName = isZh ? f.properties.name_zh : f.properties.name_en;
      vehicles.push({
        id: `ferry-${idx}`,
        mode: 'ferry',
        emoji: '⛴️',
        route: '⛴️',
        dest: routeName,
        lat: pos.lat,
        lng: pos.lng,
        bearing: pos.bearing,
        speedMps: 8.5,
        color: '#0284c7',
        etaMins: null,
        path: seaPath,
        pathLenM,
        distM,
        loop: true,
        label: `⛴️ ${routeName}`,
      });
    });
  }

  // 3b. Project HK Tramways along curved Hong Kong Island tram tracks
  if (modes.tram && tramFerryData?.routes?.features?.length) {
    const nowPhase = ((Date.now() / 1000) % 720) / 720; // 12-min cycle
    const tramFeatures = tramFerryData.routes.features.filter((f) => f.properties?.mode === 'tram');
    tramFeatures.forEach((f, idx) => {
      const raw = f.geometry?.coordinates;
      if (!raw || raw.length < 2) return;
      const basePts =
        f.geometry?.type === 'MultiLineString'
          ? (raw[0] || []).map(([lng, lat]) => [lat, lng])
          : raw.map(([lng, lat]) => [lat, lng]);
      if (basePts.length < 2) return;

      const fullName = isZh ? (f.properties?.name_zh || '電車') : (f.properties?.name_en || 'Tram');
      const parts = fullName.replace(/線$/, '').split(/\s*[-–→]\s*/);

      const dirs = f.properties?.directional ? [true] : [true, false];
      dirs.forEach((forward, dirIdx) => {
        const tramPath = forward ? basePts : [...basePts].reverse();
        const pathLenM = polylineLengthMeters(tramPath);
        if (pathLenM < 50) return;

        const phase = (nowPhase + idx * 0.083 + dirIdx * 0.48) % 1;
        const distM = phase * pathLenM;
        const pos = samplePointAlongPath(tramPath, distM);
        if (!pos || !isValidHkCoord(pos.lat, pos.lng)) return;

        const dest = parts.length >= 2 ? (forward ? parts[parts.length - 1] : parts[0]) : fullName;
        vehicles.push({
          id: `tram-${idx}-${forward ? 'fwd' : 'rev'}`,
          mode: 'tram',
          emoji: '🚋',
          route: isZh ? '電車' : 'Tram',
          dest,
          lat: pos.lat,
          lng: pos.lng,
          bearing: pos.bearing,
          speedMps: 5.5,
          color: '#059669',
          etaMins: null,
          path: tramPath,
          pathLenM,
          distM,
          loop: true,
          label: `🚋 ${fullName}`,
        });
      });
    });
  }

  // 4. Project live Buses strictly snapped to upstream street-stop segments around current viewport
  const center = mapBounds?.getCenter?.() || { lat: 22.3193, lng: 114.1694 };
  const cPt = [center.lat, center.lng];
  const busSampleCount = zoom >= 14 ? 8 : 5;

  if (modes.bus && busStops?.length) {
    const nearStops = busStops
      .filter((s) => s.dir != null)
      .map((s) => ({ ...s, distKm: haversineKm(cPt, [s.lat, s.lng]) }))
      .filter((s) => s.distKm <= 3.0)
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, busSampleCount);

    const kmbIds = [];
    nearStops.forEach((s) => {
      if (s.op === 'kmb') kmbIds.push({ stop: s, id: s.id });
      (s.subStops || []).forEach((sub) => {
        if (sub.op === 'kmb') kmbIds.push({ stop: s, id: sub.id });
      });
    });

    const busSettled = await Promise.allSettled(
      kmbIds.slice(0, 6).map(({ stop, id }) =>
        fetch(`https://data.etabus.gov.hk/v1/transport/kmb/stop-eta/${id}`)
          .then((r) => r.json())
          .then((d) => ({ stop, rows: d?.data || [] }))
      )
    );
    const now = Date.now();
    const seenBus = new Set();

    busSettled.forEach((res) => {
      if (res.status !== 'fulfilled') return;
      const { stop, rows } = res.value;
      const stopPt = [stop.lat, stop.lng];
      const reverseBrg = (stop.dir + 180) % 360;

      // Find nearest upstream street bus stop behind this stop in matching travel direction
      let upstream = null;
      let bestUpScore = Infinity;
      for (const cand of busStops) {
        if (cand.id === stop.id) continue;
        const dM = haversineKm(stopPt, [cand.lat, cand.lng]) * 1000;
        if (dM < 90 || dM > 850) continue;
        const brgToCand = bearingBetween(stopPt, [cand.lat, cand.lng]);
        if (angleDiff(brgToCand, reverseBrg) > 50) continue;
        if (cand.dir != null && angleDiff(cand.dir, stop.dir) > 65) continue;
        if (dM < bestUpScore) {
          bestUpScore = dM;
          upstream = cand;
        }
      }

      rows.forEach((e) => {
        if (e.eta_seq !== 1 || !e.eta) return;
        const mins = Math.round((new Date(e.eta).getTime() - now) / 60000);
        if (mins < 0 || mins > 5) return;
        const key = `${e.route}-${e.dir}-${stop.id}`;
        if (seenBus.has(key) || seenBus.size > 24) return;

        let path;
        let pathLenM;
        let distM;
        if (upstream) {
          path = [[upstream.lat, upstream.lng], stopPt];
          pathLenM = polylineLengthMeters(path);
          const frac = Math.max(0.08, 1 - Math.min(0.92, mins / 4.0));
          distM = pathLenM * frac;
        } else {
          if (mins > 2) return; // Don't guess long offset without upstream road stop
          const backM = Math.min(140, Math.max(25, mins * 65));
          const startPt = movePointByBearing(stop.lat, stop.lng, reverseBrg, backM);
          path = [startPt, stopPt];
          pathLenM = backM;
          distM = 0;
        }

        const pos = samplePointAlongPath(path, distM);
        if (!pos || !isValidHkCoord(pos.lat, pos.lng)) return;

        seenBus.add(key);
        const dest = isZh ? (e.dest_tc || e.dest_en) : (e.dest_en || e.dest_tc);
        vehicles.push({
          id: `bus-${key}`,
          mode: 'bus',
          emoji: '🚌',
          route: e.route,
          dest,
          lat: pos.lat,
          lng: pos.lng,
          bearing: pos.bearing,
          speedMps: upstream ? 7.2 : 5.0,
          color: '#dc2626',
          etaMins: mins,
          path,
          pathLenM,
          distM,
          loop: false,
          label: `🚌 ${e.route} → ${dest} (約${mins}分抵 ${isZh ? stop.zh : stop.en})`,
        });
      });
    });
  }

  // 5. Project live Green Minibuses strictly onto real (rid, seq) prevStop -> currentStop street segments
  if (modes.gmb && gmbStops?.length) {
    const gmbRouteStopsMap = new Map();
    gmbStops.forEach((st) => {
      (st.routes || []).forEach((r) => {
        if (r.rid == null) return;
        const key = `${r.rid}|${r.seq || 1}`;
        if (!gmbRouteStopsMap.has(key)) gmbRouteStopsMap.set(key, []);
        gmbRouteStopsMap.get(key).push({ sseq: r.sseq || 0, st });
      });
    });
    gmbRouteStopsMap.forEach((arr) => arr.sort((a, b) => a.sseq - b.sseq));

    const nearGmb = gmbStops
      .map((s) => ({ ...s, distKm: haversineKm(cPt, [s.lat, s.lng]) }))
      .filter((s) => s.distKm <= 2.5)
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 5);

    const gmbSettled = await Promise.allSettled(
      nearGmb.map((stop) =>
        fetch(`https://data.etagmb.gov.hk/eta/stop/${stop.id}`)
          .then((r) => r.json())
          .then((d) => ({ stop, rows: d?.data || [] }))
      )
    );
    gmbSettled.forEach((res) => {
      if (res.status !== 'fulfilled') return;
      const { stop, rows } = res.value;
      const stopPt = [stop.lat, stop.lng];

      rows.slice(0, 2).forEach((item, idx) => {
        const eta = item.eta?.[0];
        if (!eta || eta.diff > 5 || eta.diff < 0) return;
        const meta =
          (stop.routes || []).find((r) => r.rid === item.route_id && r.seq === item.route_seq) ||
          (stop.routes || []).find((r) => r.rid === item.route_id);
        const rno = meta?.rno || String(item.route_id);

        const seqList = gmbRouteStopsMap.get(`${item.route_id}|${item.route_seq || 1}`) || [];
        const curIdx = seqList.findIndex((x) => x.st.id === stop.id);
        const prevEntry = curIdx > 0 ? seqList[curIdx - 1].st : null;

        let path;
        let pathLenM;
        let distM;
        let speedMps = 7.5;
        if (prevEntry) {
          const dM = haversineKm([prevEntry.lat, prevEntry.lng], stopPt) * 1000;
          if (dM >= 40 && dM <= 1400) {
            path = [[prevEntry.lat, prevEntry.lng], stopPt];
            pathLenM = dM;
            distM = dM * Math.max(0.08, 1 - Math.min(0.92, eta.diff / 4.0));
          }
        }
        if (!path) {
          if (eta.diff > 1) return; // Only snap at terminus if no valid upstream segment exists
          path = [stopPt, stopPt];
          pathLenM = 0;
          distM = 0;
          speedMps = 0;
        }

        const pos = samplePointAlongPath(path, distM);
        if (!pos || !isValidHkCoord(pos.lat, pos.lng)) return;

        vehicles.push({
          id: `gmb-${stop.id}-${rno}-${idx}`,
          mode: 'gmb',
          emoji: '🚐',
          route: rno,
          dest: meta ? (isZh ? meta.destZh : meta.destEn) : '',
          lat: pos.lat,
          lng: pos.lng,
          bearing: pos.bearing,
          speedMps,
          color: '#16a34a',
          etaMins: eta.diff,
          path,
          pathLenM,
          distM,
          loop: false,
          label: `🚐 ${rno} (${eta.diff <= 0 ? (isZh ? '到站' : 'Now') : `${eta.diff}分`}抵 ${isZh ? stop.zh : stop.en})`,
        });
      });
    });
  }

  return vehicles;
}

export function advanceVehiclesTick(vehicles, dtSec = 2.0) {
  return vehicles.map((v) => {
    if (!v.path || v.path.length < 2 || !v.pathLenM || v.pathLenM <= 1 || !v.speedMps) {
      return v;
    }
    const stepM = v.speedMps * dtSec * 0.5;
    let nextDist = (v.distM || 0) + stepM;
    if (v.loop) {
      nextDist = nextDist % v.pathLenM;
    } else {
      nextDist = Math.min(v.pathLenM, nextDist);
    }
    const pos = samplePointAlongPath(v.path, nextDist);
    if (!pos || !isValidHkCoord(pos.lat, pos.lng)) return v;
    return {
      ...v,
      lat: pos.lat,
      lng: pos.lng,
      bearing: pos.bearing,
      distM: nextDist,
    };
  });
}
