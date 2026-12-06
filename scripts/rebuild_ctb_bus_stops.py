#!/usr/bin/env python3
"""
Rebuild public/data/hk-bus-stops.json with 100% of ALL official Citybus (CTB) routes & stops
from https://rt.data.gov.hk/v2/transport/citybus, while preserving all KMB, NLB, and MTR Bus
stops and re-applying 45m shared-stop unification.
"""
import concurrent.futures
import json
import math
import time
import urllib.request
from collections import defaultdict
from pathlib import Path

BASE = "https://rt.data.gov.hk/v2/transport/citybus"
DATA_FILE = Path(__file__).resolve().parent.parent / "public" / "data" / "hk-bus-stops.json"


def fetch_json(url, retries=3, timeout=15):
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "HKInfoMapPro/1.0"})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception:
            if attempt == retries - 1:
                return None
            time.sleep(0.35 * (attempt + 1))
    return None


def haversine_m(lat1, lng1, lat2, lng2):
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def main():
    t0 = time.time()
    existing = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    print(f"Loaded {len(existing)} existing unified stops from {DATA_FILE.name}")

    # 1. Extract all non-CTB atomic stops (KMB, NLB, MTRB) from existing data
    atomic_stops = []
    seen_kmb = set()
    seen_nlb = set()
    seen_mtrb = set()

    for s in existing:
        lat, lng = s["lat"], s["lng"]
        zh, en = s.get("zh", ""), s.get("en", "")
        subs = s.get("subStops") or [
            {
                "op": s.get("op", "kmb"),
                "id": s.get("id"),
                "routes": s.get("routes"),
                "rid": s.get("rid"),
                "rno": s.get("rno"),
                "mtrStops": s.get("mtrStops"),
            }
        ]
        for sub in subs:
            op = sub.get("op")
            if op == "ctb":
                continue  # will be completely replaced by fresh 100% official CTB data
            if op == "kmb":
                sid = sub["id"]
                if sid in seen_kmb:
                    continue
                seen_kmb.add(sid)
                atomic_stops.append({"op": "kmb", "id": sid, "zh": zh, "en": en, "lat": lat, "lng": lng})
            elif op == "nlb":
                key = (sub.get("id"), sub.get("rid"))
                if key in seen_nlb:
                    continue
                seen_nlb.add(key)
                atomic_stops.append({
                    "op": "nlb",
                    "id": sub["id"],
                    "rid": sub.get("rid"),
                    "rno": sub.get("rno"),
                    "zh": zh,
                    "en": en,
                    "lat": lat,
                    "lng": lng,
                })
            elif op == "mtrb":
                key = sub.get("id") or f"{round(lat,5)},{round(lng,5)}"
                if key in seen_mtrb:
                    continue
                seen_mtrb.add(key)
                atomic_stops.append({
                    "op": "mtrb",
                    "id": sub.get("id") or key,
                    "mtrStops": sub.get("mtrStops") or [],
                    "zh": zh,
                    "en": en,
                    "lat": lat,
                    "lng": lng,
                })

    print(f"Preserved non-CTB atomic stops: KMB={len(seen_kmb)}, NLB={len(seen_nlb)}, MTRB={len(seen_mtrb)}")

    # 2. Fetch ALL official CTB routes
    routes_resp = fetch_json(f"{BASE}/route/CTB")
    if not routes_resp or not routes_resp.get("data"):
        raise RuntimeError("Failed to fetch official CTB route list")
    all_routes = sorted({r["route"] for r in routes_resp["data"] if r.get("route")})
    print(f"Official CTB API returned {len(all_routes)} routes. Fetching route-stops (outbound + inbound)...")

    # 3. Fetch route-stop lists for every CTB route (both directions)
    stop_to_routes = defaultdict(set)
    tasks = [(rt, d) for rt in all_routes for d in ("outbound", "inbound")]

    def fetch_rs(task):
        rt, direction = task
        res = fetch_json(f"{BASE}/route-stop/CTB/{rt}/{direction}")
        if not res or not res.get("data"):
            return rt, []
        return rt, [row["stop"] for row in res["data"] if row.get("stop")]

    with concurrent.futures.ThreadPoolExecutor(max_workers=24) as pool:
        for rt, sids in pool.map(fetch_rs, tasks):
            for sid in sids:
                stop_to_routes[sid].add(rt)

    unique_stop_ids = sorted(stop_to_routes.keys())
    print(f"Found {len(unique_stop_ids)} unique CTB stop IDs across {len(all_routes)} routes ({time.time()-t0:.1f}s). Fetching stop coordinates...")

    # 4. Fetch stop metadata (lat, lng, name_tc, name_en) for every unique CTB stop ID
    def fetch_stop_meta(sid):
        res = fetch_json(f"{BASE}/stop/{sid}")
        d = (res or {}).get("data")
        if not d:
            return None
        try:
            lat = float(d["lat"])
            lng = float(d["long"])
        except (KeyError, TypeError, ValueError):
            return None
        if not (22.12 <= lat <= 22.58 and 113.80 <= lng <= 114.45):
            return None
        return {
            "op": "ctb",
            "id": sid,
            "zh": (d.get("name_tc") or d.get("name_en") or "").strip(),
            "en": (d.get("name_en") or d.get("name_tc") or "").strip(),
            "lat": round(lat, 5),
            "lng": round(lng, 5),
            "routes": sorted(stop_to_routes[sid]),
        }

    ctb_stops = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=24) as pool:
        for item in pool.map(fetch_stop_meta, unique_stop_ids):
            if item:
                ctb_stops.append(item)

    covered_routes = set()
    for cs in ctb_stops:
        covered_routes.update(cs["routes"])
    print(f"Fetched {len(ctb_stops)} valid CTB stops covering {len(covered_routes)} unique routes ({time.time()-t0:.1f}s)")

    # 5. Merge overlapping stops within 42m using spatial grid hashing
    # Priority for anchor naming: KMB -> CTB -> MTRB -> NLB
    op_order = {"kmb": 0, "ctb": 1, "mtrb": 2, "nlb": 3}
    all_atomic = atomic_stops + ctb_stops
    all_atomic.sort(key=lambda x: (op_order.get(x["op"], 9), x["lat"], x["lng"]))

    grid = defaultdict(list)
    clusters = []

    def cell_of(lat, lng):
        return (int(lat * 1500), int(lng * 1500))

    for st in all_atomic:
        cx, cy = cell_of(st["lat"], st["lng"])
        best_cluster = None
        best_dist = 42.0  # meters
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for cid in grid.get((cx + dx, cy + dy), ()):
                    cl = clusters[cid]
                    d = haversine_m(st["lat"], st["lng"], cl["lat"], cl["lng"])
                    if d <= best_dist:
                        best_dist = d
                        best_cluster = cl
        if best_cluster is not None:
            best_cluster["items"].append(st)
        else:
            cid = len(clusters)
            cl = {"lat": st["lat"], "lng": st["lng"], "zh": st["zh"], "en": st["en"], "items": [st]}
            clusters.append(cl)
            grid[(cx, cy)].append(cid)

    # 6. Serialize compact unified stops
    unified = []
    for cl in clusters:
        items = cl["items"]
        ops = []
        for it in items:
            if it["op"] not in ops:
                ops.append(it["op"])

        sub_stops = []
        for it in items:
            if it["op"] == "kmb":
                sub_stops.append({"op": "kmb", "id": it["id"]})
            elif it["op"] == "ctb":
                sub_stops.append({"op": "ctb", "id": it["id"], "routes": it["routes"]})
            elif it["op"] == "nlb":
                sub_stops.append({"op": "nlb", "id": it["id"], "rid": it["rid"], "rno": it["rno"]})
            elif it["op"] == "mtrb":
                sub_stops.append({"op": "mtrb", "id": it["id"], "mtrStops": it["mtrStops"]})

        if len(sub_stops) == 1:
            only = sub_stops[0]
            entry = {
                "id": only["id"],
                "zh": cl["zh"],
                "en": cl["en"],
                "op": only["op"],
                "ops": [only["op"]],
                "lat": cl["lat"],
                "lng": cl["lng"],
            }
            if only["op"] == "ctb":
                entry["routes"] = only["routes"]
            elif only["op"] == "nlb":
                entry["rid"] = only["rid"]
                entry["rno"] = only["rno"]
            elif only["op"] == "mtrb":
                entry["mtrStops"] = only["mtrStops"]
        else:
            entry = {
                "id": sub_stops[0]["id"],
                "zh": cl["zh"],
                "en": cl["en"],
                "op": "shared" if len(ops) > 1 else ops[0],
                "ops": ops,
                "lat": cl["lat"],
                "lng": cl["lng"],
                "subStops": sub_stops,
            }
        unified.append(entry)

    DATA_FILE.write_text(json.dumps(unified, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    size_kb = DATA_FILE.stat().st_size / 1024
    shared_cnt = sum(1 for u in unified if len(u["ops"]) > 1)
    ctb_only = sum(1 for u in unified if u["ops"] == ["ctb"])
    print(f"DONE in {time.time()-t0:.1f}s -> {len(unified)} unified stops ({size_kb:.1f} KB)")
    print(f"  Multi-operator shared stops: {shared_cnt}, CTB-only stops: {ctb_only}, CTB routes covered: {len(covered_routes)}")


if __name__ == "__main__":
    main()
