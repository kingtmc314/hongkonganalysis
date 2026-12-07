// Real Hong Kong road geometry resolver for Bus (KMB/CTB/NLB/MTRB) & Green Minibus (GMB).
// Tier 1: Official HK Government CSDI Transport Department FeatureServer GeoJSON centerlines (stitched seamlessly).
// Tier 2: Bearing-guided, per-leg detour-guarded OSRM road snapping (primary for MTR Bus + fallback).

const CSDI_BUS_QUERY_URL =
  'https://portal.csdi.gov.hk/server/rest/services/common/td_rcd_1638844988873_41214/FeatureServer/0/query';
const CSDI_GMB_QUERY_URL =
  'https://portal.csdi.gov.hk/server/rest/services/common/td_rcd_1697082463580_57453/FeatureServer/0/query';

const OSRM_PRIMARY_BASE = 'https://routing.openstreetmap.de/routed-car/route/v1/driving/';
const OSRM_FALLBACK_BASE = 'https://router.project-osrm.org/route/v1/driving/';

const csdiFeaturesCache = new Map();
const resolvedRoadCache = new Map();

function haversineM(a, b) {
  const lat1 = Array.isArray(a) ? a[0] : a.lat;
  const lng1 = Array.isArray(a) ? a[1] : a.lng;
  const lat2 = Array.isArray(b) ? b[0] : b.lat;
  const lng2 = Array.isArray(b) ? b[1] : b.lng;
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

function compassBearingDeg(a, b) {
  const lat1 = (a[0] * Math.PI) / 180;
  const lat2 = (b[0] * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function polylineLengthM(pts) {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += haversineM(pts[i - 1], pts[i]);
  }
  return total;
}

function dedupConsecutive(pts) {
  const out = [];
  for (const p of pts) {
    if (!Array.isArray(p) || p.length < 2) continue;
    const lat = Number(p[0]);
    const lng = Number(p[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const prev = out[out.length - 1];
    if (!prev || Math.abs(prev[0] - lat) > 1e-6 || Math.abs(prev[1] - lng) > 1e-6) {
      out.push([lat, lng]);
    }
  }
  return out;
}

function normalizeStopTitle(s) {
  return String(s || '')
    .replace(/<br\s*\/?>/gi, '/')
    .replace(/[（(][^）)]*[）)]/g, (m) => (/循環線|總站|巴士站/.test(m) ? '' : m))
    .replace(/巴士總站|公共運輸交匯處|交匯處|總站|車站|巴士站|鐵路站|港鐵站/g, '')
    .replace(/[\s\-_()（）,，.。·・'"]/g, '')
    .toLowerCase()
    .trim();
}

function matchTerminusName(apiName, csdiName) {
  const a = normalizeStopTitle(apiName);
  if (!a || a.length < 2 || !csdiName) return false;
  const csdiSegments = String(csdiName)
    .replace(/<br\s*\/?>/gi, '/')
    .split(/[/\n]+/)
    .map(normalizeStopTitle)
    .filter((x) => x.length >= 2);
  for (const seg of csdiSegments) {
    if (seg.includes(a) || a.includes(seg)) return true;
  }
  // Also match stripped-parenthesis core e.g. 小西灣 (藍灣半島) -> 小西灣 / 藍灣半島
  const subTokens = String(apiName)
    .split(/[（()）/\s]+/)
    .map(normalizeStopTitle)
    .filter((x) => x.length >= 2);
  for (const tok of subTokens) {
    for (const seg of csdiSegments) {
      if (seg.includes(tok) || tok.includes(seg)) return true;
    }
  }
  return false;
}

async function fetchJsonWithTimeout(url, timeoutMs = 8500, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      clearTimeout(timer);
      if (res.ok) {
        return await res.json();
      }
      if (res.status !== 429 && res.status < 500) {
        return null;
      }
    } catch {
      clearTimeout(timer);
    }
    if (attempt < retries) {
      await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
    }
  }
  return null;
}

/**
 * Query official HK CSDI Transport Department FeatureServer geometries for a route.
 * Caches successful arrays by normalized bus route or GMB ROUTE_ID; deletes failed keys on error/timeout.
 */
export async function fetchCsdiRouteFeatures(op, route, rid) {
  const safeRt = String(route || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');

  const isGmb = op === 'gmb';
  const numRid = Number(rid);
  const hasRid = Number.isFinite(numRid) && numRid > 0;

  if (!isGmb && !safeRt) return [];
  if (isGmb && !hasRid && !safeRt) return [];

  const cacheKey = isGmb
    ? hasRid
      ? `gmb:${numRid}`
      : `gmb_name:${safeRt}`
    : `bus:${safeRt}`;

  if (csdiFeaturesCache.has(cacheKey)) {
    return csdiFeaturesCache.get(cacheKey);
  }

  const reqPromise = (async () => {
    const params = isGmb
      ? new URLSearchParams({
          where: hasRid ? `ROUTE_ID=${numRid}` : `ROUTE_NAME='${safeRt}'`,
          outFields: 'ROUTE_ID,ROUTE_SEQ,ROUTE_NAME,ST_STOP_NAMEC,ED_STOP_NAMEC',
          outSR: '4326',
          maxAllowableOffset: '0.00002',
          geometryPrecision: '5',
          f: 'geojson',
        })
      : new URLSearchParams({
          where: `ROUTE_NAMEE='${safeRt}'`,
          outFields: 'ROUTE_ID,ROUTE_SEQ,COMPANY_CODE,ST_STOP_NAMEC,ED_STOP_NAMEC',
          outSR: '4326',
          maxAllowableOffset: '0.00002',
          geometryPrecision: '5',
          f: 'geojson',
        });

    const baseUrl = isGmb ? CSDI_GMB_QUERY_URL : CSDI_BUS_QUERY_URL;
    const data = await fetchJsonWithTimeout(`${baseUrl}?${params.toString()}`, 9500, 2);
    if (!data || !Array.isArray(data.features)) {
      csdiFeaturesCache.delete(cacheKey);
      return [];
    }
    return data.features;
  })();

  csdiFeaturesCache.set(cacheKey, reqPromise);
  return reqPromise;
}

function extractGeometryChains(geometry) {
  if (!geometry || !geometry.coordinates) return null;
  const toLatLngList = (ring) =>
    dedupConsecutive((ring || []).map((c) => [Number(c[1]), Number(c[0])]));

  if (geometry.type === 'LineString') {
    const pts = toLatLngList(geometry.coordinates);
    if (pts.length < 2) return null;
    return { polyline: pts, chains: [pts] };
  }

  if (geometry.type === 'MultiLineString') {
    const rawParts = (geometry.coordinates || []).map(toLatLngList).filter((p) => p.length >= 2);
    if (!rawParts.length) return null;

    const chains = [rawParts[0].slice()];
    for (let i = 1; i < rawParts.length; i++) {
      const part = rawParts[i];
      const curChain = chains[chains.length - 1];
      const gap = haversineM(curChain[curChain.length - 1], part[0]);
      if (gap <= 120) {
        for (let k = 0; k < part.length; k++) {
          const prev = curChain[curChain.length - 1];
          if (
            k === 0 &&
            Math.abs(prev[0] - part[0][0]) <= 1e-6 &&
            Math.abs(prev[1] - part[0][1]) <= 1e-6
          ) {
            continue;
          }
          curChain.push(part[k]);
        }
      } else {
        chains.push(part.slice());
      }
    }

    const flat = dedupConsecutive(chains.flat());
    if (flat.length < 2) return null;
    return {
      polyline: flat,
      chains,
    };
  }

  return null;
}

/**
 * Filter CSDI features by operator and score directly against ALL ordered stop coordinates + termini names.
 */
export function pickBestCsdiGeometry(features, stops, op, { origZh = '', destZh = '' } = {}) {
  if (!Array.isArray(features) || features.length === 0 || !Array.isArray(stops) || stops.length < 2) {
    return null;
  }

  const stopPts = stops
    .map((s) => [Number(s?.lat), Number(s?.lng)])
    .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng));
  if (stopPts.length < 2) return null;

  let filtered = features;
  if (op === 'kmb') {
    filtered = features.filter((ft) => /KMB|LWB/i.test(String(ft?.properties?.COMPANY_CODE || '')));
  } else if (op === 'ctb') {
    filtered = features.filter((ft) => /CTB/i.test(String(ft?.properties?.COMPANY_CODE || '')));
  } else if (op === 'nlb') {
    filtered = features.filter((ft) => /NLB/i.test(String(ft?.properties?.COMPANY_CODE || '')));
  } else if (op !== 'gmb') {
    return null;
  }

  if (filtered.length === 0) return null;

  let crowSum = 0;
  for (let i = 1; i < stopPts.length; i++) {
    crowSum += haversineM(stopPts[i - 1], stopPts[i]);
  }
  const n = stopPts.length;
  const isCircular = haversineM(stopPts[0], stopPts[n - 1]) < 300;

  const sampleIndices = [];
  if (n <= 6) {
    for (let i = 0; i < n; i++) sampleIndices.push(i);
  } else {
    for (let k = 0; k < 6; k++) {
      sampleIndices.push(Math.round((k * (n - 1)) / 5));
    }
  }
  const sampleSet = new Map();
  sampleIndices.forEach((si, k) => sampleSet.set(si, k));

  let best = null;

  for (const ft of filtered) {
    const geom = extractGeometryChains(ft?.geometry);
    if (!geom) continue;
    const pts = geom.polyline;
    const m = pts.length;
    if (m < 2) continue;

    const polyLen = polylineLengthM(pts);
    if (polyLen < Math.max(120, crowSum * 0.72) || polyLen > Math.max(3000, crowSum * 4.5)) {
      continue;
    }

    const dStart = haversineM(pts[0], stopPts[0]);
    const dEnd = haversineM(pts[m - 1], stopPts[n - 1]);

    const stride = m <= 700 ? 1 : 2;
    const dists = [];
    const sampleProgs = new Array(sampleIndices.length).fill(0);

    for (let si = 0; si < n; si++) {
      const sp = stopPts[si];
      let bestDist = Infinity;
      let bestIdx = 0;
      for (let idx = 0; idx < m; idx += stride) {
        const d = haversineM(pts[idx], sp);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      }
      if (stride > 1 && m - 1 > 0) {
        const lastD = haversineM(pts[m - 1], sp);
        if (lastD < bestDist) {
          bestDist = lastD;
          bestIdx = m - 1;
        }
      }
      dists.push(bestDist);
      if (sampleSet.has(si)) {
        sampleProgs[sampleSet.get(si)] = m > 1 ? bestIdx / (m - 1) : 0;
      }
    }

    const sortedDists = [...dists].sort((a, b) => a - b);
    const meanDist = dists.reduce((acc, v) => acc + v, 0) / dists.length;
    const p90Dist = sortedDists[Math.min(sortedDists.length - 1, Math.floor(sortedDists.length * 0.9))];
    const maxDist = sortedDists[sortedDists.length - 1];

    let orderPenalty = 0;
    if (!isCircular) {
      for (let k = 1; k < sampleProgs.length; k++) {
        if (sampleProgs[k] < sampleProgs[k - 1] - 0.12) {
          orderPenalty += 450;
        }
      }
    } else if (sampleIndices.length >= 4) {
      const earlyProg = sampleProgs[1];
      const lateProg = sampleProgs[sampleIndices.length - 2];
      if (!(earlyProg < 0.68 && lateProg > 0.32 && earlyProg < lateProg)) {
        orderPenalty += 600;
      }
    }

    const props = ft?.properties || {};
    let nameMatchCount = 0;
    let nameBonus = 0;
    if (matchTerminusName(origZh || stops[0]?.zh, props.ST_STOP_NAMEC)) {
      nameMatchCount += 1;
      nameBonus -= 350;
    }
    if (matchTerminusName(destZh || stops[n - 1]?.zh, props.ED_STOP_NAMEC)) {
      nameMatchCount += 1;
      nameBonus -= 350;
    }

    const acceptable =
      orderPenalty === 0 &&
      p90Dist <= 260 &&
      maxDist <= 950 &&
      ((dStart <= 650 && dEnd <= 650) ||
        (nameMatchCount >= 1 && p90Dist <= 180 && maxDist <= 650));
    if (!acceptable) continue;

    const score =
      meanDist * 2.5 +
      p90Dist * 1.5 +
      maxDist * 0.4 +
      Math.min(dStart, 1000) * 0.4 +
      Math.min(dEnd, 1000) * 0.4 +
      nameBonus;

    if (!best || score < best.score) {
      best = {
        score,
        polyline: geom.polyline,
        chains: geom.chains,
        geometrySource: 'csdi',
      };
    }
  }

  return best
    ? {
        polyline: best.polyline,
        chains: best.chains,
        polylines: null,
        geometrySource: 'csdi',
      }
    : null;
}

async function stitchChainsSeamless(chains) {
  if (!Array.isArray(chains) || chains.length === 0) return [];
  if (chains.length === 1) return dedupConsecutive(chains[0]);

  const out = chains[0].slice();
  for (let i = 1; i < chains.length; i++) {
    const nextChain = chains[i];
    if (!nextChain?.length) continue;
    const a = out[out.length - 1];
    const b = nextChain[0];
    const gap = haversineM(a, b);
    if (gap > 120) {
      const pairStr = `${a[1].toFixed(5)},${a[0].toFixed(5)};${b[1].toFixed(5)},${b[0].toFixed(5)}`;
      let bridge = await fetchJsonWithTimeout(
        `${OSRM_PRIMARY_BASE}${pairStr}?overview=full&geometries=geojson`,
        5500,
        1
      );
      if (bridge?.code !== 'Ok' || !bridge?.routes?.[0]?.geometry?.coordinates?.length) {
        bridge = await fetchJsonWithTimeout(
          `${OSRM_FALLBACK_BASE}${pairStr}?overview=full&geometries=geojson`,
          5500,
          1
        );
      }
      const r0 = bridge?.routes?.[0];
      if (
        r0 &&
        Array.isArray(r0.geometry?.coordinates) &&
        r0.geometry.coordinates.length >= 2 &&
        r0.distance <= Math.max(800, gap * 3.5)
      ) {
        for (const c of r0.geometry.coordinates) {
          out.push([Number(c[1]), Number(c[0])]);
        }
      }
    }
    for (const pt of nextChain) {
      out.push(pt);
    }
  }
  return dedupConsecutive(out);
}

/**
 * Tier-2 bearing-guided, per-leg detour-guarded OSRM road snapper (primary for MTR Bus + fallback).
 */
export async function snapRoadRouteOsrm(stops) {
  if (!Array.isArray(stops) || stops.length < 2) return null;

  const cleanPts = [];
  for (const s of stops) {
    const lat = Number(s?.lat);
    const lng = Number(s?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const pt = [lat, lng];
    if (cleanPts.length === 0 || haversineM(cleanPts[cleanPts.length - 1], pt) >= 12) {
      cleanPts.push(pt);
    }
  }
  if (cleanPts.length < 2) return null;

  let crowSum = 0;
  for (let i = 1; i < cleanPts.length; i++) {
    crowSum += haversineM(cleanPts[i - 1], cleanPts[i]);
  }

  const n = cleanPts.length;
  const chunks = [];
  let idx = 0;
  while (idx < n - 1) {
    const end = Math.min(n, idx + 18);
    chunks.push([idx, end]);
    if (end === n) break;
    idx = end - 1;
  }

  const fetchChunkLegs = async ([ci, ce]) => {
    const sub = cleanPts.slice(ci, ce);
    const coordStr = sub.map(([lat, lng]) => `${lng.toFixed(5)},${lat.toFixed(5)}`).join(';');
    const bearings = sub.map((_, k) => {
      const gi = ci + k;
      const b =
        gi === 0
          ? compassBearingDeg(cleanPts[0], cleanPts[1])
          : gi === n - 1
          ? compassBearingDeg(cleanPts[n - 2], cleanPts[n - 1])
          : compassBearingDeg(cleanPts[gi - 1], cleanPts[gi + 1]);
      return `${Math.round(b) % 360},65`;
    });
    const radiuses = sub.map(() => '60').join(';');

    const guidedQs = `?overview=false&steps=true&geometries=geojson&bearings=${bearings.join(';')}&radiuses=${radiuses}`;
    let data = await fetchJsonWithTimeout(`${OSRM_PRIMARY_BASE}${coordStr}${guidedQs}`, 8500, 1);

    if (data?.code !== 'Ok' || !data?.routes?.[0]?.legs?.length) {
      data = await fetchJsonWithTimeout(`${OSRM_FALLBACK_BASE}${coordStr}${guidedQs}`, 8500, 1);
    }
    if (data?.code !== 'Ok' || !data?.routes?.[0]?.legs?.length) {
      data = await fetchJsonWithTimeout(
        `${OSRM_PRIMARY_BASE}${coordStr}?overview=false&steps=true&geometries=geojson`,
        8500,
        1
      );
    }
    if (data?.code !== 'Ok' || !data?.routes?.[0]?.legs?.length) {
      data = await fetchJsonWithTimeout(
        `${OSRM_FALLBACK_BASE}${coordStr}?overview=false&steps=true&geometries=geojson`,
        8500,
        1
      );
    }

    const legs = data?.routes?.[0]?.legs;
    if (!Array.isArray(legs) || legs.length !== sub.length - 1) {
      return sub.slice(0, -1).map((a, k) => [a, sub[k + 1]]);
    }

    const legPolys = [];
    for (let k = 0; k < legs.length; k++) {
      const a = sub[k];
      const b = sub[k + 1];
      const leg = legs[k];
      const crow = haversineM(a, b);
      const legDist = Number(leg?.distance || 0);

      const extractLegSteps = () => {
        const coords = [];
        for (const stp of leg?.steps || []) {
          for (const c of stp?.geometry?.coordinates || []) {
            coords.push([Number(c[1]), Number(c[0])]);
          }
        }
        return dedupConsecutive(coords);
      };

      if (legDist > Math.max(500, crow * 2.6)) {
        const pairStr = `${a[1].toFixed(5)},${a[0].toFixed(5)};${b[1].toFixed(5)},${b[0].toFixed(5)}`;
        let pairRes = await fetchJsonWithTimeout(
          `${OSRM_PRIMARY_BASE}${pairStr}?overview=full&geometries=geojson`,
          6000,
          1
        );
        if (pairRes?.code !== 'Ok' || !pairRes?.routes?.[0]?.geometry?.coordinates?.length) {
          pairRes = await fetchJsonWithTimeout(
            `${OSRM_FALLBACK_BASE}${pairStr}?overview=full&geometries=geojson`,
            6000,
            1
          );
        }
        const r0 = pairRes?.routes?.[0];
        if (
          r0 &&
          Array.isArray(r0.geometry?.coordinates) &&
          r0.geometry.coordinates.length >= 2 &&
          r0.distance < legDist &&
          r0.distance <= Math.max(700, crow * 3.0)
        ) {
          legPolys.push(r0.geometry.coordinates.map((c) => [Number(c[1]), Number(c[0])]));
        } else if (legDist <= Math.max(900, crow * 3.2)) {
          const stepPts = extractLegSteps();
          legPolys.push(stepPts.length >= 2 ? stepPts : [a, b]);
        } else {
          legPolys.push([a, b]);
        }
      } else {
        const stepPts = extractLegSteps();
        legPolys.push(stepPts.length >= 2 ? stepPts : [a, b]);
      }
    }

    return legPolys;
  };

  const chunkResults = new Array(chunks.length);
  for (let i = 0; i < chunks.length; i += 3) {
    const slice = chunks.slice(i, i + 3);
    const res = await Promise.all(slice.map((ch) => fetchChunkLegs(ch)));
    res.forEach((r, off) => {
      chunkResults[i + off] = r;
    });
  }

  const combined = dedupConsecutive(chunkResults.flat(2));
  if (combined.length <= cleanPts.length) return null;

  const roadLen = polylineLengthM(combined);
  if (roadLen > Math.max(3500, crowSum * 3.2)) return null;

  return {
    polyline: combined,
    polylines: null,
    geometrySource: 'osrm',
  };
}

// Exact HK LandsD Official Road Centreline (STREETCODE 13864 怡東路 + STREETCODE 14550 匯東街)
// linking Yu Nga Court (裕雅苑雅盛閣) <-> Yi Tung Rd / Wui Tung St junction <-> Wui Tung St bus stop (裕豐苑／裕興苑).
const WUI_TUNG_ST_EB = [
  [22.296498, 113.948437],
  [22.296574, 113.948188],
  [22.296646, 113.947992],
  [22.296693, 113.947933],
  [22.296737, 113.947908],
  [22.296879, 113.947845],
  [22.296944, 113.948016],
  [22.297147, 113.948644],
  [22.297285, 113.949071],
  [22.297330, 113.949186],
  [22.297432, 113.949446],
  [22.297544, 113.949690],
  [22.297922, 113.950207],
  [22.298443, 113.950837],
  [22.298727, 113.951170],
  [22.299260, 113.951825],
  [22.299340, 113.951910],
];

function isWuiTungWestEnd(pt) {
  return pt[0] >= 22.2961 && pt[0] <= 22.2969 && pt[1] >= 113.9478 && pt[1] <= 113.9491;
}

function isWuiTungEastEnd(pt) {
  return pt[0] >= 22.2988 && pt[0] <= 22.2999 && pt[1] >= 113.9511 && pt[1] <= 113.9527;
}

function patchStaleWuiTungStreetDetour(polyline) {
  if (!Array.isArray(polyline) || polyline.length < 15) return polyline;
  const out = [];
  let i = 0;
  while (i < polyline.length) {
    const pt = polyline[i];
    const startWest = isWuiTungWestEnd(pt);
    const startEast = !startWest && isWuiTungEastEnd(pt);
    if (startWest || startEast) {
      let matchJ = -1;
      let dippedSouth = false;
      const maxLook = Math.min(polyline.length - 1, i + 140);
      for (let j = i + 4; j <= maxLook; j++) {
        if (polyline[j][0] < 22.2950) dippedSouth = true;
        const reachedTarget = startWest ? isWuiTungEastEnd(polyline[j]) : isWuiTungWestEnd(polyline[j]);
        if (reachedTarget) {
          if (dippedSouth) matchJ = j;
          break;
        }
      }
      if (matchJ !== -1) {
        const bridge = startWest ? WUI_TUNG_ST_EB : [...WUI_TUNG_ST_EB].reverse();
        for (const bpt of bridge) out.push(bpt);
        i = matchJ + 1;
        continue;
      }
    }
    out.push(pt);
    i += 1;
  }
  return dedupConsecutive(out);
}

/**
 * Resolve real Hong Kong road geometry for any bus or minibus route direction.
 */
export async function resolveRoadRoutePolyline({
  op,
  route,
  rid,
  stops,
  csdiPromise,
  origZh = '',
  destZh = '',
}) {
  if (!Array.isArray(stops) || stops.length < 2) {
    return {
      polyline: (stops || []).map((s) => [s.lat, s.lng]),
      polylines: null,
      geometrySource: 'stops',
    };
  }

  const cacheKey = `${op}|${route}|${rid || ''}|${stops[0]?.id || ''}|${stops[stops.length - 1]?.id || ''}|${stops.length}`;
  if (resolvedRoadCache.has(cacheKey)) {
    return resolvedRoadCache.get(cacheKey);
  }

  if (['kmb', 'ctb', 'nlb', 'gmb'].includes(op)) {
    try {
      const features = await (csdiPromise || fetchCsdiRouteFeatures(op, route, rid));
      const picked = pickBestCsdiGeometry(features, stops, op, { origZh, destZh });
      if (picked?.polyline?.length >= 2) {
        const rawPolyline =
          picked.chains?.length > 1
            ? await stitchChainsSeamless(picked.chains)
            : picked.polyline;
        const finalPolyline = patchStaleWuiTungStreetDetour(rawPolyline);
        const resolved = {
          polyline: finalPolyline,
          polylines: null,
          geometrySource: 'csdi',
        };
        resolvedRoadCache.set(cacheKey, resolved);
        return resolved;
      }
    } catch {
      // fall through to OSRM
    }
  }

  if (['mtrb', 'kmb', 'ctb', 'nlb', 'gmb'].includes(op)) {
    try {
      const snapped = await snapRoadRouteOsrm(stops);
      if (snapped?.polyline?.length >= 2) {
        const patched = {
          ...snapped,
          polyline: patchStaleWuiTungStreetDetour(snapped.polyline),
        };
        resolvedRoadCache.set(cacheKey, patched);
        return patched;
      }
    } catch {
      // fall through to stop coordinates
    }
  }

  return {
    polyline: stops.map((s) => [s.lat, s.lng]),
    polylines: null,
    geometrySource: 'stops',
  };
}
