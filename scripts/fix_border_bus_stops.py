#!/usr/bin/env python3
"""
Fix misplaced and duplicated border control point bus stops in public/data/hk-bus-stops.json
(and update exact WGS84 coordinates in public/data/hk-border-live.json).
"""
import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BUS_FILE = ROOT / "public" / "data" / "hk-bus-stops.json"
BORDER_FILE = ROOT / "public" / "data" / "hk-border-live.json"

PORT_COORDS_FIX = {
    "SBC": (22.5038, 113.9448),
    "HYW": (22.5518, 114.1538),
    "LMC": (22.5094, 114.0741),
    "LWS": (22.5295, 114.1138),
    "MKT": (22.5374, 114.1288),
    "STK": (22.5491, 114.2233),
}

MERGE_GROUPS = [
    {
        "name": "Shenzhen Bay Port PTI",
        "ids": {"003208", "152"},
        "lat": 22.50155,
        "lng": 113.94518,
        "zh": "深圳灣口岸公共運輸交匯處",
        "en": "Shenzhen Bay Port PTI",
        "id": "003208",
        "op": "shared",
        "extra_routes": ["B2", "B2P", "B2X", "B3", "B3A", "B3M", "B3X", "NB3"],
    },
    {
        "name": "Heung Yuen Wai Port PTI",
        "ids": {"003714", "20B3D40097A05769", "3ED28170B05A236E"},
        "lat": 22.55188,
        "lng": 114.15386,
        "zh": "香園圍口岸公共運輸交匯處",
        "en": "Heung Yuen Wai Port PTI",
        "id": "003714",
        "op": "shared",
        "extra_routes": ["B7", "B8"],
    },
    {
        "name": "Huanggang Port",
        "ids": {"003939", "81546F0FC36C9A02", "C9A6689E84F83D1A"},
        "lat": 22.52325,
        "lng": 114.06765,
        "zh": "皇崗口岸公共運輸處",
        "en": "Huanggang Port PTI",
        "id": "003939",
        "op": "shared",
        "extra_routes": [],
    },
    {
        "name": "Lok Ma Chau Station (Futian Port)",
        "ids": {"5850DF928931DBA2", "81567ACCCF40DD4B"},
        "lat": 22.51525,
        "lng": 114.06672,
        "zh": "落馬洲站 ‧ 福田口岸",
        "en": "Lok Ma Chau Station · Futian Port",
        "id": "5850DF928931DBA2",
        "op": "kmb",
        "extra_routes": [],
    },
    {
        "name": "HZMB HK Port PTI",
        "ids": {"003540", "142122D77C7F92B3", "09836E367F4BA3E2", "3250A722B6084CC8"},
        "lat": 22.31618,
        "lng": 113.95058,
        "zh": "港珠澳大橋香港口岸公共運輸交匯處",
        "en": "HZMB Hong Kong Port PTI",
        "id": "003540",
        "op": "shared",
        "extra_routes": [],
    },
    {
        "name": "HZMB Departure Hall",
        "ids": {"003550", "0D5759F7A4B185FE"},
        "lat": 22.31705,
        "lng": 113.95044,
        "zh": "港珠澳大橋旅檢大樓",
        "en": "HZMB Passenger Clearance Building",
        "id": "003550",
        "op": "shared",
        "extra_routes": [],
    },
    {
        "name": "San Tin PTI",
        "ids": {"90EB316DB1182D86", "BBDE4A93A0A5D7D3", "3106E04BB81D74A8", "D926EC9FC8BCE6BD", "103661C9BABD79FD"},
        "lat": 22.50315,
        "lng": 114.08202,
        "zh": "新田公共運輸交匯處（落馬洲/皇巴士）",
        "en": "San Tin Public Transport Interchange (Yellow Bus)",
        "id": "D926EC9FC8BCE6BD",
        "op": "shared",
        "extra_routes": [],
    },
]


def collect_sub_stops(stops_list):
    subs = []
    seen = set()
    ops = []
    routes = []

    def add_op(op_name):
        if op_name and op_name not in ops and op_name != "shared":
            ops.append(op_name)

    def add_route(r):
        if r and r not in routes:
            routes.append(r)

    for st in stops_list:
        for op_name in st.get("ops") or [st.get("op")]:
            add_op(op_name)
        for r in st.get("routes") or []:
            add_route(r)
        if st.get("rno"):
            add_route(st.get("rno"))

        raw_subs = st.get("subStops") or []
        if not raw_subs:
            entry = {"op": st.get("op"), "id": st.get("id")}
            if st.get("routes"):
                entry["routes"] = st["routes"]
            if st.get("rid"):
                entry["rid"] = st["rid"]
            if st.get("rno"):
                entry["rno"] = st["rno"]
            raw_subs = [entry]

        for sub in raw_subs:
            op = sub.get("op")
            sid = sub.get("id")
            rid = sub.get("rid", "")
            key = (op, sid, rid)
            add_op(op)
            for r in sub.get("routes") or []:
                add_route(r)
            if sub.get("rno"):
                add_route(sub["rno"])
            if key in seen:
                continue
            seen.add(key)
            subs.append(dict(sub))

    return ops, routes, subs


def fix_bus_stops():
    stops = json.loads(BUS_FILE.read_text(encoding="utf-8"))
    idx_by_id = defaultdict(list)
    for idx, st in enumerate(stops):
        if st.get("id"):
            idx_by_id[str(st["id"])].append(idx)
        for sub in st.get("subStops") or []:
            if sub.get("id"):
                idx_by_id[str(sub["id"])].append(idx)

    consumed_indices = set()
    merged_records = []

    for grp in MERGE_GROUPS:
        matched_indices = []
        seen_idx = set()
        for sid in grp["ids"]:
            for idx in idx_by_id.get(str(sid), ()):
                if idx not in seen_idx and idx not in consumed_indices:
                    seen_idx.add(idx)
                    matched_indices.append(idx)
        found = [stops[idx] for idx in matched_indices]
        if not found:
            print(f"WARNING: No matching stops for group {grp['name']}")
            continue
        for idx in matched_indices:
            consumed_indices.add(idx)

        ops, routes, subs = collect_sub_stops(found)
        for r in grp["extra_routes"]:
            if r not in routes:
                routes.append(r)

        merged = {
            "id": grp["id"],
            "zh": grp["zh"],
            "en": grp["en"],
            "op": grp["op"] if len(ops) > 1 or grp["op"] == "shared" else (ops[0] if ops else grp["op"]),
            "ops": ops,
            "lat": grp["lat"],
            "lng": grp["lng"],
            "subStops": subs,
            "mergedCount": len(subs),
        }
        if routes:
            merged["routes"] = routes
        dir_vals = [st["dir"] for st in found if st.get("dir") is not None]
        if len(set(dir_vals)) == 1:
            merged["dir"] = dir_vals[0]

        merged_records.append(merged)
        print(
            f"Merged [{grp['name']}]: {len(found)} stops -> 1 stop "
            f"({merged['lat']}, {merged['lng']}) ops={ops} subs={len(subs)} routes={routes}"
        )

    out_stops = [st for idx, st in enumerate(stops) if idx not in consumed_indices] + merged_records
    BUS_FILE.write_text(json.dumps(out_stops, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Saved hk-bus-stops.json: {len(stops)} -> {len(out_stops)} stops")


def fix_border_live():
    data = json.loads(BORDER_FILE.read_text(encoding="utf-8"))
    updated = 0
    for cp in data.get("controlPoints", []):
        code = cp.get("code")
        if code in PORT_COORDS_FIX:
            cp["lat"], cp["lng"] = PORT_COORDS_FIX[code]
            updated += 1
    BORDER_FILE.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Updated {updated} control point coordinates in hk-border-live.json")


if __name__ == "__main__":
    fix_bus_stops()
    fix_border_live()
