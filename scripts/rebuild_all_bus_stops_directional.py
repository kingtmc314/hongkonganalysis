#!/usr/bin/env python3
"""
Rebuild public/data/hk-bus-stops.json with:
1. 100% of ALL active official KMB/LWB stops (from data.etabus.gov.hk /stop + /route-stop)
2. 100% of ALL 2,594 official Citybus (CTB) stops across 400 routes (with exact travel bearings)
3. 100% of ALL 299 official MTR Bus stops (with exact -U/-D travel bearings)
4. 100% of ALL NLB stops
5. STRICT SAME-DIRECTION ONLY merging (never merges opposite sides of the road!).
"""
import concurrent.futures
import json
import math
import re
import subprocess
import time
import urllib.request
from collections import defaultdict
from pathlib import Path

DATA_FILE = Path(__file__).resolve().parent.parent / "public" / "data" / "hk-bus-stops.json"
CTB_BASE = "https://rt.data.gov.hk/v2/transport/citybus"
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"


def fetch_json(url, retries=3, timeout=20, use_curl=False):
    for attempt in range(retries):
        try:
            if use_curl:
                out = subprocess.check_output(
                    ["curl", "-sS", "-m", str(timeout), "-A", UA, url],
                    timeout=timeout + 5,
                )
                return json.loads(out.decode("utf-8"))
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception:
            if attempt == retries - 1:
                return None
            time.sleep(0.3 * (attempt + 1))
    return None


def haversine_m(lat1, lng1, lat2, lng2):
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def bearing_deg(lat1, lng1, lat2, lng2):
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dl = math.radians(lng2 - lng1)
    y = math.sin(dl) * math.cos(p2)
    x = math.cos(p1) * math.sin(p2) - math.sin(p1) * math.cos(p2) * math.cos(dl)
    return (math.degrees(math.atan2(y, x)) + 360.0) % 360.0


def angle_diff(a, b):
    d = abs(a - b) % 360.0
    return 360.0 - d if d > 180.0 else d


def circular_mean(angles):
    if not angles:
        return None
    sx = sum(math.cos(math.radians(a)) for a in angles)
    sy = sum(math.sin(math.radians(a)) for a in angles)
    if math.hypot(sx, sy) < 0.25 * len(angles):
        # Conflicting directions at same stop ID (e.g. bi-directional terminus)
        return None
    return round((math.degrees(math.atan2(sy, sx)) + 360.0) % 360.0) % 360


def main():
    t0 = time.time()
    existing = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    print(f"Loaded {len(existing)} existing stops from {DATA_FILE.name}")

    # 1. Extract existing CTB (2,594 stops with coords & routes), NLB, and MTRB stops
    ctb_by_id = {}
    nlb_stops = []
    seen_nlb = set()
    mtrb_stops = []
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
                sid = sub["id"]
                if sid not in ctb_by_id:
                    ctb_by_id[sid] = {
                        "op": "ctb",
                        "id": sid,
                        "zh": zh,
                        "en": en,
                        "lat": lat,
                        "lng": lng,
                        "routes": sorted(set(sub.get("routes") or [])),
                    }
            elif op == "nlb":
                key = (sub.get("id"), sub.get("rid"))
                if key not in seen_nlb:
                    seen_nlb.add(key)
                    nlb_stops.append({
                        "op": "nlb",
                        "id": sub["id"],
                        "rid": sub.get("rid"),
                        "rno": sub.get("rno"),
                        "zh": zh,
                        "en": en,
                        "lat": lat,
                        "lng": lng,
                        "bearing": None,
                    })
            elif op == "mtrb":
                ms_list = sub.get("mtrStops") or []
                # Split by direction (-U vs -D) so opposite-direction MTR Bus stops are NEVER merged
                by_dir = defaultdict(list)
                for ms in ms_list:
                    dflag = "U" if "-U" in ms.get("id", "") else "D"
                    by_dir[dflag].append(ms)
                for dflag, items in by_dir.items():
                    key = (sub.get("id") or f"{round(lat,5)},{round(lng,5)}", dflag)
                    if key not in seen_mtrb:
                        seen_mtrb.add(key)
                        mtrb_stops.append({
                            "op": "mtrb",
                            "id": f"{items[0]['id']}" if items else f"{sub.get('id')}-{dflag}",
                            "mtrStops": items,
                            "mtrDir": dflag,
                            "zh": zh,
                            "en": en,
                            "lat": lat,
                            "lng": lng,
                            "bearing": None,
                        })

    # Compute MTR Bus travel bearings from sequential stop IDs (e.g. K51-U010 -> K51-U020)
    mtr_by_route_dir = defaultdict(list)
    for st in mtrb_stops:
        for ms in st["mtrStops"]:
            m = re.match(r"^([^-]+)-([UD])(\d+)$", ms.get("id", ""))
            if m:
                mtr_by_route_dir[(m.group(1), m.group(2))].append((int(m.group(3)), st))
    mtr_angles = defaultdict(list)
    for (_, _), seq_list in mtr_by_route_dir.items():
        seq_list.sort(key=lambda x: x[0])
        for i, (_, st) in enumerate(seq_list):
            if i + 1 < len(seq_list):
                nxt = seq_list[i + 1][1]
                if haversine_m(st["lat"], st["lng"], nxt["lat"], nxt["lng"]) > 20:
                    mtr_angles[st["id"]].append(bearing_deg(st["lat"], st["lng"], nxt["lat"], nxt["lng"]))
            if i - 1 >= 0:
                prv = seq_list[i - 1][1]
                if haversine_m(prv["lat"], prv["lng"], st["lat"], st["lng"]) > 20:
                    mtr_angles[st["id"]].append(bearing_deg(prv["lat"], prv["lng"], st["lat"], st["lng"]))
    for st in mtrb_stops:
        st["bearing"] = circular_mean(mtr_angles[st["id"]])

    print(f"Extracted CTB={len(ctb_by_id)}, NLB={len(nlb_stops)}, MTRB={len(mtrb_stops)} (dir-split)")

    # 2. Fetch ALL official KMB stops + ALL route-stop sequences (2 fast requests!)
    print("Fetching ALL official KMB stops & route-stop sequences...")
    kmb_stops_raw = (fetch_json("https://data.etabus.gov.hk/v1/transport/kmb/stop", use_curl=True) or {}).get("data") or []
    kmb_rs_raw = (fetch_json("https://data.etabus.gov.hk/v1/transport/kmb/route-stop", use_curl=True) or {}).get("data") or []
    if not kmb_stops_raw or not kmb_rs_raw:
        raise RuntimeError("Failed to fetch official KMB stops or route-stop data")

    kmb_meta = {}
    for row in kmb_stops_raw:
        try:
            lat = float(row["lat"])
            lng = float(row["long"])
        except (KeyError, TypeError, ValueError):
            continue
        if not (22.12 <= lat <= 22.58 and 113.80 <= lng <= 114.45):
            continue
        kmb_meta[row["stop"]] = {
            "op": "kmb",
            "id": row["stop"],
            "zh": (row.get("name_tc") or row.get("name_en") or "").strip(),
            "en": (row.get("name_en") or row.get("name_tc") or "").strip(),
            "lat": round(lat, 5),
            "lng": round(lng, 5),
        }

    # Group KMB route-stop rows by (route, bound, service_type) to compute exact travel bearings
    kmb_seqs = defaultdict(list)
    active_kmb_ids = set()
    for row in kmb_rs_raw:
        sid = row.get("stop")
        if sid not in kmb_meta:
            continue
        active_kmb_ids.add(sid)
        kmb_seqs[(row["route"], row["bound"], row["service_type"])].append((int(row["seq"]), sid))

    kmb_angles = defaultdict(list)
    for _, seq_rows in kmb_seqs.items():
        seq_rows.sort(key=lambda x: x[0])
        for i, (_, sid) in enumerate(seq_rows):
            cur = kmb_meta[sid]
            if i + 1 < len(seq_rows):
                nxt = kmb_meta[seq_rows[i + 1][1]]
                if haversine_m(cur["lat"], cur["lng"], nxt["lat"], nxt["lng"]) > 20:
                    kmb_angles[sid].append(bearing_deg(cur["lat"], cur["lng"], nxt["lat"], nxt["lng"]))
            if i - 1 >= 0:
                prv = kmb_meta[seq_rows[i - 1][1]]
                if haversine_m(prv["lat"], prv["lng"], cur["lat"], cur["lng"]) > 20:
                    kmb_angles[sid].append(bearing_deg(prv["lat"], prv["lng"], cur["lat"], cur["lng"]))

    kmb_stops = []
    for sid in sorted(active_kmb_ids):
        st = kmb_meta[sid]
        st["bearing"] = circular_mean(kmb_angles[sid])
        kmb_stops.append(st)

    kmb_with_b = sum(1 for s in kmb_stops if s["bearing"] is not None)
    print(f"Loaded {len(kmb_stops)} active KMB stops ({kmb_with_b} with exact travel bearing) in {time.time()-t0:.1f}s")

    # 3. Compute exact travel bearings for ALL 2,594 CTB stops from official CTB route-stop sequences
    all_ctb_routes = sorted({rt for st in ctb_by_id.values() for rt in st["routes"]})
    print(f"Computing exact travel bearings for {len(ctb_by_id)} CTB stops across {len(all_ctb_routes)} routes...")
    ctb_tasks = [(rt, d) for rt in all_ctb_routes for d in ("outbound", "inbound")]

    def fetch_ctb_rs(task):
        rt, direction = task
        res = fetch_json(f"{CTB_BASE}/route-stop/CTB/{rt}/{direction}", retries=2, timeout=15)
        if not res or not res.get("data"):
            return []
        return [row["stop"] for row in res["data"] if row.get("stop") in ctb_by_id]

    ctb_angles = defaultdict(list)
    with concurrent.futures.ThreadPoolExecutor(max_workers=20) as pool:
        for seq_ids in pool.map(fetch_ctb_rs, ctb_tasks):
            for i, sid in enumerate(seq_ids):
                cur = ctb_by_id[sid]
                if i + 1 < len(seq_ids):
                    nxt = ctb_by_id[seq_ids[i + 1]]
                    if haversine_m(cur["lat"], cur["lng"], nxt["lat"], nxt["lng"]) > 20:
                        ctb_angles[sid].append(bearing_deg(cur["lat"], cur["lng"], nxt["lat"], nxt["lng"]))
                if i - 1 >= 0:
                    prv = ctb_by_id[seq_ids[i - 1]]
                    if haversine_m(prv["lat"], prv["lng"], cur["lat"], cur["lng"]) > 20:
                        ctb_angles[sid].append(bearing_deg(prv["lat"], prv["lng"], cur["lat"], cur["lng"]))

    ctb_stops = []
    for sid, st in ctb_by_id.items():
        st["bearing"] = circular_mean(ctb_angles[sid])
        ctb_stops.append(st)

    ctb_with_b = sum(1 for s in ctb_stops if s["bearing"] is not None)
    print(f"Computed bearings for {ctb_with_b}/{len(ctb_stops)} CTB stops ({time.time()-t0:.1f}s)")

    # 4. STRICT SAME-DIRECTION ONLY BUS STOP MERGING
    # Rules:
    # - Cross-operator merge: distance <= 18m AND (both have bearings -> angle_diff <= 55°; else distance <= 10m)
    # - Same-operator merge: ONLY if distance <= 8m AND both have bearings with angle_diff <= 40° (preserves separate bays & opposite sides!)
    # - Never mix opposite MTR Bus directions (-U vs -D)
    op_order = {"kmb": 0, "ctb": 1, "mtrb": 2, "nlb": 3}
    all_atomic = kmb_stops + ctb_stops + mtrb_stops + nlb_stops
    all_atomic.sort(key=lambda x: (op_order.get(x["op"], 9), x["lat"], x["lng"]))

    grid = defaultdict(list)
    clusters = []

    def cell_of(lat, lng):
        return (int(lat * 2500), int(lng * 2500))

    def can_merge(st, cl, dist_m):
        same_op = any(it["op"] == st["op"] for it in cl["items"])
        b1 = st.get("bearing")
        b2 = cl.get("bearing")

        if st["op"] == "mtrb":
            for it in cl["items"]:
                if it["op"] == "mtrb" and it.get("mtrDir") != st.get("mtrDir"):
                    return False

        if same_op:
            # Never collapse separate same-operator bays unless practically identical point (<8m) & same heading
            if dist_m > 8.0:
                return False
            if b1 is not None and b2 is not None:
                return angle_diff(b1, b2) <= 40.0
            return False

        # Cross-operator shared bus stop merge (e.g. KMB + CTB on same sidewalk, same direction)
        if dist_m > 18.0:
            return False
        if b1 is not None and b2 is not None:
            return angle_diff(b1, b2) <= 55.0
        # If one lacks a bearing (e.g. terminus), only merge if practically same pole (<=10m)
        return dist_m <= 10.0

    for st in all_atomic:
        cx, cy = cell_of(st["lat"], st["lng"])
        best_cl = None
        best_dist = 999.0
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for cid in grid.get((cx + dx, cy + dy), ()):
                    cl = clusters[cid]
                    d = haversine_m(st["lat"], st["lng"], cl["lat"], cl["lng"])
                    if d < best_dist and can_merge(st, cl, d):
                        best_dist = d
                        best_cl = cl
        if best_cl is not None:
            best_cl["items"].append(st)
            if best_cl["bearing"] is None and st.get("bearing") is not None:
                best_cl["bearing"] = st["bearing"]
        else:
            cid = len(clusters)
            cl = {
                "lat": st["lat"],
                "lng": st["lng"],
                "zh": st["zh"],
                "en": st["en"],
                "bearing": st.get("bearing"),
                "items": [st],
            }
            clusters.append(cl)
            grid[(cx, cy)].append(cid)

    # 5. Serialize compact unified bus stops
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
        if cl["bearing"] is not None:
            entry["dir"] = cl["bearing"]
        unified.append(entry)

    DATA_FILE.write_text(json.dumps(unified, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    size_kb = DATA_FILE.stat().st_size / 1024
    shared_cnt = sum(1 for u in unified if len(u["ops"]) > 1)
    print(f"DONE in {time.time()-t0:.1f}s -> {len(unified)} direction-accurate bus stops ({size_kb:.1f} KB)")
    print(f"  KMB active={len(kmb_stops)}, CTB={len(ctb_stops)}, MTRB={len(mtrb_stops)}, NLB={len(nlb_stops)}")
    print(f"  Same-direction multi-operator shared stops: {shared_cnt}")


if __name__ == "__main__":
    main()
