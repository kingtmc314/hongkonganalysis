#!/usr/bin/env python3
"""Build public/data/hk-transit-digest.json for 港脈通 HK Pulse "Transit Guide" drawer.

Sections
  monthly      — TD Monthly Traffic & Transport Digest (data.gov.hk CSV):
                 patronage by operator (table 2.1S), cross-harbour (2.4), tunnel flows (3.1/3.2/3.3),
                 road accidents (7.1), licensed vehicles (4.1a), driving-test waits (5.3a), key stats (1.1)
  notices      — public-transport route changes / special traffic arrangements
                 (GovHK press releases, last 30 days + TD Special Traffic News), merged with history (60 days)
  routeDiff    — KMB/LWB + Citybus live route list vs previous snapshot → new / withdrawn routes (90-day history)
"""
import csv
import calendar
import io
import json
import re
import ssl
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "data" / "hk-transit-digest.json"
ROUTE_INDEX = ROOT / "public" / "data" / "hk-route-index.json"
SNAPSHOT = ROOT / "public" / "data" / "hk-route-snapshot.json"
HKT = timezone(timedelta(hours=8))
UA = {"User-Agent": "Mozilla/5.0 (HKPulse transit digest bot)"}
CTX = ssl.create_default_context()
TD_CSV = "https://www.td.gov.hk/datagovhk_tis/mttd-csv/tc/{}_tc.csv"


def http_get(url, timeout=40):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout, context=CTX) as r:
        return r.read()


def td_rows(table):
    try:
        raw = http_get(TD_CSV.format(table)).decode("utf-8-sig", errors="replace")
        if raw.lstrip().startswith("<"):
            return []
        return list(csv.DictReader(io.StringIO(raw)))
    except Exception as e:  # noqa: BLE001
        print(f"[warn] {table}: {e}")
        return []


def num(v):
    try:
        return float(str(v).replace(",", ""))
    except (TypeError, ValueError):
        return None


def days_in(ym):
    return calendar.monthrange(int(ym[:4]), int(ym[4:6]))[1]


OPERATOR_META = {
    "MTRC|Local": ("港鐵本地線", "MTR Local Lines", "rail", "#0075c2"),
    "MTRC|Airport": ("機場快綫", "Airport Express", "rail", "#00888a"),
    "MTRC|LRT": ("輕鐵", "Light Rail", "rail", "#d97706"),
    "HKT|": ("電車", "Tram", "rail", "#047857"),
    "KMB|": ("九巴", "KMB", "bus", "#dc2626"),
    "CTB|": ("城巴", "Citybus", "bus", "#f59e0b"),
    "NWFB|": ("新巴 (已併入城巴)", "NWFB (merged)", "bus", "#7c3aed"),
    "LWB|": ("龍運", "Long Win", "bus", "#ea580c"),
    "NLB|": ("嶼巴", "NLB", "bus", "#0d9488"),
    "GMB|": ("綠色專線小巴", "Green Minibus", "minibus", "#16a34a"),
    "RMB|": ("紅色公共小巴", "Red Minibus", "minibus", "#b91c1c"),
    "TAX|": ("的士", "Taxi", "taxi", "#e11d48"),
    "RS|": ("居民巴士", "Residents' Service", "bus", "#64748b"),
    "LRB|": ("港鐵巴士", "MTR Bus", "bus", "#0284c7"),
    "STF|": ("天星小輪", "Star Ferry", "ferry", "#166534"),
    "NWFF|": ("新渡輪", "Sun Ferry", "ferry", "#1d4ed8"),
    "LFS|": ("其他渡輪", "Other Ferries", "ferry", "#0369a1"),
}

TUNNEL_TABLES = {
    "table31a": ("紅磡海底隧道", "Cross-Harbour Tunnel"),
    "table31b": ("東區海底隧道", "Eastern Harbour Crossing"),
    "table31c": ("西區海底隧道", "Western Harbour Crossing"),
    "table32a": ("獅子山隧道", "Lion Rock Tunnel"),
    "table32b": ("香港仔隧道", "Aberdeen Tunnel"),
    "table32c": ("城門隧道", "Shing Mun Tunnels"),
    "table32d": ("將軍澳隧道", "Tseung Kwan O Tunnel"),
    "table32e": ("大老山隧道", "Tate's Cairn Tunnel"),
    "table32g": ("大欖隧道", "Tai Lam Tunnel"),
    "table32i": ("尖山/沙田嶺隧道", "Eagle's Nest & Sha Tin Heights"),
    "table32k": ("長青隧道", "Cheung Tsing Tunnel"),
    "table32o": ("中環灣仔繞道", "Central-Wan Chai Bypass"),
    "table32r": ("屯門─赤鱲角隧道", "Tuen Mun-Chek Lap Kok Tunnel"),
    "table32s": ("將軍澳─藍田隧道", "TKO-Lam Tin Tunnel"),
    "table33a": ("青嶼幹線", "Lantau Link"),
    "table33c": ("昂船洲大橋", "Stonecutters Bridge"),
}


TEST_ZH = [
    ("Private Car Combined Tests", "私家車綜合考試"), ("Light Goods Vehicle Combined Tests", "輕型貨車綜合考試"),
    ("Private Car Partial Test", "私家車分段考試"), ("Light Goods Vehicle Partial Test", "輕型貨車分段考試"),
    ("Articulated Vehicle", "掛接式車輛"), ("Motor Cycle", "電單車"), ("Goods Vehicle", "貨車"),
    ("Private/Public Bus", "私家/公共巴士"), ("Public Light Bus", "公共小巴"),
    ("Taxi and Ride-hailing Vehicle", "的士及網約車"), ("Computer Written Test", "電腦筆試"),
    ("Medium", "中型"), ("Heavy", "重型"), ("Part B", "B部"), ("Part C", "C部"), ("Part A", "A部"),
]


def zh_test(name):
    out = name
    for en, zh in TEST_ZH:
        out = out.replace(en, zh)
    return out.replace(">", "・")


def build_monthly():
    out = {}
    # --- Patronage by operator (thousand / day) ---
    rows = td_rows("table21s")
    by_month = {}
    for r in rows:
        ym = r.get("年月", "")
        key = f"{r.get('公共交通營辦商類別', '')}|{r.get('鐵路類別', '')}"
        v = num(r.get("平均交通乘客人次"))
        if not ym or v is None:
            continue
        by_month.setdefault(ym, {})[key] = by_month.setdefault(ym, {}).get(key, 0) + v
    months = sorted(by_month)[-25:]
    if months:
        latest = months[-1]
        prev = months[-2] if len(months) > 1 else None
        yoy = f"{int(latest[:4]) - 1}{latest[4:]}"
        ops = []
        for key, (zh, en, mode, color) in OPERATOR_META.items():
            cur = by_month[latest].get(key)
            if cur is None:
                continue
            p = by_month.get(prev, {}).get(key) if prev else None
            y = by_month.get(yoy, {}).get(key)
            ops.append({
                "key": key, "zh": zh, "en": en, "mode": mode, "color": color,
                "dailyK": round(cur, 1),
                "momPct": round((cur - p) / p * 100, 1) if p else None,
                "yoyPct": round((cur - y) / y * 100, 1) if y else None,
            })
        ops.sort(key=lambda o: -o["dailyK"])
        trend = [{"ym": m, "totalK": round(sum(by_month[m].values()), 1),
                  "railK": round(sum(v for k, v in by_month[m].items() if k.split("|")[0] in ("MTRC", "HKT")), 1),
                  "busK": round(sum(v for k, v in by_month[m].items() if k.split("|")[0] in ("KMB", "CTB", "NWFB", "LWB", "NLB", "LRB", "RS")), 1)}
                 for m in months]
        mode_tot = {}
        for o in ops:
            mode_tot[o["mode"]] = mode_tot.get(o["mode"], 0) + o["dailyK"]
        out["patronage"] = {"latestMonth": latest, "operators": ops, "trend": trend,
                            "byMode": {k: round(v, 1) for k, v in mode_tot.items()},
                            "totalK": round(sum(by_month[latest].values()), 1)}

    # --- Tunnel / bridge average daily flows ---
    tunnels = []
    for table, (zh, en) in TUNNEL_TABLES.items():
        trs = td_rows(table)
        agg = {}
        for r in trs:
            ym = r.get("年月", "")
            v = num(r.get("車流量"))
            if ym and v is not None:
                agg[ym] = agg.get(ym, 0) + v
        if not agg:
            continue
        ms = sorted(agg)
        latest = ms[-1]
        yoy = f"{int(latest[:4]) - 1}{latest[4:]}"
        daily = agg[latest] / days_in(latest)
        ydaily = agg[yoy] / days_in(yoy) if yoy in agg else None
        tunnels.append({"id": table, "zh": zh, "en": en, "month": latest, "dailyVeh": round(daily),
                        "yoyPct": round((daily - ydaily) / ydaily * 100, 1) if ydaily else None,
                        "spark": [round(agg[m] / days_in(m)) for m in ms[-13:]]})
    tunnels.sort(key=lambda t: -t["dailyVeh"])
    out["tunnels"] = tunnels

    # --- Road accidents ---
    acc = td_rows("table71")
    acc_rows = []
    for r in acc[-13:]:
        f, s, sl = num(r.get("致命道路交通意外宗數")), num(r.get("嚴重道路交通意外宗數")), num(r.get("輕微道路交通意外宗數"))
        acc_rows.append({"ym": r.get("年月"), "fatal": int(f or 0), "serious": int(s or 0), "slight": int(sl or 0),
                         "total": int((f or 0) + (s or 0) + (sl or 0)),
                         "vehVeh": int(num(r.get("車撞車道路交通意外宗數")) or 0),
                         "vehPed": int(num(r.get("車撞行人道路交通意外宗數")) or 0)})
    out["accidents"] = acc_rows

    # --- Licensed vehicles (latest month totals by vehicle type) ---
    veh = td_rows("table41a")
    VEH = {"1": ("私家車", "Private Car"), "2": ("電單車", "Motorcycle"), "3": ("的士", "Taxi"),
           "5": ("貨車", "Goods Vehicle"), "11": ("巴士", "Bus"), "10": ("公共小巴", "Public Light Bus"),
           "9": ("私家小巴", "Private Light Bus"), "7": ("政府車輛", "Government")}
    if veh:
        latest = max(r.get("年月", "") for r in veh)
        tot, first = {}, {}
        for r in veh:
            if r.get("年月") != latest:
                continue
            t = r.get("車輛種類", "")
            tot[t] = tot.get(t, 0) + (num(r.get("已領牌車輛數目")) or 0)
            first[t] = first.get(t, 0) + (num(r.get("首次登記車輛數目")) or 0)
        out["vehicles"] = {"month": latest, "items": sorted([
            {"type": t, "zh": VEH.get(t, (f"類別{t}", f"Type {t}"))[0], "en": VEH.get(t, (t, t))[1],
             "licensed": int(v), "firstReg": int(first.get(t, 0))} for t, v in tot.items() if v > 0
        ], key=lambda x: -x["licensed"]), "total": int(sum(tot.values()))}

    # --- Driving test waiting time (government centres) ---
    dt = td_rows("table53a")
    if dt:
        latest = max(r.get("年月", "") for r in dt)
        waits = []
        for r in dt:
            if r.get("年月") != latest:
                continue
            vals = list(r.values())
            days = num(vals[-1]) if vals else None
            name = vals[3] if len(vals) > 3 else ""
            if days and name:
                waits.append({"test": name, "region": vals[2] if len(vals) > 2 else "", "waitDays": int(days)})
        dedup = {}
        for w in waits:
            dedup[w["test"]] = max(dedup.get(w["test"], 0), w["waitDays"])
        out["drivingTestWait"] = {"month": latest, "items": sorted(
            [{"test": k, "testZh": zh_test(k), "waitDays": v} for k, v in dedup.items()], key=lambda x: -x["waitDays"])[:12]}

    # --- Cross-harbour patronage ---
    ch = td_rows("table24")
    if ch:
        latest = max(r.get("年月", "") for r in ch)
        items = {}
        for r in ch:
            if r.get("年月") != latest:
                continue
            k = r.get("公共交通營辦商類別", "")
            vals = list(r.values())
            v = num(vals[-2]) if len(vals) >= 2 else None
            if v:
                items[k] = items.get(k, 0) + v
        out["crossHarbour"] = {"month": latest, "items": sorted(
            [{"op": k, "monthlyK": round(v, 1)} for k, v in items.items()], key=lambda x: -x["monthlyK"])}

    # --- Key annual indicators ---
    k11 = td_rows("table11")
    out["keyStats"] = [{"year": r.get("年份"), "dailyPassengers": num(r.get("平均交通乘客人次")),
                        "roadKm": num(r.get("道路總長度")),
                        "vehPer1000": round(num(r.get("每千人車輛擁有率")) or 0, 1),
                        "carPer1000": round(num(r.get("每千人私家車擁有率")) or 0, 1)} for r in k11[-8:]]
    return out


NOTICE_RE = re.compile(r"巴士|小巴|路線|改道|交通安排|特別交通|渡輪|港鐵|輕鐵|電車|封路|封閉|公共交通|隧道|轉乘|車站")
EXCLUDE_RE = re.compile(r"立法會|LCQ|罰款|販毒|判監|定罪")


def fetch_gov_notices(days=30):
    items = []
    today = datetime.now(HKT).date()
    pat = re.compile(r'href="(/gia/general/(\d{6})/(\d{2})/P\d+\.htm)">(?:<span>)?([^<]+)')
    for i in range(days):
        d = today - timedelta(days=i)
        url = f"https://www.info.gov.hk/gia/general/{d:%Y%m}/{d:%d}c.htm"
        try:
            html = http_get(url, timeout=20).decode("utf-8", errors="replace")
        except Exception:  # noqa: BLE001
            continue
        for href, _ym, _dd, title in pat.findall(html):
            t = title.strip()
            if NOTICE_RE.search(t) and not EXCLUDE_RE.search(t):
                kind = "route" if re.search(r"巴士|小巴|路線|渡輪|電車|港鐵|輕鐵|轉乘", t) else "traffic"
                items.append({"id": href.rsplit("/", 1)[-1].replace(".htm", ""), "date": d.isoformat(),
                              "title": t, "url": "https://www.info.gov.hk" + href,
                              "source": "政府新聞公報", "kind": kind})
    return items


def fetch_td_special_news():
    items = []
    try:
        xml = http_get("https://resource.data.one.gov.hk/td/tc/specialtrafficnews.xml").decode("utf-8", errors="replace")
    except Exception as e:  # noqa: BLE001
        print(f"[warn] TD STN: {e}")
        return items
    for m in re.findall(r"<message>(.*?)</message>", xml, re.S):
        def g(tag):
            mm = re.search(rf"<{tag}>(.*?)</{tag}>", m, re.S)
            return re.sub(r"<!\[CDATA\[|\]\]>", "", mm.group(1)).strip() if mm else ""
        txt = g("ChinShort") or g("ChinText")
        if not txt or not re.search(r"巴士|小巴|改道|路線|渡輪|港鐵|輕鐵|電車", txt):
            continue
        ref = g("ReferenceDate")
        date = ""
        mm = re.search(r"(\d{4})/(\d{1,2})/(\d{1,2})", ref)
        if mm:
            date = f"{mm.group(1)}-{int(mm.group(2)):02d}-{int(mm.group(3)):02d}"
        items.append({"id": "td-" + (g("msgID") or str(abs(hash(txt)))), "date": date or datetime.now(HKT).date().isoformat(),
                      "title": txt[:160], "url": "https://www.td.gov.hk/tc/special_news/trafficnews.htm",
                      "source": "運輸署特別交通消息", "kind": "route"})
    return items


def fetch_live_route_keys():
    keys = {}
    try:
        kmb = json.loads(http_get("https://data.etabus.gov.hk/v1/transport/kmb/route/"))
        for r in kmb.get("data", []):
            k = f"kmb|{r['route']}|{r['bound']}|{r.get('service_type', '1')}"
            if r.get("service_type", "1") == "1":
                keys[f"kmb|{r['route']}|{r['bound']}"] = {"op": "kmb", "route": r["route"], "origZh": r.get("orig_tc", ""), "destZh": r.get("dest_tc", "")}
            del k
    except Exception as e:  # noqa: BLE001
        print(f"[warn] KMB routes: {e}")
    try:
        ctb = json.loads(http_get("https://rt.data.gov.hk/v2/transport/citybus/route/ctb"))
        for r in ctb.get("data", []):
            keys[f"ctb|{r['route']}|O"] = {"op": "ctb", "route": r["route"], "origZh": r.get("orig_tc", ""), "destZh": r.get("dest_tc", "")}
    except Exception as e:  # noqa: BLE001
        print(f"[warn] CTB routes: {e}")
    return keys


def snapshot_from_index():
    keys = {}
    try:
        for r in json.loads(ROUTE_INDEX.read_text(encoding="utf-8")):
            if r.get("op") == "kmb":
                keys[f"kmb|{r['route']}|{r.get('bound', 'O')}"] = {"op": "kmb", "route": r["route"], "origZh": r.get("origZh", ""), "destZh": r.get("destZh", "")}
            elif r.get("op") == "ctb":
                keys[f"ctb|{r['route']}|O"] = {"op": "ctb", "route": r["route"], "origZh": r.get("origZh", ""), "destZh": r.get("destZh", "")}
    except Exception as e:  # noqa: BLE001
        print(f"[warn] route index: {e}")
    return keys


def main():
    prev = {}
    if OUT.exists():
        try:
            prev = json.loads(OUT.read_text(encoding="utf-8"))
        except Exception:  # noqa: BLE001
            prev = {}
    now = datetime.now(HKT)
    today = now.date().isoformat()

    monthly = build_monthly()
    if not monthly.get("patronage") and prev.get("monthly"):
        monthly = prev["monthly"]

    # notices merge (keep 60 days)
    fresh = fetch_gov_notices() + fetch_td_special_news()
    merged = {n["id"]: n for n in prev.get("notices", [])}
    for n in fresh:
        merged[n["id"]] = n
    cutoff = (now.date() - timedelta(days=60)).isoformat()
    notices = sorted([n for n in merged.values() if n.get("date", "") >= cutoff], key=lambda n: n["date"], reverse=True)[:150]

    # route diff
    live = fetch_live_route_keys()
    base = {}
    if SNAPSHOT.exists():
        try:
            base = json.loads(SNAPSHOT.read_text(encoding="utf-8"))
        except Exception:  # noqa: BLE001
            base = {}
    base = base or prev.get("routeSnapshot") or snapshot_from_index()
    history = prev.get("routeDiff", [])
    if live and base:
        live_ops = {v["op"] for v in live.values()}
        added = [dict(v, change="new", date=today) for k, v in live.items() if k not in base]
        removed = [dict(v, change="withdrawn", date=today) for k, v in base.items() if k not in live and v["op"] in live_ops]
        seen = {(h["op"], h["route"], h.get("destZh", ""), h["change"]) for h in history}
        for item in added + removed:
            sig = (item["op"], item["route"], item.get("destZh", ""), item["change"])
            if sig not in seen:
                seen.add(sig)
                history.append(item)
    hcut = (now.date() - timedelta(days=90)).isoformat()
    history = sorted([h for h in history if h.get("date", "") >= hcut], key=lambda h: h["date"], reverse=True)[:200]

    out = {
        "updatedAt": now.isoformat(),
        "monthly": monthly,
        "notices": notices,
        "routeDiff": history,
        "routeCounts": {"kmb": sum(1 for v in live.values() if v["op"] == "kmb"),
                        "ctb": sum(1 for v in live.values() if v["op"] == "ctb")} if live else prev.get("routeCounts", {}),
    }
    if live or base:
        SNAPSHOT.write_text(json.dumps(live or base, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    p = monthly.get("patronage", {})
    print(f"wrote {OUT.name}: month={p.get('latestMonth')} ops={len(p.get('operators', []))} tunnels={len(monthly.get('tunnels', []))} "
          f"notices={len(notices)} diff={len(history)} routes={len(live)}")


if __name__ == "__main__":
    main()
