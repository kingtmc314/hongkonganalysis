// Vercel Serverless Function: Real-time proxy & normalizer for CORS-restricted HK Gov Open Data
// Serves WSD Water Suspensions (Big5 CSV), Consumer Council Oil Prices (JSON), and Power Outage Alerts.

const GEO_ANCHORS = [
  [['中西區', 'Central', 'Sheung Wan', '上環', '中環', '半山', 'Mid-Levels', 'Sai Ying Pun', '西營盤', '堅尼地城'], 22.282, 114.151],
  [['灣仔', 'Wan Chai', '銅鑼灣', 'Causeway Bay', '跑馬地', 'Happy Valley', '天后', 'Tin Hau'], 22.2775, 114.1815],
  [['東區', 'Eastern', '北角', 'North Point', '鰂魚涌', 'Quarry Bay', '太古', '西灣河', '筲箕灣', '柴灣', 'Chai Wan'], 22.28, 114.222],
  [['南區', 'Southern', '香港仔', 'Aberdeen', '鴨脷洲', '黃竹坑', '薄扶林', '赤柱', 'Stanley'], 22.244, 114.165],
  [['油尖旺', 'Yau Tsim Mong', '尖沙咀', '油麻地', '佐敦', '旺角', 'Mong Kok', '太子', '大角咀'], 22.313, 114.1695],
  [['深水埗', 'Sham Shui Po', '長沙灣', '荔枝角', '美孚', '石硤尾'], 22.331, 114.157],
  [['九龍城', 'Kowloon City', '紅磡', '土瓜灣', '何文田', '九龍塘', '啟德'], 22.323, 114.188],
  [['黃大仙', 'Wong Tai Sin', '新蒲崗', '慈雲山', '鑽石山', '樂富'], 22.342, 114.196],
  [['觀塘', 'Kwun Tong', '牛頭角', '九龍灣', '藍田', '油塘', '秀茂坪'], 22.314, 114.224],
  [['荃灣', 'Tsuen Wan', '深井', '馬灣'], 22.371, 114.113],
  [['葵青', 'Kwai Tsing', '葵涌', '青衣', '葵芳'], 22.357, 114.122],
  [['屯門', 'Tuen Mun', '藍地', '掃管笏'], 22.392, 113.974],
  [['元朗', 'Yuen Long', '天水圍', 'Tin Shui Wai', '錦田', '洪水橋'], 22.445, 114.027],
  [['北區', 'North', '上水', 'Sheung Shui', '粉嶺', 'Fanling'], 22.495, 114.138],
  [['大埔', 'Tai Po', '太和'], 22.45, 114.165],
  [['沙田', 'Sha Tin', '大圍', '火炭', '馬鞍山', 'Ma On Shan'], 22.385, 114.195],
  [['西貢', 'Sai Kung', '將軍澳', 'Tseung Kwan O', '坑口', '調景嶺'], 22.326, 114.265],
  [['離島', 'Islands', '東涌', 'Tung Chung', '大嶼山', '愉景灣', '長洲', '南丫島', '梅窩', '坪洲'], 22.275, 113.95],
];

function geocodeText(text, seed = '') {
  const low = (text || '').toLowerCase();
  let lat = 22.3193;
  let lng = 114.1694;
  for (const [keys, alat, alng] of GEO_ANCHORS) {
    if (keys.some((k) => low.includes(k.toLowerCase()))) {
      lat = alat;
      lng = alng;
      break;
    }
  }
  const s = seed || text || '';
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h + s.charCodeAt(i) * (i + 1)) % 100;
  return [
    Number((lat + ((h % 10) - 4.5) * 0.0014).toFixed(5)),
    Number((lng + ((Math.floor(h / 10) % 10) - 4.5) * 0.0016).toFixed(5)),
  ];
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=180, stale-while-revalidate=300');

  const headers = { 'User-Agent': 'Mozilla/5.0 (compatible; HKInfoMapPro/1.0)' };

  const [wsdRes, oilRes, tdRes] = await Promise.allSettled([
    fetch('https://www.esd.wsd.gov.hk/wsms_open_data/WSMS_OPEN_DATA(all).csv', { headers }).then((r) => r.arrayBuffer()),
    fetch('https://www.consumer.org.hk/pricewatch/oilwatch/opendata/oilprice.json', { headers }).then((r) => r.json()),
    fetch('https://resource.data.one.gov.hk/td/tc/specialtrafficnews.xml', { headers }).then((r) => r.text()),
  ]);

  // 1. Decode WSD Big5-HKSCS CSV (with small-ICU safe decoder fallback)
  const waterSuspensions = [];
  if (wsdRes.status === 'fulfilled') {
    try {
      let txt = '';
      try {
        txt = new TextDecoder('big5-hkscs').decode(wsdRes.value);
      } catch {
        try {
          txt = new TextDecoder('big5').decode(wsdRes.value);
        } catch {
          txt = new TextDecoder('utf-8', { fatal: false }).decode(wsdRes.value);
        }
      }
      const lines = txt.replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
      for (let i = 1; i < lines.length; i++) {
        const p = lines[i].split('|');
        if (p.length < 15) continue;
        const [lat, lng] = geocodeText(`${p[4]} ${p[3]} ${p[10]} ${p[9]}`, p[0]);
        waterSuspensions.push({
          id: p[0].trim(),
          waterTypeEn: p[1].trim(),
          waterTypeZh: p[2].trim(),
          districtEn: p[3].trim(),
          districtZh: p[4].trim(),
          natureEn: p[5].trim(),
          natureZh: p[6].trim(),
          startTime: p[7].trim(),
          resumeTime: p[8].trim(),
          addrEn: p[9].trim(),
          addrZh: p[10].trim(),
          causeEn: p[11].trim(),
          causeZh: p[12].trim(),
          statusEn: p[13].trim(),
          statusZh: p[14].trim(),
          lat,
          lng,
        });
      }
    } catch {
      // fallback
    }
  }

  // 2. Normalize Consumer Council Oil Price JSON
  let fuelPrices = null;
  if (oilRes.status === 'fulfilled' && Array.isArray(oilRes.value)) {
    const byBrand = {};
    const types = [];
    for (const block of oilRes.value) {
      const tEn = block?.type?.en || '';
      const tZh = block?.type?.tc || tEn;
      types.push({ en: tEn, zh: tZh });
      for (const p of block?.prices || []) {
        const vEn = p?.vendor?.en;
        const vZh = p?.vendor?.tc || vEn;
        if (!vEn || !p?.price) continue;
        if (!byBrand[vEn]) byBrand[vEn] = { vendorEn: vEn, vendorZh: vZh, fuels: {} };
        byBrand[vEn].fuels[tEn] = { zh: tZh, price: Number(p.price) };
      }
    }
    fuelPrices = { types, byBrand };
  }

  // 3. Scan TD Special Traffic XML for power / signal failures
  const powerOutages = [];
  if (tdRes.status === 'fulfilled' && typeof tdRes.value === 'string') {
    const kws = ['停電', '電力故障', '電力供應', '電壓驟降', '交通燈失靈', '交通燈故障'];
    const msgMatches = tdRes.value.match(/<ChinText>([\s\S]*?)<\/ChinText>/g) || [];
    for (const m of msgMatches) {
      const txt = m.replace(/<\/?ChinText>/g, '').trim();
      if (kws.some((k) => txt.includes(k))) {
        const [lat, lng] = geocodeText(txt, txt);
        powerOutages.push({
          id: `pwr-${powerOutages.length + 1}`,
          source: '運輸署 / 電網訊號監察',
          zh: txt.slice(0, 48),
          en: txt.slice(0, 60),
          desc: txt,
          provider: lat < 22.29 ? 'HK Electric 港燈' : 'CLP 中華電力',
          lat,
          lng,
        });
      }
    }
  }

  res.status(200).json({
    updatedAt: new Date().toISOString(),
    waterSuspensions,
    fuelPrices,
    powerOutages,
  });
}
