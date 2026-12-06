import L from 'leaflet';

/**
 * Segment-based Reference-Normal Parallel Track Offset for overlapping railway corridors
 * (MTR & Light Rail).
 *
 * Key guarantees:
 * 1. Crossings / interchanges (|dot(tA, tB)| < 0.82) receive ZERO offset — tracks stay centered.
 * 2. True shared corridors (within proximity & parallel within ~35°) share the exact continuous
 *    normal vector of the canonical reference line (`sorted[0]`), so co-located lines NEVER push
 *    to the same side even when traversing in opposite directions (e.g. 705 CCW vs 706 CW, AEL vs TCL).
 * 3. Smooth transition ramp into/out of shared corridors preserves exact railway curves cleanly.
 */
export function buildParallelMtrGeoJson(geoJson, map, gapPx = 3.2) {
  if (!geoJson?.features?.length || !map) return geoJson;
  const features = geoJson.features;
  if (features.length <= 1) return geoJson;

  const zoom = map.getZoom();
  const CELL = 8; // px spatial grid cell
  const MAX_DIST_PX = 7.5; // max perpendicular distance to be considered same corridor
  const PARALLEL_COS = 0.82; // ~35 deg tolerance for parallel tracks

  // 1. Project all polylines to pixel space and index their directed segments
  const segGrid = new Map();
  const projectedFeatures = features.map((f) => {
    const code = String(f.properties?.code || '');
    const geom = f.geometry;
    if (!geom) return { feature: f, code, lines: [] };

    const rawLines =
      geom.type === 'LineString'
        ? [geom.coordinates]
        : geom.type === 'MultiLineString'
          ? geom.coordinates
          : [];

    const projLines = rawLines.map((coords) => {
      const pts = coords.map(([lng, lat]) => map.project(L.latLng(lat, lng), zoom));
      const segs = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy);
        if (len < 0.5) {
          segs.push(null);
          continue;
        }
        const tx = dx / len;
        const ty = dy / len;
        const seg = { code, ax: a.x, ay: a.y, bx: b.x, by: b.y, len, tx, ty };
        segs.push(seg);

        // Index sampled points along the segment so long segments are always found
        const steps = Math.max(1, Math.ceil(len / CELL));
        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const sx = a.x + dx * u;
          const sy = a.y + dy * u;
          const gx = Math.floor(sx / CELL);
          const gy = Math.floor(sy / CELL);
          const key = `${gx},${gy}`;
          let arr = segGrid.get(key);
          if (!arr) {
            arr = [];
            segGrid.set(key, arr);
          }
          arr.push(seg);
        }
      }
      return { pts, segs };
    });

    return { feature: f, code, lines: projLines };
  });

  // Helper: point-to-segment distance squared in pixels
  const pointToSegDist = (px, py, seg) => {
    const vx = seg.bx - seg.ax;
    const vy = seg.by - seg.ay;
    const wx = px - seg.ax;
    const wy = py - seg.ay;
    const c1 = vx * wx + vy * wy;
    if (c1 <= 0) return Math.hypot(px - seg.ax, py - seg.ay);
    const c2 = vx * vx + vy * vy;
    if (c2 <= c1) return Math.hypot(px - seg.bx, py - seg.by);
    const t = c1 / c2;
    return Math.hypot(px - (seg.ax + t * vx), py - (seg.ay + t * vy));
  };

  // 2. For each vertex of each polyline, find co-located PARALLEL lines and compute exact offset vector
  const outFeatures = projectedFeatures.map(({ feature, code, lines }) => {
    if (!lines.length) return feature;

    const offsetLines = lines.map(({ pts, segs }) => {
      const n = pts.length;
      if (n < 2) {
        return pts.map((p) => {
          const ll = map.unproject(p, zoom);
          return [ll.lng, ll.lat];
        });
      }

      // Compute raw offset vector (ox, oy) and corridor key at each vertex
      const rawOx = new Float64Array(n);
      const rawOy = new Float64Array(n);
      const corridorKeys = new Array(n).fill('');

      for (let i = 0; i < n; i++) {
        const p = pts[i];
        const sPrev = i > 0 ? segs[i - 1] : null;
        const sNext = i < n - 1 ? segs[i] : null;
        let tx = 0;
        let ty = 0;
        if (sPrev) {
          tx += sPrev.tx;
          ty += sPrev.ty;
        }
        if (sNext) {
          tx += sNext.tx;
          ty += sNext.ty;
        }
        const tLen = Math.hypot(tx, ty);
        if (tLen < 1e-4) continue;
        tx /= tLen;
        ty /= tLen;

        // Sharp rail turn / switch corner -> keep tight on real rail curve (zero swing-out)
        if (sPrev && sNext) {
          const turnCos = sPrev.tx * sNext.tx + sPrev.ty * sNext.ty;
          if (turnCos < 0.72) continue;
        }

        // Gather all distinct parallel lines passing within MAX_DIST_PX of vertex p
        const gx = Math.floor(p.x / CELL);
        const gy = Math.floor(p.y / CELL);
        const coMap = new Map();
        coMap.set(code, { tx, ty, dist: 0 });

        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            const bucket = segGrid.get(`${gx + dx},${gy + dy}`);
            if (!bucket) continue;
            for (let k = 0; k < bucket.length; k++) {
              const seg = bucket[k];
              if (seg.code === code) continue;
              const dot = Math.abs(tx * seg.tx + ty * seg.ty);
              if (dot < PARALLEL_COS) continue;
              const d = pointToSegDist(p.x, p.y, seg);
              if (d <= MAX_DIST_PX) {
                const existing = coMap.get(seg.code);
                if (!existing || d < existing.dist) {
                  coMap.set(seg.code, { tx: seg.tx, ty: seg.ty, dist: d });
                }
              }
            }
          }
        }

        if (coMap.size <= 1) continue;

        const sortedCodes = Array.from(coMap.keys()).sort();
        corridorKeys[i] = sortedCodes.join('|');
        const idx = sortedCodes.indexOf(code);
        const refInfo = coMap.get(sortedCodes[0]);
        const rnx = -refInfo.ty;
        const rny = refInfo.tx;
        const slot = idx - (sortedCodes.length - 1) / 2;
        // Cap max lateral shift at 5.5px so outer lines stay tightly aligned with the real railway corridor
        const rawMag = slot * gapPx;
        const mag = Math.max(-5.5, Math.min(5.5, rawMag));

        rawOx[i] = rnx * mag;
        rawOy[i] = rny * mag;
      }

      // Taper to 0 right at junction switch points where the set of co-located lines changes
      // so tracks converge cleanly into the real railway switch instead of swinging across the junction!
      for (let i = 1; i < n - 1; i++) {
        if (corridorKeys[i] && (corridorKeys[i] !== corridorKeys[i - 1] || corridorKeys[i] !== corridorKeys[i + 1])) {
          rawOx[i] *= 0.35;
          rawOy[i] *= 0.35;
        }
      }

      // Smooth offset vectors along the curve (2-pass weighted average) for silky transitions
      let ox = rawOx;
      let oy = rawOy;
      for (let pass = 0; pass < 2; pass++) {
        const nextOx = new Float64Array(n);
        const nextOy = new Float64Array(n);
        for (let i = 0; i < n; i++) {
          const i0 = Math.max(0, i - 1);
          const i2 = Math.min(n - 1, i + 1);
          nextOx[i] = (ox[i0] + ox[i] * 2 + ox[i2]) / 4;
          nextOy[i] = (oy[i0] + oy[i] * 2 + oy[i2]) / 4;
        }
        ox = nextOx;
        oy = nextOy;
      }

      const coords = new Array(n);
      for (let i = 0; i < n; i++) {
        const shifted =
          Math.abs(ox[i]) < 0.1 && Math.abs(oy[i]) < 0.1
            ? pts[i]
            : L.point(pts[i].x + ox[i], pts[i].y + oy[i]);
        const ll = map.unproject(shifted, zoom);
        coords[i] = [ll.lng, ll.lat];
      }
      return coords;
    });

    return {
      ...feature,
      geometry:
        feature.geometry.type === 'LineString'
          ? { type: 'LineString', coordinates: offsetLines[0] }
          : { type: 'MultiLineString', coordinates: offsetLines },
    };
  });

  return { ...geoJson, features: outFeatures };
}
