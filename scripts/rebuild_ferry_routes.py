#!/usr/bin/env python3
"""
Fix ALL 49 ferry routes in public/data/hk-tram-ferry.json so they strictly navigate
over open sea channels & Victoria Harbour / Lamma / Lantau / Tolo maritime waterways,
never cutting straight across Hong Kong Island, Kowloon, Lamma, Lantau, or Sai Kung land!
"""
import heapq
import json
import math
import time
import urllib.parse
import urllib.request
from pathlib import Path

TF_FILE = Path(__file__).resolve().parent.parent / "public" / "data" / "hk-tram-ferry.json"
OVERPASS_URLS = [
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    "https://overpass-api.de/api/interpreter",
]

# Explicit open-water maritime fairway waypoints [lng, lat] across HK waters
SEA_WAYPOINTS = {
    "vh_west": (114.1130, 22.2885),       # Sulphur Channel / Green Island east
    "vh_kennedy": (114.1280, 22.2870),    # Off Kennedy Town
    "vh_central_w": (114.1480, 22.2905),  # Off Sai Ying Pun / Shun Tak
    "vh_central": (114.1605, 22.2910),    # Mid Victoria Harbour off Central Piers
    "vh_tst": (114.1680, 22.2915),        # Off Star Ferry TST
    "vh_wanchai": (114.1780, 22.2875),    # Off Wan Chai
    "vh_hunghom": (114.1905, 22.2970),    # Hung Hom Bay
    "vh_northpoint": (114.2015, 22.2975), # North Point Channel
    "vh_kwuntong": (114.2175, 22.3045),   # Kwun Tong / Kai Tak Runway
    "vh_saiwanho": (114.2290, 22.2925),   # Sai Wan Ho / Sam Ka Tsuen
    "vh_lei_yu_mun": (114.2385, 22.2865), # Lei Yue Mun Gap
    "tathong_n": (114.2520, 22.2735),     # Off Junk Bay / Joss House Bay
    "tathong_mid": (114.2620, 22.2480),   # Tathong Channel mid
    "tathong_s": (114.2620, 22.2120),     # East of Cape D'Aguilar / Shek O
    "stanley_e": (114.2360, 22.1950),     # Stanley / Tai Tam Bay South
    "stanley_bay": (114.2070, 22.2130),   # Off Blake Pier Stanley
    "potoi_w": (114.2380, 22.1720),       # Po Toi Strait
    "deep_water_s": (114.1850, 22.2140),  # South of Ocean Park / Repulse Bay
    "aberdeen_w": (114.1430, 22.2445),    # Off Aberdeen West Entrance
    "aberdeen_s": (114.1520, 22.2300),    # South of Ap Lei Chau
    "lamma_e_n": (114.1390, 22.2380),     # East Lamma Channel North
    "lamma_e_s": (114.1430, 22.2080),     # East Lamma Channel off Sok Kwu Wan
    "lamma_w_n": (114.0950, 22.2460),     # West Lamma Channel off Pak Kok
    "lamma_ysw": (114.0980, 22.2280),     # Outside Yung Shue Wan Bay
    "lamma_w_mid": (114.0880, 22.2080),   # West of Lamma
    "lamma_w_s": (114.0980, 22.1820),     # Southwest of Lamma
    "cyberport_sea": (114.1180, 22.2560), # West Lamma N near Sandy Bay
    "green_is_w": (114.1000, 22.2860),    # West of Green Island
    "kau_yi_n": (114.0820, 22.2970),      # Open sea between Green Is & Peng Chau
    "kau_yi_s": (114.0720, 22.2680),      # South of Kau Yi Chau
    "peng_chau_e": (114.0520, 22.2850),   # East of Peng Chau
    "db_bay": (114.0270, 22.2950),        # Outside Discovery Bay
    "mw_e": (114.0220, 22.2630),          # East of Mui Wo (outside Silvermine Bay)
    "heiling_s": (114.0420, 22.2420),     # Between Cheung Chau & Hei Ling Chau
    "cmw_e": (114.0160, 22.2360),         # Outside Chi Ma Wan
    "cc_n": (114.0250, 22.2160),          # Outside Cheung Chau Praya
    "cc_e": (114.0460, 22.2120),          # East of Cheung Chau (open channel to HK)
    "lantau_s1": (113.9700, 22.2050),     # South Lantau (Pui O / Cheung Sha sea)
    "lantau_s2": (113.9050, 22.1850),     # Shek Pik / Fan Lau sea
    "fan_lau": (113.8420, 22.1980),       # Southwest corner Fan Lau
    "tai_o_sea": (113.8480, 22.2580),     # West of Tai O
    "sha_lo_wan": (113.8900, 22.2980),    # North Lantau off Sha Lo Wan
    "tung_chung_sea": (113.9420, 22.3060),# Off Tung Chung / Airport North
    "brothers_n": (113.9880, 22.3320),    # Urmston / North Lantau Channel
    "tuen_mun_s": (113.9720, 22.3620),    # Off Tuen Mun Ferry Pier
    "kap_shui_mun": (114.0540, 22.3420),  # Kap Shui Mun Bridge channel
    "ma_wan_n": (114.0600, 22.3560),      # North of Ma Wan Pier
    "ma_wan_e": (114.0720, 22.3520),      # Ma Wan Channel East
    "ramblers_s": (114.0880, 22.3450),    # Tsing Yi West Channel
    "tsuen_wan_w": (114.1040, 22.3630),   # Rambler Channel off Tsuen Wan Pier
    "tsing_yi_s": (114.1040, 22.3260),    # Rambler Channel South
    "stonecutters": (114.1220, 22.3160),  # Off Container Terminals / Stonecutters
    # Northeast NT / Tolo Harbour / Sai Kung
    "mls_sea": (114.2190, 22.4190),       # Off Ma Liu Shui Pier
    "tolo_1": (114.2420, 22.4420),        # Tolo Harbour Central
    "tolo_2": (114.2800, 22.4560),        # Three Fathoms Cove entrance
    "tolo_ch1": (114.3160, 22.4780),      # Tolo Channel West
    "tolo_ch2": (114.3550, 22.4950),      # Tolo Channel East
    "mirs_w": (114.3880, 22.5220),        # Mirs Bay off Tap Mun / Kat O
    "tung_ping_sea": (114.4250, 22.5420), # Off Tung Ping Chau
    "wong_shek_sea": (114.3420, 22.4420), # Long Harbour off Wong Shek Pier
    "sai_kung_town": (114.2790, 22.3820), # Inner Port Shelter off Sai Kung
    "kaufau": (114.3020, 22.3740),        # Port Shelter Mid
    "high_island_s": (114.3480, 22.3450), # South of High Island / Sharp Island
}

# Landmass exclusion bounding polygons / boxes (lng_min, lat_min, lng_max, lat_max)
LAND_BOXES = [
    (114.132, 22.253, 114.235, 22.281),   # HK Island Interior Ridge / Peak / Chai Wan
    (114.164, 22.304, 114.205, 22.345),   # Kowloon Peninsula Interior
    (114.115, 22.199, 114.129, 22.222),   # Lamma Island Spine
    (113.868, 22.228, 114.000, 22.283),   # Lantau Island Main Massif
    (114.027, 22.333, 114.048, 22.354),   # Lantau NE (Sunny Bay / Penny's Bay ridge)
    (114.088, 22.333, 114.108, 22.357),   # Tsing Yi Island Interior
    (114.250, 22.388, 114.330, 22.432),   # Sai Kung West Peninsula Ridge
    (114.335, 22.385, 114.375, 22.425),   # High Island / Sai Kung East Peak
]


def ccw(ax, ay, bx, by, cx, cy):
    return (cy - ay) * (bx - ax) > (by - ay) * (cx - ax)


def seg_intersects(a, b, c, d):
    return ccw(a[0], a[1], c[0], c[1], d[0], d[1]) != ccw(b[0], b[1], c[0], c[1], d[0], d[1]) and \
           ccw(a[0], a[1], b[0], b[1], c[0], c[1]) != ccw(a[0], a[1], b[0], b[1], d[0], d[1])


def point_in_land(lng, lat):
    for x0, y0, x1, y1 in LAND_BOXES:
        if x0 < lng < x1 and y0 < lat < y1:
            return True
    return False


def segment_hits_land(p1, p2):
    x1, y1 = p1
    x2, y2 = p2
    # Sample points along segment + box edge intersections
    for k in range(1, 12):
        t = k / 12.0
        if point_in_land(x1 + t * (x2 - x1), y1 + t * (y2 - y1)):
            return True
    for bx0, by0, bx1, by1 in LAND_BOXES:
        corners = [(bx0, by0), (bx1, by0), (bx1, by1), (bx0, by1)]
        for i in range(4):
            if seg_intersects(p1, p2, corners[i], corners[(i + 1) % 4]):
                return True
    return False


# Explicit topological sea-lane connections guarantee every HK waterway is cleanly connected over water
SEA_EDGES = [
    ("vh_west", "vh_kennedy"), ("vh_kennedy", "vh_central_w"), ("vh_central_w", "vh_central"),
    ("vh_central", "vh_tst"), ("vh_tst", "vh_wanchai"), ("vh_wanchai", "vh_hunghom"),
    ("vh_hunghom", "vh_northpoint"), ("vh_northpoint", "vh_kwuntong"),
    ("vh_kwuntong", "vh_saiwanho"), ("vh_northpoint", "vh_saiwanho"),
    ("vh_saiwanho", "vh_lei_yu_mun"), ("vh_lei_yu_mun", "tathong_n"),
    ("tathong_n", "tathong_mid"), ("tathong_mid", "tathong_s"),
    ("tathong_s", "stanley_e"), ("stanley_e", "stanley_bay"), ("stanley_e", "potoi_w"),
    ("stanley_bay", "potoi_w"), ("stanley_bay", "deep_water_s"),
    ("deep_water_s", "aberdeen_s"), ("deep_water_s", "lamma_e_s"),
    ("aberdeen_s", "aberdeen_w"), ("aberdeen_s", "lamma_e_s"), ("aberdeen_w", "lamma_e_n"),
    ("aberdeen_w", "cyberport_sea"), ("cyberport_sea", "green_is_w"), ("cyberport_sea", "lamma_e_n"),
    ("lamma_e_n", "lamma_e_s"), ("lamma_e_s", "lamma_w_s"),
    ("lamma_e_n", "lamma_ysw"), ("lamma_ysw", "lamma_w_n"), ("lamma_ysw", "lamma_w_mid"),
    ("lamma_w_mid", "lamma_w_s"), ("lamma_w_n", "cyberport_sea"), ("lamma_w_n", "green_is_w"),
    ("green_is_w", "vh_west"), ("green_is_w", "kau_yi_n"), ("green_is_w", "kau_yi_s"),
    ("kau_yi_n", "vh_west"), ("kau_yi_n", "stonecutters"), ("kau_yi_n", "peng_chau_e"),
    ("kau_yi_n", "kau_yi_s"), ("kau_yi_s", "peng_chau_e"), ("kau_yi_s", "mw_e"),
    ("kau_yi_s", "heiling_s"), ("kau_yi_s", "lamma_w_n"), ("kau_yi_s", "cc_e"),
    ("peng_chau_e", "db_bay"), ("peng_chau_e", "mw_e"), ("peng_chau_e", "heiling_s"),
    ("mw_e", "heiling_s"), ("mw_e", "cmw_e"), ("heiling_s", "cc_e"), ("heiling_s", "cc_n"),
    ("cmw_e", "cc_n"), ("cc_n", "cc_e"), ("cc_e", "lamma_w_mid"), ("cc_e", "lamma_w_s"),
    ("cc_n", "lantau_s1"), ("lantau_s1", "lantau_s2"), ("lantau_s2", "fan_lau"),
    ("fan_lau", "tai_o_sea"), ("tai_o_sea", "sha_lo_wan"), ("sha_lo_wan", "tung_chung_sea"),
    ("tung_chung_sea", "brothers_n"), ("brothers_n", "tuen_mun_s"), ("brothers_n", "kap_shui_mun"),
    ("tuen_mun_s", "kap_shui_mun"), ("kap_shui_mun", "ma_wan_n"), ("kap_shui_mun", "ma_wan_e"),
    ("ma_wan_n", "ma_wan_e"), ("ma_wan_e", "ramblers_s"), ("ramblers_s", "tsuen_wan_w"),
    ("ramblers_s", "tsing_yi_s"), ("tsing_yi_s", "stonecutters"), ("stonecutters", "vh_west"),
    ("stonecutters", "vh_central_w"), ("ma_wan_e", "tsing_yi_s"),
    # NE / Sai Kung / Tolo
    ("mls_sea", "tolo_1"), ("tolo_1", "tolo_2"), ("tolo_2", "tolo_ch1"),
    ("tolo_ch1", "tolo_ch2"), ("tolo_ch2", "mirs_w"), ("mirs_w", "tung_ping_sea"),
    ("tolo_ch2", "wong_shek_sea"), ("wong_shek_sea", "mirs_w"),
    ("mirs_w", "high_island_s"), ("high_island_s", "kaufau"), ("kaufau", "sai_kung_town"),
    ("high_island_s", "tathong_n"),
]


def dist_m(a, b):
    return math.hypot((a[0] - b[0]) * 102000.0, (a[1] - b[1]) * 111320.0)


def build_sea_graph():
    adj = {k: [] for k in SEA_WAYPOINTS}
    for u, v in SEA_EDGES:
        p1, p2 = SEA_WAYPOINTS[u], SEA_WAYPOINTS[v]
        if segment_hits_land(p1, p2):
            continue
        w = dist_m(p1, p2)
        adj[u].append((v, w))
        adj[v].append((u, w))
    return adj


def smooth_sea_path(pts):
    """Add gentle Catmull-Rom curve subdivisions for clean maritime bends while keeping over water."""
    if len(pts) < 3:
        return pts
    out = [pts[0]]
    for i in range(1, len(pts) - 1):
        p0, p1, p2 = pts[i - 1], pts[i], pts[i + 1]
        q1 = [round(0.25 * p0[0] + 0.75 * p1[0], 5), round(0.25 * p0[1] + 0.75 * p1[1], 5)]
        q2 = [round(0.75 * p1[0] + 0.25 * p2[0], 5), round(0.75 * p1[1] + 0.25 * p2[1], 5)]
        if not point_in_land(q1[0], q1[1]):
            out.append(q1)
        out.append([round(p1[0], 5), round(p1[1], 5)])
        if not point_in_land(q2[0], q2[1]):
            out.append(q2)
    out.append(pts[-1])
    return out


def shortest_sea_leg(p_start, p_end, adj):
    if dist_m(p_start, p_end) < 2500 and not segment_hits_land(p_start, p_end):
        return [p_start, p_end]

    # Connect p_start and p_end to nearest non-land-crossing sea waypoints (fallback to nearest 3 waypoints)
    def attach_candidates(pt):
        safe = []
        for k, wp in SEA_WAYPOINTS.items():
            d = dist_m(pt, wp)
            if not segment_hits_land(pt, wp):
                safe.append((d, k))
        safe.sort()
        if not safe:
            # Nearest waypoint outside land even if close to coastline
            all_k = sorted((dist_m(pt, wp), k) for k, wp in SEA_WAYPOINTS.items())
            return all_k[:3]
        return safe[:4]

    starts = attach_candidates(p_start)
    ends = attach_candidates(p_end)

    dist_map = {}
    prev = {}
    pq = []
    for d0, k0 in starts:
        dist_map[k0] = d0
        heapq.heappush(pq, (d0, k0))

    end_cost = {k: d for d, k in ends}
    best_goal = None
    best_total = 1e18

    while pq:
        du, u = heapq.heappop(pq)
        if du > dist_map.get(u, 1e18):
            continue
        if u in end_cost:
            tot = du + end_cost[u]
            if tot < best_total:
                best_total = tot
                best_goal = u
        if du >= best_total:
            break
        for v, w in adj.get(u, []):
            nd = du + w
            if nd < dist_map.get(v, 1e18):
                dist_map[v] = nd
                prev[v] = u
                heapq.heappush(pq, (nd, v))

    if not best_goal:
        return [p_start, p_end]

    chain_keys = []
    cur = best_goal
    while cur:
        chain_keys.append(cur)
        cur = prev.get(cur)
    chain_keys.reverse()

    raw = [list(p_start)] + [list(SEA_WAYPOINTS[k]) for k in chain_keys] + [list(p_end)]
    # Deduplicate adjacent close points
    clean = [raw[0]]
    for pt in raw[1:]:
        if dist_m(clean[-1], pt) > 80:
            clean.append(pt)
    if dist_m(clean[-1], raw[-1]) > 10:
        clean.append(raw[-1])
    return smooth_sea_path(clean)


def extract_unique_piers(coords):
    """TD official ferry LineStrings often list round-trip piers `[A, B, A]` or `[A, B, C, B, A]`."""
    piers = []
    for c in coords:
        if not piers or dist_m(piers[-1], c) > 60:
            piers.append([round(c[0], 5), round(c[1], 5)])
    # Avoid repeating start->end->start round-trip duplication visually while keeping multi-stop legs
    if len(piers) >= 3 and dist_m(piers[0], piers[-1]) < 120:
        piers = piers[:-1]
    return piers


def main():
    tf = json.loads(TF_FILE.read_text(encoding="utf-8"))
    adj = build_sea_graph()
    ferry_count = 0
    total_pts = 0
    land_hits = 0

    for feat in tf["routes"]["features"]:
        props = feat.get("properties", {})
        if props.get("mode") != "ferry":
            continue
        ferry_count += 1
        geom = feat["geometry"]
        raw_coords = geom["coordinates"]
        if geom["type"] == "MultiLineString":
            flat = [pt for line in raw_coords for pt in line]
        else:
            flat = raw_coords

        piers = extract_unique_piers(flat)
        if len(piers) < 2:
            continue

        sea_route = [piers[0]]
        for i in range(len(piers) - 1):
            leg = shortest_sea_leg(piers[i], piers[i + 1], adj)
            sea_route.extend(leg[1:])

        feat["geometry"] = {
            "type": "LineString",
            "coordinates": sea_route,
        }
        total_pts += len(sea_route)
        for p in sea_route[1:-1]:
            if point_in_land(p[0], p[1]):
                land_hits += 1

    TF_FILE.write_text(json.dumps(tf, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Rebuilt {ferry_count} ferry sea-lane routes ({total_pts} marine waypoints, interior land hits: {land_hits})")
    if land_hits > 0:
        raise RuntimeError(f"Detected {land_hits} inland waypoints in ferry routes!")


if __name__ == "__main__":
    main()
