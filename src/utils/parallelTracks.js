import L from 'leaflet';

/**
 * Computes pixel-space parallel offsets for overlapping railway lines (e.g. AEL+TCL, KTL+TWL, ISL+TKL)
 * so shared corridors render cleanly side-by-side at every zoom level instead of hiding one line under another.
 */
export function buildParallelMtrGeoJson(geoJson, map, gapPx = 4.4) {
  if (!geoJson?.features?.length || !map) return geoJson;
  const features = geoJson.features;
  if (features.length <= 1) return geoJson;

  const zoom = map.getZoom();
  const CELL = 10; // px grid cell for overlap detection

  // 1. Project every coordinate ring into pixel space and populate spatial hash grid
  const grid = new Map();
  const projectedFeatures = features.map((f) => {
    const code = f.properties?.code || '';
    const geom = f.geometry;
    if (!geom) return { feature: f, code, lines: [] };

    const rawLines =
      geom.type === 'LineString'
        ? [geom.coordinates]
        : geom.type === 'MultiLineString'
          ? geom.coordinates
          : [];

    const projLines = rawLines.map((coords) =>
      coords.map(([lng, lat]) => {
        const pt = map.project(L.latLng(lat, lng), zoom);
        const gx = Math.floor(pt.x / CELL);
        const gy = Math.floor(pt.y / CELL);
        // Mark 3x3 neighborhood so near-parallel corridors within ~10-15px are detected cleanly
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            const key = `${gx + dx},${gy + dy}`;
            let set = grid.get(key);
            if (!set) {
              set = new Set();
              grid.set(key, set);
            }
            set.add(code);
          }
        }
        return pt;
      })
    );

    return { feature: f, code, lines: projLines };
  });

  // 2. Offset each vertex perpendicular to its local tangent when co-located with >= 1 other line
  const outFeatures = projectedFeatures.map(({ feature, code, lines }) => {
    if (!lines.length) return feature;

    const offsetLines = lines.map((pts) => {
      const n = pts.length;
      if (n < 2) return pts.map((p) => { const ll = map.unproject(p, zoom); return [ll.lng, ll.lat]; });

      // Raw slot offset per vertex
      const rawOffsets = new Array(n).fill(0);
      for (let i = 0; i < n; i++) {
        const gx = Math.floor(pts[i].x / CELL);
        const gy = Math.floor(pts[i].y / CELL);
        const set = grid.get(`${gx},${gy}`);
        if (set && set.size > 1) {
          const sorted = Array.from(set).sort();
          const idx = sorted.indexOf(code);
          if (idx >= 0) {
            rawOffsets[i] = (idx - (sorted.length - 1) / 2) * gapPx;
          }
        }
      }

      // Smooth transitions into/out of shared corridors (2-pass 3-point moving average)
      let smooth = rawOffsets;
      for (let pass = 0; pass < 2; pass++) {
        const next = new Array(n);
        for (let i = 0; i < n; i++) {
          const prevV = smooth[Math.max(0, i - 1)];
          const currV = smooth[i];
          const nextV = smooth[Math.min(n - 1, i + 1)];
          next[i] = (prevV + currV * 2 + nextV) / 4;
        }
        smooth = next;
      }

      // Determine canonical polyline orientation once so curves NEVER flip normals mid-turn
      const firstPt = pts[0];
      const lastPt = pts[n - 1];
      const overallDx = lastPt.x - firstPt.x;
      const overallDy = lastPt.y - firstPt.y;
      const dirSign =
        overallDx < -1 || (Math.abs(overallDx) <= 1 && overallDy < 0) ? -1 : 1;

      // Apply continuous perpendicular normal offset along the exact curve
      const coords = new Array(n);
      for (let i = 0; i < n; i++) {
        const off = smooth[i] * dirSign;
        if (Math.abs(off) < 0.15) {
          const ll = map.unproject(pts[i], zoom);
          coords[i] = [ll.lng, ll.lat];
          continue;
        }
        const pPrev = pts[Math.max(0, i - 1)];
        const pNext = pts[Math.min(n - 1, i + 1)];
        const tx = pNext.x - pPrev.x;
        const ty = pNext.y - pPrev.y;
        const len = Math.hypot(tx, ty);
        if (len < 1e-4) {
          const ll = map.unproject(pts[i], zoom);
          coords[i] = [ll.lng, ll.lat];
          continue;
        }
        // Continuous perpendicular unit normal (preserves exact curve smoothly)
        const nx = -ty / len;
        const ny = tx / len;
        const shifted = L.point(pts[i].x + nx * off, pts[i].y + ny * off);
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
