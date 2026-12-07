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
        best_d = 2.5 if (114.0053 <= lon <= 114.0068 and 22.4489 <= lat <= 22.4502) else 5.5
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
        # 市中心 (280): outer P1 (west, 113.97494) = all NB; outer P4 (east, 113.97507) = all SB; P2/P3 reserved
        # 天水圍 (430): 100% HK Rail Wiki layout!
        # P1 (NW rail way#4, Exit E1) = 705 (往天慈); P2 (mid rail way#71, Exit E2) = 751 dir1 (往天逸);
        # P3 (SE rail way#2, Exit E3) = 706 (往天耀) + 751 dir2 (往友愛)
        ("705", 430): (114.00617, 22.44974),
        ("706", 430): (114.00634, 22.44968),
        # 天榮 (500): 706 & 751(dir2, 天水圍方向) use Platform 6 straight east rail;
        # 705 & 751(dir1, 天逸/天悅方向) use Platform 4 YOHO WEST podium track in exact parallel!
        ("705", 500): (114.00229, 22.45948),
        ("706", 500): (114.00278, 22.45962),
        # 天逸 (550): 100% official layout!
        # West (天瑞路): P5 (westmost way#55) = 706 northbound + 751/761P drop-off; P4 (way#73) = 705 southbound
        # East (天逸邨): P1 (eastmost way#53) = 751 departure; P2 (way#74) = 761P departure; P3 = Reserved
        ("706", 550): (113.99872, 22.46685),
        ("705", 550): (113.99868, 22.46687),
        ("751", 550): (113.99931, 22.46674),
        ("761P", 550): (113.99916, 22.46666),
        # 屯門碼頭 (1): 100% official layout (west-to-east: P1=Reserved, P2=507, P3=615/615P, P4=610, P5=614/614P, P6=Reserved, P7=East Drop-off Loop!)
        ("507", 1): (113.96630, 22.37260),
        ("615", 1): (113.96642, 22.37258),
        ("615P", 1): (113.96642, 22.37258),
        ("610", 1): (113.96654, 22.37256),
        ("614", 1): (113.96666, 22.37252),
        ("614P", 1): (113.96666, 22.37252),
        # 田景 (140): 507 terminates at north P3 -> loops around Tin King loop -> P2 (2nd boarding); 505/615/615P pass through P1/P2
        ("507", 140): (113.96666, 22.40803),
        # 元朗 (600): 100% official layout (south-to-north: P1=Reserved, P2=614, P3=610, P4=615, P5=761P northmost!)
        ("614", 600): (114.03488, 22.44549),
        ("610", 600): (114.03485, 22.44555),
        ("615", 600): (114.03480, 22.44562),
        ("761P", 600): (114.03480, 22.44570),
        # 三聖 (920): P3 (north) drop-off -> east turning loop -> P1 (south) boarding; P2 reserved
        ("505", 920): (113.97736, 22.38249),
    }

    # Direction-specific platform overrides: (route_code, dir_key, station_id) -> (lon, lat)
    DIR_PLATFORM_OVERRIDES = {
        # 市中心 (280): outer P1 (westmost way#33, 113.97486, NB) vs outer P4 (eastmost way#5, 113.97507, SB) for all 5 routes; P2/P3 unused
        ("505", "1", 280): (113.97486, 22.39138),
        ("505", "2", 280): (113.97507, 22.39138),
        ("507", "1", 280): (113.97486, 22.39138),
        ("507", "2", 280): (113.97507, 22.39138),
        ("614", "1", 280): (113.97486, 22.39138),
        ("614", "2", 280): (113.97507, 22.39138),
        ("614P", "1", 280): (113.97486, 22.39138),
        ("614P", "2", 280): (113.97507, 22.39138),
        ("751", "1", 280): (113.97486, 22.39138),
        ("751", "2", 280): (113.97507, 22.39138),
        # 天水圍 (430): dir1 (往天逸) uses middle P2 (way#71, Exit E2); dir2 (往友愛) uses SE P3 (way#2, Exit E3, shared w/ 706!)
        ("751", "1", 430): (114.00642, 22.44981),
        ("751", "2", 430): (114.00634, 22.44968),
        # 751 at 天榮 (500): dir1 (往天逸) uses Platform 4 podium (parallel with 705);
        # dir2 (往友愛/天水圍) uses Platform 6 straight east rail (parallel with 706)
        ("751", "1", 500): (114.00229, 22.45948),
        ("751", "2", 500): (114.00278, 22.45962),
        # 751 at 天逸 (550): dir1 arrives via west P5 + CW north loop -> east P1; dir2 departs from east P1
        ("751", "1", 550): (113.99931, 22.46674),
        ("751", "2", 550): (113.99931, 22.46674),
        # 大興(北) (212): P1 = 507(往田景) & 610(往屯門碼頭); P2 = 507(往屯門碼頭) & 610(往元朗); P3迴圈 = 專用月台(不經!)
        ("507", "1", 212): (113.96985, 22.40461),
        ("610", "2", 212): (113.96985, 22.40461),
        ("507", "2", 212): (113.96997, 22.40457),
        ("610", "1", 212): (113.96997, 22.40457),
    }

    # Exact intermediate OSM rail waypoints for one-way loops & real platform approaches:
    # (route_code, from_station_id, to_station_id) -> list of (lon, lat) waypoints
    HOP_WAYPOINTS = {
        # 天水圍 (430) 100% HK Rail Wiki:
        # P1 (NW way#4, E1) = 705 (天耀 -> 天水圍 -> 天慈);
        # P2 (mid way#71, E2) = 751 dir1 (坑尾村 -> 天水圍 -> 天慈);
        # P3 (SE way#2, E3) = 706 (天慈 -> 天水圍 -> 天耀) & 751 dir2 (天慈 -> 天水圍 -> 坑尾村)
        ("705", 445, 430): [(114.00489, 22.44845), (114.00508, 22.44876), (114.00544, 22.44902)],
        ("705", 430, 435): [(114.00672, 22.45012)],
        ("751", 425, 430): [(114.00447, 22.44804), (114.00489, 22.44845), (114.00508, 22.44876), (114.00529, 22.44893), (114.00564, 22.44905)],
        ("751", 430, 435): [(114.00672, 22.45012)],
        ("706", 435, 430): [(114.00700, 22.45034)],
        ("706", 430, 445): [(114.00568, 22.44902), (114.00539, 22.44847), (114.00521, 22.44840), (114.00491, 22.44832), (114.00454, 22.44800)],
        ("751", 435, 430): [(114.00700, 22.45034)],
        ("751", 430, 425): [(114.00568, 22.44902), (114.00539, 22.44847), (114.00521, 22.44840), (114.00491, 22.44832)],
        # 田景 (140): 507 enters P3 north loop (way#13) -> loops around Tin King small loop -> exits via P2 southbound
        ("507", 150, 140): [(113.96598, 22.40779)],
        ("507", 140, 150): [(113.96691, 22.40799), (113.96698, 22.40776), (113.96681, 22.40760)],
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
        # 天逸 (550) 100% official layout:
        # 706 goes straight north along westmost P5 (天瑞路); 705 goes straight south along P4 (天瑞路)
        ("706", 480, 550): [(113.99838, 22.46625)],
        ("706", 550, 540): [(113.99936, 22.46784)],
        ("705", 540, 550): [(113.99910, 22.46751)],
        ("705", 550, 480): [(113.99848, 22.46652)],
        # 751 & 761P arrive from 天富 (480) via westmost P5 (天瑞路) -> CW north turning loop -> east P1(751) / P2(761P) -> south to 天富!
        ("751", 480, 550): [(113.99838, 22.46625), (113.99872, 22.46685), (113.99910, 22.46751), (113.99940, 22.46761), (113.99956, 22.46730), (113.99949, 22.46703)],
        ("751", 550, 480): [(113.99913, 22.46645), (113.99907, 22.46637), (113.99891, 22.46626), (113.99838, 22.46617)],
        ("761P", 480, 550): [(113.99838, 22.46625), (113.99872, 22.46685), (113.99910, 22.46751), (113.99940, 22.46761), (113.99950, 22.46717), (113.99935, 22.46696)],
        ("761P", 550, 480): [(113.99897, 22.46635), (113.99891, 22.46626), (113.99838, 22.46617)],
        # 751 southbound (市中心 280 -> 友愛 275): MUST enter via Yau Oi Rd north one-way loop (NOT backwards via On Ting!)
        ("751", 280, 275): [(113.97313, 22.38856), (113.97295, 22.38695)],
        # 751 northbound (友愛 275 -> 安定 270): exits eastbound into On Ting Platform 1
        ("751", 275, 270): [(113.97488, 22.38669)],
        # 505 southbound (兆康 100 -> 青松 120): departs Siu Hong Platform 4 southbound via direct south track
        ("505", 100, 120): [(113.97825, 22.41165), (113.97770, 22.40955), (113.97617, 22.40955)],
        # 屯門碼頭 (1): 615/615P (P3) & 610 (P4) depart their exact OSM platforms smoothly NW to 美樂 (10)
        ("615", 1, 10): [(113.96630, 22.37279), (113.96601, 22.37296), (113.96588, 22.37300)],
        ("615P", 1, 10): [(113.96630, 22.37279), (113.96601, 22.37296), (113.96588, 22.37300)],
        ("610", 1, 10): [(113.96638, 22.37281), (113.96625, 22.37288), (113.96588, 22.37300)],
        # 屯門碼頭 (1): 610/615/615P arrive from 美樂 (10) via Platform 7 east drop-off loop -> CW east bend -> P4/P3
        ("610", 10, 1): [(113.96668, 22.37282), (113.96735, 22.37259), (113.96750, 22.37239), (113.96736, 22.37217), (113.96678, 22.37225), (113.96666, 22.37233)],
        ("615", 10, 1): [(113.96668, 22.37282), (113.96735, 22.37259), (113.96750, 22.37239), (113.96736, 22.37217), (113.96660, 22.37231), (113.96654, 22.37236)],
        ("615P", 10, 1): [(113.96668, 22.37282), (113.96735, 22.37259), (113.96750, 22.37239), (113.96736, 22.37217), (113.96660, 22.37231), (113.96654, 22.37236)],
        # 屯門碼頭 (1): 507 (P2) & 614/614P (P5) depart NW -> west/south seafront CCW loop -> 兆禧 (240)
        ("507", 1, 240): [(113.96619, 22.37281), (113.96607, 22.37293), (113.96552, 22.37263), (113.96791, 22.37207)],
        ("614", 1, 240): [(113.96654, 22.37273), (113.96638, 22.37285), (113.96552, 22.37263), (113.96791, 22.37207)],
        ("614P", 1, 240): [(113.96654, 22.37273), (113.96638, 22.37285), (113.96552, 22.37263), (113.96791, 22.37207)],
        # 屯門碼頭 (1): 507 (P2) & 614/614P (P5) arrive from 兆禧 (240) via east entrance -> P2/P5
        ("507", 240, 1): [(113.96815, 22.37234), (113.96773, 22.37198), (113.96654, 22.37232), (113.96642, 22.37240)],
        ("614", 240, 1): [(113.96815, 22.37234), (113.96773, 22.37198), (113.96691, 22.37222), (113.96679, 22.37230)],
        ("614P", 240, 1): [(113.96815, 22.37234), (113.96773, 22.37198), (113.96691, 22.37222), (113.96679, 22.37230)],
        # 元朗 (600): arrive from 大棠路 (590) via south arrival track -> CCW east teardrop loop -> smooth entry into P2(614)/P3(610)/P4(615)/P5(761P)!
        ("614", 590, 600): [(114.03424, 22.44564), (114.03458, 22.44542), (114.03523, 22.44541), (114.03549, 22.44500), (114.03572, 22.44488), (114.03602, 22.44522), (114.03581, 22.44548), (114.03535, 22.44548)],
        ("610", 590, 600): [(114.03424, 22.44564), (114.03458, 22.44542), (114.03523, 22.44541), (114.03549, 22.44500), (114.03572, 22.44488), (114.03602, 22.44522), (114.03581, 22.44548), (114.03535, 22.44548), (114.03519, 22.44555)],
        ("615", 590, 600): [(114.03424, 22.44564), (114.03458, 22.44542), (114.03523, 22.44541), (114.03549, 22.44500), (114.03572, 22.44488), (114.03602, 22.44522), (114.03581, 22.44548), (114.03526, 22.44560), (114.03519, 22.44562)],
        ("761P", 590, 600): [(114.03424, 22.44564), (114.03458, 22.44542), (114.03523, 22.44541), (114.03549, 22.44500), (114.03572, 22.44488), (114.03602, 22.44522), (114.03581, 22.44548), (114.03526, 22.44560), (114.03506, 22.44569)],
        # 元朗 (600): depart P2(614)/P3(610)/P4(615)/P5(761P) smoothly westbound back to 大棠路 (590)
        ("614", 600, 590): [(114.03458, 22.44549), (114.03433, 22.44565), (114.03393, 22.44569), (114.03358, 22.44575)],
        ("610", 600, 590): [(114.03453, 22.44556), (114.03433, 22.44565), (114.03393, 22.44569), (114.03358, 22.44575)],
        ("615", 600, 590): [(114.03444, 22.44563), (114.03424, 22.44564), (114.03393, 22.44569), (114.03358, 22.44575)],
        ("761P", 600, 590): [(114.03444, 22.44570), (114.03424, 22.44564), (114.03393, 22.44569), (114.03358, 22.44575)],
        # 大興(北) (212): 507 & 610 stay strictly on P1/P2 mainline rails and NEVER enter P3 special-use loop!
        ("507", 220, 212): [(113.97061, 22.40375)],
        ("507", 212, 160): [(113.96963, 22.40484), (113.96924, 22.40487)],
        ("507", 160, 212): [(113.96929, 22.40493), (113.96968, 22.40487)],
        ("507", 212, 220): [(113.97029, 22.40421), (113.97128, 22.40308)],
        ("610", 220, 212): [(113.97061, 22.40375)],
        ("610", 212, 170): [(113.96963, 22.40484), (113.96924, 22.40487)],
        ("610", 170, 212): [(113.96929, 22.40493), (113.96968, 22.40487)],
        ("610", 212, 220): [(113.97029, 22.40421), (113.97128, 22.40308)],
        # 三聖 (兆麟 265 -> 三聖 920): arrives via north P3 drop-off track into east loop
        ("505", 265, 920): [(113.97732, 22.38300)],
        # 三聖 (三聖 920 -> 兆麟 265): departs via south P1 boarding track
        ("505", 920, 265): [(113.97650, 22.38259)],
    }

    # Complete terminus turning-loop closures for combined routeTracks (eliminates all dead-end stubs!)
    # START_LOOPS: prepended before c1[0] (from mainline junction -> arrival loop -> departure platform)
    START_LOOPS = {
        # 屯門碼頭 official layout:
        # 507 (P2) & 614 (P5): east entrance from 兆禧 -> P2 / P5
        "507": [(113.96814, 22.37234), (113.96773, 22.37198), (113.96654, 22.37232), (113.96642, 22.37240), (113.96630, 22.37260)],
        "614": [(113.96814, 22.37234), (113.96773, 22.37198), (113.96691, 22.37222), (113.96679, 22.37230), (113.96666, 22.37252)],
        # 614P (P5) through-running from 615P (west): west via Platform 7 east drop-off loop -> CW bend -> P5 -> departs CCW to 兆禧!
        "614P": [(113.96586, 22.37303), (113.96602, 22.37298), (113.96668, 22.37282), (113.96735, 22.37259), (113.96750, 22.37239), (113.96736, 22.37217), (113.96691, 22.37222), (113.96679, 22.37230), (113.96666, 22.37252)],
        # 615P (P3) through-running from 614P (east): east entrance from 兆禧 -> P3 -> departs NW to 美樂!
        "615P": [(113.96814, 22.37234), (113.96773, 22.37198), (113.96660, 22.37231), (113.96654, 22.37236), (113.96642, 22.37258)],
        # 610 (P4) & 615 (P3): west from 美樂 -> Platform 7 east drop-off loop -> CW east bend -> P4 / P3 -> departs NW to 美樂!
        "610": [(113.96586, 22.37303), (113.96602, 22.37298), (113.96668, 22.37282), (113.96735, 22.37259), (113.96750, 22.37239), (113.96736, 22.37217), (113.96678, 22.37225), (113.96666, 22.37233), (113.96654, 22.37256)],
        "615": [(113.96586, 22.37303), (113.96602, 22.37298), (113.96668, 22.37282), (113.96735, 22.37259), (113.96750, 22.37239), (113.96736, 22.37217), (113.96660, 22.37231), (113.96654, 22.37236), (113.96642, 22.37258)],
        # 天逸 (761P): arrives northbound along westmost P5 (天瑞路) -> CW north turning loop -> east P2 (departure!)
        "761P": [(113.99838, 22.46625), (113.99872, 22.46685), (113.99910, 22.46751), (113.99940, 22.46761), (113.99950, 22.46717), (113.99935, 22.46696), (113.99916, 22.46666)],
    }
    # END_LOOPS: appended after c1[-1] (from departure platform midpoint -> smooth OSM exit back to mainline junction)
    END_LOOPS = {
        # 田景小迴圈 (507): completes north P3 -> east curve -> P2 (2nd boarding) back to mainline!
        "507": [(113.96666, 22.40803), (113.96691, 22.40799), (113.96698, 22.40776), (113.96681, 22.40760), (113.96598, 22.40779)],
        # 元朗 official layout (P2=614, P3=610, P4=615, P5=761P northmost): exit smoothly westbound to 大棠路 junction
        "614": [(114.03488, 22.44549), (114.03458, 22.44549), (114.03433, 22.44565), (114.03393, 22.44569), (114.03358, 22.44575)],
        "610": [(114.03485, 22.44555), (114.03453, 22.44556), (114.03433, 22.44565), (114.03393, 22.44569), (114.03358, 22.44575)],
        "615": [(114.03480, 22.44562), (114.03444, 22.44563), (114.03424, 22.44564), (114.03393, 22.44569), (114.03358, 22.44575)],
        "761P": [(114.03480, 22.44570), (114.03444, 22.44570), (114.03424, 22.44564), (114.03393, 22.44569), (114.03358, 22.44575)],
    }

    def route_waypoint_chain(wp_list):
        nodes = []
        for wlon, wlat in wp_list:
            nid, _ = nearest_node(wlon, wlat)
            if not nodes or nodes[-1] != nid:
                nodes.append(nid)
        coords = []
        for u_nid, v_nid in zip(nodes, nodes[1:]):
            path = shortest_path(u_nid, v_nid)
            if path:
                for n in path:
                    pt = [round(node_coords[n][0], 6), round(node_coords[n][1], 6)]
                    if not coords or coords[-1] != pt:
                        coords.append(pt)
        return smooth_curve(coords, passes=3)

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
                # Preserve exact direction-specific platforms (e.g. 751 Platform 4 vs Platform 6 at Tin Wing, Tin Yat loop!)
                route_coords = c1 + (c2[1:] if c1 and c2 and c1[-1] == c2[0] else c2)
                clean_ids = d1_ids + d2_ids
            else:
                route_coords = list(c1)
                if code in START_LOOPS:
                    pre = route_waypoint_chain(START_LOOPS[code])
                    if pre:
                        route_coords = pre + (route_coords[1:] if pre[-1] == route_coords[0] else route_coords)
                if code in END_LOOPS:
                    post = route_waypoint_chain(END_LOOPS[code])
                    if post:
                        route_coords = route_coords + (post[1:] if route_coords[-1] == post[0] else post)
                clean_ids = d1_ids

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
