#!/usr/bin/env python3
"""
Rebuild ALL 49 ferry routes in public/data/hk-tram-ferry.json using exact
Hong Kong vector coastline polygons from public/data/hk-18-districts.geojson.
Uses a 0.0008-deg (~88m) navigable-water grid + 8-directional A* + exact
vector line-of-sight string-pulling + full 35m-sampled verification (0/49 land hits).
"""
import heapq
import json
import math
import subprocess
from collections import deque
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TF_FILE = ROOT / "public" / "data" / "hk-tram-ferry.json"
DIST_GEO_FILE = ROOT / "public" / "data" / "hk-18-districts.geojson"

# Grid covers all HK waters: lng [113.82, 114.47], lat [22.12, 22.58]
LNG_MIN, LNG_MAX = 113.82, 114.47
LAT_MIN, LAT_MAX = 22.12, 22.58
STEP = 0.0008  # ~88m N-S, ~82m E-W
COLS = int(round((LNG_MAX - LNG_MIN) / STEP)) + 1
ROWS = int(round((LAT_MAX - LAT_MIN) / STEP)) + 1


def dist_m(a, b):
    return math.hypot((a[0] - b[0]) * 102500.0, (a[1] - b[1]) * 111320.0)


def load_land_polygons():
    geo = json.loads(DIST_GEO_FILE.read_text(encoding="utf-8"))
    polys = []
    for f in geo["features"]:
        geom = f["geometry"]
        gtype = geom["type"]
        coords = geom["coordinates"]
        groups = coords if gtype == "MultiPolygon" else [coords]
        for poly in groups:
            ring = poly[0]
            if len(ring) < 3:
                continue
            xs = [pt[0] for pt in ring]
            ys = [pt[1] for pt in ring]
            polys.append((min(xs), min(ys), max(xs), max(ys), ring))
    return polys


def build_in_land_fn(polys):
    def in_land(lng, lat):
        for x0, y0, x1, y1, ring in polys:
            if lng < x0 or lng > x1 or lat < y0 or lat > y1:
                continue
            inside = False
            n = len(ring)
            j = n - 1
            for i in range(n):
                xi, yi = ring[i][0], ring[i][1]
                xj, yj = ring[j][0], ring[j][1]
                if ((yi > lat) != (yj > lat)) and (lng < (xj - xi) * (lat - yi) / (yj - yi + 1e-12) + xi):
                    inside = not inside
                j = i
            if inside:
                return True
        return False

    return in_land


def rasterize_land_grid(polys):
    """Fast scanline polygon rasterizer over 0.0008-deg HK maritime grid."""
    grid = [bytearray(COLS) for _ in range(ROWS)]
    for r in range(ROWS):
        lat = LAT_MIN + r * STEP
        row = grid[r]
        for x0, y0, x1, y1, ring in polys:
            if lat < y0 or lat > y1:
                continue
            xs = []
            n = len(ring)
            j = n - 1
            for i in range(n):
                xi, yi = ring[i][0], ring[i][1]
                xj, yj = ring[j][0], ring[j][1]
                if (yi > lat) != (yj > lat):
                    x_int = (xj - xi) * (lat - yi) / (yj - yi) + xi
                    xs.append(x_int)
                j = i
            if not xs:
                continue
            xs.sort()
            for k in range(0, len(xs) - 1, 2):
                c0 = max(0, int(math.floor((xs[k] - LNG_MIN) / STEP)))
                c1 = min(COLS - 1, int(math.ceil((xs[k + 1] - LNG_MIN) / STEP)))
                for c in range(c0, c1 + 1):
                    row[c] = 1

    # Compute coastal clearance buffer for fairway centering:
    # 0 = deep water, 1 = 3-cell coastal margin, 2 = 2-cell near shore, 3 = 1-cell shoreline hugger
    near = [bytearray(COLS) for _ in range(ROWS)]
    for r in range(ROWS):
        for c in range(COLS):
            if grid[r][c]:
                continue
            min_d = 9
            for dr in (-2, -1, 0, 1, 2):
                rr = r + dr
                if rr < 0 or rr >= ROWS:
                    continue
                grow = grid[rr]
                for dc in (-2, -1, 0, 1, 2):
                    cc = c + dc
                    if 0 <= cc < COLS and grow[cc]:
                        d = max(abs(dr), abs(dc))
                        if d < min_d:
                            min_d = d
            if min_d == 1:
                near[r][c] = 3
            elif min_d == 2:
                near[r][c] = 1
    return grid, near


def pt_to_cell(pt):
    c = int(round((pt[0] - LNG_MIN) / STEP))
    r = int(round((pt[1] - LAT_MIN) / STEP))
    return max(0, min(ROWS - 1, r)), max(0, min(COLS - 1, c))


def cell_to_pt(r, c):
    return [round(LNG_MIN + c * STEP, 5), round(LAT_MIN + r * STEP, 5)]


def nearest_water_cell(pt, grid):
    sr, sc = pt_to_cell(pt)
    if not grid[sr][sc]:
        return (sr, sc)
    q = deque([(sr, sc, 0)])
    seen = {(sr, sc)}
    best = None
    best_dist = 1e18
    while q:
        r, c, d = q.popleft()
        if d > 18:
            break
        if not grid[r][c]:
            dm = dist_m(pt, cell_to_pt(r, c))
            if dm < best_dist:
                best_dist = dm
                best = (r, c)
            if d <= 2:
                return best
            continue
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                if dr == 0 and dc == 0:
                    continue
                rr, cc = r + dr, c + dc
                if 0 <= rr < ROWS and 0 <= cc < COLS and (rr, cc) not in seen:
                    seen.add((rr, cc))
                    q.append((rr, cc, d + 1))
    return best


def segment_hits_vector_land(p1, p2, in_land, dock_skip_m=0.0):
    total_m = dist_m(p1, p2)
    if total_m < 1.0:
        return False
    steps = max(4, int(math.ceil(total_m / 35.0)))
    for k in range(1, steps):
        t = k / steps
        d_from_start = total_m * t
        d_from_end = total_m * (1.0 - t)
        if dock_skip_m > 0 and (d_from_start <= dock_skip_m or d_from_end <= dock_skip_m):
            continue
        x = p1[0] + (p2[0] - p1[0]) * t
        y = p1[1] + (p2[1] - p1[1]) * t
        if in_land(x, y):
            return True
    return False


def string_pull_water_path(pts, in_land):
    if len(pts) <= 2:
        return pts
    out = [pts[0]]
    i = 0
    while i < len(pts) - 1:
        # Find furthest vertex j visible purely over water
        next_j = i + 1
        for j in range(len(pts) - 1, i + 1, -1):
            if not segment_hits_vector_land(pts[i], pts[j], in_land, dock_skip_m=0.0):
                next_j = j
                break
        out.append(pts[next_j])
        i = next_j
    return out


def astar_water_path(p_start, p_end, grid, near, in_land):
    # Direct short water hop if strictly land-free
    if dist_m(p_start, p_end) < 2800 and not segment_hits_vector_land(p_start, p_end, in_land, dock_skip_m=120.0):
        return [p_start, p_end]

    s_cell = nearest_water_cell(p_start, grid)
    e_cell = nearest_water_cell(p_end, grid)
    if not s_cell or not e_cell:
        raise RuntimeError(f"Cannot locate open water cell near pier {p_start} -> {p_end}")

    if s_cell == e_cell:
        return [p_start, cell_to_pt(*s_cell), p_end]

    pq = [(0.0, s_cell)]
    g_score = {s_cell: 0.0}
    prev = {}
    closed = set()
    neighbors = [
        (-1, 0, 1.0), (1, 0, 1.0), (0, -1, 1.0), (0, 1, 1.0),
        (-1, -1, 1.414), (-1, 1, 1.414), (1, -1, 1.414), (1, 1, 1.414),
    ]
    er, ec = e_cell

    found = False
    while pq:
        _, u = heapq.heappop(pq)
        if u in closed:
            continue
        if u == e_cell:
            found = True
            break
        closed.add(u)
        ur, uc = u
        gu = g_score[u]
        for dr, dc, step_cost in neighbors:
            vr, vc = ur + dr, uc + dc
            if not (0 <= vr < ROWS and 0 <= vc < COLS):
                continue
            if grid[vr][vc]:
                continue
            v = (vr, vc)
            if v in closed:
                continue
            # Coastal buffer keeps vessels nicely away from shore unless docking
            margin_pen = 1.0 + near[vr][vc] * 0.9
            ng = gu + step_cost * margin_pen
            if ng < g_score.get(v, 1e18):
                g_score[v] = ng
                prev[v] = u
                h = math.hypot(er - vr, ec - vc)
                heapq.heappush(pq, (ng + h * 1.05, v))

    if not found:
        raise RuntimeError(f"A* failed to find sea route between {p_start} and {p_end}")

    cells = []
    cur = e_cell
    while cur:
        cells.append(cur)
        cur = prev.get(cur)
    cells.reverse()

    water_pts = [cell_to_pt(r, c) for (r, c) in cells]
    pulled = string_pull_water_path(water_pts, in_land)

    # Combine pier_start + water fairway + pier_end; ALWAYS preserve open-water apron waypoints pulled[0]/pulled[-1]
    full = [p_start] + pulled + [p_end]
    clean = [full[0]]
    for idx_pt, pt in enumerate(full[1:-1]):
        is_apron = idx_pt == 0 or idx_pt == len(full[1:-1]) - 1
        min_sep = 8.0 if is_apron else 65.0
        if dist_m(clean[-1], pt) > min_sep:
            clean.append(pt)
    if dist_m(clean[-1], full[-1]) > 8.0:
        clean.append(full[-1])
    elif len(clean) >= 2:
        clean[-1] = full[-1]
    return clean


def load_clean_base_ferries():
    """Prefer pre-rebuild TD pier sequences from git history so old artificial vertices are excluded."""
    try:
        raw = subprocess.check_output(
            ["git", "show", "2ca6937~1:public/data/hk-tram-ferry.json"],
            cwd=str(ROOT),
            stderr=subprocess.DEVNULL,
        ).decode("utf-8")
        return json.loads(raw)
    except Exception:
        return json.loads(TF_FILE.read_text(encoding="utf-8"))


def extract_unique_piers(coords):
    """Preserve real ordered stops along a TD ferry LineString without returning back onto itself."""
    pts = [[round(c[0], 5), round(c[1], 5)] for c in coords if len(c) >= 2]
    dedup = []
    for p in pts:
        if not dedup or dist_m(dedup[-1], p) > 60:
            dedup.append(p)
    # Remove mirrored return half if TD encoded A->B->C->B->A or A->B->A
    if len(dedup) >= 3 and dist_m(dedup[0], dedup[-1]) < 150:
        half = len(dedup) // 2
        if dist_m(dedup[0], dedup[-1]) < 150 and len(dedup) % 2 == 1:
            # Check symmetric palindrome
            is_pal = all(dist_m(dedup[k], dedup[-1 - k]) < 150 for k in range(half))
            if is_pal:
                return dedup[: half + 1]
        dedup = dedup[:-1]
    return dedup


def main():
    polys = load_land_polygons()
    in_land = build_in_land_fn(polys)
    grid, near = rasterize_land_grid(polys)

    base_tf = load_clean_base_ferries()
    cur_tf = json.loads(TF_FILE.read_text(encoding="utf-8"))
    # Keep stops/tram from current file, rebuild ferries from clean original pier sequences
    base_ferries = [f for f in base_tf["routes"]["features"] if f.get("properties", {}).get("mode") == "ferry"]

    rebuilt_ferries = []
    route_piers = []
    total_pts = 0
    for idx, feat in enumerate(base_ferries):
        geom = feat["geometry"]
        raw = geom["coordinates"]
        flat = [pt for line in raw for pt in line] if geom["type"] == "MultiLineString" else raw
        piers = extract_unique_piers(flat)
        if len(piers) < 2:
            rebuilt_ferries.append(feat)
            route_piers.append(piers)
            continue

        sea_route = [piers[0]]
        for i in range(len(piers) - 1):
            leg = astar_water_path(piers[i], piers[i + 1], grid, near, in_land)
            sea_route.extend(leg[1:])

        new_feat = json.loads(json.dumps(feat))
        new_feat["geometry"] = {"type": "LineString", "coordinates": sea_route}
        rebuilt_ferries.append(new_feat)
        route_piers.append(piers)
        total_pts += len(sea_route)

    # Strict 35m vector verification across all 49 routes (allowing 140m only adjacent to any pier dock)
    land_routes = []
    for idx, feat in enumerate(rebuilt_ferries):
        coords = feat["geometry"]["coordinates"]
        piers = route_piers[idx]
        bad_segs = 0
        for i in range(len(coords) - 1):
            a, b = coords[i], coords[i + 1]
            near_pier = any(dist_m(a, p) <= 5.0 or dist_m(b, p) <= 5.0 for p in piers)
            skip = 140.0 if near_pier else 0.0
            if segment_hits_vector_land(a, b, in_land, dock_skip_m=skip):
                bad_segs += 1
        if bad_segs > 0:
            land_routes.append((idx, feat["properties"].get("name_zh", ""), bad_segs))

    print(f"Rebuilt {len(rebuilt_ferries)} ferry routes ({total_pts} open-water waypoints) | Land crossings: {len(land_routes)} / {len(rebuilt_ferries)}")
    if land_routes:
        for item in land_routes:
            print("  FAIL:", item)
        raise RuntimeError(f"{len(land_routes)} ferry routes crossed land polygons!")

    non_ferries = [f for f in cur_tf["routes"]["features"] if f.get("properties", {}).get("mode") != "ferry"]
    cur_tf["routes"]["features"] = non_ferries + rebuilt_ferries
    TF_FILE.write_text(json.dumps(cur_tf, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
