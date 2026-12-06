#!/usr/bin/env python3
"""
Build official Hong Kong BBQ Sites & Live Status dataset:
- AFCD Country Park BBQ Sites (CSDI WFS: afcd_rcd_1635132752214_22438)
- LCSD Beach & Park BBQ Sites (CSDI WFS: lcsd_rcd_1634540957025_61259 + LCSD JSON)
- AFCD Live Closed Facilities (CSDI WFS: afcd_rcd_1728897009646_22480)
Output: public/data/hk-bbq-sites.json
"""
import json
import os
import re
import urllib.request
from datetime import datetime, timezone, timedelta

AFCD_BBQ_WFS = 'https://portal.csdi.gov.hk/server/services/common/afcd_rcd_1635132752214_22438/MapServer/WFSServer?service=wfs&request=GetFeature&typenames=csdi:BarbecueSitesincludeWheelchairSite_BarbecueSites_Ext_GDB&outputFormat=geojson&count=500'
LCSD_BBQ_WFS = 'https://portal.csdi.gov.hk/server/services/common/lcsd_rcd_1634540957025_61259/MapServer/WFSServer?service=wfs&request=GetFeature&typenames=csdi:LCSD_BBQ&outputFormat=geojson&count=500'
AFCD_CLOSED_WFS = 'https://portal.csdi.gov.hk/server/services/common/afcd_rcd_1728897009646_22480/MapServer/WFSServer?service=wfs&request=GetFeature&typenames=csdi:CPISDBOCLOSED_FACILITY_IN_CP_GDB&outputFormat=geojson&count=500'
LCSD_JSON_URL = 'https://www.lcsd.gov.hk/datagovhk/facility/facility-bbqs.json'

OUT_PATH = os.path.join(os.path.dirname(__file__), '..', 'public', 'data', 'hk-bbq-sites.json')


def fetch_json(url, timeout=20):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode('utf-8-sig'))


def main():
    # 1. Live AFCD Closed Facilities
    closed_bbqs = []
    try:
        cl_geo = fetch_json(AFCD_CLOSED_WFS)
        for f in cl_geo.get('features', []):
            p = f.get('properties', {})
            ftype = f"{p.get('FACILITY_TYPE_TC','')} {p.get('FACILITY_TYPE_EN','')}".lower()
            if '燒烤' in ftype or 'bbq' in ftype or 'barbecue' in ftype:
                closed_bbqs.append({
                    'locZh': (p.get('LOCATION_TC') or '').strip(),
                    'locEn': (p.get('LOCATION_EN') or '').strip(),
                    'statusZh': (p.get('STATUS_TC') or '暫時關閉').strip(),
                    'statusEn': (p.get('STATUS_EN') or 'Temporarily Closed').strip(),
                    'reasonZh': (p.get('REMARKS_TC') or p.get('REASON_TC') or '').strip(),
                    'reasonEn': (p.get('REMARKS_EN') or p.get('REASON_EN') or '').strip(),
                    'coords': (f.get('geometry') or {}).get('coordinates') or [],
                })
    except Exception as ex:
        print('Warning: AFCD closed facilities fetch skipped:', ex)

    def match_closed(name_zh, name_en, lat, lng):
        for c in closed_bbqs:
            if c['locZh'] and (c['locZh'] in name_zh or name_zh in c['locZh']):
                return c
            if c['coords'] and len(c['coords']) >= 2:
                if abs(c['coords'][1] - lat) < 0.0012 and abs(c['coords'][0] - lng) < 0.0012:
                    return c
        return None

    items = []

    # 2. AFCD Country Park BBQ Sites
    afcd_geo = fetch_json(AFCD_BBQ_WFS)
    for idx, f in enumerate(afcd_geo.get('features', [])):
        g = f.get('geometry') or {}
        coords = g.get('coordinates') or []
        if len(coords) < 2:
            continue
        lng, lat = round(float(coords[0]), 6), round(float(coords[1]), 6)
        p = f.get('properties', {})
        zh = (p.get('SITE_NAME_TC') or p.get('BARBECUE_AREA_TC') or '').strip()
        en = (p.get('SITE_NAME_EN') or p.get('BARBECUE_AREA_EN') or zh).strip()
        cp_zh = (p.get('COUNTRY_PARK_TC') or '').strip()
        cp_en = (p.get('COUNTRY_PARK_EN') or '').strip()
        if not zh:
            continue
        wc = '無障礙' in zh or 'wheelchair' in en.lower() or str(p.get('WHEELCHAIR_ACCESS', '')).lower() in ('y', 'yes', '1', 'true')
        cl = match_closed(zh, en, lat, lng)
        items.append({
            'id': f'bbq-afcd-{idx+1}',
            'cat': 'afcd',
            'zh': zh,
            'en': en,
            'parkZh': cp_zh,
            'parkEn': cp_en,
            'addrZh': cp_zh or zh,
            'addrEn': cp_en or en,
            'lat': lat,
            'lng': lng,
            'wheelchair': wc,
            'status': 'closed' if cl else 'open',
            'statusZh': cl['statusZh'] if cl else '正常開放（24小時 · 免費使用）',
            'statusEn': cl['statusEn'] if cl else 'Open (24h · Free Public Use)',
            'noteZh': cl['reasonZh'] if cl and cl['reasonZh'] else '漁護署郊野公園燒烤場，免預約先到先得；請帶走垃圾並小心山火。',
            'noteEn': cl['reasonEn'] if cl and cl['reasonEn'] else 'AFCD Country Park BBQ site, first-come first-served. Keep countryside clean & prevent hill fires.',
            'hoursZh': '24小時開放（免費）',
            'hoursEn': 'Open 24 Hours (Free)',
            'phone': '1823',
        })

    # 3. LCSD Beach & Park BBQ Sites (enrich with facility-bbqs.json if reachable)
    lcsd_extra = {}
    try:
        arr = fetch_json(LCSD_JSON_URL, timeout=15)
        for r in arr:
            k = (r.get('Name_cn') or '').strip()
            if k:
                lcsd_extra[k] = r
    except Exception:
        pass

    lcsd_geo = fetch_json(LCSD_BBQ_WFS)
    for idx, f in enumerate(lcsd_geo.get('features', [])):
        g = f.get('geometry') or {}
        coords = g.get('coordinates') or []
        if len(coords) < 2:
            continue
        lng, lat = round(float(coords[0]), 6), round(float(coords[1]), 6)
        p = f.get('properties', {})
        zh = (p.get('NameTC') or p.get('NAME_TC') or '').strip()
        en = (p.get('NameEN') or p.get('NAME_EN') or zh).strip()
        addr_zh = (p.get('AddressTC') or p.get('ADDRESS_TC') or '').strip()
        addr_en = (p.get('AddressEN') or p.get('ADDRESS_EN') or '').strip()
        if not zh:
            continue
        ext = lcsd_extra.get(zh, {})
        pits = ext.get('Facilities_cn') or ''
        hours_zh = ext.get('Opening_hours_cn') or '每日開放（免費先到先得）'
        hours_en = ext.get('Opening_hours_en') or 'Open Daily (Free, first-come first-served)'
        phone = ext.get('Phone') or ''
        items.append({
            'id': f'bbq-lcsd-{idx+1}',
            'cat': 'lcsd',
            'zh': zh,
            'en': en,
            'parkZh': '康文署泳灘／公園燒烤區',
            'parkEn': 'LCSD Beach / Park BBQ Area',
            'addrZh': addr_zh or zh,
            'addrEn': addr_en or en,
            'lat': lat,
            'lng': lng,
            'wheelchair': False,
            'status': 'open',
            'statusZh': '正常開放（康文署轄下免費使用）',
            'statusEn': 'Open (LCSD Free Public BBQ Area)',
            'noteZh': pits or '康文署泳灘／公園燒烤場，配備燒烤爐及洗手間，免費先到先得。',
            'noteEn': ext.get('Facilities_en') or 'LCSD public beach/park BBQ area with pits & restrooms, free first-come first-served.',
            'hoursZh': hours_zh,
            'hoursEn': hours_en,
            'phone': phone,
        })

    hkt = timezone(timedelta(hours=8))
    counts = {
        'total': len(items),
        'afcd': sum(1 for x in items if x['cat'] == 'afcd'),
        'lcsd': sum(1 for x in items if x['cat'] == 'lcsd'),
        'open': sum(1 for x in items if x['status'] == 'open'),
        'closed': sum(1 for x in items if x['status'] == 'closed'),
    }
    out = {
        'generatedAt': datetime.now(hkt).strftime('%Y-%m-%d %H:%M HKT'),
        'counts': counts,
        'items': items,
    }
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, 'w', encoding='utf-8') as fp:
        json.dump(out, fp, ensure_ascii=False, separators=(',', ':'))
    print(f'Wrote {OUT_PATH} ({os.path.getsize(OUT_PATH)/1024:.1f} KB) | {counts}')


if __name__ == '__main__':
    main()
