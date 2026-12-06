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
  },
  marine_park: {
    zh: '海岸公園及保護區 (9)',
    en: 'Marine Parks & Reserve (9)',
    shortZh: '海岸公園/保護區',
    shortEn: 'Marine Park',
    emoji: '🌊',
    color: '#0284c7',
    fillOpacity: 0.16,
    weight: 2.2,
    dashArray: '6,4',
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

