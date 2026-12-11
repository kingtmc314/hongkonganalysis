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
