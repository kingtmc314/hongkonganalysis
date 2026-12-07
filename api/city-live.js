// Vercel Serverless Function: Real-time proxy & normalizer for CORS-restricted HK Gov Open Data
// Serves WSD Water Suspensions (Big5 CSV), Consumer Council Oil Prices (JSON), and Power Outage Alerts.

const GEO_ANCHORS = [
  [['堅尼地城', 'Kennedy Town'], 22.2812, 114.1284],
  [['西營盤', '石塘咀', 'Sai Ying Pun'], 22.2856, 114.1422],
  [['上環', 'Sheung Wan'], 22.2868, 114.1518],
  [['半山', 'Mid-Levels'], 22.2792, 114.1502],
  [['中環', '金鐘', 'Central', 'Admiralty'], 22.2815, 114.1592],
  [['跑馬地', 'Happy Valley'], 22.2695, 114.1842],
  [['銅鑼灣', '大坑', '天后', 'Causeway Bay', 'Tin Hau'], 22.2804, 114.1862],
  [['灣仔', 'Wan Chai'], 22.2775, 114.1742],
  [['北角', '炮台山', 'North Point', 'Fortress Hill'], 22.2909, 114.2007],
  [['鰂魚涌', '太古', 'Quarry Bay', 'Tai Koo'], 22.2862, 114.2127],
  [['西灣河', '筲箕灣', 'Sai Wan Ho', 'Shau Kei Wan'], 22.2802, 114.2256],
  [['柴灣', '杏花邨', '小西灣', 'Chai Wan', 'Siu Sai Wan'], 22.2654, 114.2392],
  [['薄扶林', '數碼港', 'Pok Fu Lam', 'Cyberport'], 22.2655, 114.1322],
  [['香港仔', '田灣', '華富', 'Aberdeen'], 22.2485, 114.1542],
  [['鴨脷洲', '利東', 'Ap Lei Chau'], 22.2435, 114.1545],
  [['黃竹坑', 'Wong Chuk Hang'], 22.2482, 114.1682],
  [['赤柱', '淺水灣', '石澳', 'Stanley', 'Repulse Bay'], 22.2225, 114.2125],
  [['尖沙咀', 'Tsim Sha Tsui'], 22.2974, 114.1724],
  [['佐敦', 'Jordan'], 22.3049, 114.1716],
  [['油麻地', 'Yau Ma Tei'], 22.3128, 114.1705],
  [['大角咀', '奧運', 'Tai Kok Tsui'], 22.3204, 114.1618],
  [['旺角', '太子', 'Mong Kok', 'Prince Edward'], 22.3208, 114.1692],
  [['美孚', '荔枝角', 'Mei Foo', 'Lai Chi Kok'], 22.3378, 114.1422],
  [['長沙灣', 'Cheung Sha Wan'], 22.3356, 114.1562],
  [['深水埗', '石硤尾', 'Sham Shui Po', 'Shek Kip Mei'], 22.3315, 114.1642],
  [['紅磡', '黃埔', 'Hung Hom', 'Whampoa'], 22.3048, 114.1865],
  [['土瓜灣', 'To Kwa Wan'], 22.3178, 114.1895],
  [['何文田', '九龍塘', 'Ho Man Tin', 'Kowloon Tong'], 22.3265, 114.1795],
  [['啟德', '九龍城', 'Kai Tak', 'Kowloon City'], 22.3302, 114.1945],
  [['新蒲崗', 'San Po Kong'], 22.3365, 114.1982],
  [['黃大仙', '樂富', 'Wong Tai Sin', 'Lok Fu'], 22.3405, 114.1912],
  [['慈雲山', '鑽石山', '彩虹', 'Tsz Wan Shan', 'Diamond Hill', 'Choi Hung'], 22.3422, 114.2028],
  [['九龍灣', '牛頭角', 'Kowloon Bay', 'Ngau Tau Kok'], 22.3212, 114.2155],
  [['觀塘', '秀茂坪', 'Kwun Tong', 'Sau Mau Ping'], 22.3145, 114.2275],
  [['藍田', '油塘', 'Lam Tin', 'Yau Tong'], 22.3035, 114.2365],
  [['深井', '馬灣', 'Sham Tseng', 'Ma Wan'], 22.3625, 114.0608],
  [['荃灣', 'Tsuen Wan'], 22.3715, 114.1138],
  [['青衣', 'Tsing Yi'], 22.3532, 114.1045],
  [['葵涌', '葵芳', '葵興', 'Kwai Chung', 'Kwai Fong'], 22.3595, 114.1275],
  [['藍地', '掃管笏', '黃金海岸', 'Lam Tei', 'So Kwun Wat'], 22.382, 113.992],
  [['屯門', 'Tuen Mun'], 22.392, 113.974],
  [['天水圍', 'Tin Shui Wai'], 22.4605, 114.0022],
  [['錦田', '洪水橋', '元朗', 'Kam Tin', 'Hung Shui Kiu', 'Yuen Long'], 22.4445, 114.0275],
  [['上水', 'Sheung Shui'], 22.5015, 114.1282],
  [['粉嶺', 'Fanling'], 22.4918, 114.1398],
  [['太和', '大埔', 'Tai Wo', 'Tai Po'], 22.4508, 114.1652],
  [['大圍', 'Tai Wai'], 22.3728, 114.1785],
  [['火炭', 'Fo Tan'], 22.3958, 114.1965],
  [['馬鞍山', 'Ma On Shan'], 22.4245, 114.2312],
  [['沙田', 'Sha Tin'], 22.3828, 114.1895],
  [['調景嶺', '坑口', '將軍澳', '寶琳', '康城', 'Tiu Keng Leng', 'Tseung Kwan O'], 22.3135, 114.2625],
  [['西貢', '清水灣', 'Sai Kung', 'Clear Water Bay'], 22.3795, 114.2715],
  [['東涌', 'Tung Chung'], 22.2892, 113.9412],
  [['愉景灣', 'Discovery Bay'], 22.2975, 114.0158],
  [['長洲', 'Cheung Chau'], 22.2098, 114.0298],
  [['南丫島', 'Lamma Island'], 22.2238, 114.1132],
  [['梅窩', '坪洲', '大嶼山', 'Mui Wo', 'Peng Chau'], 22.2665, 114.0005],
  // Broad 18-district fallbacks
  [['中西區', 'Central & Western'], 22.282, 114.151],
  [['東區', 'Eastern'], 22.284, 114.218],
  [['南區', 'Southern'], 22.248, 114.162],
  [['油尖旺', 'Yau Tsim Mong'], 22.313, 114.1695],
  [['深水埗區', 'Sham Shui Po'], 22.331, 114.157],
  [['九龍城', 'Kowloon City'], 22.323, 114.188],
  [['黃大仙區', 'Wong Tai Sin'], 22.342, 114.196],
  [['觀塘區', 'Kwun Tong'], 22.314, 114.224],
  [['葵青', 'Kwai Tsing'], 22.357, 114.122],
  [['北區', 'North'], 22.495, 114.138],
  [['離島', 'Islands'], 22.275, 113.95],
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
    Number((lat + ((h % 10) - 4.5) * 0.00005).toFixed(5)),
    Number((lng + ((Math.floor(h / 10) % 10) - 4.5) * 0.00006).toFixed(5)),
  ];
}

const NEWS_LANDMARKS = [
  [['香港國際機場', '赤鱲角', '機場'], '香港國際機場', 22.308, 113.9185],
  [['立法會', '政府總部', '政總', '添馬', '金鐘'], '金鐘／政府總部', 22.2806, 114.1656],
  [['高等法院', '終審法院', '律政中心'], '金鐘／中環法院', 22.2775, 114.1626],
  [['西九龍裁判法院', '西九龍站', '高鐵西九'], '西九龍', 22.3036, 114.1648],
  [['啟德體育園', '啟德主場館', '啟德郵輪碼頭', '啟德'], '啟德', 22.3235, 114.1972],
  [['瑪麗醫院'], '薄扶林／瑪麗醫院', 22.2704, 114.1312],
  [['伊利沙伯醫院'], '油麻地／伊利沙伯醫院', 22.309, 114.1751],
  [['威爾斯親王醫院'], '沙田／威爾斯醫院', 22.3799, 114.2014],
  [['東區醫院', '東區尤德'], '柴灣／東區醫院', 22.2693, 114.2364],
  [['屯門醫院'], '屯門／屯門醫院', 22.4071, 113.9762],
  [['廣華醫院'], '油麻地／廣華醫院', 22.315, 114.1722],
  [['聯合醫院'], '觀塘／聯合醫院', 22.3228, 114.2279],
  [['瑪嘉烈醫院'], '葵涌／瑪嘉烈醫院', 22.3401, 114.1347],
  [['香港大學', '港大', '薄扶林'], '薄扶林／港大', 22.283, 114.1371],
  [['中文大學', '中大', '馬料水'], '沙田／中大', 22.4196, 114.2068],
  [['科技大學', '科大', '清水灣'], '清水灣／科大', 22.3364, 114.2655],
  [['理工大學', '理大'], '紅磡／理大', 22.3045, 114.1796],
  [['羅湖口岸', '羅湖'], '羅湖口岸', 22.5282, 114.1133],
  [['落馬洲', '皇崗', '福田口岸'], '落馬洲口岸', 22.515, 114.0695],
  [['深圳灣口岸', '深圳灣'], '深圳灣口岸', 22.5038, 113.9448],
  [['港珠澳大橋'], '港珠澳大橋口岸', 22.3164, 113.9507],
  [['紅磡海底隧道', '紅隧'], '紅磡海底隧道', 22.3017, 114.1806],
  [['西區海底隧道', '西隧'], '西區海底隧道', 22.2974, 114.1516],
  [['東區海底隧道', '東隧'], '東區海底隧道', 22.2932, 114.2226],
  [['獅子山隧道', '獅隧'], '獅子山隧道', 22.3563, 114.1753],
  [['吐露港公路'], '吐露港公路', 22.426, 114.2015],
  [['屯門公路'], '屯門公路', 22.3698, 114.0355],
  [['迪士尼', '竹篙灣'], '大嶼山／迪士尼', 22.313, 114.0413],
  [['海洋公園'], '黃竹坑／海洋公園', 22.2467, 114.1757],
  [['維多利亞公園', '維園'], '銅鑼灣／維園', 22.2824, 114.189],
  [['香港會議展覽中心', '會展'], '灣仔／會展', 22.2833, 114.1731],
  [['香港科學園', '科學園'], '白石角／科學園', 22.4265, 114.2105],
  [['紅館', '香港體育館'], '紅磡／紅館', 22.3013, 114.1818],
];

function classifyNews(txt) {
  if (/火警|起火|三級火|墮樓|遇溺|斬人|襲擊|搶劫|拘捕|警員|警方|消防|意外|車禍|爆水管|山泥傾瀉|水浸|停電/.test(txt)) return 'breaking';
  if (/港鐵|輕鐵|巴士|隧道|公路|航班|機場|口岸|過關|交通|塞車|封路|渡輪|電車/.test(txt)) return 'traffic';
  if (/天文台|暴雨|黑雨|紅雨|黃雨|風球|颱風|雷暴|酷熱|寒冷|氣溫|天氣/.test(txt)) return 'weather';
  if (/醫院|急症室|醫管局|衞生署|流感|疫情|診所|醫療|藥械/.test(txt)) return 'medical';
  return 'civic';
}

function geocodeNews(title, desc) {
  const low = `${title} ${desc}`.toLowerCase();
  let h = 0;
  for (let i = 0; i < title.length; i++) h = (h + title.charCodeAt(i) * (i + 1)) % 100;
  const dlat = ((h % 10) - 4.5) * 0.00005;
  const dlng = ((Math.floor(h / 10) % 10) - 4.5) * 0.00006;
  for (const [keys, label, lat, lng] of NEWS_LANDMARKS) {
    if (keys.some((k) => low.includes(k.toLowerCase()))) {
      return { locationZh: label, lat: Number((lat + dlat).toFixed(5)), lng: Number((lng + dlng).toFixed(5)), hasLocation: true };
    }
  }
  for (const [keys, alat, alng] of GEO_ANCHORS) {
    if (keys.some((k) => low.includes(k.toLowerCase()))) {
      return { locationZh: keys[0], lat: Number((alat + dlat).toFixed(5)), lng: Number((alng + dlng).toFixed(5)), hasLocation: true };
    }
  }
  return { locationZh: null, lat: null, lng: null, hasLocation: false };
}

function extractXmlTag(block, tag) {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  if (!m) return '';
  return m[1]
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, ' ')
    .trim();
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=180, stale-while-revalidate=300');

  const headers = { 'User-Agent': 'Mozilla/5.0 (compatible; HKInfoMapPro/1.0)' };

  const [wsdRes, oilRes, tdRes, rthkRes, govNewsRes] = await Promise.allSettled([
    fetch('https://www.esd.wsd.gov.hk/wsms_open_data/WSMS_OPEN_DATA(all).csv', { headers }).then((r) => r.arrayBuffer()),
    fetch('https://www.consumer.org.hk/pricewatch/oilwatch/opendata/oilprice.json', { headers }).then((r) => r.json()),
    fetch('https://resource.data.one.gov.hk/td/tc/specialtrafficnews.xml', { headers }).then((r) => r.text()),
    fetch('https://rthk.hk/rthk/news/rss/c_expressnews_clocal.xml', { headers }).then((r) => r.text()),
    fetch('https://www.news.gov.hk/tc/common/html/topstories.rss.xml', { headers }).then((r) => r.text()),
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

  // 4. Parse Live HK News (RTHK Local + HKGov News) with geocoded occurrence location
  const liveNews = [];
  const seenNews = new Set();
  for (const [resObj, source] of [
    [rthkRes, 'RTHK 港台'],
    [govNewsRes, '政府新聞網'],
  ]) {
    if (resObj.status !== 'fulfilled' || typeof resObj.value !== 'string') continue;
    const itemBlocks = resObj.value.match(/<item[\s\S]*?<\/item>/gi) || [];
    for (const blk of itemBlocks.slice(0, 20)) {
      const title = extractXmlTag(blk, 'title');
      if (!title || seenNews.has(title)) continue;
      seenNews.add(title);
      const desc = extractXmlTag(blk, 'description');
      const link = extractXmlTag(blk, 'link');
      const pubDate = extractXmlTag(blk, 'pubDate');
      const geo = geocodeNews(title, desc);
      liveNews.push({
        id: `news-${liveNews.length + 1}`,
        source,
        cat: classifyNews(`${title} ${desc}`),
        title,
        desc: desc.slice(0, 220),
        link,
        pubDate,
        ...geo,
      });
    }
  }

  res.status(200).json({
    updatedAt: new Date().toISOString(),
    waterSuspensions,
    fuelPrices,
    powerOutages,
    liveNews: liveNews.slice(0, 30),
  });
}
