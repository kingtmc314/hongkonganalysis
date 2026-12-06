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

    # Real HK Light Rail multi-platform overrides: (route_code, station_id) -> (lon, lat)
    # Ensures through routes vs terminating routes use their exact real-world platforms!
    PLATFORM_OVERRIDES = {
        # 青雲 (50): 610/615/615P stay strictly on straight west rail (way#90) toward Ming Kum junction (no bulge!)
        ("610", 50): (113.96743, 22.39457),
        ("615", 50): (113.96743, 22.39457),
        ("615P", 50): (113.96743, 22.39457),
        # 兆康 (100): 505/614P/615P meet seamlessly on Platform 3-6 curve (614P <-> 615P through-running!);
        # 610/614/615/751 use east through Platforms 1-2
        ("505", 100): (113.97801, 22.41204),
        ("614P", 100): (113.97801, 22.41204),
        ("615P", 100): (113.97801, 22.41204),
        ("610", 100): (113.97848, 22.41206),
        ("614", 100): (113.97848, 22.41206),
        ("615", 100): (113.97848, 22.41206),
        ("751", 100): (113.97848, 22.41206),
        # 天榮 (500): 706 & 751(dir2, 天水圍方向) use Platform 6 straight east rail;
        # 705 & 751(dir1, 天逸/天悅方向) use Platform 4 YOHO WEST podium track in exact parallel!
        ("705", 500): (114.00229, 22.45948),
        ("706", 500): (114.00278, 22.45962),
        # 天逸 (550): 751/761P use west terminus Platforms; 705/706 use east through Platforms
        ("751", 550): (113.99868, 22.46687),
        ("761P", 550): (113.99868, 22.46687),
        ("705", 550): (113.99935, 22.46696),
        ("706", 550): (113.99935, 22.46696),
        # 屯門碼頭 (1): real Platforms 1-6 (507=P1, 614P=P2, 615P=P3, 614=P4, 610=P5, 615=P6)
        ("507", 1): (113.96661, 22.37277),
        ("614P", 1): (113.96654, 22.37273),
        ("615P", 1): (113.96654, 22.37256),
        ("614", 1): (113.96654, 22.37256),
        ("610", 1): (113.96630, 22.37279),
        ("615", 1): (113.96630, 22.37279),
        # 田景 (140): 507 terminates on north loop; 505/615/615P pass straight through
        ("507", 140): (113.96666, 22.40803),
        # 元朗 (600): east terminus turning loop & Platforms 1-5
        ("610", 600): (114.03523, 22.44541),
        ("614", 600): (114.03523, 22.44541),
        ("615", 600): (114.03523, 22.44541),
        ("761P", 600): (114.03523, 22.44541),
        # 三聖 (920): east terminus turning loop & Platforms 1-3
        ("505", 920): (113.97736, 22.38249),
    }

    # Direction-specific platform overrides: (route_code, dir_key, station_id) -> (lon, lat)
    DIR_PLATFORM_OVERRIDES = {
        # 751 at 天榮 (500): dir1 (往天逸) uses Platform 4 podium (parallel with 705);
        # dir2 (往友愛/天水圍) uses Platform 6 straight east rail (parallel with 706)
        ("751", "1", 500): (114.00229, 22.45948),
        ("751", "2", 500): (114.00278, 22.45962),
    }

    # Exact intermediate OSM rail waypoints for one-way loops & real platform approaches:
    # (route_code, from_station_id, to_station_id) -> list of (lon, lat) waypoints
    HOP_WAYPOINTS = {
        # 610/615/615P (青雲 50 <-> 鳴琴 200): stay dead-straight on way#90 (no eastward curve bulge!)
        ("610", 50, 200): [(113.96743, 22.39483), (113.96738, 22.39552)],
        ("610", 200, 50): [(113.96738, 22.39552), (113.96743, 22.39483)],
        ("615", 50, 200): [(113.96743, 22.39483), (113.96738, 22.39552)],
        ("615", 200, 50): [(113.96738, 22.39552), (113.96743, 22.39483)],
        ("615P", 50, 200): [(113.96743, 22.39483), (113.96738, 22.39552)],
        ("615P", 200, 50): [(113.96738, 22.39552), (113.96743, 22.39483)],
        # 614P <-> 615P through-running curve at 兆康 (100) via way#30 (zero sticking-out stub!)
        ("614P", 340, 100): [(113.97825, 22.41165)],
        ("614P", 100, 340): [(113.97825, 22.41165)],
        ("615P", 110, 100): [(113.97781, 22.41216), (113.97794, 22.41210)],
        ("615P", 100, 110): [(113.97794, 22.41210), (113.97781, 22.41216)],
        # 天榮 (500) Platform 4 (YOHO WEST podium): 705 & 751 dir1 in exact parallel!
        ("705", 455, 500): [(114.00273, 22.45900), (114.00229, 22.45936)],
        ("705", 500, 510): [(114.00247, 22.46003), (114.00218, 22.46061), (114.00191, 22.46109)],
        ("751", 455, 500): [(114.00273, 22.45900), (114.00229, 22.45936)],
        ("751", 500, 490): [(114.00247, 22.46003), (114.00218, 22.46061), (114.00197, 22.46076)],
        # 天榮 (500) Platform 6 (straight east rail, 天水圍方向): 706 & 751 dir2 in exact parallel!
        ("706", 510, 500): [(114.00196, 22.46107), (114.00247, 22.46016)],
        ("706", 500, 455): [(114.00298, 22.45926)],
        ("751", 490, 500): [(114.00196, 22.46107), (114.00247, 22.46016)],
        ("751", 500, 455): [(114.00298, 22.45926)],
        # 751 southbound (市中心 280 -> 友愛 275): MUST enter via Yau Oi Rd north one-way loop (NOT backwards via On Ting!)
        ("751", 280, 275): [(113.97313, 22.38856), (113.97295, 22.38695)],
        # 751 northbound (友愛 275 -> 安定 270): exits eastbound into On Ting Platform 1
        ("751", 275, 270): [(113.97488, 22.38669)],
        # 505 southbound (兆康 100 -> 青松 120): departs Siu Hong Platform 4 southbound via direct south track
        ("505", 100, 120): [(113.97825, 22.41165), (113.97770, 22.40955), (113.97617, 22.40955)],
        # 610/615/615P into 屯門碼頭 (美樂 10 -> 屯門碼頭 1): enters via outer south terminus loop
        ("610", 10, 1): [(113.96556, 22.37257)],
        ("615", 10, 1): [(113.96556, 22.37257)],
        ("615P", 10, 1): [(113.96556, 22.37257)],
        # 507/614/614P out of 屯門碼頭 (屯門碼頭 1 -> 兆禧 240): loops west/south around terminus back to Siu Hei
        ("507", 1, 240): [(113.96584, 22.37301), (113.96556, 22.37257)],
        ("614", 1, 240): [(113.96584, 22.37301), (113.96556, 22.37257)],
        ("614P", 1, 240): [(113.96584, 22.37301), (113.96556, 22.37257)],
        # 元朗 (大棠路 590 -> 元朗 600): arrives via north arrival track into east turning loop
        ("610", 590, 600): [(114.03435, 22.44570), (114.03519, 22.44565)],
        ("614", 590, 600): [(114.03435, 22.44570), (114.03519, 22.44565)],
        ("615", 590, 600): [(114.03435, 22.44570), (114.03519, 22.44565)],
        ("761P", 590, 600): [(114.03435, 22.44570), (114.03519, 22.44565)],
        # 三聖 (兆麟 265 -> 三聖 920): arrives via north arrival track into east loop
        ("505", 265, 920): [(113.97732, 22.38300)],
        # 三聖 (三聖 920 -> 兆麟 265): departs via south Platforms 1-3
        ("505", 920, 265): [(113.97650, 22.38259)],
    }

    def get_station_node(code, sid, dir_key=None):
        if dir_key is not None:
            d_override = DIR_PLATFORM_OVERRIDES.get((code, dir_key, sid))
            if d_override:
                nid, _ = nearest_node(d_override[0], d_override[1])
                return nid
        override = PLATFORM_OVERRIDES.get((code, sid))
        if override:
            nid, _ = nearest_node(override[0], override[1])
            return nid
        return st_node[sid]

    def route_ids_to_coords(code, id_list, dir_key=None):
        clean = []
        for sid in id_list:
            if not clean or clean[-1] != sid:
                clean.append(sid)
        coords = []
        for a_id, b_id in zip(clean, clean[1:]):
            sa, sb = st_by_id.get(a_id), st_by_id.get(b_id)
            if not sa or not sb:
                continue
            wp_list = HOP_WAYPOINTS.get((code, a_id, b_id), [])
            hop_nodes = [get_station_node(code, a_id, dir_key)]
            for wlon, wlat in wp_list:
                wnid, _ = nearest_node(wlon, wlat)
                if wnid != hop_nodes[-1]:
                    hop_nodes.append(wnid)
            end_nid = get_station_node(code, b_id, dir_key)
            if end_nid != hop_nodes[-1]:
                hop_nodes.append(end_nid)

            for u_nid, v_nid in zip(hop_nodes, hop_nodes[1:]):
                u_lon, u_lat = node_coords[u_nid]
                v_lon, v_lat = node_coords[v_nid]
                direct_d = dist_m(u_lon, u_lat, v_lon, v_lat)
                path = shortest_path(u_nid, v_nid)
                if path:
                    path_len = sum(
                        dist_m(node_coords[u][0], node_coords[u][1], node_coords[v][0], node_coords[v][1])
                        for u, v in zip(path, path[1:])
                    )
                else:
                    path_len = 1e9
                if path and path_len <= max(direct_d * 2.8, direct_d + 600):
                    seg_pts = [[round(node_coords[n][0], 6), round(node_coords[n][1], 6)] for n in path]
                else:
                    seg_pts = [[round(u_lon, 6), round(u_lat, 6)], [round(v_lon, 6), round(v_lat, 6)]]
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
            c1, _ = route_ids_to_coords(code, comb_ids, dir_key="1")
            c2 = c1
            route_coords, clean_ids = c1, comb_ids
        else:
            c1, _ = route_ids_to_coords(code, d1_ids, dir_key="1")
            c2, _ = route_ids_to_coords(code, d2_ids, dir_key="2")
            dir1_set = set(d1_ids)
            has_asymmetry = any(sid not in dir1_set for sid in d2_ids) or any(
                sid not in set(d2_ids) for sid in d1_ids
            )
            if has_asymmetry:
                # Preserve exact direction-specific platforms (e.g. 751 Platform 4 vs Platform 6 at Tin Wing!)
                route_coords = c1 + (c2[1:] if c1 and c2 and c1[-1] == c2[0] else c2)
                clean_ids = d1_ids + d2_ids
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
