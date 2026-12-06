// Metadata & color definitions for v4.0.0 HK Protected Areas, Peaks, Attractions & BBQ Sites

export const PROTECTED_AREA_CATS = {
  country_park: {
    zh: '郊野公園 (25)',
    en: 'Country Parks (25)',
    shortZh: '郊野公園',
    shortEn: 'Country Park',
    emoji: '🏞️',
    color: '#15803d',
    fillOpacity: 0.14,
    weight: 2.2,
    dashArray: null,
    lawZh: '《郊野公園條例》（香港法例第 208 章）',
    lawEn: 'Country Parks Ordinance (Cap. 208)',
    permitZh: '公眾免費開放（特定機動車輛通行或大型活動須向漁護署申請許可證）',
    permitEn: 'Free public access (AFCD permit required for vehicles or organized events)',
    rulesZh: '• 嚴禁在指定燒烤場或露營地點以外生火、燒烤或露營\n• 嚴禁採摘、砍伐野生植物或餵飼／干擾野生動物（包括猴子及野豬）\n• 不可於非指定越野單車徑騎單車；請「自己垃圾 自己帶走」',
    rulesEn: '• No fires, BBQ, or camping outside designated sites\n• Do not pick plants or feed/disturb wildlife\n• Cycling restricted to designated mountain bike trails; take all litter home',
    officialUrl: 'https://www.afcd.gov.hk/tc_chi/country/cou_vis/cou_vis_cou/cou_vis_cou.html',
  },
  geopark: {
    zh: '世界地質公園 (8)',
    en: 'UNESCO Geopark (8)',
    shortZh: '世界地質公園',
    shortEn: 'UNESCO Geopark',
    emoji: '🪨',
    color: '#d97706',
    fillOpacity: 0.18,
    weight: 2.5,
    dashArray: null,
    lawZh: '聯合國教科文組織世界地質公園 · 受《郊野公園條例》及《海岸公園條例》保護',
    lawEn: 'UNESCO Global Geopark (Protected under Cap. 208 & Cap. 476)',
    permitZh: '公眾免費參觀（部分外島如糧船灣、果洲群島、東平洲須乘街渡或合資格導賞船前往）',
    permitEn: 'Free public visit (remote islands accessible via kaito ferry or licensed tour)',
    rulesZh: '• 嚴禁敲擊、採集、搬走或塗污岩石、礦物及化石\n• 請沿指定棧道及觀景台參觀，切勿攀爬危崖或海蝕洞\n• 留意天文台風浪及潮汐預報，確保水上登岸安全',
    rulesEn: '• Strictly no hammering, collecting, or defacing rocks/fossils\n• Stay on designated trails and viewing platforms\n• Check HKO swell & tide forecasts before boat trips',
    officialUrl: 'https://www.geopark.gov.hk/tc',
  },
  marine_park: {
    zh: '海岸公園及保護區 (9)',
    en: 'Marine Parks & Reserve (9)',
    shortZh: '海岸公園/保護區',
    shortEn: 'Marine Park / Reserve',
    emoji: '🌊',
    color: '#0284c7',
    fillOpacity: 0.16,
    weight: 2.2,
    dashArray: '6,4',
    lawZh: '《海岸公園條例》（香港法例第 476 章）',
    lawEn: 'Marine Parks Ordinance (Cap. 476)',
    permitZh: '海岸公園容許生態旅遊及潛水觀賞；「海岸保護區」（鶴咀）嚴格限制活動，僅作保育及科研用途',
    permitEn: 'Eco-tourism permitted in Marine Parks; Cape D\'Aguilar Marine Reserve is strictly no-take / conservation only',
    rulesZh: '• 禁止未領許可證捕魚及拖網；鶴咀海岸保護區全面禁止釣魚、游泳及採集\n• 園內船隻航速上限為 10 節，禁止滑水、水上電單車及隨意拋錨破壞珊瑚\n• 嚴禁採摘、捕撈或觸碰珊瑚、海膽及任何海洋生物',
    rulesEn: '• No unauthorized fishing/trawling; total ban on fishing & swimming in Marine Reserve\n• 10-knot vessel speed limit; no jet skis or anchoring on corals\n• Do not collect or touch corals or marine organisms',
    officialUrl: 'https://www.afcd.gov.hk/tc_chi/country/cou_vis/cou_vis_mar/cou_vis_mar.html',
  },
  conservation: {
    zh: '加強保育地點 (12)',
    en: 'Conservation Sites (12)',
    shortZh: '加強保育受保護區',
    shortEn: 'Conservation Site',
    emoji: '🌿',
    color: '#0d9488',
    fillOpacity: 0.22,
    weight: 2.2,
    dashArray: '4,3',
    lawZh: '香港新自然保育政策「須優先加強保育地點」· 部分受《野生動物保護條例》（第 170 章）規管',
    lawEn: 'Priority Site for Enhanced Conservation (New Nature Conservation Policy / Cap. 170)',
    permitZh: '部分核心濕地（如米埔及后海灣拉姆薩爾濕地）屬禁區，進入須預先申請漁護署禁區許可證或參加授權導賞團',
    permitEn: 'Core wetlands (e.g. Mai Po / Ramsar Site) require an AFCD Restricted Area Permit or authorized tour',
    rulesZh: '• 涵蓋全港最具生態價值的濕地、紅樹林、風水林及淡水沼澤\n• 嚴禁闖入私人農地／魚塘及受限制濕地核心區\n• 請保持安靜、切勿使用航拍機驚擾候鳥或瀕危物種',
    rulesEn: '• Protects HK\'s highest-value wetlands, mangroves, fung shui woods & marshes\n• Do not trespass on private ponds or restricted wetland cores\n• Keep quiet and avoid drones near migratory birds',
    officialUrl: 'https://www.afcd.gov.hk/tc_chi/conservation/con_nncp/con_nncp_list/con_nncp_list.html',
  },
  monument: {
    zh: '法定古蹟保護範圍 (174)',
    en: 'Declared Monuments (174)',
    shortZh: '法定古蹟範圍',
    shortEn: 'Declared Monument',
    emoji: '🏛️',
    color: '#b91c1c',
    fillOpacity: 0.28,
    weight: 2.4,
    dashArray: null,
    lawZh: '《古物及古蹟條例》（香港法例第 53 章）',
    lawEn: 'Antiquities and Monuments Ordinance (Cap. 53)',
    permitZh: '部分古蹟免費對外開放，個別屬私人處所、宗教場所或學校範圍（參觀前請留意開放時間）',
    permitEn: 'Many open free to public; some are private residences, temples, or schools (check visiting hours)',
    rulesZh: '• 保護範圍內嚴禁未經古物事務監督書面許可進行挖掘、建築、拆卸或改動\n• 嚴禁觸摸古刻石紋、塗鴉、吸煙或使用閃光燈拍攝受保護文物\n• 請尊重現存宗教儀式及社區居民私隱',
    rulesEn: '• Excavation, demolition, or alteration strictly prohibited without Authority permit\n• Do not touch rock carvings, deface structures, or disturb rituals/residents',
    officialUrl: 'https://www.amo.gov.hk/tc/historic-buildings/monuments/index.html',
  },
};

export const ATTRACTION_CATS = {
  theme: { zh: '主題樂園', en: 'Theme Parks', emoji: '🎢', color: '#db2777' },
  landmark: { zh: '地標名勝', en: 'Iconic Landmarks', emoji: '🏙️', color: '#2563eb' },
  museum: { zh: '博物館/展覽', en: 'Museums & Exhibits', emoji: '🏛️', color: '#7c3aed' },
  viewpoint: { zh: '觀景台/打卡位', en: 'Viewpoints', emoji: '📸', color: '#0891b2' },
  geo: { zh: '郊野/地質奇觀', en: 'Nature & Geo', emoji: '🪨', color: '#d97706' },
  heritage: { zh: '古蹟/文化街區', en: 'Heritage & Culture', emoji: '🏮', color: '#b91c1c' },
  island: { zh: '離島/漁村', en: 'Islands & Villages', emoji: '⛵', color: '#059669' },
};

export const BBQ_FILTER_OPTS = [
  { key: 'all', zh: '全部 (198)', en: 'All (198)', color: '#ea580c' },
  { key: 'open', zh: '🟢 開放中', en: '🟢 Open', color: '#16a34a' },
  { key: 'closed', zh: '🔴 暫時封閉', en: '🔴 Closed', color: '#dc2626' },
  { key: 'afcd', zh: '🏕️ 郊野公園 (漁護署)', en: '🏕️ Country Park (AFCD)', color: '#15803d' },
  { key: 'lcsd', zh: '🏖️ 泳灘/公園 (康文署)', en: '🏖️ Beach/Park (LCSD)', color: '#0284c7' },
];

export function getPeakElevationMeta(ele) {
  const m = Number(ele) || 0;
  if (m >= 600) {
    return { color: '#b91c1c', tierZh: '高海拔名峰 (≥600m)', tierEn: 'High Peak (≥600m)' };
  }
  if (m >= 400) {
    return { color: '#ea580c', tierZh: '中級山峰 (400–599m)', tierEn: 'Mid Peak (400–599m)' };
  }
  return { color: '#15803d', tierZh: '入門山岳 (<400m)', tierEn: 'Low Peak (<400m)' };
}

export function matchesMultiFilter(filterVal, itemVal) {
  if (!filterVal || filterVal === 'all') return true;
  if (Array.isArray(filterVal)) return filterVal.length === 0 || filterVal.includes(itemVal);
  return filterVal === itemVal;
}

export function toggleMultiFilter(prev, key) {
  if (key === 'all') return [];
  const arr = Array.isArray(prev) ? prev : (prev && prev !== 'all' ? [prev] : []);
  return arr.includes(key) ? arr.filter((k) => k !== key) : [...arr, key];
}

export function isMultiSelected(filterVal, key) {
  if (key === 'all') {
    return !filterVal || filterVal === 'all' || (Array.isArray(filterVal) && filterVal.length === 0);
  }
  if (Array.isArray(filterVal)) return filterVal.includes(key);
  return filterVal === key;
}

