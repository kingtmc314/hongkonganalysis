/**
 * Hong Kong Pre-Purchase Unit Sunlight, Building Due-Diligence & HOS/GSH Price Engine
 * Inspired by KongInsight (konginsight.com/tc/) using HKSAR Open Data (LandsD ALS, BD, TPB, HA).
 */

import { computeSolarPosition } from '../utils/solarWindFengShui';

export const WINDOW_FACINGS = [
  { deg: 0, zh: '正北', en: 'N' },
  { deg: 45, zh: '東北', en: 'NE' },
  { deg: 90, zh: '正東', en: 'E' },
  { deg: 135, zh: '東南', en: 'SE' },
  { deg: 180, zh: '正南', en: 'S' },
  { deg: 225, zh: '西南', en: 'SW' },
  { deg: 270, zh: '正西', en: 'W' },
  { deg: 315, zh: '西北', en: 'NW' },
];

export const OBSTRUCTION_PRESETS = [
  { id: 'open', zh: '開揚海景／公園（無遮擋）', en: 'Open View (Unobstructed)', oppHeightAboveM: 0, oppDistM: 120 },
  { id: 'mid', zh: '一般屋苑樓距（對面高 25m · 距 35m）', en: 'Typical Estate (+25m @ 35m)', oppHeightAboveM: 25, oppDistM: 35 },
  { id: 'dense', zh: '密集市區／樓景（對面高 55m · 距 24m）', en: 'Dense Urban (+55m @ 24m)', oppHeightAboveM: 55, oppDistM: 24 },
  { id: 'canyon', zh: '屏風樓／低層峽谷（對面高 80m · 距 18m）', en: 'Low Floor Canyon (+80m @ 18m)', oppHeightAboveM: 80, oppDistM: 18 },
];

export const SAMPLE_ESTATES = [
  { zh: '太古城 太湖閣', en: 'Taikoo Shing (Tai Wu Court)', lat: 22.2862, lng: 114.2175, distZh: '東區', schoolNet: '14 校網', ageYr: 1981, oc: '公契經理人管理' },
  { zh: '旺角 荷李活商業中心', en: 'Hollywood Plaza Mong Kok', lat: 22.3168, lng: 114.1701, distZh: '油尖旺區', schoolNet: '32 校網', ageYr: 1982, oc: '已註冊法團' },
  { zh: '美孚新邨 百老匯街', en: 'Mei Foo Sun Chuen', lat: 22.3372, lng: 114.1394, distZh: '深水埗區', schoolNet: '40 校網', ageYr: 1973, oc: '業主委員會' },
  { zh: '沙田第一城', en: 'City One Shatin', lat: 22.3863, lng: 114.2038, distZh: '沙田區', schoolNet: '91 校網', ageYr: 1981, oc: '業主委員會' },
  { zh: '海怡半島', en: 'South Horizons', lat: 22.2432, lng: 114.1476, distZh: '南區', schoolNet: '18 校網', ageYr: 1992, oc: '業主委員會' },
  { zh: '康城日出康城', en: 'LOHAS Park', lat: 22.2958, lng: 114.2705, distZh: '西貢區', schoolNet: '95 校網', ageYr: 2010, oc: '港鐵物業管理' },
];

function angleDiffDeg(a, b) {
  let d = ((a - b + 540) % 360) - 180;
  return Math.abs(d);
}

function fmtMinsZh(mins) {
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  if (h <= 0) return `${m} 分鐘`;
  if (m === 0) return `${h} 小時`;
  return `${h} 小時 ${m} 分`;
}

function fmtSlot(totalMins) {
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Evaluate direct window sunlight for a specific date (10-minute step simulation).
 */
function simulateDaySunlight({ lat, lng, facingDeg, effectiveOppH, oppDistM, dateStr }) {
  const blockAltDeg = effectiveOppH > 0 && oppDistM > 0 ? (Math.atan(effectiveOppH / oppDistM) * 180) / Math.PI : 0;
  let directMins = 0;
  let maxPossibleMins = 0;
  let blockedMins = 0;
  let afternoonWestMins = 0;
  const slots = []; // for 06:00 - 18:00 timeline (every 30 mins = 24 blocks)
  const ranges = [];
  let curStart = null;

  for (let mins = 330; mins <= 1170; mins += 10) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    const dObj = new Date(`${dateStr}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+08:00`);
    const sol = computeSolarPosition(lat, lng, dObj);
    let state = 'night';
    if (sol.altitude > 0.5) {
      const diff = angleDiffDeg(sol.azimuth, facingDeg);
      if (diff <= 82) {
        maxPossibleMins += 10;
        // Opposite building blocks sun when sun is within ±55° of facade normal and below obstruction skyline
        if (blockAltDeg > 0 && diff <= 55 && sol.altitude < blockAltDeg) {
          state = 'blocked';
          blockedMins += 10;
        } else {
          state = 'sun';
          directMins += 10;
          if (mins >= 810 && mins <= 1110 && sol.azimuth >= 210) {
            afternoonWestMins += 10;
          }
        }
      } else {
        state = 'behind';
      }
    }

    if (state === 'sun' && curStart == null) curStart = mins;
    if (state !== 'sun' && curStart != null) {
      ranges.push(`${fmtSlot(curStart)}–${fmtSlot(mins)}`);
      curStart = null;
    }

    if (mins >= 360 && mins < 1080 && mins % 30 === 0) {
      slots.push({ mins, label: fmtSlot(mins), state });
    }
  }
  if (curStart != null) ranges.push(`${fmtSlot(curStart)}–19:30`);

  return { directMins, maxPossibleMins, blockedMins, afternoonWestMins, ranges, slots };
}

export function computeWindowSunlightReport({
  lat = 22.3193,
  lng = 114.1694,
  floor = 12,
  facingDeg = 225,
  oppHeightAboveM = 25,
  oppDistM = 35,
  dateStr = new Date().toISOString().slice(0, 10),
} = {}) {
  // Higher floors reduce relative obstruction height (~3m per floor above 10/F)
  const floorReliefM = Math.max(0, (floor - 10) * 1.4);
  const effectiveOppH = Math.max(0, oppHeightAboveM - floorReliefM);

  const today = simulateDaySunlight({ lat, lng, facingDeg, effectiveOppH, oppDistM, dateStr });
  const year = Number(dateStr.slice(0, 4)) || 2026;
  const summerSolstice = simulateDaySunlight({ lat, lng, facingDeg, effectiveOppH, oppDistM, dateStr: `${year}-06-21` });
  const winterSolstice = simulateDaySunlight({ lat, lng, facingDeg, effectiveOppH, oppDistM, dateStr: `${year}-12-21` });

  // 12-month direct sunlight hours (15th of each month)
  const monthly = [];
  for (let mo = 1; mo <= 12; mo++) {
    const ds = `${year}-${String(mo).padStart(2, '0')}-15`;
    const res = simulateDaySunlight({ lat, lng, facingDeg, effectiveOppH, oppDistM, dateStr: ds });
    monthly.push({ m: mo, hrs: Number((res.directMins / 60).toFixed(1)) });
  }

  // Summer West-Sun Severity (June–Sept afternoon 13:30–18:30 direct sun)
  const augRes = simulateDaySunlight({ lat, lng, facingDeg, effectiveOppH, oppDistM, dateStr: `${year}-08-15` });
  const westMins = Math.max(summerSolstice.afternoonWestMins, augRes.afternoonWestMins);
  let westSunGrade = { zh: '無明顯西斜', color: '#15803d', bg: '#dcfce7' };
  if (westMins >= 180) {
    westSunGrade = { zh: '極強西斜（夏季午後直射 ≥3小時）', color: '#dc2626', bg: '#fee2e2' };
  } else if (westMins >= 90) {
    westSunGrade = { zh: '中度西斜（夏季午後直射 1.5–3小時）', color: '#ea580c', bg: '#ffedd5' };
  } else if (westMins >= 30) {
    westSunGrade = { zh: '輕微偏西日照', color: '#b45309', bg: '#fef3c7' };
  }

  return {
    todayDirectZh: fmtMinsZh(today.directMins),
    todayMaxZh: fmtMinsZh(today.maxPossibleMins),
    todayBlockedZh: fmtMinsZh(today.blockedMins),
    todayRanges: today.ranges,
    timelineSlots: today.slots,
    summerSolsticeZh: fmtMinsZh(summerSolstice.directMins),
    winterSolsticeZh: fmtMinsZh(winterSolstice.directMins),
    westMinsZh: fmtMinsZh(westMins),
    westSunGrade,
    monthly,
  };
}

// 2019–2026 Hong Kong HA HOS / GSH First-Sale Price Reference (居屋／綠置居首次出售價)
export const HK_HOS_GSH_PRICES = [
  { id: 'hos_kaiying', zh: '啟盈苑', en: 'Kai Ying Court', type: '居屋 2024', distZh: '九龍城（啟德）', discount: '7 折', areaSqFt: '186–448', priceWan: '143–467萬', psf: '9,230', units: 1736, lat: 22.3275, lng: 114.2015 },
  { id: 'hos_siuwu', zh: '兆湖苑', en: 'Siu Wu Court', type: '居屋 2024', distZh: '屯門', discount: '7 折', areaSqFt: '297–480', priceWan: '156–324萬', psf: '5,930', units: 2768, lat: 22.3755, lng: 113.9635 },
  { id: 'hos_anpak', zh: '安柏苑', en: 'On Pak Court', type: '居屋 2024', distZh: '觀塘（安達臣）', discount: '7 折', areaSqFt: '291–498', priceWan: '177–373萬', psf: '7,020', units: 420, lat: 22.3268, lng: 114.2368 },
  { id: 'hos_yuhing', zh: '裕興苑', en: 'Yu Hing Court', type: '居屋 2024', distZh: '東涌', discount: '7 折', areaSqFt: '285–510', priceWan: '151–345萬', psf: '6,240', units: 1344, lat: 22.2882, lng: 113.9492 },
  { id: 'hos_longtin', zh: '朗天苑', en: 'Long Tin Court', type: '居屋 2023', distZh: '元朗', discount: '62 折', areaSqFt: '280–454', priceWan: '149–318萬', psf: '6,280', units: 3080, lat: 22.4418, lng: 114.0165 },
  { id: 'hos_kaiyuet', zh: '啟悅苑', en: 'Kai Yuet Court', type: '居屋 2023', distZh: '九龍城（啟德）', discount: '62 折', areaSqFt: '278–475', priceWan: '223–494萬', psf: '9,390', units: 2046, lat: 22.3262, lng: 114.2002 },
  { id: 'hos_onwah', zh: '安樺苑', en: 'On Wah Court', type: '居屋 2023', distZh: '觀塘（安達臣）', discount: '62 折', areaSqFt: '296–495', priceWan: '181–377萬', psf: '7,030', units: 990, lat: 22.3282, lng: 114.2352 },
  { id: 'hos_onsau', zh: '安秀苑', en: 'On Sau Court', type: '居屋 2022', distZh: '觀塘（安達臣）', discount: '51 折', areaSqFt: '279–479', priceWan: '153–325萬', psf: '6,060', units: 1906, lat: 22.3248, lng: 114.2385 },
  { id: 'hos_keiwa', zh: '驥華苑', en: 'Kei Wah Court', type: '居屋 2022', distZh: '東區（北角）', discount: '51 折', areaSqFt: '280–457', priceWan: '248–531萬', psf: '9,950', units: 248, lat: 22.2925, lng: 114.2035 },
  { id: 'hos_kwunshan', zh: '冠山苑', en: 'Kwun Shan Court', type: '居屋 2022', distZh: '九龍城（土瓜灣）', discount: '51 折', areaSqFt: '281–447', priceWan: '188–364萬', psf: '7,680', units: 495, lat: 22.3178, lng: 114.1862 },
  { id: 'hos_yutak', zh: '愉德苑', en: 'Yu Tak Court', type: '居屋 2022', distZh: '沙田（石門）', discount: '51 折', areaSqFt: '281–463', priceWan: '174–337萬', psf: '6,780', units: 543, lat: 22.3878, lng: 114.2082 },
  { id: 'gsh_laiyuet', zh: '麗玥苑', en: 'Lai Yuet Court', type: '綠置居 2023', distZh: '深水埗（長沙灣）', discount: '52 折', areaSqFt: '280–646', priceWan: '154–461萬', psf: '6,470', units: 2359, lat: 22.3322, lng: 114.1518 },
  { id: 'gsh_kowang', zh: '高宏苑', en: 'Ko Wang Court', type: '綠置居 2022', distZh: '觀塘（油塘）', discount: '41 折', areaSqFt: '185–489', priceWan: '88–286萬', psf: '5,710', units: 2021, lat: 22.2965, lng: 114.2382 },
  { id: 'hos_kamchun', zh: '錦駿苑', en: 'Kam Chun Court', type: '居屋 2020', distZh: '沙田（馬鞍山）', discount: '6 折', areaSqFt: '311–494', priceWan: '189–387萬', psf: '7,784', units: 2079, lat: 22.4112, lng: 114.2225 },
  { id: 'hos_shanlai', zh: '山麗苑', en: 'Shan Lai Court', type: '居屋 2020', distZh: '北區（粉嶺）', discount: '6 折', areaSqFt: '278–451', priceWan: '117–259萬', psf: '5,443', units: 3222, lat: 22.5025, lng: 114.1538 },
  { id: 'hos_kaidak', zh: '凱德苑', en: 'Hoi Tak Court', type: '居屋 2019', distZh: '深水埗（長沙灣）', discount: '59 折', areaSqFt: '279–522', priceWan: '195–435萬', psf: '8,551', units: 814, lat: 22.3302, lng: 114.1502 },
];
