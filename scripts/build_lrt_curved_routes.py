#!/usr/bin/env python3
"""
Build exact curved per-route GeoJSON geometries for all 11 HK Light Rail routes
by routing every consecutive station pair in `routeSequences` along the exact curved
OSM Light Rail track graph already stored in `public/data/hk-light-rail.json`.
"""
import heapq
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LRT_PATH = ROOT / "public" / "data" / "hk-light-rail.json"

ALL_LIGHT_RAIL_LINES = [
    {"code": "505", "color": "#e60012", "zh": "505 三聖 ↔ 兆康", "en": "505 Sam Shing ↔ Siu Hong", "circular": False},
    {"code": "507", "color": "#00a650", "zh": "507 屯門碼頭 ↔ 田景", "en": "507 Tuen Mun Ferry Pier ↔ Tin King", "circular": False},
    {"code": "610", "color": "#6b1d18", "zh": "610 屯門碼頭 ↔ 元朗", "en": "610 Tuen Mun Ferry Pier ↔ Yuen Long", "circular": False},
    {"code": "614", "color": "#00b5e2", "zh": "614 屯門碼頭 ↔ 元朗", "en": "614 Tuen Mun Ferry Pier ↔ Yuen Long", "circular": False},
    {"code": "614P", "color": "#ec4899", "zh": "614P 屯門碼頭 ↔ 兆康", "en": "614P Tuen Mun Ferry Pier ↔ Siu Hong", "circular": False},
    {"code": "615", "color": "#eab308", "zh": "615 屯門碼頭 ↔ 元朗", "en": "615 Tuen Mun Ferry Pier ↔ Yuen Long", "circular": False},
    {"code": "615P", "color": "#004b87", "zh": "615P 屯門碼頭 ↔ 兆康", "en": "615P Tuen Mun Ferry Pier ↔ Siu Hong", "circular": False},
    {"code": "705", "color": "#65a30d", "zh": "705 天水圍循環線 (逆)", "en": "705 Tin Shui Wai Circular (CCW)", "circular": True},
    {"code": "706", "color": "#a855f7", "zh": "706 天水圍循環線 (順)", "en": "706 Tin Shui Wai Circular (CW)", "circular": True},
    {"code": "751", "color": "#f97316", "zh": "751 友愛 ↔ 天逸", "en": "751 Yau Oi ↔ Tin Yat", "circular": False},
    {"code": "761P", "color": "#6b21a8", "zh": "761P 天逸 ↔ 元朗", "en": "761P Tin Yat ↔ Yuen Long", "circular": False},
]


def dist_m(lon1, lat1, lon2, lat2):
    dx = (lon2 - lon1) * 111320 * math.cos(math.radians((lat1 + lat2) * 0.5))
    dy = (lat2 - lat1) * 110540
    return math.hypot(dx, dy)


def main():
    data = json.loads(LRT_PATH.read_text(encoding="utf-8"))
    tracks = data["tracks"]
    stations = data["stations"]
    seqs = data["routeSequences"]
    st_by_id = {s["id"]: s for s in stations}

    # 1. Build curved rail graph from all LineString/MultiLineString segments in `tracks`
    # Use strict 5.5m merge so parallel UP/DOWN rails NEVER merge & cause left-right zig-zagging!
    GRID = 0.00008  # ~8.5m
    node_coords = []
    grid_buckets = {}
    adj = []

    def get_node(lon, lat):
        gx, gy = int(lon / GRID), int(lat / GRID)
        best_id = None
        best_d = 5.5
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for nid in grid_buckets.get((gx + dx, gy + dy), ()):
                    nlon, nlat = node_coords[nid]
                    d = dist_m(lon, lat, nlon, nlat)
                    if d < best_d:
                        best_d = d
                        best_id = nid
        if best_id is not None:
            return best_id
        nid = len(node_coords)
        node_coords.append((round(lon, 6), round(lat, 6)))
        adj.append({})
        grid_buckets.setdefault((gx, gy), []).append(nid)
        return nid

    def add_edge(u, v, w):
        if u == v:
            return
        if v not in adj[u] or w < adj[u][v]:
            adj[u][v] = w
            adj[v][u] = w

    raw_lines = []
    for f in tracks.get("features", []):
        geom = f["geometry"]
        if geom["type"] == "LineString":
            raw_lines.append(geom["coordinates"])
        elif geom["type"] == "MultiLineString":
            raw_lines.extend(geom["coordinates"])

    # Densify every OSM rail segment every 10m so T-junctions & curves fuse cleanly without cutting corners
    for line in raw_lines:
        prev_id = None
        for idx in range(len(line)):
            lon2, lat2 = line[idx]
            if idx == 0:
                prev_id = get_node(lon2, lat2)
                continue
            lon1, lat1 = line[idx - 1]
            seg_d = dist_m(lon1, lat1, lon2, lat2)
            steps = max(1, int(math.ceil(seg_d / 10.0)))
            for s in range(1, steps + 1):
                u = s / steps
                mlon = lon1 + (lon2 - lon1) * u
                mlat = lat1 + (lat2 - lat1) * u
                nid = get_node(mlon, mlat)
                if prev_id is not None and prev_id != nid:
                    plon, plat = node_coords[prev_id]
                    w = dist_m(plon, plat, node_coords[nid][0], node_coords[nid][1])
                    add_edge(prev_id, nid, w)
                prev_id = nid

    # Stitch only real rail-switch/crossover gaps up to 18m with a strong 8x penalty so Dijkstra stays strictly on ONE rail!
    n_nodes = len(node_coords)
    for i in range(n_nodes):
        lon1, lat1 = node_coords[i]
        gx, gy = int(lon1 / GRID), int(lat1 / GRID)
        for dx in range(-2, 3):
            for dy in range(-2, 3):
                for j in grid_buckets.get((gx + dx, gy + dy), ()):
                    if j <= i or j in adj[i]:
                        continue
                    lon2, lat2 = node_coords[j]
                    d = dist_m(lon1, lat1, lon2, lat2)
                    if d <= 18.0:
                        add_edge(i, j, d * 8.0)

    print(f"Built precision 5.5m Light Rail graph: {n_nodes} nodes, {sum(len(a) for a in adj)//2} edges")

    def nearest_node(lon, lat):
        best_id = None
        best_d = 1e9
        for i, (nlon, nlat) in enumerate(node_coords):
            d = dist_m(lon, lat, nlon, nlat)
            if d < best_d:
                best_d = d
                best_id = i
        return best_id, best_d

    st_node = {}
    for s in stations:
        nid, d = nearest_node(s["lng"], s["lat"])
        st_node[s["id"]] = nid

    def shortest_path(u, v):
        if u == v:
            return [u]
        pq = [(0.0, u)]
        dist = {u: 0.0}
        prev = {}
        while pq:
            d, cur = heapq.heappop(pq)
            if cur == v:
                path = [v]
                while cur in prev:
                    cur = prev[cur]
                    path.append(cur)
                path.reverse()
                return path
            if d > dist.get(cur, 1e18):
                continue
            for nxt, w in adj[cur].items():
                nd = d + w
                if nd < dist.get(nxt, 1e18):
                    dist[nxt] = nd
                    prev[nxt] = cur
                    heapq.heappush(pq, (nd, nxt))
        return None

    def smooth_curve(coords, passes=3):
        """Gentle Laplacian curve smoothing (keeps endpoints exact) for Heavy-Rail-grade smooth curves."""
        if len(coords) < 4:
            return coords
        pts = [list(p) for p in coords]
        for _ in range(passes):
            nxt = [pts[0]]
            for i in range(1, len(pts) - 1):
                x = 0.25 * pts[i - 1][0] + 0.5 * pts[i][0] + 0.25 * pts[i + 1][0]
                y = 0.25 * pts[i - 1][1] + 0.5 * pts[i][1] + 0.25 * pts[i + 1][1]
                nxt.append([round(x, 6), round(y, 6)])
            nxt.append(pts[-1])
            pts = nxt
        return [[round(p[0], 5), round(p[1], 5)] for p in pts]

    def route_ids_to_coords(id_list):
        clean = []
        for sid in id_list:
            if not clean or clean[-1] != sid:
                clean.append(sid)
        coords = []
        for a_id, b_id in zip(clean, clean[1:]):
            sa, sb = st_by_id.get(a_id), st_by_id.get(b_id)
            if not sa or not sb:
                continue
            direct_d = dist_m(sa["lng"], sa["lat"], sb["lng"], sb["lat"])
            path = shortest_path(st_node[a_id], st_node[b_id])
            if path:
                path_len = sum(
                    dist_m(node_coords[u][0], node_coords[u][1], node_coords[v][0], node_coords[v][1])
                    for u, v in zip(path, path[1:])
                )
            else:
                path_len = 1e9
            if path and path_len <= max(direct_d * 2.4, direct_d + 600):
                seg_pts = [[round(node_coords[n][0], 6), round(node_coords[n][1], 6)] for n in path]
            else:
                seg_pts = [[round(sa["lng"], 6), round(sa["lat"], 6)], [round(sb["lng"], 6), round(sb["lat"], 6)]]
            for pt in seg_pts:
                if not coords or coords[-1] != pt:
                    coords.append(pt)
        return smooth_curve(coords, passes=3), clean

    # 2. Route all 11 Light Rail lines (both combined AND per-direction) along the exact curved rail graph
    features = []
    dir_tracks = {}
    for line in ALL_LIGHT_RAIL_LINES:
        code = line["code"]
        dir_obj = seqs.get(code, {})
        d1_ids = list(dir_obj.get("1", []))
        d2_ids = list(dir_obj.get("2", []))

        if line["circular"]:
            comb_ids = d1_ids + d2_ids
            c1, _ = route_ids_to_coords(comb_ids)
            c2 = c1
            route_coords, clean_ids = c1, comb_ids
        else:
            c1, _ = route_ids_to_coords(d1_ids)
            c2, _ = route_ids_to_coords(d2_ids)
            dir1_set = set(d1_ids)
            if any(sid not in dir1_set for sid in d2_ids):
                route_coords, clean_ids = route_ids_to_coords(d1_ids + d2_ids)
            else:
                route_coords, clean_ids = c1, d1_ids

        dir_tracks[code] = {"1": c1, "2": c2}
        features.append({
            "type": "Feature",
            "properties": {
                "code": code,
                "color": line["color"],
                "name_zh": f"輕鐵 {line['zh']}",
                "name_en": f"Light Rail {line['en']}",
            },
            "geometry": {
                "type": "LineString",
                "coordinates": route_coords,
            },
        })
        print(f"  {code:4s}: dir1={len(c1):3d} pts | dir2={len(c2):3d} pts | comb={len(route_coords):3d} pts")

    data["routeTracks"] = {"type": "FeatureCollection", "features": features}
    data["dirTracks"] = dir_tracks
    LRT_PATH.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Updated {LRT_PATH.name} ({LRT_PATH.stat().st_size / 1024:.1f} KB) with 11 curved routes + per-direction tracks!")


if __name__ == "__main__":
    main()
