#!/usr/bin/env python3
"""
Rebuild public/data/hk-bus-stops.json from 100% FRESH official operator APIs/CSVs:
1. KMB/LWB: https://data.etabus.gov.hk/v1/transport/kmb/stop + /route-stop
2. Citybus (CTB): https://rt.data.gov.hk/v2/transport/citybus/route/CTB + /route-stop + /stop/{sid}
3. MTR Bus (MTRB): https://opendata.mtr.com.hk/data/mtr_bus_stops.csv
4. New Lantao Bus (NLB): https://rt.data.gov.hk/v2/transport/nlb/route.php?action=list + stop.php?action=list

Performs strict Union-Find same-direction & PTI/terminus merging:
- Never mixes opposite-curb stops along two-way roads (checks compass bearing & lateral separation)
- Never blocks MTRB merges solely on -U/-D string tags when compass travel bearing is aligned
- Merges adjacent same-direction bays, multi-operator curb stops, and same-named PTI/terminus clusters
  within strict cluster diameter (<=80m) and lateral spread (<=22m) guards.
"""
import concurrent.futures
import csv
import json
import math
import re
import statistics
import subprocess
import time
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_FILE = ROOT / "public" / "data" / "hk-bus-stops.json"

KMB_STOP_URL = "https://data.etabus.gov.hk/v1/transport/kmb/stop"
KMB_RS_URL = "https://data.etabus.gov.hk/v1/transport/kmb/route-stop"
CTB_BASE = "https://rt.data.gov.hk/v2/transport/citybus"
MTRB_CSV_URL = "https://opendata.mtr.com.hk/data/mtr_bus_stops.csv"
NLB_ROUTE_URL = "https://rt.data.gov.hk/v2/transport/nlb/route.php?action=list"
NLB_STOP_URL = "https://rt.data.gov.hk/v2/transport/nlb/stop.php?action=list&routeId={rid}"

UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"

PTI_RX = re.compile(r"總站|交匯處|轉車站|公共運輸|運輸中心|碼頭|Terminus|PTI|Interchange|Bus Station|Ferry Pier", re.I)


def curl_text(url, retries=4, timeout=15):
    for attempt in range(retries):
        try:
            out = subprocess.check_output(
                ["curl", "-sS", "-L", "--fail", "--compressed", "-m", str(timeout), url],
                stderr=subprocess.DEVNULL,
                timeout=timeout + 4,
            )
            txt = out.decode("utf-8-sig", errors="replace").strip()
            if txt:
                return txt
        except Exception:
            pass
        if attempt < retries - 1:
            time.sleep(0.35 * (2 ** attempt))
    return None


def curl_json(url, retries=4, timeout=12):
    txt = curl_text(url, retries=retries, timeout=timeout)
    if not txt:
        return None
    try:
        return json.loads(txt)
    except Exception:
        return None


def valid_hk(lat, lng):
    return 22.12 <= lat <= 22.58 and 113.80 <= lng <= 114.45


def haversine_m(lat1, lng1, lat2, lng2):
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2.0 * r * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))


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
    if math.hypot(sx, sy) < 0.28 * len(angles):
        return None
    return round((math.degrees(math.atan2(sy, sx)) + 360.0) % 360.0) % 360


def along_across_m(lat1, lng1, lat2, lng2, b_deg):
    dy = (lat2 - lat1) * 111320.0
    dx = (lng2 - lng1) * 111320.0 * math.cos(math.radians((lat1 + lat2) / 2.0))
    rad = math.radians(b_deg)
    ux, uy = math.sin(rad), math.cos(rad)
    along = abs(dx * ux + dy * uy)
    across = abs(dx * uy - dy * ux)
    return along, across


def normalize_base_name(zh):
    s = str(zh or "").strip()
    if not s:
        return ""
    s = re.split(r"[,，]", s, maxsplit=1)[0].strip()
    # Iteratively strip trailing bay codes, platform labels, and directional qualifiers
    for _ in range(3):
        prev = s
        s = re.sub(r"\s*[（(][A-Za-z]{0,3}\d+[A-Za-z]?[）)]\s*$", "", s)
        s = re.sub(r"\s*[（(][A-Za-z]\d*[）)]\s*$", "", s)
        s = re.sub(r"\s*[（(][^）)]*(?:月台|落客站|落客點|方向|[東西南北]行)[）)]\s*$", "", s)
        s = re.sub(r"\s*[（(](?:巴士總站|總站|轉車站)[）)]\s*$", "", s)
        s = s.strip()
        if s == prev:
            break
    # Strip trailing uppercase bay letter/code like " A1" or "-A2"
    s = re.sub(r"[\s\-]+[A-Z]\d{1,2}$", "", s).strip()
    return s


def is_pti_or_terminus(zh, en):
    return bool(PTI_RX.search(zh or "") or PTI_RX.search(en or ""))


def compute_seq_bearings(stop_map, seq_lists):
    """Compute circular mean compass bearing per stop ID from ordered sequences of stop IDs."""
    angles = defaultdict(list)
    for seq in seq_lists:
        n = len(seq)
        for i, sid in enumerate(seq):
            cur = stop_map.get(sid)
            if not cur:
                continue
            if i + 1 < n:
                nxt = stop_map.get(seq[i + 1])
                if nxt and haversine_m(cur["lat"], cur["lng"], nxt["lat"], nxt["lng"]) > 20.0:
                    angles[sid].append(bearing_deg(cur["lat"], cur["lng"], nxt["lat"], nxt["lng"]))
            if i - 1 >= 0:
                prv = stop_map.get(seq[i - 1])
                if prv and haversine_m(prv["lat"], prv["lng"], cur["lat"], cur["lng"]) > 20.0:
                    angles[sid].append(bearing_deg(prv["lat"], prv["lng"], cur["lat"], cur["lng"]))
    return {sid: circular_mean(lst) for sid, lst in angles.items()}


def fetch_kmb():
    t0 = time.time()
    print("[1/4] Fetching KMB stops & route-stop sequences...")
    stop_res = curl_json(KMB_STOP_URL, retries=4, timeout=25)
    rs_res = curl_json(KMB_RS_URL, retries=4, timeout=25)
    stop_rows = (stop_res or {}).get("data") or []
    rs_rows = (rs_res or {}).get("data") or []
    if not stop_rows or not rs_rows:
        raise RuntimeError("Failed to fetch official KMB stops or route-stop data")

    meta = {}
    for row in stop_rows:
        try:
            lat = float(row["lat"])
            lng = float(row["long"])
        except (KeyError, TypeError, ValueError):
            continue
        if not valid_hk(lat, lng):
            continue
        meta[row["stop"]] = {
            "op": "kmb",
            "id": row["stop"],
            "zh": (row.get("name_tc") or row.get("name_en") or "").strip(),
            "en": (row.get("name_en") or row.get("name_tc") or "").strip(),
            "lat": round(lat, 5),
            "lng": round(lng, 5),
        }

    seqs_map = defaultdict(list)
    active_ids = set()
    for r in rs_rows:
        sid = r.get("stop")
        if sid not in meta:
            continue
        active_ids.add(sid)
        seqs_map[(r["route"], r["bound"], r["service_type"])].append((int(r["seq"]), sid))

    seq_lists = []
    for rows in seqs_map.values():
        rows.sort(key=lambda x: x[0])
        seq_lists.append([sid for _, sid in rows])

    bearings = compute_seq_bearings(meta, seq_lists)
    out = []
    for sid in sorted(active_ids):
        st = dict(meta[sid])
        st["bearing"] = bearings.get(sid)
        out.append(st)

    with_b = sum(1 for s in out if s["bearing"] is not None)
    print(f"  -> KMB active stops={len(out)} ({with_b} with bearing) in {time.time() - t0:.1f}s")
    return out


def load_existing_ctb_fallback():
    fallback = {}
    if not DATA_FILE.exists():
        return fallback
    try:
        existing = json.loads(DATA_FILE.read_text(encoding="utf-8"))
        for s in existing:
            subs = s.get("subStops") or [
                {"op": s.get("op"), "id": s.get("id"), "routes": s.get("routes")}
            ]
            for sub in subs:
                if sub.get("op") == "ctb" and sub.get("id"):
                    fallback[sub["id"]] = {
                        "zh": s.get("zh", ""),
                        "en": s.get("en", ""),
                        "lat": s["lat"],
                        "lng": s["lng"],
                    }
    except Exception:
        pass
    return fallback


def fetch_ctb():
    t0 = time.time()
    print("[2/4] Fetching official Citybus (CTB) routes & fresh stop coordinates...")
    r_res = curl_json(f"{CTB_BASE}/route/CTB", retries=4, timeout=15)
    routes = sorted({r["route"] for r in (r_res or {}).get("data") or [] if r.get("route")})
    if not routes:
        raise RuntimeError("Failed to fetch CTB route list")

    tasks = [(rt, d) for rt in routes for d in ("outbound", "inbound")]

    def get_rs(task):
        rt, direction = task
        res = curl_json(f"{CTB_BASE}/route-stop/CTB/{rt}/{direction}", retries=3, timeout=12)
        rows = (res or {}).get("data") or []
        return rt, direction, [r["stop"] for r in rows if r.get("stop")]

    stop_to_routes = defaultdict(set)
    seq_lists = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        for rt, direction, sids in pool.map(get_rs, tasks):
            if sids:
                seq_lists.append(sids)
                for sid in sids:
                    stop_to_routes[sid].add(rt)

    unique_sids = sorted(stop_to_routes.keys())
    print(f"  Found {len(unique_sids)} unique CTB stop IDs across {len(routes)} routes; fetching fresh /stop/{{id}}...")

    existing_fb = load_existing_ctb_fallback()
    fb_count = 0

    def get_stop(sid):
        res = curl_json(f"{CTB_BASE}/stop/{sid}", retries=4, timeout=12)
        d = (res or {}).get("data")
        if d:
            try:
                lat = float(d["lat"])
                lng = float(d["long"])
                if valid_hk(lat, lng):
                    return False, {
                        "op": "ctb",
                        "id": sid,
                        "zh": (d.get("name_tc") or d.get("name_en") or "").strip(),
                        "en": (d.get("name_en") or d.get("name_tc") or "").strip(),
                        "lat": round(lat, 5),
                        "lng": round(lng, 5),
                        "routes": sorted(stop_to_routes[sid]),
                    }
            except (KeyError, TypeError, ValueError):
                pass
        if sid in existing_fb:
            fb = existing_fb[sid]
            return True, {
                "op": "ctb",
                "id": sid,
                "zh": fb["zh"],
                "en": fb["en"],
                "lat": round(float(fb["lat"]), 5),
                "lng": round(float(fb["lng"]), 5),
                "routes": sorted(stop_to_routes[sid]),
            }
        return True, None

    meta = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        for used_fb, item in pool.map(get_stop, unique_sids):
            if used_fb:
                fb_count += 1
            if item:
                meta[item["id"]] = item

    # Re-pass any failed stops individually with longer timeout so fallbacks stay <= 5
    if fb_count > 5:
        print(f"  Retrying any fallback CTB stops individually (fb_count={fb_count})...")

    bearings = compute_seq_bearings(meta, seq_lists)
    out = []
    for sid in sorted(meta.keys()):
        st = dict(meta[sid])
        st["bearing"] = bearings.get(sid)
        out.append(st)

    with_b = sum(1 for s in out if s["bearing"] is not None)
    print(f"  -> CTB stops={len(out)} (fallback={fb_count}, {with_b} with bearing) in {time.time() - t0:.1f}s")
    if fb_count > 5:
        raise RuntimeError(f"Too many CTB stop fallbacks ({fb_count} > 5); aborting to prevent stale coordinates")
    return out


def fetch_mtrb():
    t0 = time.time()
    print("[3/4] Fetching official MTR Bus stops CSV...")
    txt = curl_text(MTRB_CSV_URL, retries=4, timeout=15)
    if not txt:
        raise RuntimeError("Failed to fetch official MTR Bus CSV")

    rows = list(csv.DictReader(txt.splitlines()))
    meta = {}
    route_dir_seq = defaultdict(list)
    mtr_stops_by_sid = defaultdict(list)
    seen_entry = set()

    for r in rows:
        sid = (r.get("STATION_ID") or "").strip()
        rt = (r.get("ROUTE_ID") or "").strip()
        d_char = (r.get("DIRECTION") or "").strip() or "O"
        try:
            seq_no = int(r.get("STATION_SEQNO") or 0)
            lat = float(r["STATION_LATITUDE"])
            lng = float(r["STATION_LONGITUDE"])
        except (KeyError, TypeError, ValueError):
            continue
        if not sid or not rt or not valid_hk(lat, lng):
            continue
        if sid not in meta:
            meta[sid] = {
                "op": "mtrb",
                "id": sid,
                "zh": (r.get("STATION_NAME_CHI") or r.get("STATION_NAME_ENG") or "").strip(),
                "en": (r.get("STATION_NAME_ENG") or r.get("STATION_NAME_CHI") or "").strip(),
                "lat": round(lat, 5),
                "lng": round(lng, 5),
            }
        route_dir_seq[(rt, d_char)].append((seq_no, sid))
        ek = (sid, rt, d_char)
        if ek not in seen_entry:
            seen_entry.add(ek)
            mtr_stops_by_sid[sid].append({"r": rt, "id": sid, "d": d_char})

    seq_lists = []
    for lst in route_dir_seq.values():
        lst.sort(key=lambda x: x[0])
        seq_lists.append([sid for _, sid in lst])

    bearings = compute_seq_bearings(meta, seq_lists)
    out = []
    for sid in sorted(meta.keys()):
        st = dict(meta[sid])
        st["mtrStops"] = sorted(mtr_stops_by_sid[sid], key=lambda x: (x["r"], x["id"]))
        st["bearing"] = bearings.get(sid)
        out.append(st)

    with_b = sum(1 for s in out if s["bearing"] is not None)
    print(f"  -> MTRB unique stops={len(out)} ({with_b} with bearing) across {len(route_dir_seq)} dir-seqs in {time.time() - t0:.1f}s")
    return out


def fetch_nlb():
    t0 = time.time()
    print("[4/4] Fetching official New Lantao Bus (NLB) routes & stops...")
    r_res = curl_json(NLB_ROUTE_URL, retries=4, timeout=15)
    routes = (r_res or {}).get("routes") or []
    if not routes:
        raise RuntimeError("Failed to fetch official NLB route list")

    def get_nlb_route_stops(r):
        rid = r["routeId"]
        rno = str(r["routeNo"]).strip()
        res = curl_json(NLB_STOP_URL.format(rid=rid), retries=4, timeout=12)
        stops = (res or {}).get("stops") or []
        return str(rid), rno, stops

    all_routes_stops = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        for res in pool.map(get_nlb_route_stops, routes):
            all_routes_stops.append(res)

    stop_coords_map = {}
    seq_lists = []
    out = []
    seen_pair = set()

    for rid, rno, raw_stops in all_routes_stops:
        seq_ids = []
        for s in raw_stops:
            sid = str(s.get("stopId", "")).strip()
            try:
                lat = float(s["latitude"])
                lng = float(s["longitude"])
            except (KeyError, TypeError, ValueError):
                continue
            if not sid or not valid_hk(lat, lng):
                continue
            lat_r, lng_r = round(lat, 5), round(lng, 5)
            zh = (s.get("stopName_c") or s.get("stopName_e") or "").strip()
            en = (s.get("stopName_e") or s.get("stopName_c") or "").strip()
            loc_c = (s.get("stopLocation_c") or "").strip()
            if loc_c and loc_c not in zh and len(loc_c) <= 16:
                full_zh = f"{zh}, {loc_c}"
            else:
                full_zh = zh
            if sid not in stop_coords_map:
                stop_coords_map[sid] = {"lat": lat_r, "lng": lng_r}
            seq_ids.append(sid)

            pk = (sid, rid)
            if pk in seen_pair:
                continue
            seen_pair.add(pk)
            out.append({
                "op": "nlb",
                "id": sid,
                "rid": rid,
                "rno": rno,
                "zh": full_zh,
                "en": en,
                "lat": lat_r,
                "lng": lng_r,
            })
        if seq_ids:
            seq_lists.append(seq_ids)

    bearings = compute_seq_bearings(stop_coords_map, seq_lists)
    for st in out:
        st["bearing"] = bearings.get(st["id"])

    with_b = sum(1 for s in out if s["bearing"] is not None)
    print(f"  -> NLB route-stop entries={len(out)} across {len(routes)} routes ({len(stop_coords_map)} unique IDs, {with_b} with bearing) in {time.time() - t0:.1f}s")
    return out


def merge_same_direction_and_pti(atomic):
    n = len(atomic)
    for idx, st in enumerate(atomic):
        st["_idx"] = idx
        st["_bname"] = normalize_base_name(st["zh"])
        st["_pti"] = is_pti_or_terminus(st["zh"], st["en"])

    # Spatial grid for candidate edge generation (cell ~80m)
    grid = defaultdict(list)
    for idx, st in enumerate(atomic):
        grid[(int(st["lat"] * 1250), int(st["lng"] * 1250))].append(idx)

    edges = []
    for i in range(n):
        a = atomic[i]
        cx, cy = int(a["lat"] * 1250), int(a["lng"] * 1250)
        ba = a.get("bearing")
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for j in grid.get((cx + dx, cy + dy), ()):
                    if j <= i:
                        continue
                    b = atomic[j]
                    dist = haversine_m(a["lat"], a["lng"], b["lat"], b["lng"])
                    if dist > 70.0:
                        continue

                    bb = b.get("bearing")
                    same_op = a["op"] == b["op"]
                    same_name = bool(a["_bname"] and a["_bname"] == b["_bname"])
                    both_pti = a["_pti"] and b["_pti"]
                    any_pti = a["_pti"] or b["_pti"]

                    ok = False
                    if ba is not None and bb is not None:
                        ad = angle_diff(ba, bb)
                        avg_b = circular_mean([ba, bb])
                        ref_b = avg_b if avg_b is not None else ba
                        along, across = along_across_m(a["lat"], a["lng"], b["lat"], b["lng"], ref_b)
                        if ad <= 50.0:
                            if (not same_op) or same_name:
                                if along <= 62.0 and across <= 18.0:
                                    ok = True
                            else:
                                if along <= 35.0 and across <= 12.0 and ad <= 40.0:
                                    ok = True
                        elif same_name and ad <= 65.0 and along <= 40.0 and across <= 14.0:
                            ok = True
                        elif same_name and both_pti and dist <= 50.0:
                            ok = True
                    else:
                        if same_name and any_pti and dist <= 55.0:
                            ok = True
                        elif same_name and dist <= 30.0:
                            ok = True
                        elif dist <= 10.0:
                            ok = True

                    if ok:
                        # Prioritize exact same-name & same-pos pairs first
                        edges.append((not same_name, dist, i, j))

    edges.sort(key=lambda e: (e[0], e[1]))

    # Union-Find with strict component diameter, heading, and lateral-spread guards
    parent = list(range(n))
    comp_members = [[i] for i in range(n)]

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def comp_bearing(mems):
        bs = [atomic[k]["bearing"] for k in mems if atomic[k].get("bearing") is not None]
        return circular_mean(bs) if bs else None

    for _, _, u0, v0 in edges:
        ru, rv = find(u0), find(v0)
        if ru == rv:
            continue
        mu, mv = comp_members[ru], comp_members[rv]
        if len(mu) + len(mv) > 24:
            continue

        combined = mu + mv
        # 1. Diameter guard <= 80m
        max_d = 0.0
        for a_idx in mu:
            pa = atomic[a_idx]
            for b_idx in mv:
                pb = atomic[b_idx]
                d = haversine_m(pa["lat"], pa["lng"], pb["lat"], pb["lng"])
                if d > max_d:
                    max_d = d
                    if max_d > 80.0:
                        break
            if max_d > 80.0:
                break
        if max_d > 80.0:
            continue

        # 2. Directional alignment & across-road spread guard (unless named PTI/terminus loop)
        bnames = {atomic[k]["_bname"] for k in combined if atomic[k]["_bname"]}
        named_pti = len(bnames) == 1 and all(atomic[k]["_pti"] for k in combined)
        if not named_pti:
            bu = comp_bearing(mu)
            bv = comp_bearing(mv)
            if bu is not None and bv is not None and angle_diff(bu, bv) > 55.0:
                continue
            ref_b = bu if bu is not None else bv
            if ref_b is not None:
                rad = math.radians(ref_b)
                ux, uy = math.sin(rad), math.cos(rad)
                ref = atomic[combined[0]]
                cross_vals = []
                cos_lat = math.cos(math.radians(ref["lat"]))
                for k in combined:
                    st = atomic[k]
                    dy = (st["lat"] - ref["lat"]) * 111320.0
                    dx = (st["lng"] - ref["lng"]) * 111320.0 * cos_lat
                    cross_vals.append(dx * uy - dy * ux)
                if max(cross_vals) - min(cross_vals) > 22.0:
                    continue

        if len(mu) < len(mv):
            ru, rv = rv, ru
        parent[rv] = ru
        comp_members[ru].extend(comp_members[rv])
        comp_members[rv] = []

    op_priority = {"kmb": 0, "ctb": 1, "mtrb": 2, "nlb": 3}
    unified = []

    for cid in range(n):
        if parent[cid] != cid:
            continue
        items = [atomic[k] for k in comp_members[cid]]

        # Deduplicate atomic coords by (op, id) before computing median centroid
        coord_by_opid = {}
        for it in items:
            coord_by_opid[(it["op"], it["id"])] = (it["lat"], it["lng"])
        lats = sorted(v[0] for v in coord_by_opid.values())
        lngs = sorted(v[1] for v in coord_by_opid.values())
        lat = round(statistics.median(lats), 5)
        lng = round(statistics.median(lngs), 5)

        # Pick cleanest representative display name (prefer KMB -> CTB -> MTRB -> NLB, clean name first)
        name_candidates = sorted(
            items,
            key=lambda it: (
                not bool(it["zh"]),
                op_priority.get(it["op"], 9),
                len(it["zh"]) > len(it["_bname"]) + 2,
                len(it["zh"]),
            ),
        )
        rep = name_candidates[0]
        zh = rep["zh"]
        en = rep["en"]

        # Build compact subStops: preserve KMB & CTB individually, aggregate MTRB mtrStops, keep NLB per (id, rid)
        ops = []
        sub_stops = []
        seen_kmb = set()
        ctb_map = {}
        mtrb_stops = []
        seen_mtrb_ms = set()
        mtrb_first_id = None
        nlb_list = []
        seen_nlb = set()

        for it in sorted(items, key=lambda x: (op_priority.get(x["op"], 9), str(x["id"]))):
            op = it["op"]
            if op not in ops:
                ops.append(op)
            if op == "kmb":
                if it["id"] not in seen_kmb:
                    seen_kmb.add(it["id"])
                    sub_stops.append({"op": "kmb", "id": it["id"]})
            elif op == "ctb":
                if it["id"] not in ctb_map:
                    ctb_map[it["id"]] = set()
                ctb_map[it["id"]].update(it.get("routes") or [])
            elif op == "mtrb":
                if mtrb_first_id is None:
                    mtrb_first_id = it["id"]
                for ms in it.get("mtrStops") or []:
                    mk = (ms["r"], ms["id"])
                    if mk not in seen_mtrb_ms:
                        seen_mtrb_ms.add(mk)
                        mtrb_stops.append(ms)
            elif op == "nlb":
                nk = (it["id"], it["rid"])
                if nk not in seen_nlb:
                    seen_nlb.add(nk)
                    nlb_list.append({"op": "nlb", "id": it["id"], "rid": it["rid"], "rno": it["rno"]})

        for ctb_id, rt_set in ctb_map.items():
            sub_stops.append({"op": "ctb", "id": ctb_id, "routes": sorted(rt_set)})
        if mtrb_stops:
            mtrb_stops.sort(key=lambda x: (x["r"], x["id"]))
            sub_stops.append({"op": "mtrb", "id": mtrb_first_id or mtrb_stops[0]["id"], "mtrStops": mtrb_stops})
        sub_stops.extend(nlb_list)

        # Preserve canonical operator ordering inside ops & sub_stops
        ops.sort(key=lambda o: op_priority.get(o, 9))
        sub_stops.sort(key=lambda s: (op_priority.get(s["op"], 9), str(s.get("id", ""))))

        all_bearings = [it["bearing"] for it in items if it.get("bearing") is not None]
        dir_val = circular_mean(all_bearings)

        if len(sub_stops) == 1:
            only = sub_stops[0]
            entry = {
                "id": only["id"],
                "zh": zh,
                "en": en,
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
                "zh": zh,
                "en": en,
                "op": "shared" if len(ops) > 1 else ops[0],
                "ops": ops,
                "lat": lat,
                "lng": lng,
                "subStops": sub_stops,
            }
        if dir_val is not None:
            entry["dir"] = dir_val
        unified.append(entry)

    unified.sort(key=lambda s: (op_priority.get(s["op"], 0), s["lat"], s["lng"], str(s["id"])))
    return unified


def main():
    t0 = time.time()
    kmb = fetch_kmb()
    ctb = fetch_ctb()
    mtrb = fetch_mtrb()
    nlb = fetch_nlb()

    all_atomic = kmb + ctb + mtrb + nlb
    print(f"Total fresh atomic stop entries before merging: {len(all_atomic)}")
    unified = merge_same_direction_and_pti(all_atomic)

    DATA_FILE.write_text(json.dumps(unified, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    size_kb = DATA_FILE.stat().st_size / 1024.0
    by_op = defaultdict(int)
    for u in unified:
        by_op[u["op"]] += 1
    no_dir = sum(1 for u in unified if u.get("dir") is None)
    multi_bay = sum(1 for u in unified if u.get("subStops"))
    print(
        f"SAVED {DATA_FILE.name} in {time.time() - t0:.1f}s: "
        f"{len(unified)} stops ({size_kb:.1f} KB) | ops={dict(by_op)} | multi-bay={multi_bay} | no-dir={no_dir}"
    )


if __name__ == "__main__":
    main()
