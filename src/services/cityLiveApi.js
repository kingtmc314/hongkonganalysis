// Live City Intelligence Service:
// - HKO 9-Day Weather Forecast, Local Forecast, Weather Warnings, Special Weather Tips, Tides
// - TD Special Traffic News (Accidents / Closures / Water Main Bursts), TD Roadworks JSON, TD Tunnel Journey Times v2
// - Live WSD Water Suspensions, Power Outages, Consumer Council Fuel Prices, Verified HKO Live Webcams (via /api/city-live -> fallback ./data/hk-city-live.json)

const GEO_ANCHORS = [
  [['大埔公路', '沙田', 'Sha Tin', 'Tai Po Road', '吐露港', 'Tolo', '馬鞍山', '大圍', '獅子山隧道', 'Lion Rock', '尖山隧道', '沙田嶺'], 22.382, 114.187],
  [['青嶼幹線', '青馬大橋', '汲水門', 'Lantau Link', 'Tsing Ma', '北大嶼山公路', '機場', '東涌', 'Tung Chung'], 22.338, 114.058],
  [['汀九橋', 'Ting Kau', '屯門公路', 'Tuen Mun Road', '皇珠路', '青朗公路', '大欖隧道', 'Tai Lam'], 22.375, 114.068],
  [['元朗公路', 'Yuen Long', '朗天路', '新田公路', '天水圍', 'Tin Shui Wai', '錦田', '洪水橋', '落馬洲'], 22.444, 114.032],
  [['粉嶺公路', 'Fanling Highway', '上水', 'Sheung Shui', '香園圍', '龍山隧道'], 22.495, 114.132],
  [['大老山隧道', 'Tate\'s Cairn', '大老山公路'], 22.357, 114.212],
  [['紅磡海底隧道', '紅隧', 'Cross-Harbour Tunnel', '康莊道', '紅磡', 'Hung Hom'], 22.301, 114.181],
  [['東區海底隧道', '東隧', 'Eastern Harbour Crossing', '藍田', '油塘'], 22.299, 114.228],
  [['西區海底隧道', '西隧', 'Western Harbour Crossing', '連翔道', '西九龍公路', '雅翔道'], 22.301, 114.155],
  [['中九龍繞道', 'Central Kowloon', '加士居道', '啟德隧道', '東九龍走廊'], 22.313, 114.186],
  [['呈祥道', 'Ching Cheung', '龍翔道', 'Lung Cheung', '觀塘繞道', '觀塘道', '偉業街', '太子道東', '將軍澳道', '將藍隧道'], 22.338, 114.185],
  [['西貢公路', 'Sai Kung', '清水灣道', 'Clear Water Bay', '將軍澳隧道', '寶琳'], 22.345, 114.262],
  [['葵涌道', '荃灣路', 'Tsuen Wan', '青山公路', '葵青', '長青公路', '青衣', '南灣隧道'], 22.356, 114.115],
  [['彌敦道', 'Nathan', '旺角', 'Mong Kok', '油麻地', '尖沙咀', '佐敦', '大角咀'], 22.313, 114.1695],
  [['長沙灣道', '荔枝角道', '深水埗', '美孚', 'Sham Shui Po'], 22.334, 114.154],
  [['英皇道', 'King\'s Road', '七姊妹道', '北角', 'North Point', '鰂魚涌', '東區走廊', '柴灣', '筲箕灣'], 22.288, 114.212],
  [['告士打道', 'Gloucester', '夏愨道', '軒尼詩道', '灣仔', '銅鑼灣', '香港仔隧道', '中環灣仔繞道', '干諾道中', '中西區', '中環', '堅尼地城'], 22.28, 114.168],
  [['香港仔海傍道', '鴨脷洲', '薄扶林道', '石排灣道', '南風道', '大潭道', '赤柱'], 22.248, 114.162],
];

export function geocodeHkText(text = '', seed = '') {
  const low = String(text).toLowerCase();
  let lat = 22.3193;
  let lng = 114.1694;
  for (const [kws, alat, alng] of GEO_ANCHORS) {
    if (kws.some((k) => low.includes(k.toLowerCase()))) {
      lat = alat;
      lng = alng;
      break;
    }
  }
  const s = seed || text || 'hk';
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h + s.charCodeAt(i) * (i + 1)) % 100;
  return [
    Number((lat + ((h % 10) - 4.5) * 0.0012).toFixed(5)),
    Number((lng + ((Math.floor(h / 10) % 10) - 4.5) * 0.0014).toFixed(5)),
  ];
}

export async function fetchWeatherForecastSuite(lang = 'zh') {
  const hkoLang = lang === 'zh' ? 'tc' : 'en';
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const d = now.getDate();

  const [fndRes, flwRes, warnRes, swtRes, tideRes] = await Promise.allSettled([
    fetch(`https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=fnd&lang=${hkoLang}`).then((r) => r.json()),
    fetch(`https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=flw&lang=${hkoLang}`).then((r) => r.json()),
    fetch(`https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=warnsum&lang=${hkoLang}`).then((r) => r.json()),
    fetch(`https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=swt&lang=${hkoLang}`).then((r) => r.json()),
    fetch(`https://data.weather.gov.hk/weatherAPI/opendata/opendata.php?dataType=HLT&station=QUB&year=${y}&month=${m}&day=${d}&rformat=json`).then((r) => r.json()),
  ]);

  const fnd = fndRes.status === 'fulfilled' ? fndRes.value : null;
  const flw = flwRes.status === 'fulfilled' ? flwRes.value : null;
  const warnRaw = warnRes.status === 'fulfilled' ? warnRes.value : null;
  const swtRaw = swtRes.status === 'fulfilled' ? swtRes.value : null;
  const tideRaw = tideRes.status === 'fulfilled' ? tideRes.value : null;

  const warnings = warnRaw && typeof warnRaw === 'object' ? Object.values(warnRaw) : [];
  const swt = swtRaw?.swt || [];

  // Parse today's high/low tides from HLT data matrix
  const tides = [];
  if (tideRaw?.data?.length) {
    const row = tideRaw.data[0];
    // HLT columns: [MM, DD, HHMM, Height, HHMM, Height, ...]
    for (let i = 2; i + 1 < row.length; i += 2) {
      const tStr = String(row[i] || '').trim();
      const hStr = String(row[i + 1] || '').trim();
      if (tStr && hStr && tStr !== '--') {
        tides.push({ time: tStr.length === 4 ? `${tStr.slice(0, 2)}:${tStr.slice(2)}` : tStr, height: Number(hStr) });
      }
    }
  }

  return {
    generalSituation: fnd?.generalSituation || flw?.generalSituation || '',
    localForecast: flw,
    nineDay: fnd?.weatherForecast || [],
    seaTemp: fnd?.seaTemp || null,
    soilTemp: fnd?.soilTemp || [],
    warnings,
    specialTips: swt,
    tides,
    updateTime: fnd?.updateTime || flw?.updateTime || '',
  };
}

const TUNNEL_JOURNEY_LABELS = {
  H1: { zh: '香港仔 / 薄扶林 (經紅隧)', en: 'Cross-Harbour Tunnel (H1)' },
  H2: { zh: '港島東 / 東區走廊 (經東隧)', en: 'Eastern Harbour Crossing (H2)' },
  H3: { zh: '薄扶林 / 中半山 (經西隧)', en: 'Western Harbour Crossing (H3)' },
  H11: { zh: '東區走廊 (太古往紅隧)', en: 'Island Eastern Corr → CHT' },
  K01: { zh: '大角咀 / 油麻地 (經獅隧/尖山)', en: 'West Kln → Sha Tin (Lion Rock)' },
  K02: { zh: '九龍塘 / 窩打老道 (經獅隧)', en: 'Waterloo Rd → Sha Tin (LRT)' },
  K03: { zh: '彩虹 / 觀塘繞道 (經大老山)', en: 'Choi Hung → Sha Tin (Tate\'s)' },
  K04: { zh: '觀塘 / 九龍灣 (經東隧)', en: 'Kwun Tong → HK Island (EHC)' },
  K05: { zh: '尖沙咀 / 康莊道 (經紅隧)', en: 'Hung Hom → HK Island (CHT)' },
  K06: { zh: '西九龍公路 (經西隧)', en: 'West Kln Hwy → HK Island (WHC)' },
  SJ1: { zh: '沙田 / 大老山 → 九龍東', en: 'Sha Tin → East Kln (Tate\'s)' },
  SJ2: { zh: '沙田 / 獅隧 → 九龍中', en: 'Sha Tin → Central Kln (LRT)' },
  SJ3: { zh: '沙田 / 尖山隧道 → 西九龍', en: 'Sha Tin → West Kln (Eagle\'s Nest)' },
  SJ4: { zh: '屯門公路 → 荃灣/九龍', en: 'Tuen Mun Rd → Tsuen Wan' },
  SJ5: { zh: '大欖隧道 → 青衣/九龍', en: 'Tai Lam Tunnel → Tsing Yi' },
  TS1: { zh: '青馬大橋 / 北大嶼山 → 機場', en: 'Lantau Link → Airport' },
  TK1: { zh: '將軍澳 → 觀塘/九龍東', en: 'Tseung Kwan O → Kwun Tong' },
};

const DEST_LABELS = {
  CH: { zh: '紅隧', en: 'CHT' },
  EH: { zh: '東隧', en: 'EHC' },
  WH: { zh: '西隧', en: 'WHC' },
  LRT: { zh: '獅隧', en: 'Lion Rock' },
  THT: { zh: '大老山', en: 'Tate\'s Cairn' },
  SMT: { zh: '城門隧道', en: 'Shing Mun' },
  EMT: { zh: '尖山/青沙', en: 'Tsing Sha' },
  TW: { zh: '荃灣', en: 'Tsuen Wan' },
  KLN: { zh: '九龍', en: 'Kowloon' },
  HKI: { zh: '港島', en: 'HK Island' },
};

export async function fetchTrafficAndRoadworks(lang = 'zh') {
  const isZh = lang === 'zh';
  const tdLang = isZh ? 'tc' : 'en';

  const [newsRes, rwRes, jtRes] = await Promise.allSettled([
    fetch(`https://resource.data.one.gov.hk/td/${tdLang}/specialtrafficnews.xml`).then((r) => r.text()),
    fetch('https://resource.data.one.gov.hk/td/roadworks-location/get_all_the_roadworks.json').then((r) => r.json()),
    fetch('https://resource.data.one.gov.hk/td/jss/Journeytimev2.xml').then((r) => r.text()),
  ]);

  // 1. TD Special Traffic News -> Incidents + Closures + Accidents + Water Burst Traffic Impact
  const incidents = [];
  if (newsRes.status === 'fulfilled' && newsRes.value) {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(newsRes.value, 'text/xml');
      const msgs = Array.from(doc.getElementsByTagName('message'));
      msgs.forEach((m, idx) => {
        const getVal = (tag) => m.getElementsByTagName(tag)[0]?.textContent?.trim() || '';
        const text = (isZh ? getVal('ChinText') : getVal('EngText')) || getVal('ChinText') || getVal('EngText');
        const shortTxt = (isZh ? getVal('ChinShort') : getVal('EngShort')) || text.slice(0, 65);
        const refDate = getVal('ReferenceDate');
        const statusCode = getVal('CurrentStatus');
        if (!text) return;

        let kind = 'notice';
        if (/交通意外|意外|車禍|collision|accident|vehicle.*breakdown/i.test(text)) kind = 'accident';
        else if (/水管|爆裂|water.*main|burst/i.test(text)) kind = 'water_burst';
        else if (/封閉|改道|維修|closed|closure|roadworks|repair/i.test(text)) kind = 'closure';
        else if (/渡輪|鐵路|巴士|列車|mtr|ferry|bus/i.test(text)) kind = 'transit';

        const [lat, lng] = geocodeHkText(`${shortTxt} ${text}`, getVal('msgID') || String(idx));
        incidents.push({
          id: getVal('msgID') || `td-${idx}`,
          kind,
          statusCode,
          zh: shortTxt,
          en: shortTxt,
          desc: text,
          refDate,
          lat,
          lng,
        });
      });
    } catch {
      // ignore XML error
    }
  }

  // 2. TD Roadworks Official Locations (Exact GPS coordinates!)
  const roadworks = [];
  if (rwRes.status === 'fulfilled' && Array.isArray(rwRes.value)) {
    rwRes.value.forEach((rw) => {
      const lat = Number(rw.latitude);
      const lng = Number(rw.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      roadworks.push({
        id: rw.roadworks_id || `${lat}-${lng}`,
        roadZh: rw.roadname_tc || rw.roadname || '',
        roadEn: rw.roadname || rw.roadname_tc || '',
        zh: `${rw.roadname_tc || rw.roadname} (${rw.workstype_tc || '道路工程'})`,
        en: `${rw.roadname || rw.roadname_tc} (${rw.workstype || 'Roadworks'})`,
        districtZh: rw.district_tc || rw.district || '',
        districtEn: rw.district || rw.district_tc || '',
        worksTypeZh: rw.workstype_tc || rw.workstype || '',
        worksTypeEn: rw.workstype || rw.workstype_tc || '',
        start: rw.starttime || '',
        end: rw.endtime || '',
        locDetailZh: rw.location_tc || rw.location || '',
        locDetailEn: rw.location || rw.location_tc || '',
        statusZh: rw.worksstatus_tc || rw.worksstatus || '',
        sourceZh: rw.datasource_tc || rw.datasource || '',
        lat,
        lng,
      });
    });
  }

  // 3. TD Tunnel Journey Time Indicators
  const journeyTimes = [];
  if (jtRes.status === 'fulfilled' && jtRes.value) {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(jtRes.value, 'text/xml');
      const items = Array.from(doc.getElementsByTagName('jtis_journey_time'));
      items.forEach((it) => {
        const getVal = (tag) => it.getElementsByTagName(tag)[0]?.textContent?.trim() || '';
        const locId = getVal('LOCATION_ID');
        const destId = getVal('DESTINATION_ID');
        const mins = Number(getVal('JOURNEY_DATA'));
        const colorIdx = Number(getVal('COLOUR_ID')); // 1=Red congested, 2=Amber moderate, 3=Green smooth
        if (!locId || !Number.isFinite(mins)) return;
        const locMeta = TUNNEL_JOURNEY_LABELS[locId];
        const destMeta = DEST_LABELS[destId];
        journeyTimes.push({
          id: `${locId}-${destId}`,
          locId,
          destId,
          labelZh: locMeta ? locMeta.zh : `${locId} → ${destMeta?.zh || destId}`,
          labelEn: locMeta ? locMeta.en : `${locId} → ${destMeta?.en || destId}`,
          mins,
          colorId: colorIdx,
          captureDate: getVal('CAPTURE_DATE'),
        });
      });
    } catch {
      // ignore XML error
    }
  }

  return { incidents, roadworks, journeyTimes };
}

export async function fetchCityLiveSnapshot() {
  // Prefer Vercel dynamic serverless endpoint (/api/city-live), gracefully fall back to build-time static feed on GitHub Pages
  let staticSnap = { waterSuspensions: [], powerOutages: [], fuelPrices: null, weatherCams: [] };
  try {
    staticSnap = await fetch('./data/hk-city-live.json?v=1').then((r) => r.json());
  } catch {
    // ignore missing static bundle
  }

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    const res = await fetch('./api/city-live', { signal: ctrl.signal });
    clearTimeout(timer);
    if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
      const d = await res.json();
      if (d && (d.waterSuspensions || d.fuelPrices)) {
        return {
          ...staticSnap,
          ...d,
          waterSuspensions: d.waterSuspensions?.length ? d.waterSuspensions : (staticSnap.waterSuspensions || []),
          powerOutages: d.powerOutages?.length ? d.powerOutages : (staticSnap.powerOutages || []),
          fuelPrices: d.fuelPrices || staticSnap.fuelPrices || null,
          weatherCams: staticSnap.weatherCams || [],
        };
      }
    }
  } catch {
    // Fallback cleanly to staticSnap
  }

  return staticSnap;
}
