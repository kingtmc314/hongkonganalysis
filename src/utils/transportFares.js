/**
 * Hong Kong Public Transport Fare Reference Utility (2025/2026 Official Adult Octopus Fares)
 * Covers: MTR Heavy Rail, Airport Express, Light Rail, KMB/LWB, Citybus, NLB, HK Tramways, Ferries
 */

// Exact MTR Heavy Rail line fare ranges (Adult Octopus HK$)
export const MTR_LINE_FARES = {
  AEL: {
    zh: '機場快綫 HK$73–$115（博覽館 $6）',
    en: 'Airport Express HK$73–$115 (Expo $6)',
    detailZh: '香港/中環 $115 · 九龍 $105 · 青衣 $73 · 博覽館 $6（八達通免費港鐵接駁）',
    detailEn: 'HK $115 · KLN $105 · Tsing Yi $73 · Expo $6 (Free MTR transfer w/ Octopus)',
  },
  ISL: { zh: 'HK$4.9 – $16.5（八達通）', en: 'HK$4.9 – $16.5 (Octopus)' },
  TWL: { zh: 'HK$4.9 – $16.5（過海 $10.8+）', en: 'HK$4.9 – $16.5 (Cross-harbour $10.8+)' },
  KTL: { zh: 'HK$4.9 – $16.5（八達通）', en: 'HK$4.9 – $16.5 (Octopus)' },
  TKL: { zh: 'HK$4.9 – $16.5（過海 $10.8+）', en: 'HK$4.9 – $16.5 (Cross-harbour $10.8+)' },
  TCL: { zh: 'HK$4.9 – $27.8（東涌 $24.5–$27.8）', en: 'HK$4.9 – $27.8 (Tung Chung $24.5–$27.8)' },
  EAL: { zh: 'HK$4.9 – $21.5（羅湖/落馬洲 $43.9–$53.5）', en: 'HK$4.9 – $21.5 (Border $43.9–$53.5)' },
  TML: { zh: 'HK$4.9 – $27.8（屯門–紅磡 $21.5）', en: 'HK$4.9 – $27.8 (Tuen Mun–Hung Hom $21.5)' },
  SIL: { zh: 'HK$4.9 – $7.6（金鐘–海怡半島 $7.6）', en: 'HK$4.9 – $7.6 (Admiralty–South Horizons $7.6)' },
  DRL: { zh: 'HK$8.1（欣澳–迪士尼）', en: 'HK$8.1 (Sunny Bay–Disneyland)' },
};

// Airport Express exact station fares (Adult Octopus HK$)
export const AEL_STATION_FARES = {
  HOK: { zh: '機場 ↔ 香港站 HK$115', en: 'Airport ↔ Hong Kong HK$115' },
  KOW: { zh: '機場 ↔ 九龍站 HK$105', en: 'Airport ↔ Kowloon HK$105' },
  TSY: { zh: '機場 ↔ 青衣站 HK$73', en: 'Airport ↔ Tsing Yi HK$73' },
  AIR: { zh: '市區 HK$73–$115 · 博覽館 HK$6', en: 'City HK$73–$115 · Expo HK$6' },
  AWE: { zh: '機場 ↔ 博覽館 HK$6 · 市區 HK$73–$115', en: 'Airport ↔ Expo HK$6 · City HK$73–$115' },
};

// Light Rail official zone-based fares (Adult Octopus HK$)
export const LIGHT_RAIL_FARE = {
  zh: 'HK$5.4 – $7.4（八達通按收費區 · 轉屯馬線免費）',
  en: 'HK$5.4 – $7.4 (Octopus by zone · Free TML transfer)',
  shortZh: 'HK$5.4–$7.4',
  shortEn: 'HK$5.4–$7.4',
};

// Hong Kong Tramways official fares (2025/2026)
export const TRAM_FARE = {
  zh: '成人 HK$3.3 · 小童 $1.6 · 長者 $1.5',
  en: 'Adult HK$3.3 · Child $1.6 · Senior $1.5',
  shortZh: 'HK$3.3',
  shortEn: 'HK$3.3',
};

// Known exact bus route fares (HK$ Adult)
export const KNOWN_BUS_FARES = {
  // Cityflyer Airport A-routes
  A10: 49.7, A11: 41.9, A12: 47.1, A17: 47.1,
  A20: 34.6, A21: 34.6, A22: 40.8, A23: 40.8, A25: 40.8, A26: 44.0, A28: 44.0, A29: 44.0,
  // Long Win Airport A-routes
  A30: 19.8, A31: 19.8, A32: 19.8, A33: 15.7, A33X: 15.7, A34: 15.7,
  A36: 19.8, A37: 19.8, A38: 19.8, A41: 23.4, A41P: 29.1, A42: 23.4,
  A43: 32.4, A43P: 32.4, A46: 23.4, A47X: 29.1,
  // Airport E-routes (Budget)
  E11: 21.8, E11A: 21.8, E21: 14.5, E21A: 14.5, E21D: 14.5,
  E22: 18.8, E22A: 24.8, E23: 18.8, E23A: 18.8,
  E31: 11.2, E32: 11.2, E33: 12.4, E33P: 14.9, E36: 14.4, E36P: 14.4, E37: 14.4,
  E41: 14.4, E42: 14.4,
  // Airport Shuttle S-routes
  S1: 3.7, S56: 3.7, S64: 3.8, S64X: 3.8,
  // Overnight Airport NA / N routes
  NA10: 60.6, NA11: 54.4, NA12: 60.6, NA20: 39.3, NA21: 39.3, NA29: 54.4,
  NA31: 34.6, NA32: 34.6, NA33: 29.3, NA36: 34.6, NA37: 34.6,
  NA40: 41.9, NA41: 41.9, NA43: 47.1, NA47: 44.5,
  N11: 32.4, N21: 23.8, N23: 23.8, N26: 23.8, N29: 24.9, N30: 29.3, N31: 22.6, N42: 28.0, N64: 5.5,
  // Popular KMB / Citybus urban & cross-harbour routes
  '1': 6.4, '1A': 7.5, '2': 6.1, '5': 6.1, '6': 6.1, '9': 6.4, '11': 6.1, '14': 7.1,
  '40': 7.5, '42C': 7.5, '68X': 15.8, '74X': 11.1, '81C': 9.4, '89': 7.5, '98D': 10.8,
  '101': 11.4, '102': 11.4, '104': 11.4, '106': 11.4, '108': 11.4, '111': 11.4, '112': 11.4, '113': 11.4, '116': 11.4, '118': 11.4,
  '170': 18.4, '182': 18.4, '215X': 7.8, '260X': 16.5, '268C': 20.3, '269C': 20.3, '270A': 15.6, '277X': 15.6, '290': 11.7,
  '307': 25.8, '601': 11.4, '603': 13.4, '606': 11.4, '619': 11.4, '680': 22.9, '681': 22.9, '690': 16.0,
  '905': 11.4, '914': 11.4, '930': 19.0, '934': 19.8, '948': 17.6, '960': 22.8, '961': 22.8, '962X': 22.8, '968': 25.7, '969': 24.7, '978': 26.8,
  'B1': 14.5, 'B2': 13.5, 'B2P': 9.5, 'B3X': 15.0, 'B7': 10.0, 'B8': 16.1,
  // NLB Lantau routes (weekday)
  '1': 11.2, '2': 18.7, '3M': 11.2, '11': 12.6, '21': 7.1, '23': 18.7, '37M': 3.7, '38': 3.7, 'B2': 13.5, 'B4': 8.6, 'B6': 8.0,
};

/**
 * Get fare string for any bus route (exact lookup or smart HK operator/route-type estimate)
 */
export function getBusRouteFare(route, operator = 'KMB', lang = 'zh') {
  const r = String(route || '').trim().toUpperCase();
  if (operator === 'MTRB') {
    return lang === 'zh' ? 'HK$5.1（轉港鐵免費）' : 'HK$5.1 (Free MTR xfer)';
  }
  if (!r) return lang === 'zh' ? 'HK$5.0–$15.0' : 'HK$5.0–$15.0';

  if (operator === 'NLB') {
    const nlbMap = {
      '1': 'HK$11.2（假日 $18.7）', '2': 'HK$18.7（假日 $31.0）', '3M': 'HK$11.2（假日 $17.7）',
      '11': 'HK$12.6（假日 $20.7）', '21': 'HK$7.1（假日 $15.4）', '23': 'HK$18.7（假日 $31.0）',
      '36': 'HK$3.7', '37': 'HK$3.7', '37M': 'HK$3.7', '38': 'HK$3.7', '39M': 'HK$3.7',
      'B2': 'HK$13.5', 'B2P': 'HK$9.5', 'B4': 'HK$8.6', 'B6': 'HK$8.0',
    };
    if (nlbMap[r]) return nlbMap[r];
    return lang === 'zh' ? 'HK$3.7–$18.7（假日另計）' : 'HK$3.7–$18.7 (Holiday higher)';
  }

  if (KNOWN_BUS_FARES[r] !== undefined) {
    return `HK$${KNOWN_BUS_FARES[r].toFixed(1)}`;
  }

  // Pattern-based HK bus fare estimator
  if (/^NA\d/.test(r)) return 'HK$34.6–$60.6';
  if (/^A[12]\d/.test(r)) return 'HK$34.6–$49.7';
  if (/^A[34]\d/.test(r)) return 'HK$15.7–$32.4';
  if (/^E\d/.test(r)) return 'HK$11.2–$24.8';
  if (/^S\d/.test(r)) return 'HK$3.7–$3.8';
  if (/^N\d/.test(r)) return 'HK$14.0–$32.0';
  if (/^B\d/.test(r)) return 'HK$8.0–$16.1';
  if (/^[169]\d{2}/.test(r)) return lang === 'zh' ? 'HK$11.4–$25.8（過海）' : 'HK$11.4–$25.8 (X-Harbour)';
  if (/^30\d/.test(r)) return lang === 'zh' ? 'HK$24.0–$26.8（過海）' : 'HK$24.0–$26.8 (X-Harbour)';
  if (/^2\d{2}[A-Z]?$/.test(r)) return 'HK$6.5–$16.5';
  if (/^[56789]\d[A-Z]?$/.test(r)) return 'HK$6.0–$14.5';
  return 'HK$5.2–$9.8';
}

/**
 * Get fare string for a bus stop based on its operator & routes list
 */
export function getBusStopFareSummary(stop, lang = 'zh') {
  const op = stop?.op || 'KMB';
  const routes = stop?.routes || [];
  if (routes.length === 1) {
    return getBusRouteFare(routes[0], op, lang);
  }
  if (op === 'mtrb' || op === 'MTRB') {
    return lang === 'zh' ? 'HK$5.1（八達通轉港鐵/輕鐵免費）' : 'HK$5.1 (Free MTR/LRT transfer)';
  }
  if (op === 'NLB' || op === 'nlb') {
    return lang === 'zh' ? 'HK$3.7–$18.7（大嶼山假日另計）' : 'HK$3.7–$18.7 (Holiday higher)';
  }
  if (op === 'CTB') {
    const hasA = routes.some(r => /^A\d/.test(r));
    if (hasA) return lang === 'zh' ? 'HK$4.7–$49.7（視路線）' : 'HK$4.7–$49.7 (by route)';
    return lang === 'zh' ? 'HK$4.7–$15.0（市區/過海）' : 'HK$4.7–$15.0 (Urban/X-Harbour)';
  }
  return lang === 'zh' ? 'HK$4.8–$26.8（視路線·$2長者優惠）' : 'HK$4.8–$26.8 (by route · $2 Senior)';
}

/**
 * Get fare string for MTR station
 */
export function getMtrStationFare(station, lang = 'zh') {
  if (!station) return lang === 'zh' ? 'HK$4.9–$27.8' : 'HK$4.9–$27.8';
  const code = station.code;
  const lines = station.lines || [];
  if (lines.includes('AEL') && AEL_STATION_FARES[code]) {
    return lang === 'zh' ? AEL_STATION_FARES[code].zh : AEL_STATION_FARES[code].en;
  }
  if (code === 'LOW' || code === 'LMC') {
    return lang === 'zh' ? '口岸線 HK$25.5–$53.5（八達通）' : 'Border HK$25.5–$53.5 (Octopus)';
  }
  const primary = lines[0];
  const info = MTR_LINE_FARES[primary];
  if (info) return lang === 'zh' ? info.zh : info.en;
  return lang === 'zh' ? 'HK$4.9–$27.8（八達通）' : 'HK$4.9–$27.8 (Octopus)';
}

/**
 * Get fare string for Hong Kong Ferry pier or route
 */
export function getFerryFare(name = '', lang = 'zh') {
  const n = String(name);
  if (/天星|Star Ferry|尖沙咀.*中環|中環.*尖沙咀|灣仔.*尖沙咀|尖沙咀.*灣仔/i.test(n)) {
    return lang === 'zh' ? 'HK$5.0（下層）/ $6.5（上層）' : 'HK$5.0 (Lower) / $6.5 (Upper)';
  }
  if (/長洲|Cheung Chau/i.test(n)) {
    return lang === 'zh' ? '普通渡輪 $14.8 · 高速船 $29.2（假日另計）' : 'Ordinary $14.8 · Fast $29.2 (Holiday higher)';
  }
  if (/梅窩|Mui Wo/i.test(n)) {
    return lang === 'zh' ? '普通渡輪 $17.2 · 高速船 $34.1（假日另計）' : 'Ordinary $17.2 · Fast $34.1 (Holiday higher)';
  }
  if (/南丫|榕樹灣|索罟灣|Lamma|Yung Shue Wan|Sok Kwu Wan/i.test(n)) {
    return lang === 'zh' ? 'HK$22.1–$27.5（假日 $30.8–$38.7）' : 'HK$22.1–$27.5 (Holiday $30.8–$38.7)';
  }
  if (/坪洲|Peng Chau/i.test(n)) {
    return lang === 'zh' ? '普通渡輪 $19.8 · 高速船 $36.9（假日另計）' : 'Ordinary $19.8 · Fast $36.9 (Holiday higher)';
  }
  if (/愉景灣|Discovery Bay/i.test(n)) {
    return lang === 'zh' ? '成人 HK$46.0（居民優惠另計）' : 'Adult HK$46.0 (Resident discount)';
  }
  if (/馬灣|珀麗灣|Ma Wan|Park Island/i.test(n)) {
    return lang === 'zh' ? '成人 HK$30.0（中環）/ $12.0（荃灣）' : 'Adult HK$30.0 (Central) / $12.0 (Tsuen Wan)';
  }
  if (/北角|紅磡|九龍城|觀塘|西灣河|三家村|North Point|Hung Hom|Kowloon City|Kwun Tong|Sai Wan Ho/i.test(n)) {
    return lang === 'zh' ? '港內渡輪 HK$9.0 – $10.0' : 'Inner Harbour HK$9.0 – $10.0';
  }
  if (/屯門|東涌|沙螺灣|大澳|Tuen Mun|Tung Chung|Tai O/i.test(n)) {
    return lang === 'zh' ? 'HK$21.6 – $27.0（大澳假日 $32.5）' : 'HK$21.6 – $27.0 (Tai O Holiday $32.5)';
  }
  if (/塔門|黃石|馬料水|吉澳|鴨洲|Tap Mun|Wong Shek|Ma Liu Shui/i.test(n)) {
    return lang === 'zh' ? '街渡 HK$18.0 – $30.0（假日另計）' : 'Kaito HK$18.0 – $30.0 (Holiday higher)';
  }
  if (/澳門|珠海|蛇口|Macau|Zhuhai|Shekou|海天|SkyPier/i.test(n)) {
    return lang === 'zh' ? '跨境客輪 HK$175 – $280' : 'Cross-Border Ferry HK$175 – $280';
  }
  return lang === 'zh' ? '港內 $5–$10 · 離島 $14.8–$46' : 'Harbour $5–$10 · Islands $14.8–$46';
}
