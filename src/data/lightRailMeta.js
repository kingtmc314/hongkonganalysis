// Official Hong Kong MTR Light Rail 11 Routes Metadata & Official Route Colors

export const ALL_LIGHT_RAIL_LINES = [
  { code: '505', color: '#e60012', zh: '505 三聖 ↔ 兆康', en: '505 Sam Shing ↔ Siu Hong', circular: false },
  { code: '507', color: '#00a650', zh: '507 屯門碼頭 ↔ 田景', en: '507 Tuen Mun Ferry Pier ↔ Tin King', circular: false },
  { code: '610', color: '#6b1d18', zh: '610 屯門碼頭 ↔ 元朗', en: '610 Tuen Mun Ferry Pier ↔ Yuen Long', circular: false },
  { code: '614', color: '#00b5e2', zh: '614 屯門碼頭 ↔ 元朗', en: '614 Tuen Mun Ferry Pier ↔ Yuen Long', circular: false },
  { code: '614P', color: '#ec4899', zh: '614P 屯門碼頭 ↔ 兆康', en: '614P Tuen Mun Ferry Pier ↔ Siu Hong', circular: false },
  { code: '615', color: '#eab308', zh: '615 屯門碼頭 ↔ 元朗', en: '615 Tuen Mun Ferry Pier ↔ Yuen Long', circular: false },
  { code: '615P', color: '#004b87', zh: '615P 屯門碼頭 ↔ 兆康', en: '615P Tuen Mun Ferry Pier ↔ Siu Hong', circular: false },
  { code: '705', color: '#65a30d', zh: '705 天水圍循環線 (逆)', en: '705 Tin Shui Wai Circular (CCW)', circular: true },
  { code: '706', color: '#a855f7', zh: '706 天水圍循環線 (順)', en: '706 Tin Shui Wai Circular (CW)', circular: true },
  { code: '751', color: '#f97316', zh: '751 友愛 ↔ 天逸', en: '751 Yau Oi ↔ Tin Yat', circular: false },
  { code: '761P', color: '#6b21a8', zh: '761P 天逸 ↔ 元朗', en: '761P Tin Yat ↔ Yuen Long', circular: false },
];

export const LIGHT_RAIL_LINE_BY_CODE = Object.fromEntries(
  ALL_LIGHT_RAIL_LINES.map((l) => [l.code, l])
);
