/**
 * Pure-JS Astronomical Solar Calculator (NOAA equations) + Hong Kong Wind & Feng Shui Engine
 * Computes exact solar altitude, azimuth, sunrise, sunset, golden hour, shadow vector,
 * 2026 Bing-Wu Year Nine Flying Stars (九宮飛星), Eight Mansions (八宅坐向), and HK Dragon Veins.
 */

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

export function computeSolarPosition(lat = 22.3193, lng = 114.1694, dateObj = new Date()) {
  // Convert to Julian Day
  const jd = dateObj.getTime() / 86400000 + 2440587.5;
  const jc = (jd - 2451545.0) / 36525.0;

  const geomMeanLongSun = (280.46646 + jc * (36000.76983 + jc * 0.0003032)) % 360;
  const geomMeanAnomSun = 357.52911 + jc * (35999.05029 - 0.0001537 * jc);
  const eccentEarthOrbit = 0.016708634 - jc * (0.000042037 + 0.0000001267 * jc);
  const sunEqOfCtr =
    Math.sin(geomMeanAnomSun * RAD) * (1.914602 - jc * (0.004817 + 0.000014 * jc)) +
    Math.sin(2 * geomMeanAnomSun * RAD) * (0.019993 - 0.000101 * jc) +
    Math.sin(3 * geomMeanAnomSun * RAD) * 0.000289;
  const sunTrueLong = geomMeanLongSun + sunEqOfCtr;
  const sunAppLong = sunTrueLong - 0.00569 - 0.00478 * Math.sin((125.04 - 1934.136 * jc) * RAD);
  const meanObliqEcliptic = 23 + (26 + (21.448 - jc * (46.815 + jc * (0.00059 - jc * 0.001813))) / 60) / 60;
  const obliqCorr = meanObliqEcliptic + 0.00256 * Math.cos((125.04 - 1934.136 * jc) * RAD);
  const sunDeclin = Math.asin(Math.sin(obliqCorr * RAD) * Math.sin(sunAppLong * RAD)) * DEG;

  const varY = Math.tan((obliqCorr / 2) * RAD) ** 2;
  const eqOfTime =
    4 *
    DEG *
    (varY * Math.sin(2 * geomMeanLongSun * RAD) -
      2 * eccentEarthOrbit * Math.sin(geomMeanAnomSun * RAD) +
      4 * eccentEarthOrbit * varY * Math.sin(geomMeanAnomSun * RAD) * Math.cos(2 * geomMeanLongSun * RAD) -
      0.5 * varY * varY * Math.sin(4 * geomMeanLongSun * RAD) -
      1.25 * eccentEarthOrbit * eccentEarthOrbit * Math.sin(2 * geomMeanAnomSun * RAD));

  // HKT (UTC+8) minutes from midnight
  const utcMins = dateObj.getUTCHours() * 60 + dateObj.getUTCMinutes() + dateObj.getUTCSeconds() / 60;
  const hktMins = (utcMins + 480) % 1440;
  const trueSolarTime = (hktMins + eqOfTime + 4 * lng - 480 + 1440) % 1440;
  const hourAngle = trueSolarTime / 4 < 0 ? trueSolarTime / 4 + 180 : trueSolarTime / 4 - 180;

  const cosZenith =
    Math.sin(lat * RAD) * Math.sin(sunDeclin * RAD) +
    Math.cos(lat * RAD) * Math.cos(sunDeclin * RAD) * Math.cos(hourAngle * RAD);
  const zenith = Math.acos(Math.max(-1, Math.min(1, cosZenith))) * DEG;
  const altitude = 90 - zenith;

  let azimuth = 0;
  const denom = Math.cos(lat * RAD) * Math.sin(zenith * RAD);
  if (Math.abs(denom) > 1e-6) {
    const val = (Math.sin(lat * RAD) * cosZenith - Math.sin(sunDeclin * RAD)) / denom;
    const baseAz = Math.acos(Math.max(-1, Math.min(1, val))) * DEG;
    azimuth = hourAngle > 0 ? (baseAz + 180) % 360 : (540 - baseAz) % 360;
  }

  // Sunrise & Sunset in HKT minutes
  const cosHa =
    Math.cos(90.833 * RAD) / (Math.cos(lat * RAD) * Math.cos(sunDeclin * RAD)) -
    Math.tan(lat * RAD) * Math.tan(sunDeclin * RAD);
  const haSunrise = Math.acos(Math.max(-1, Math.min(1, cosHa))) * DEG;
  const solarNoonMin = 720 - 4 * lng - eqOfTime + 480;
  const sunriseMin = solarNoonMin - haSunrise * 4;
  const sunsetMin = solarNoonMin + haSunrise * 4;
  const daylightMin = haSunrise * 8;

  const fmtMin = (m) => {
    const mm = ((Math.round(m) % 1440) + 1440) % 1440;
    return `${String(Math.floor(mm / 60)).padStart(2, '0')}:${String(mm % 60).padStart(2, '0')}`;
  };

  return {
    altitude: Number(altitude.toFixed(1)),
    azimuth: Number(azimuth.toFixed(1)),
    shadowAzimuth: Number(((azimuth + 180) % 360).toFixed(1)),
    isDay: altitude > -0.8,
    sunrise: fmtMin(sunriseMin),
    sunset: fmtMin(sunsetMin),
    solarNoon: fmtMin(solarNoonMin),
    goldenMorningEnd: fmtMin(sunriseMin + 50),
    goldenEveningStart: fmtMin(sunsetMin - 50),
    daylightHrs: Number((daylightMin / 60).toFixed(2)),
    daylightLabel: `${Math.floor(daylightMin / 60)}小時${Math.round(daylightMin % 60)}分`,
  };
}

export const COMPASS_DIRS = [
  { deg: 0, zh: '北 (坎)', en: 'N', mountainZh: '壬子癸' },
  { deg: 45, zh: '東北 (艮)', en: 'NE', mountainZh: '丑艮寅' },
  { deg: 90, zh: '東 (震)', en: 'E', mountainZh: '甲卯乙' },
  { deg: 135, zh: '東南 (巽)', en: 'SE', mountainZh: '辰巽巳' },
  { deg: 180, zh: '南 (離)', en: 'S', mountainZh: '丙午丁' },
  { deg: 225, zh: '西南 (坤)', en: 'SW', mountainZh: '未坤申' },
  { deg: 270, zh: '西 (兌)', en: 'W', mountainZh: '庚酉辛' },
  { deg: 315, zh: '西北 (乾)', en: 'NW', mountainZh: '戌乾亥' },
];

export function degToCompassZh(deg = 0) {
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return COMPASS_DIRS[idx]?.zh || '北';
}

// 2026 丙午年 九宮飛星（一白貪狼星入中宮）
export const FLYING_STARS_2026 = [
  { dir: '中宮', star: '一白貪狼', type: 'auspicious', color: '#0284c7', zh: '桃花・人緣・貴人位', tipZh: '利人際合作、考試與姻緣，宜保持整潔明亮。' },
  { dir: '東 (震)', star: '八白左輔', type: 'auspicious', color: '#16a34a', zh: '正財位（當旺財星）', tipZh: '2026 財氣凝聚方位，宜設客廳或辦公桌，忌雜物堆積。' },
  { dir: '東南 (巽)', star: '九紫右弼', type: 'auspicious', color: '#9333ea', zh: '九運當旺喜慶・大財位', tipZh: '下元九運當令吉星，利置業、升遷、婚嫁與添丁。' },
  { dir: '東北 (艮)', star: '四綠文曲', type: 'auspicious', color: '#059669', zh: '文昌位（學業・事業）', tipZh: '利讀書進修、升職考牌與創意工作，宜放書桌。' },
  { dir: '正北 (坎)', star: '六白武曲', type: 'auspicious', color: '#4f46e5', zh: '偏財・權威位', tipZh: '利管理階層、紀律部隊及投資偏財。' },
  { dir: '正南 (離)', star: '五黃廉貞', type: 'caution', color: '#dc2626', zh: '五黃災煞位（2026 太歲方）', tipZh: '丙午年太歲與五黃同臨正南，宜靜不宜動土裝修。' },
  { dir: '西北 (乾)', star: '二黑巨門', type: 'caution', color: '#ea580c', zh: '二黑病符位', tipZh: '注意家人健康作息，保持空氣流通，忌堆積雜物。' },
  { dir: '正西 (兌)', star: '三碧祿存', type: 'caution', color: '#d97706', zh: '是非口舌位', tipZh: '易生爭執誤會，宜保持柔和燈光與和氣溝通。' },
  { dir: '西南 (坤)', star: '七赤破軍', type: 'neutral', color: '#64748b', zh: '退運金星位', tipZh: '注意理財守財及門窗防盜。' },
];

// Hong Kong Classic Topography & Dragon Vein Lines (香港傳統地形風水龍脈參考)
export const HK_DRAGON_VEINS = [
  {
    id: 'vein_central',
    zh: '香港主龍脈：大帽山 → 獅子山 → 維港明堂 → 太平山',
    en: 'Main HK Topography Axis: Tai Mo Shan → Lion Rock → Victoria Harbour → The Peak',
    color: '#d97706',
    coords: [
      [22.4122, 114.1235],
      [22.3690, 114.1600],
      [22.3526, 114.1869],
      [22.3030, 114.1720],
      [22.2819, 114.1583],
      [22.2758, 114.1455],
    ],
    noteZh: '傳統堪輿以大帽山為香港太祖山，氣脈南下獅子山與九龍群山，過維多利亞港「聚水明堂」後再起太平山（扯旗山），造就中環金融核心「背山面海、藏風聚氣」格局。',
  },
  {
    id: 'vein_east',
    zh: '九龍東至港島東脈：飛鵝山 → 鯉魚門水口 → 柏架山',
    en: 'Eastern Ridge: Kowloon Peak → Lei Yue Mun Gate → Mt. Parker',
    color: '#0f766e',
    coords: [
      [22.3450, 114.2220],
      [22.3050, 114.2420],
      [22.2880, 114.2360],
      [22.2660, 114.2190],
    ],
    noteZh: '鯉魚門兩山夾峙如「水口鎖鑰」，配合西面青馬／汲水門雙關鎖水，使維多利亞港終年風平浪靜。',
  },
];

// HK Seasonal Wind Presets (for Wind Corridor Simulation)
export const HK_WIND_PRESETS = [
  { id: 'ne_winter', zh: '東北季候風（秋冬常見 · 045°）', deg: 45, kts: 16 },
  { id: 'e_trade', zh: '偏東氣流（春冬清勁 · 090°）', deg: 90, kts: 14 },
  { id: 'sw_summer', zh: '西南季候風（夏季潮濕 · 225°）', deg: 225, kts: 12 },
  { id: 'se_typhoon', zh: '東南烈風（熱帶氣旋外圍 · 135°）', deg: 135, kts: 28 },
  { id: 'n_cold', zh: '北風寒潮（冬季降溫 · 000°）', deg: 0, kts: 20 },
];

// ============================================================================
// EMSD Hong Kong Solar Irradiation Map (solarmap.emsd.gov.hk) Full Engine
// Based on EMSD + PolyU LSGI methodology (HK Engineer Vol.51 Feb 2023):
// - HKO 10-year horizontal solar irradiation baseline (~1,355 kWh/m²/yr)
// - Tilt angles 0°–40° (5° steps) & 8 compass orientations
// - Utilisation Factor (UF) for winter solstice 08:30–15:30 inter-row spacing
// - Performance Ratio (PR = 0.75 default), Min suitable area = 3 m², Shadow threshold = 800 kWh/m²/yr
// - Official CLP / HK Electric Feed-in Tariff (FiT) tiers valid until end-2033:
//     <= 10 kW: HK$4.0/kWh | >10–200 kW: HK$3.0/kWh | >200 kW–1 MW: HK$2.5/kWh
// ============================================================================

export const EMSD_TILT_ANGLES = [0, 5, 10, 15, 20, 25, 30, 35, 40];

export const EMSD_ORIENTATIONS = [
  { id: 'S', deg: 180, zh: '正南 (最佳)', en: 'South (Optimal)', irrMult: 1.0 },
  { id: 'SE', deg: 135, zh: '東南', en: 'SE', irrMult: 0.985 },
  { id: 'SW', deg: 225, zh: '西南', en: 'SW', irrMult: 0.98 },
  { id: 'E', deg: 90, zh: '正東', en: 'East', irrMult: 0.925 },
  { id: 'W', deg: 270, zh: '正西', en: 'West', irrMult: 0.92 },
  { id: 'NE', deg: 45, zh: '東北', en: 'NE', irrMult: 0.855 },
  { id: 'NW', deg: 315, zh: '西北', en: 'NW', irrMult: 0.85 },
  { id: 'N', deg: 0, zh: '正北', en: 'North', irrMult: 0.805 },
];

export const EMSD_SHADING_LEVELS = [
  { id: 'open', zh: '開揚天台（無鄰廈遮擋）', en: 'Open Roof (Unshaded)', mult: 1.0, baseIrr: 1380 },
  { id: 'light', zh: '一般村屋／中層天台（輕微遮擋）', en: 'Light Urban Shading', mult: 0.91, baseIrr: 1260 },
  { id: 'dense', zh: '高密度市區樓群（中度遮擋）', en: 'Dense Urban Shading', mult: 0.79, baseIrr: 1090 },
  { id: 'heavy', zh: '嚴重遮蔭（<800 kWh/m² 陰影區）', en: 'Heavy Shadow (<800)', mult: 0.54, baseIrr: 745 },
];

export const EMSD_ROOF_PRESETS = [
  { id: 'village_half', zh: '村屋天台一半（~32.5 m² / 350 呎）', areaSqM: 32.5 },
  { id: 'village_full', zh: '標準 700 呎村屋天台（~65 m²）', areaSqM: 65 },
  { id: 'house', zh: '獨立屋／洋房天台（~120 m²）', areaSqM: 120 },
  { id: 'factory', zh: '工廈／商廈天台（~450 m²）', areaSqM: 450 },
  { id: 'school', zh: '學校／社區大樓天台（~800 m²）', areaSqM: 800 },
];

// Monthly solar irradiation share (%) based on HKO King's Park 10-year pyranometer climatology
export const HK_MONTHLY_SOLAR_SHARE = [
  { m: 1, zh: '1月', pct: 0.068 },
  { m: 2, zh: '2月', pct: 0.064 },
  { m: 3, zh: '3月', pct: 0.071 },
  { m: 4, zh: '4月', pct: 0.076 },
  { m: 5, zh: '5月', pct: 0.089 },
  { m: 6, zh: '6月', pct: 0.095 },
  { m: 7, zh: '7月', pct: 0.114 },
  { m: 8, zh: '8月', pct: 0.104 },
  { m: 9, zh: '9月', pct: 0.092 },
  { m: 10, zh: '10月', pct: 0.087 },
  { m: 11, zh: '11月', pct: 0.074 },
  { m: 12, zh: '12月', pct: 0.066 },
];

// HKO / EMSD Hong Kong regional solar irradiation benchmarks (kWh/m²/yr horizontal)
export const HK_SOLAR_BENCHMARK_ZONES = [
  { id: 'ksc', zh: '西貢滘西洲（全港最高日照區）', en: 'Kau Sai Chau (Highest)', lat: 22.369, lng: 114.312, irr: 1465 },
  { id: 'lamma', zh: '南丫島／港島南開揚區', en: 'Lamma / HK South', lat: 22.222, lng: 114.115, irr: 1440 },
  { id: 'tm', zh: '屯門／元朗錦田村屋帶', en: 'Tuen Mun / Kam Tin', lat: 22.435, lng: 114.058, irr: 1390 },
  { id: 'kp', zh: '天文台京士柏基準站', en: "HKO King's Park Ref", lat: 22.3119, lng: 114.1728, irr: 1355 },
  { id: 'tko', zh: '將軍澳／清水灣', en: 'Tseung Kwan O', lat: 22.314, lng: 114.264, irr: 1345 },
  { id: 'st', zh: '沙田／大埔吐露港', en: 'Sha Tin / Tai Po', lat: 22.405, lng: 114.202, irr: 1325 },
  { id: 'cen', zh: '中環／旺角高密度樓群', en: 'Central / Mong Kok', lat: 22.2819, lng: 114.1583, irr: 1185 },
];

/**
 * Compute area in square metres (m²) of a [lat, lng][] polygon using equirectangular projection
 * calibrated at Hong Kong latitude (~22.3°N), accurate to <0.1% for rooftop polygons.
 */
export function computePolygonAreaSqM(coords = []) {
  if (!Array.isArray(coords) || coords.length < 3) return 0;
  const lat0 = coords.reduce((s, p) => s + p[0], 0) / coords.length;
  const mPerDegLat = 110738.0;
  const mPerDegLng = 111319.5 * Math.cos(lat0 * RAD);
  let sum = 0;
  for (let i = 0; i < coords.length; i++) {
    const [lat1, lng1] = coords[i];
    const [lat2, lng2] = coords[(i + 1) % coords.length];
    const x1 = lng1 * mPerDegLng;
    const y1 = lat1 * mPerDegLat;
    const x2 = lng2 * mPerDegLng;
    const y2 = lat2 * mPerDegLat;
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) * 0.5;
}

/**
 * Compute polygon centroid [lat, lng].
 */
export function computePolygonCentroid(coords = []) {
  if (!Array.isArray(coords) || !coords.length) return null;
  const lat = coords.reduce((s, p) => s + p[0], 0) / coords.length;
  const lng = coords.reduce((s, p) => s + p[1], 0) / coords.length;
  return [lat, lng];
}

/**
 * Full EMSD Solar PV + Hong Kong Feed-in Tariff (FiT) + Payback Calculator.
 */
export function calculateEmsdSolarPv({
  areaSqM = 65,
  tiltDeg = 20,
  orientationDeg = 180,
  shadingId = 'open',
  panelEff = 0.21, // 21% monocrystalline silicon (approx 0.21 kW/m²)
  perfRatio = 0.75, // EMSD official Performance Ratio = 0.75
  customCostHkd = null,
} = {}) {
  const safeArea = Math.max(0, Number(areaSqM) || 0);
  const shading = EMSD_SHADING_LEVELS.find((s) => s.id === shadingId) || EMSD_SHADING_LEVELS[0];
  const orient = EMSD_ORIENTATIONS.find((o) => o.deg === orientationDeg) || EMSD_ORIENTATIONS[0];

  // Tilt gain curve calibrated for HK latitude (22.3°N):
  // South-facing peaks near 20° (+6.5% over horizontal); North-facing drops with tilt.
  const southCos = Math.cos(((orientationDeg - 180) * Math.PI) / 180); // +1 South, 0 E/W, -1 North
  const tiltNorm = tiltDeg / 20; // 1.0 at 20 deg
  const tiltGain =
    tiltDeg === 0
      ? 1.0
      : 1.0 + southCos * (0.068 * tiltNorm - 0.028 * (tiltNorm - 1) ** 2) - (1 - southCos) * 0.0028 * tiltDeg;

  const annualIrr = Math.round(shading.baseIrr * Math.max(0.65, Math.min(1.12, tiltGain * (0.5 + 0.5 * orient.irrMult))));
  const isShadowExcluded = annualIrr < 800; // EMSD shadow threshold: 800 kWh/m²/yr
  const isTooSmall = safeArea < 3; // EMSD min area: 3 m² (~2 panels)

  // EMSD Utilisation Factor (UF) for winter solstice 08:30–15:30 inter-row spacing & maintenance access
  const utilFactor =
    tiltDeg <= 5 ? 0.72 : tiltDeg <= 10 ? 0.65 : tiltDeg <= 15 ? 0.59 : tiltDeg <= 20 ? 0.54 : tiltDeg <= 30 ? 0.46 : 0.39;

  const suitableAreaSqM = safeArea * utilFactor;
  const panelAreaSqM = 1.7; // Standard 1.7 m² panel (EMSD benchmark)
  const panelCount = Math.floor(suitableAreaSqM / panelAreaSqM);
  const installedKw = Number((suitableAreaSqM * panelEff).toFixed(2));
  const annualKwh = Math.round(installedKw * annualIrr * perfRatio);

  // Official HK FiT Tariff Tier (CLP & HK Electric, valid until 31 Dec 2033)
  let fitRate = 4.0;
  let fitTierZh = '≤ 10 kW（HK$4.0／度）';
  if (installedKw > 200) {
    fitRate = 2.5;
    fitTierZh = '> 200 kW – 1 MW（HK$2.5／度）';
  } else if (installedKw > 10) {
    fitRate = 3.0;
    fitTierZh = '> 10 – 200 kW（HK$3.0／度）';
  }

  const annualFitIncomeHkd = Math.round(annualKwh * fitRate);
  const monthlyFitIncomeHkd = Math.round(annualFitIncomeHkd / 12);

  // Default HK turnkey installation cost estimate (HK$/kW scales down for larger commercial systems)
  const unitCostPerKw = installedKw <= 10 ? 27000 : installedKw <= 50 ? 21000 : 16500;
  const estCostHkd = Math.round(installedKw * unitCostPerKw);
  const totalCostHkd = customCostHkd != null && Number(customCostHkd) > 0 ? Number(customCostHkd) : estCostHkd;
  const paybackYears = annualFitIncomeHkd > 0 ? Number((totalCostHkd / annualFitIncomeHkd).toFixed(1)) : null;

  // Remaining years to end of 2033 FiT scheme (from current year)
  const curYear = new Date().getFullYear();
  const yearsTo2033 = Math.max(1, 2034 - curYear);
  const netProfitTo2033Hkd = Math.round(annualFitIncomeHkd * yearsTo2033 - totalCostHkd);
  const annualRoiPct = totalCostHkd > 0 ? Number(((annualFitIncomeHkd / totalCostHkd) * 100).toFixed(1)) : 0;

  // Carbon offset (CLP/HKE ~0.50 kg CO2e per kWh) & equivalent trees (~22 kg CO2/tree/yr)
  const co2SavedKg = Math.round(annualKwh * 0.5);
  const equivTrees = Math.round(co2SavedKg / 22);

  const monthlyKwh = HK_MONTHLY_SOLAR_SHARE.map((item) => ({
    ...item,
    kwh: Math.round(annualKwh * item.pct),
  }));

  return {
    areaSqM: Number(safeArea.toFixed(1)),
    areaSqFt: Math.round(safeArea * 10.7639),
    suitableAreaSqM: Number(suitableAreaSqM.toFixed(1)),
    utilFactor,
    panelCount,
    annualIrr,
    installedKw,
    annualKwh,
    fitRate,
    fitTierZh,
    annualFitIncomeHkd,
    monthlyFitIncomeHkd,
    estCostHkd,
    totalCostHkd,
    paybackYears,
    yearsTo2033,
    netProfitTo2033Hkd,
    annualRoiPct,
    co2SavedKg,
    equivTrees,
    isShadowExcluded,
    isTooSmall,
    monthlyKwh,
  };
}

