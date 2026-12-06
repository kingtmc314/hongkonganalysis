#!/usr/bin/env python3
"""
Merge adjacent SAME-DIRECTION bus stops along the same sidewalk/curb in public/data/hk-bus-stops.json:
- Strictly enforces Δbearing <= 45° (same travel direction)
- Along-road (curb) distance <= 42m (merges consecutive bays A1/A2/A3 & adjacent KMB/CTB/MTRB/NLB poles)
- Across-road (lateral) distance <= 12m (never merges across opposite sides of the street!)
- Never merges opposite MTR Bus directions (-U vs -D)
"""
import json
import math
from collections import defaultdict
from pathlib import Path

DATA_FILE = Path(__file__).resolve().parent.parent / "public" / "data" / "hk-bus-stops.json"


def angle_diff(a, b):
    d = abs(a - b) % 360.0
    return 360.0 - d if d > 180.0 else d


def along_across_m(lat1, lng1, lat2, lng2, bearing_deg):
    dy = (lat2 - lat1) * 111320.0
    dx = (lng2 - lng1) * 111320.0 * math.cos(math.radians((lat1 + lat2) / 2.0))
    rad = math.radians(bearing_deg)
    ux, uy = math.sin(rad), math.cos(rad)
    along = abs(dx * ux + dy * uy)
    across = abs(dx * uy - dy * ux)
    return along, across, math.hypot(dx, dy)


def mtr_dir_of(sub):
    for ms in sub.get("mtrStops") or []:
        sid = ms.get("id", "")
        if "-U" in sid:
            return "U"
        if "-D" in sid:
            return "D"
    return None


def main():
    data = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    atomic = []
    for s in data:
        b = s.get("dir")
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
            item = dict(sub)
            item["lat"] = s["lat"]
            item["lng"] = s["lng"]
            item["zh"] = s["zh"]
            item["en"] = s["en"]
            item["dir"] = b
            if item["op"] == "mtrb":
                item["mtrDir"] = mtr_dir_of(item)
            atomic.append(item)

    op_order = {"kmb": 0, "ctb": 1, "mtrb": 2, "nlb": 3}
    atomic.sort(key=lambda x: (op_order.get(x["op"], 9), x["lat"], x["lng"]))

    grid = defaultdict(list)
    clusters = []

    for st in atomic:
        cx, cy = int(st["lat"] * 1500), int(st["lng"] * 1500)
        best_cl = None
        best_d = 999.0
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for cid in grid.get((cx + dx, cy + dy), ()):
                    cl = clusters[cid]
                    # Never mix opposite MTR Bus directions
                    if st["op"] == "mtrb":
                        if any(it["op"] == "mtrb" and it.get("mtrDir") != st.get("mtrDir") for it in cl["items"]):
                            continue
                    b1, b2 = st.get("dir"), cl.get("dir")
                    if b1 is not None and b2 is not None:
                        if angle_diff(b1, b2) > 45.0:
                            continue
                        along, across, dist = along_across_m(cl["lat"], cl["lng"], st["lat"], st["lng"], b2)
                        if along <= 42.0 and across <= 12.0 and dist < best_d:
                            best_d = dist
                            best_cl = cl
                    else:
                        _, _, dist = along_across_m(cl["lat"], cl["lng"], st["lat"], st["lng"], 0)
                        if dist <= 14.0 and dist < best_d:
                            best_d = dist
                            best_cl = cl
        if best_cl is not None:
            best_cl["items"].append(st)
            if best_cl["dir"] is None and st.get("dir") is not None:
                best_cl["dir"] = st["dir"]
        else:
            cid = len(clusters)
            cl = {
                "lat": st["lat"],
                "lng": st["lng"],
                "zh": st["zh"],
                "en": st["en"],
                "dir": st.get("dir"),
                "items": [st],
            }
            clusters.append(cl)
            grid[(cx, cy)].append(cid)

    unified = []
    for cl in clusters:
        items = cl["items"]
        # Use centroid of merged same-direction bays for cleaner map placement
        lat = round(sum(i["lat"] for i in items) / len(items), 5)
        lng = round(sum(i["lng"] for i in items) / len(items), 5)

        ops = []
        sub_stops = []
        seen_sub = set()
        for it in items:
            op = it["op"]
            if op not in ops:
                ops.append(op)
            skey = (op, it.get("id"), it.get("rid"))
            if skey in seen_sub:
                continue
            seen_sub.add(skey)
            if op == "kmb":
                sub_stops.append({"op": "kmb", "id": it["id"]})
            elif op == "ctb":
                sub_stops.append({"op": "ctb", "id": it["id"], "routes": it.get("routes") or []})
            elif op == "nlb":
                sub_stops.append({"op": "nlb", "id": it["id"], "rid": it.get("rid"), "rno": it.get("rno")})
            elif op == "mtrb":
                sub_stops.append({"op": "mtrb", "id": it["id"], "mtrStops": it.get("mtrStops") or []})

        if len(sub_stops) == 1:
            only = sub_stops[0]
            entry = {
                "id": only["id"],
                "zh": cl["zh"],
                "en": cl["en"],
                "op": only["op"],
                "ops": [only["op"]],
                "lat": lat,
                "lng": lng,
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
                "lat": lat,
                "lng": lng,
                "subStops": sub_stops,
            }
        if cl["dir"] is not None:
            entry["dir"] = cl["dir"]
        unified.append(entry)

    DATA_FILE.write_text(json.dumps(unified, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    size_kb = DATA_FILE.stat().st_size / 1024
    multi_bay = sum(1 for u in unified if u.get("subStops"))
    multi_op = sum(1 for u in unified if len(u["ops"]) > 1)
    print(f"DONE: {len(data)} -> {len(unified)} stops ({size_kb:.1f} KB) | multi-bay={multi_bay}, multi-op={multi_op}")


if __name__ == "__main__":
    main()
