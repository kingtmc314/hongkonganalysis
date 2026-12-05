// Curated Cartographic Metric Definitions (18 Comprehensive Indicators), Color Ramps & Utilities

export const METRICS = [
  // Real-Time Live Layers (5 Live HK Gov Metrics)
  {
    key: 'liveTemp',
    group: 'realtime',
    label_en: 'Live Temperature (HKO)',
    label_zh: '實時氣溫 (天文台)',
    unit_en: '°C',
    unit_zh: '°C',
    format: (v) => (v == null ? '—' : `${Number(v).toFixed(1)}°C`),
    palette: ['#e0f2fe', '#7dd3fc', '#fde047', '#fb923c', '#dc2626'],
    isLive: true,
    subdistrictSupported: true,
  },
  {
    key: 'liveRainfall',
    group: 'realtime',
    label_en: 'Live Rainfall (HKO)',
    label_zh: '實時雨量 (天文台)',
    unit_en: 'mm',
    unit_zh: '毫米',
    format: (v) => (v == null ? '—' : `${Number(v).toFixed(1)} mm`),
    palette: ['#f1f5f9', '#bae6fd', '#38bdf8', '#0284c7', '#1e3a8a'],
    isLive: true,
    subdistrictSupported: true,
  },
  {
    key: 'liveAqhi',
    group: 'realtime',
    label_en: 'Live Air Quality (AQHI)',
    label_zh: '實時空氣質素 (AQHI)',
    unit_en: 'idx',
    unit_zh: '指數',
    format: (v) => (v == null ? '—' : `${Number(v).toFixed(1)}`),
    palette: ['#22c55e', '#84cc16', '#eab308', '#f97316', '#dc2626'],
    isLive: true,
    subdistrictSupported: true,
  },
  {
    key: 'liveAedWaitHrs',
    group: 'realtime',
    label_en: 'Live A&E Wait (HA)',
    label_zh: '急症室輪候 (醫管局)',
    unit_en: 'hrs',
    unit_zh: '小時',
    format: (v) => (v == null ? '—' : `${Number(v).toFixed(1)}h`),
    palette: ['#dcfce7', '#fde047', '#fb923c', '#ef4444', '#991b1b'],
    isLive: true,
    subdistrictSupported: true,
  },
  {
    key: 'liveParkingSpaces',
    group: 'realtime',
    label_en: 'Live Vacant Parking (TD)',
    label_zh: '實時空置車位 (運輸署)',
    unit_en: 'spaces',
    unit_zh: '個車位',
    format: (v) => (v == null ? '—' : Math.round(v).toLocaleString()),
    palette: ['#f0f9ff', '#bae6fd', '#38bdf8', '#0284c7', '#075985'],
    isLive: true,
    subdistrictSupported: true,
  },

  // Demographics & Society
  {
    key: 'population',
    group: 'demographics',
    label_en: 'Population',
    label_zh: '總人口',
    unit_en: '',
    unit_zh: '人',
    format: (v) => (v == null ? '—' : Math.round(v).toLocaleString()),
    palette: ['#eff6ff', '#bfdbfe', '#60a5fa', '#2563eb', '#1e3a8a'],
    subdistrictSupported: true,
  },
  {
    key: 'density',
    group: 'demographics',
    label_en: 'Population Density',
    label_zh: '人口密度',
    unit_en: '/km²',
    unit_zh: '人/km²',
    format: (v) => (v == null ? '—' : `${Math.round(v).toLocaleString()}/km²`),
    palette: ['#fff7ed', '#fed7aa', '#fb923c', '#ea580c', '#9a3412'],
    subdistrictSupported: true,
  },
  {
    key: 'medianAge',
    group: 'demographics',
    label_en: 'Median Age',
    label_zh: '年齡中位數',
    unit_en: 'yrs',
    unit_zh: '歲',
    format: (v) => (v == null ? '—' : `${Number(v).toFixed(1)}`),
    palette: ['#f0fdf4', '#bbf7d0', '#4ade80', '#16a34a', '#14532d'],
    subdistrictSupported: false,
  },
  {
    key: 'elderlyPct',
    group: 'demographics',
    label_en: 'Elderly Ratio (65+)',
    label_zh: '長者比例 (65歲+)',
    unit_en: '%',
    unit_zh: '%',
    format: (v) => (v == null ? '—' : `${Number(v).toFixed(1)}%`),
    palette: ['#fefce8', '#fef08a', '#facc15', '#ca8a04', '#713f12'],
    subdistrictSupported: false,
  },
  {
    key: 'age0_14Pct',
    group: 'demographics',
    label_en: 'Children Age 0–14',
    label_zh: '兒童比例 (0–14歲)',
    unit_en: '%',
    unit_zh: '%',
    format: (v) => (v == null ? '—' : `${Number(v).toFixed(1)}%`),
    palette: ['#f0f9ff', '#bae6fd', '#38bdf8', '#0284c7', '#075985'],
    subdistrictSupported: false,
  },
  {
    key: 'age25_44Pct',
    group: 'demographics',
    label_en: 'Prime Working Age 25–44',
    label_zh: '壯年人口 (25–44歲)',
    unit_en: '%',
    unit_zh: '%',
    format: (v) => (v == null ? '—' : `${Number(v).toFixed(1)}%`),
    palette: ['#ecfdf5', '#a7f3d0', '#34d399', '#059669', '#065f46'],
    subdistrictSupported: false,
  },
  {
    key: 'sexRatio',
    group: 'demographics',
    label_en: 'Sex Ratio (M per 1k F)',
    label_zh: '性別比率 (每千女對男)',
    unit_en: 'M/1k F',
    unit_zh: '男/千女',
    format: (v) => (v == null ? '—' : `${Math.round(v)}`),
    palette: ['#fff1f2', '#fecdd3', '#fda4af', '#0284c7', '#1e3a8a'],
    subdistrictSupported: false,
  },
  {
    key: 'degreePct',
    group: 'demographics',
    label_en: 'University / Degree Rate',
    label_zh: '專上 / 大學學歷比例',
    unit_en: '%',
    unit_zh: '%',
    format: (v) => (v == null ? '—' : `${Number(v).toFixed(1)}%`),
    palette: ['#eff6ff', '#93c5fd', '#3b82f6', '#1d4ed8', '#1e3a8a'],
    subdistrictSupported: false,
  },

  // Economy & Property Market
  {
    key: 'medianIncome',
    group: 'economy',
    label_en: 'Median Household Income',
    label_zh: '家庭入息中位數',
    unit_en: 'HK$/mo',
    unit_zh: '港元/月',
    format: (v) => (v == null ? '—' : `HK$${Math.round(v).toLocaleString()}`),
    palette: ['#ecfdf5', '#a7f3d0', '#34d399', '#059669', '#064e3b'],
    subdistrictSupported: true,
  },
  {
    key: 'propertyPriceSqft',
    group: 'economy',
    label_en: 'Avg. Property Price',
    label_zh: '平均住宅呎價',
    unit_en: 'HK$/ft²',
    unit_zh: '港元/呎',
    format: (v) => (v == null ? '—' : `HK$${Math.round(v).toLocaleString()}`),
    palette: ['#fef2f2', '#fecaca', '#f87171', '#dc2626', '#7f1d1d'],
    subdistrictSupported: true,
  },
  {
    key: 'rentalYieldPct',
    group: 'economy',
    label_en: 'Gross Rental Yield',
    label_zh: '住宅租金回報率',
    unit_en: '%',
    unit_zh: '%',
    format: (v) => (v == null ? '—' : `${Number(v).toFixed(2)}%`),
    palette: ['#ecfdf5', '#6ee7b7', '#10b981', '#047857', '#064e3b'],
    subdistrictSupported: true,
  },
  {
    key: 'priceToIncomeRatio',
    group: 'economy',
    label_en: 'Price-to-Income Ratio',
    label_zh: '樓價入息比率 (倍)',
    unit_en: 'x',
    unit_zh: '倍',
    format: (v) => (v == null ? '—' : `${Number(v).toFixed(1)}x`),
    palette: ['#fefce8', '#fde047', '#fb923c', '#dc2626', '#7f1d1d'],
    subdistrictSupported: false,
  },
  {
    key: 'publicHousingPct',
    group: 'economy',
    label_en: 'Public Rental Housing',
    label_zh: '公屋比例',
    unit_en: '%',
    unit_zh: '%',
    format: (v) => (v == null ? '—' : `${Number(v).toFixed(1)}%`),
    palette: ['#f0f9ff', '#bae6fd', '#38bdf8', '#0284c7', '#0c4a6e'],
    subdistrictSupported: false,
  },

  // Urban Infrastructure, Commercial, Education & Safety
  {
    key: 'transitScore',
    group: 'urban',
    label_en: 'Transit & Connectivity',
    label_zh: '交通便利指數',
    unit_en: '/100',
    unit_zh: '/100',
    format: (v) => (v == null ? '—' : `${Math.round(v)}/100`),
    palette: ['#ecfeff', '#a5f3fc', '#22d3ee', '#0891b2', '#164e63'],
    subdistrictSupported: true,
  },
  {
    key: 'commercialIndex',
    group: 'urban',
    label_en: 'Commercial & Retail Index',
    label_zh: '商業零售活力指數',
    unit_en: '/100',
    unit_zh: '/100',
    format: (v) => (v == null ? '—' : `${Math.round(v)}/100`),
    palette: ['#fffbeb', '#fde68a', '#f59e0b', '#d97706', '#78350f'],
    subdistrictSupported: true,
  },
  {
    key: 'greenSpacePct',
    group: 'urban',
    label_en: 'Green & Country Park',
    label_zh: '綠化及郊野面積',
    unit_en: '%',
    unit_zh: '%',
    format: (v) => (v == null ? '—' : `${Number(v).toFixed(1)}%`),
    palette: ['#f7fee7', '#d9f99d', '#84cc16', '#4d7c0f', '#1a2e05'],
    subdistrictSupported: false,
  },
  {
    key: 'crimeRatePer100k',
    group: 'urban',
    label_en: 'Crime Rate (per 100k)',
    label_zh: '罪案率 (每十萬人)',
    unit_en: '/100k',
    unit_zh: '宗/10萬',
    format: (v) => (v == null ? '—' : Math.round(v).toLocaleString()),
    palette: ['#ecfdf5', '#fef08a', '#fb923c', '#ef4444', '#991b1b'],
    subdistrictSupported: false,
  },
];

export const METRIC_BY_KEY = Object.fromEntries(METRICS.map((m) => [m.key, m]));

export const METRIC_GROUPS = [
  { id: 'realtime', label_en: 'Real-Time Live (4 Gov APIs)', label_zh: '實時動態數據 (4大官方源)' },
  { id: 'demographics', label_en: 'Demographics & Education', label_zh: '人口與教育結構' },
  { id: 'economy', label_en: 'Economy & Property Market', label_zh: '經濟、樓市與回報' },
  { id: 'urban', label_en: 'Urban, Transit & Safety', label_zh: '交通、商業、綠化與治安' },
];

export function getChoroplethColor(value, min, max, palette) {
  if (value == null || Number.isNaN(value)) return '#cbd5e1';
  if (max <= min) return palette[2];
  const ratio = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const idx = Math.min(palette.length - 1, Math.floor(ratio * palette.length));
  return palette[idx];
}

export function getAqhiBadgeStyle(aqhi) {
  if (aqhi == null) return { bg: '#e2e8f0', color: '#475569', label_en: 'N/A', label_zh: '暫無' };
  if (aqhi <= 3) return { bg: '#dcfce7', color: '#166534', label_en: 'Low', label_zh: '低' };
  if (aqhi <= 6) return { bg: '#fef9c3', color: '#854d0e', label_en: 'Moderate', label_zh: '中' };
  if (aqhi === 7) return { bg: '#ffedd5', color: '#9a3412', label_en: 'High', label_zh: '高' };
  if (aqhi <= 10) return { bg: '#fee2e2', color: '#991b1b', label_en: 'Very High', label_zh: '甚高' };
  return { bg: '#7f1d1d', color: '#ffffff', label_en: 'Serious', label_zh: '嚴重' };
}

export function haversineKm([lat1, lon1], [lat2, lon2]) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
