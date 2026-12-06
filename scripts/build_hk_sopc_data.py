#!/usr/bin/env python3
"""
Build official Hospital Authority Specialist Out-patient Clinic (SOPC)
waiting time & clinic directory JSON from official HA Open Data APIs:
- https://www.ha.org.hk/opendata/sop/sop-waiting-time-tc.json
- https://www.ha.org.hk/opendata/sop/sop-waiting-time-en.json
- https://www.ha.org.hk/opendata/facility-sop.json
Output: public/data/hk-sopc-waiting.json
"""
import json
import os
import re
import urllib.request
from datetime import datetime, timezone, timedelta

TC_URL = 'https://www.ha.org.hk/opendata/sop/sop-waiting-time-tc.json'
EN_URL = 'https://www.ha.org.hk/opendata/sop/sop-waiting-time-en.json'
FAC_URL = 'https://www.ha.org.hk/opendata/facility-sop.json'
CATARACT_URL = 'https://www.ha.org.hk/opendata/electivesurgery/elective-cataract-surgery-tc.json'
JOINT_URL = 'https://www.ha.org.hk/opendata/electivesurgery/elective-total-joint-replacement-surgery-tc.json'
AHOP_URL = 'https://www.ha.org.hk/opendata/ahop-attnd-tc.json'
OUT_PATH = os.path.join(os.path.dirname(__file__), '..', 'public', 'data', 'hk-sopc-waiting.json')

AH_META = {
    '物理治療': {'id': 'pt', 'zh': '物理治療', 'en': 'Physiotherapy', 'emoji': '🏃', 'color': '#0284c7', 'bg': '#f0f9ff', 'haGo': True, 'descZh': '針對痛症、骨科術後復康、中風復康、心肺復康及運動創傷治療（支援 HA Go 預約通遞交醫管局轉介信）。', 'descEn': 'Musculoskeletal pain, post-op ortho, stroke, cardiopulmonary & sports rehab (HA Go BookHA supported).'},
    '職業治療': {'id': 'ot', 'zh': '職業治療', 'en': 'Occupational Therapy', 'emoji': '🧩', 'color': '#0d9488', 'bg': '#f0fdfa', 'haGo': True, 'descZh': '日常生活功能訓練、手部復康、家居改裝評估及認知復康訓練（支援 HA Go 預約通）。', 'descEn': 'Daily living function, hand therapy, home modification & cognitive rehab (HA Go supported).'},
    '言語治療': {'id': 'st', 'zh': '言語治療', 'en': 'Speech Therapy', 'emoji': '🗣️', 'color': '#7c3aed', 'bg': '#f5f3ff', 'haGo': True, 'descZh': '吞嚥困難評估、失語症、聲線障礙及兒童語言發展治療（支援 HA Go 預約通）。', 'descEn': 'Swallowing/dysphagia, aphasia, voice disorders & paediatric speech therapy (HA Go supported).'},
    '營養膳食': {'id': 'diet', 'zh': '營養服務', 'en': 'Dietetics', 'emoji': '🥗', 'color': '#16a34a', 'bg': '#f0fdf4', 'haGo': True, 'descZh': '糖尿病、腎病、心臟病、腫瘤及體重管理等臨床醫學營養指導（支援 HA Go 預約通）。', 'descEn': 'Clinical medical nutrition therapy for diabetes, renal, cardiac & oncology care (HA Go supported).'},
    '足病診療': {'id': 'pod', 'zh': '足病診療', 'en': 'Podiatry', 'emoji': '🦶', 'color': '#d97706', 'bg': '#fffbeb', 'haGo': True, 'descZh': '糖尿足護理、灰甲／嵌甲處理、步態生物力學評估及足部潰瘍治理（支援 HA Go 預約通）。', 'descEn': 'Diabetic foot care, nail/skin conditions & biomechanical foot assessment (HA Go supported).'},
    '臨床心理': {'id': 'cp', 'zh': '臨床心理服務', 'en': 'Clinical Psychology', 'emoji': '🧠', 'color': '#4f46e5', 'bg': '#eef2ff', 'haGo': True, 'descZh': '心理評估、情緒及焦慮障礙心理治療、創傷復原及認知行為治療（支援 HA Go 預約通）。', 'descEn': 'Psychological assessment, CBT & psychotherapy for mood/anxiety disorders (HA Go supported).'},
    '義肢矯形': {'id': 'po', 'zh': '義肢及矯形', 'en': 'Prosthetics & Orthotics', 'emoji': '🦿', 'color': '#b45309', 'bg': '#fef3c7', 'haGo': True, 'descZh': '度身訂造矯形鞋墊、脊柱側彎支架、膝踝足矯形器及義肢配置（支援 HA Go 預約通）。', 'descEn': 'Custom orthotic insoles, scoliosis braces, limb orthoses & prostheses (HA Go supported).'},
    '聽力學': {'id': 'aud', 'zh': '聽力學', 'en': 'Audiology', 'emoji': '👂', 'color': '#0369a1', 'bg': '#e0f2fe', 'haGo': False, 'descZh': '純音聽力測驗、助聽器驗配、人工耳蝸調校及平衡功能評估。', 'descEn': 'Audiometry, hearing aid fitting, cochlear implant mapping & vestibular tests.'},
    '視光學': {'id': 'opt', 'zh': '視光學', 'en': 'Optometry', 'emoji': '👓', 'color': '#6d28d9', 'bg': '#f3e8ff', 'haGo': False, 'descZh': '屈光檢查、低視能復康輔導、視覺輔助器具驗配及視野檢查。', 'descEn': 'Refraction, low-vision rehabilitation, visual aids & visual field testing.'},
    '視覺矯正': {'id': 'orth', 'zh': '視覺矯正', 'en': 'Orthoptics', 'emoji': '👀', 'color': '#be185d', 'bg': '#fdf2f8', 'haGo': False, 'descZh': '斜視、弱視（懶惰眼）及複視評估與視覺訓練。', 'descEn': 'Assessment and management of squint (strabismus), amblyopia & double vision.'},
    '遺傳輔導': {'id': 'gc', 'zh': '遺傳輔導', 'en': 'Genetic Counselling', 'emoji': '🧬', 'color': '#0f766e', 'bg': '#ccfbf1', 'haGo': False, 'descZh': '遺傳病風險評估、基因檢測前後輔導及家族遺傳諮詢。', 'descEn': 'Hereditary risk assessment, pre/post-test genetic counselling & family consultation.'},
    '醫務社會工作': {'id': 'msw', 'zh': '醫務社會工作', 'en': 'Medical Social Work', 'emoji': '🤝', 'color': '#e11d48', 'bg': '#fff1f2', 'haGo': False, 'descZh': '醫療費用減免評估、離院支援計劃、情緒輔導及社區復康資源轉介。', 'descEn': 'Medical fee waiver assessment, discharge planning, counselling & community referrals.'},
}
AH_ORDER = ['物理治療', '職業治療', '言語治療', '營養膳食', '足病診療', '臨床心理', '義肢矯形', '聽力學', '視光學', '視覺矯正', '遺傳輔導', '醫務社會工作']

CLUSTER_META = {
    '港島東醫院聯網': {
        'id': 'hkec',
        'zh': '港島東醫院聯網',
        'shortZh': '港島東',
        'en': 'Hong Kong East Cluster',
        'shortEn': 'HK East',
        'hospitalsZh': ['東區尤德夫人那打素醫院', '律敦治醫院', '長洲醫院', '鄧肇堅醫院', '東華東院'],
        'hospitalsEn': ['Pamela Youde Nethersole Eastern Hospital', 'Ruttonjee Hospital', 'St John Hospital', 'Tang Shiu Kin Hospital', 'Tung Wah Eastern Hospital'],
        'center': [22.272, 114.21],
    },
    '港島西醫院聯網': {
        'id': 'hkwc',
        'zh': '港島西醫院聯網',
        'shortZh': '港島西',
        'en': 'Hong Kong West Cluster',
        'shortEn': 'HK West',
        'hospitalsZh': ['瑪麗醫院', '葛量洪醫院', '東華醫院', '贊育醫院', '大口環根德公爵夫人兒童醫院'],
        'hospitalsEn': ['Queen Mary Hospital', 'Grantham Hospital', 'Tung Wah Hospital', 'Tsan Yuk Hospital', 'Duchess of Kent Children\'s Hospital'],
        'center': [22.275, 114.138],
    },
    '九龍中醫院聯網': {
        'id': 'kcc',
        'zh': '九龍中醫院聯網',
        'shortZh': '九龍中',
        'en': 'Kowloon Central Cluster',
        'shortEn': 'Kln Central',
        'hospitalsZh': ['伊利沙伯醫院', '廣華醫院', '香港眼科醫院', '九龍醫院', '香港兒童醫院', '聖母醫院', '東華三院黃大仙醫院'],
        'hospitalsEn': ['Queen Elizabeth Hospital', 'Kwong Wah Hospital', 'Hong Kong Eye Hospital', 'Kowloon Hospital', 'Hong Kong Children\'s Hospital', 'Our Lady of Maryknoll Hospital', 'TWGHs Wong Tai Sin Hospital'],
        'center': [22.316, 114.181],
    },
    '九龍東醫院聯網': {
        'id': 'kec',
        'zh': '九龍東醫院聯網',
        'shortZh': '九龍東',
        'en': 'Kowloon East Cluster',
        'shortEn': 'Kln East',
        'hospitalsZh': ['基督教聯合醫院', '將軍澳醫院', '靈實醫院'],
        'hospitalsEn': ['United Christian Hospital', 'Tseung Kwan O Hospital', 'Haven of Hope Hospital'],
        'center': [22.321, 114.248],
    },
    '九龍西醫院聯網': {
        'id': 'kwc',
        'zh': '九龍西醫院聯網',
        'shortZh': '九龍西',
        'en': 'Kowloon West Cluster',
        'shortEn': 'Kln West',
        'hospitalsZh': ['瑪嘉烈醫院', '明愛醫院', '仁濟醫院', '北大嶼山醫院', '葵涌醫院'],
        'hospitalsEn': ['Princess Margaret Hospital', 'Caritas Medical Centre', 'Yan Chai Hospital', 'North Lantau Hospital', 'Kwai Chung Hospital'],
        'center': [22.345, 114.132],
    },
    '新界東醫院聯網': {
        'id': 'ntec',
        'zh': '新界東醫院聯網',
        'shortZh': '新界東',
        'en': 'New Territories East Cluster',
        'shortEn': 'NT East',
        'hospitalsZh': ['威爾斯親王醫院', '雅麗氏何妙齡那打素醫院', '北區醫院', '沙田醫院', '大埔醫院'],
        'hospitalsEn': ['Prince of Wales Hospital', 'Alice Ho Miu Ling Nethersole Hospital', 'North District Hospital', 'Shatin Hospital', 'Tai Po Hospital'],
        'center': [22.432, 114.185],
    },
    '新界西醫院聯網': {
        'id': 'ntwc',
        'zh': '新界西醫院聯網',
        'shortZh': '新界西',
        'en': 'New Territories West Cluster',
        'shortEn': 'NT West',
        'hospitalsZh': ['屯門醫院', '博愛醫院', '天水圍醫院', '青山醫院'],
        'hospitalsEn': ['Tuen Mun Hospital', 'Pok Oi Hospital', 'Tin Shui Wai Hospital', 'Castle Peak Hospital'],
        'center': [22.432, 114.005],
    },
}

SPEC_META = {
    '內科': {
        'id': 'med',
        'zh': '內科',
        'en': 'Medicine',
        'emoji': '🫀',
        'color': '#dc2626',
        'bg': '#fef2f2',
        'subZh': '涵蓋心臟科、腸胃肝臟科、呼吸系統科、腎科、腦神經科、內分泌及糖尿科、風濕科、血液科等',
        'subEn': 'Includes Cardiology, Gastroenterology, Respiratory, Renal, Neurology, Endocrinology & Rheumatology',
        'targetZh': '緊急 ≤2 星期 · 半緊急 ≤8 星期',
        'targetEn': 'Urgent ≤2 wks · Semi-urgent ≤8 wks',
    },
    '外科': {
        'id': 'sur',
        'zh': '外科',
        'en': 'Surgery',
        'emoji': '🩺',
        'color': '#0284c7',
        'bg': '#f0f9ff',
        'subZh': '涵蓋一般外科、肝膽胰外科、大腸外科、泌尿科、乳腺外科、血管外科、心胸肺外科等',
        'subEn': 'Includes General, Hepatobiliary, Colorectal, Urology, Breast, Vascular & Cardiothoracic Surgery',
        'targetZh': '緊急 ≤2 星期 · 半緊急 ≤8 星期',
        'targetEn': 'Urgent ≤2 wks · Semi-urgent ≤8 wks',
    },
    '骨科': {
        'id': 'ort',
        'zh': '骨科（矯形及創傷）',
        'en': 'Orthopaedics & Traumatology',
        'emoji': '🦴',
        'color': '#d97706',
        'bg': '#fffbeb',
        'subZh': '涵蓋關節置換、脊柱外科、運動創傷、手外科、足踝外科及小兒骨科',
        'subEn': 'Includes Joint Replacement, Spine, Sports Trauma, Hand, Foot & Ankle Orthopaedics',
        'targetZh': '緊急 ≤2 星期 · 半緊急 ≤8 星期',
        'targetEn': 'Urgent ≤2 wks · Semi-urgent ≤8 wks',
    },
    '眼科': {
        'id': 'eye',
        'zh': '眼科',
        'en': 'Ophthalmology (Eye)',
        'emoji': '👁️',
        'color': '#7c3aed',
        'bg': '#f5f3ff',
        'subZh': '涵蓋白內障、青光眼、視網膜病變、黃斑點病變、角膜及小兒眼科',
        'subEn': 'Includes Cataract, Glaucoma, Retina, Macula, Cornea & Paediatric Ophthalmology',
        'targetZh': '緊急 ≤2 星期 · 半緊急 ≤8 星期',
        'targetEn': 'Urgent ≤2 wks · Semi-urgent ≤8 wks',
    },
    '耳鼻喉科': {
        'id': 'ent',
        'zh': '耳鼻喉科',
        'en': 'Ear, Nose & Throat (ENT)',
        'emoji': '👂',
        'color': '#0d9488',
        'bg': '#f0fdfa',
        'subZh': '涵蓋聽力障礙、鼻竇炎、頭頸外科、聲帶及睡眠窒息症專科評估',
        'subEn': 'Includes Otology/Hearing, Rhinology, Head & Neck Surgery, Voice & Sleep Apnoea',
        'targetZh': '緊急 ≤2 星期 · 半緊急 ≤8 星期',
        'targetEn': 'Urgent ≤2 wks · Semi-urgent ≤8 wks',
    },
    '婦科': {
        'id': 'gyn',
        'zh': '婦科',
        'en': 'Gynaecology',
        'emoji': '🌸',
        'color': '#db2777',
        'bg': '#fdf2f8',
        'subZh': '涵蓋婦科腫瘤、微創婦科手術、泌尿婦科、生殖醫學及更年期專科',
        'subEn': 'Includes Gynaecological Oncology, Minimally Invasive Surgery, Urogynaecology & Reproductive Medicine',
        'targetZh': '緊急 ≤2 星期 · 半緊急 ≤8 星期',
        'targetEn': 'Urgent ≤2 wks · Semi-urgent ≤8 wks',
    },
    '兒科': {
        'id': 'pae',
        'zh': '兒科',
        'en': 'Paediatrics',
        'emoji': '🧒',
        'color': '#16a34a',
        'bg': '#f0fdf4',
        'subZh': '涵蓋兒童哮喘過敏、兒童心臟、兒童腦神經、生長發育及新生兒專科',
        'subEn': 'Includes Paediatric Allergy/Asthma, Cardiology, Neurology, Growth & Neonatology',
        'targetZh': '緊急 ≤2 星期 · 半緊急 ≤8 星期',
        'targetEn': 'Urgent ≤2 wks · Semi-urgent ≤8 wks',
    },
    '精神科': {
        'id': 'psy',
        'zh': '精神科',
        'en': 'Psychiatry',
        'emoji': '🧠',
        'color': '#4f46e5',
        'bg': '#eef2ff',
        'subZh': '涵蓋成人精神科、兒童及青少年精神科、老人精神科、思覺失調及物質誤用診所',
        'subEn': 'Includes Adult, Child & Adolescent, Psychogeriatric, Early Psychosis & Substance Abuse Clinics',
        'targetZh': '緊急 ≤1 星期 · 半緊急 ≤4 星期',
        'targetEn': 'Urgent ≤1 wk · Semi-urgent ≤4 wks',
    },
}

SPEC_ORDER = ['內科', '外科', '骨科', '眼科', '耳鼻喉科', '婦科', '兒科', '精神科']
CLUSTER_ORDER = ['港島東醫院聯網', '港島西醫院聯網', '九龍中醫院聯網', '九龍東醫院聯網', '九龍西醫院聯網', '新界東醫院聯網', '新界西醫院聯網']


def fetch_json(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode('utf-8-sig'))


def parse_weeks(val):
    if not val:
        return None
    s = str(val).strip()
    if '少於 1' in s or 'Less than 1' in s:
        return 0.5
    m = re.search(r'(\d+)', s)
    return int(m.group(1)) if m else None


def fmt_date(d):
    s = str(d)
    if len(s) == 8:
        return f'{s[:4]}-{s[4:6]}-{s[6:8]}'
    return s


def infer_clinic_cluster(fac):
    ct = fac.get('cluster_tc', '')
    if ct in CLUSTER_META:
        return CLUSTER_META[ct]['id']
    # facility-sop.json groups HK Island into '香港島醫院聯網' -> split into hkec vs hkwc by longitude / name
    name = (fac.get('institution_tc', '') + ' ' + fac.get('institution_eng', '')).lower()
    hkwc_kw = ['瑪麗', 'queen mary', '葛量洪', 'grantham', '東華醫院', 'tung wah hospital', '贊育', 'tsan yuk', '大口環', 'duchess of kent', '麥理浩', 'maclahose', '戴麟趾', 'david trench', '西營盤', 'sai ying pun']
    if any(k in name for k in hkwc_kw):
        return 'hkwc'
    lng = fac.get('longitude')
    if lng is not None and float(lng) < 114.162:
        return 'hkwc'
    return 'hkec'


def main():
    tc_rows = fetch_json(TC_URL)
    en_rows = fetch_json(EN_URL)
    fac_rows = fetch_json(FAC_URL)

    # Pair tc and en rows by index (official HA files are aligned 1:1 with 288 rows)
    assert len(tc_rows) == len(en_rows), f'Row mismatch: {len(tc_rows)} vs {len(en_rows)}'

    period_from = fmt_date(tc_rows[0].get('date_id_from', ''))
    period_to = fmt_date(tc_rows[0].get('date_id_to', ''))
    next_upd_zh = ''
    next_upd_en = ''

    # Build grid[spec_id][cluster_id] and totals[spec_id]
    grid = {SPEC_META[sp]['id']: {CLUSTER_META[cl]['id']: {} for cl in CLUSTER_ORDER} for sp in SPEC_ORDER}
    totals = {SPEC_META[sp]['id']: {} for sp in SPEC_ORDER}

    for tr, er in zip(tc_rows, en_rows):
        cat_tc = tr.get('Category', '')
        desc_tc = tr.get('Description', '')
        sp_tc = tr.get('specialty', '')
        cl_tc = tr.get('cluster', '')
        val_tc = str(tr.get('Value', '')).strip()
        val_en = str(er.get('Value', '')).strip()

        if cat_tc == '下次更新日期':
            next_upd_zh = val_tc
            next_upd_en = val_en
            continue

        if sp_tc not in SPEC_META:
            continue
        sp_id = SPEC_META[sp_tc]['id']

        if cl_tc == '醫管局合計':
            t = totals[sp_id]
            if cat_tc == '總數':
                t['totalCases'] = val_tc
            elif cat_tc == '緊急新症' and '數目' in desc_tc:
                t['urgentCases'] = val_tc
            elif cat_tc == '緊急新症' and '百份比' in desc_tc:
                t['urgentPct'] = val_tc
            elif cat_tc == '半緊急新症' and '數目' in desc_tc:
                t['semiCases'] = val_tc
            elif cat_tc == '半緊急新症' and '百份比' in desc_tc:
                t['semiPct'] = val_tc
            elif cat_tc == '穩定新症' and '數目' in desc_tc:
                t['stableCases'] = val_tc
            elif cat_tc == '穩定新症' and '百份比' in desc_tc:
                t['stablePct'] = val_tc
            continue

        if cl_tc not in CLUSTER_META:
            continue
        cl_id = CLUSTER_META[cl_tc]['id']
        cell = grid[sp_id][cl_id]

        if cat_tc == '緊急新症 - 中位數':
            cell['urgentMedZh'] = val_tc
            cell['urgentMedEn'] = val_en
            cell['urgentMedWks'] = parse_weeks(val_tc)
        elif cat_tc == '半緊急新症 - 中位數':
            cell['semiMedZh'] = val_tc
            cell['semiMedEn'] = val_en
            cell['semiMedWks'] = parse_weeks(val_tc)
        elif cat_tc == '穩定新症 - 中位數':
            cell['stableMedZh'] = val_tc
            cell['stableMedEn'] = val_en
            cell['stableMedWks'] = parse_weeks(val_tc)
        elif cat_tc == '穩定新症 - 最長':
            cell['stableMaxZh'] = val_tc
            cell['stableMaxEn'] = val_en
            cell['stableMaxWks'] = parse_weeks(val_tc)

    clinics = []
    for idx, f in enumerate(fac_rows):
        lat = f.get('latitude')
        lng = f.get('longitude')
        if lat is None or lng is None:
            continue
        cid = infer_clinic_cluster(f)
        clinics.append({
            'id': f'sopc-{idx+1}',
            'clusterId': cid,
            'zh': f.get('institution_tc', '').strip(),
            'en': f.get('institution_eng', '').strip(),
            'addrZh': f.get('address_tc', '').strip(),
            'addrEn': f.get('address_eng', '').strip(),
            'lat': round(float(lat), 6),
            'lng': round(float(lng), 6),
        })

    # Elective Surgeries: Cataract & Total Joint Replacement (official quarterly HA Open Data)
    def parse_surgery(raw, wl_key, perf_key, meta):
        by_cl = {}
        for r in raw.get(wl_key, []):
            cl = r.get('cluster', '')
            if cl in CLUSTER_META:
                cid = CLUSTER_META[cl]['id']
                by_cl.setdefault(cid, {})['bookingWL'] = r.get('bookingWL')
                by_cl[cid]['asAt'] = r.get('asAt')
        p_from = ''
        p_to = ''
        for r in raw.get(perf_key, []):
            cl = r.get('cluster', '')
            if cl in CLUSTER_META:
                cid = CLUSTER_META[cl]['id']
                p_from = r.get('periodFrom', p_from)
                p_to = r.get('periodTo', p_to)
                by_cl.setdefault(cid, {}).update({
                    'performed': r.get('surgeryPerformed'),
                    'medianMonths': r.get('medianWT'),
                    'p90Months': r.get('90PctlWT'),
                })
        return {
            **meta,
            'periodFrom': p_from,
            'periodTo': p_to,
            'nextUpdate': raw.get('nextUpdate', ''),
            'byCluster': by_cl,
        }

    cat_raw = fetch_json(CATARACT_URL)
    jnt_raw = fetch_json(JOINT_URL)
    elective_surgeries = [
        parse_surgery(
            cat_raw,
            'cataractBookingInWaitlist',
            'cataractSurgeryPerformed',
            {
                'id': 'cataract',
                'zh': '白內障預約手術',
                'en': 'Elective Cataract Surgery',
                'emoji': '👁️',
                'color': '#7c3aed',
                'bg': '#f5f3ff',
                'descZh': '醫管局按聯網公布的例行白內障預約手術輪候中位數（月）、第 90 百分位最長輪候時間（月）、輪候宗數及全年完成手術宗數。',
                'descEn': 'Official HA cluster waiting times (months), waitlist size & completed surgeries for elective cataract surgery.',
            },
        ),
        parse_surgery(
            jnt_raw,
            'totalJointReplacementBookingInWaitlist',
            'totalJointReplacementSurgeryPerformed',
            {
                'id': 'joint',
                'zh': '全關節置換預約手術（膝／髖）',
                'en': 'Total Joint Replacement Surgery',
                'emoji': '🦴',
                'color': '#d97706',
                'bg': '#fffbeb',
                'descZh': '醫管局按聯網公布的全膝／全髖關節置換預約手術輪候中位數（月）、第 90 百分位最長輪候時間（月）、輪候宗數及完成宗數。',
                'descEn': 'Official HA cluster waiting times (months), waitlist size & completed surgeries for total knee/hip joint replacement.',
            },
        ),
    ]

    # Allied Health Outpatient (12 departments across 57 HA hospitals/clinics, latest FY)
    ah_raw = fetch_json(AHOP_URL)
    ah_years = sorted(set(x.get('Financial Year', '') for x in ah_raw if x.get('Financial Year')))
    ah_latest_fy = ah_years[-1] if ah_years else ''
    ah_by_dept = {AH_META[d]['id']: [] for d in AH_ORDER}
    ah_by_clinic = {}
    for x in ah_raw:
        if x.get('Financial Year') != ah_latest_fy:
            continue
        dept = x.get('AH Department', '')
        if dept not in AH_META:
            continue
        cl_name = x.get('Cluster', '')
        cid = CLUSTER_META[cl_name]['id'] if cl_name in CLUSTER_META else 'hkec'
        clinic_zh = x.get('Clinic', '').strip()
        att = int(x.get('AH Outpatient Attendances') or 0)
        if att <= 0 or not clinic_zh or clinic_zh == '合計':
            continue
        did = AH_META[dept]['id']
        ah_by_dept[did].append({'clinicZh': clinic_zh, 'clusterId': cid, 'attendances': att})
        ah_by_clinic.setdefault(clinic_zh, []).append(did)

    # Official HA Allied Health Clinic Directory (direct phone, fax, floor address & service hours)
    AH_DIR_URL = 'https://www.ha.org.hk/visitor/ha_view_content.asp?Parent_ID=10071&Content_ID=277143&Dimension=100&Lang=CHIB5&Ver=HTML&Change_Page=1'
    DIR_HDR_MAP = [
        ('聽力學', 'aud'),
        ('臨床心理服務', 'cp'),
        ('營養治療', 'diet'),
        ('醫務社會服務', 'msw'),
        ('職業治療', 'ot'),
        ('物理治療', 'pt'),
        ('足病診療', 'pod'),
        ('義肢及矯形服務', 'po'),
        ('言語治療', 'st'),
    ]
    dir_lookup = {}  # (did, norm_clinic) -> {loc, phone, fax, hours}
    try:
        import html as html_mod
        raw_dir = urllib.request.urlopen(
            urllib.request.Request(AH_DIR_URL, headers={'User-Agent': 'Mozilla/5.0'}),
            timeout=20,
        ).read().decode('utf-8', errors='ignore')
        txt_dir = html_mod.unescape(raw_dir)
        cur_did = None
        # Track heading positions so nested tables never truncate rows
        hdr_positions = []
        for kw, did in DIR_HDR_MAP:
            for hm in re.finditer(re.escape(kw), txt_dir):
                # Only count actual section headings (wrapped in tag or >kw<)
                ctx = txt_dir[max(0, hm.start() - 30):hm.end() + 20]
                if '>' in ctx and '<' in ctx:
                    hdr_positions.append((hm.start(), did))
        hdr_positions.sort(key=lambda x: x[0])

        for rm in re.finditer(r'<tr[^>]*>(.*?)</tr>', txt_dir, re.S | re.I):
            row_html = rm.group(1)
            if '<table' in row_html.lower():
                continue
            cells = [re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', c)).strip() for c in re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>', row_html, re.S | re.I)]
            if len(cells) < 4:
                continue
            hosp, loc, contact, hrs = cells[0], cells[1], cells[2], cells[3]
            if not hosp or '醫院/診所' in hosp or '地址' in loc or ('電話' not in contact and not re.search(r'\d{4}\s*\d{4}', contact)):
                continue
            # Find latest heading before this row
            pos = rm.start()
            cur_did = None
            for hpos, hdid in hdr_positions:
                if hpos < pos:
                    cur_did = hdid
                else:
                    break
            if not cur_did:
                continue
            ph_m = re.search(r'電話[:：\s]*([0-9\s/()\-]+)', contact)
            fx_m = re.search(r'傳真[:：\s]*([0-9\s/()\-]+)', contact)
            phone = re.sub(r'\s+', ' ', ph_m.group(1)).strip() if ph_m else ''
            fax = re.sub(r'\s+', ' ', fx_m.group(1)).strip() if fx_m else ''
            key_h = hosp.replace(' ', '').strip()
            dir_lookup.setdefault((cur_did, key_h), {
                'loc': loc,
                'phone': phone,
                'fax': fax,
                'hours': hrs,
            })
    except Exception as ex:
        print('Warning: AH directory fetch skipped:', ex)

    def match_dir_info(did, clinic_zh):
        norm = clinic_zh.replace(' ', '').strip()
        if (did, norm) in dir_lookup:
            return dir_lookup[(did, norm)]
        for (k_did, k_h), info in dir_lookup.items():
            if k_did == did and (k_h in norm or norm in k_h):
                return info
        return None

    # Sort each department's clinics by attendance desc & attach official contact/hours
    clinic_details = {}  # clinicZh -> { did: {loc, phone, fax, hours, attendances} }
    matched_cnt = 0
    for did in ah_by_dept:
        ah_by_dept[did].sort(key=lambda r: -r['attendances'])
        for r in ah_by_dept[did]:
            info = match_dir_info(did, r['clinicZh'])
            if info:
                matched_cnt += 1
                r.update(info)
            clinic_details.setdefault(r['clinicZh'], {})[did] = {
                'attendances': r['attendances'],
                **(info or {}),
            }

    allied_health = {
        'fy': ah_latest_fy,
        'departments': [
            {
                **AH_META[d],
                'clinicCount': len(ah_by_dept[AH_META[d]['id']]),
                'totalAttendances': sum(r['attendances'] for r in ah_by_dept[AH_META[d]['id']]),
                'clinics': ah_by_dept[AH_META[d]['id']],
            }
            for d in AH_ORDER
        ],
        'byClinic': ah_by_clinic,
        'clinicDetails': clinic_details,
    }

    hkt = timezone(timedelta(hours=8))
    out = {
        'generatedAt': datetime.now(hkt).strftime('%Y-%m-%d %H:%M HKT'),
        'source': 'Hospital Authority Open Data (ha.org.hk/opendata)',
        'period': {
            'from': period_from,
            'to': period_to,
            'nextUpdateZh': next_upd_zh,
            'nextUpdateEn': next_upd_en,
        },
        'specialties': [
            {**SPEC_META[sp], 'stats': totals[SPEC_META[sp]['id']]}
            for sp in SPEC_ORDER
        ],
        'clusters': [CLUSTER_META[cl] for cl in CLUSTER_ORDER],
        'grid': grid,
        'clinics': clinics,
        'electiveSurgeries': elective_surgeries,
        'alliedHealth': allied_health,
    }

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, 'w', encoding='utf-8') as fp:
        json.dump(out, fp, ensure_ascii=False, separators=(',', ':'))

    print(f'Wrote {OUT_PATH} ({os.path.getsize(OUT_PATH)/1024:.1f} KB)')
    print(f'Period: {period_from} ~ {period_to} | Next update: {next_upd_zh}')
    print(f'Specialties: {len(out["specialties"])} | Clusters: {len(out["clusters"])} | SOPC Clinics: {len(clinics)}')
    print(f'Elective Surgeries: {len(elective_surgeries)} | Allied Health ({ah_latest_fy}): {len(allied_health["departments"])} depts, {len(ah_by_clinic)} hospitals/clinics, dir matched: {matched_cnt}')
    for d in allied_health['departments'][:5]:
        print(f"  {d['emoji']} {d['zh']:8s}: {d['clinicCount']} 間醫院/診所 · 全年 {d['totalAttendances']:,} 人次")


if __name__ == '__main__':
    main()

