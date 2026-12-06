// Official Hong Kong MTR Light Rail 11 Routes Metadata, Official Colors & Direction Labels

export const ALL_LIGHT_RAIL_LINES = [
  { code: '505', color: '#e60012', zh: '505 三聖 ↔ 兆康', en: '505 Sam Shing ↔ Siu Hong', dir1Zh: '往兆康 (經山景/麒麟)', dir2Zh: '往三聖 (經鳴琴/建安)', dir1En: 'To Siu Hong', dir2En: 'To Sam Shing', circular: false },
  { code: '507', color: '#00a650', zh: '507 屯門碼頭 ↔ 田景', en: '507 Tuen Mun Ferry Pier ↔ Tin King', dir1Zh: '往田景', dir2Zh: '往屯門碼頭', dir1En: 'To Tin King', dir2En: 'To TM Ferry Pier', circular: false },
  { code: '610', color: '#6b1d18', zh: '610 屯門碼頭 ↔ 元朗', en: '610 Tuen Mun Ferry Pier ↔ Yuen Long', dir1Zh: '往元朗', dir2Zh: '往屯門碼頭', dir1En: 'To Yuen Long', dir2En: 'To TM Ferry Pier', circular: false },
  { code: '614', color: '#00b5e2', zh: '614 屯門碼頭 ↔ 元朗', en: '614 Tuen Mun Ferry Pier ↔ Yuen Long', dir1Zh: '往元朗', dir2Zh: '往屯門碼頭', dir1En: 'To Yuen Long', dir2En: 'To TM Ferry Pier', circular: false },
  { code: '614P', color: '#ec4899', zh: '614P 屯門碼頭 ↔ 兆康', en: '614P Tuen Mun Ferry Pier ↔ Siu Hong', dir1Zh: '往兆康', dir2Zh: '往屯門碼頭', dir1En: 'To Siu Hong', dir2En: 'To TM Ferry Pier', circular: false },
  { code: '615', color: '#eab308', zh: '615 屯門碼頭 ↔ 元朗', en: '615 Tuen Mun Ferry Pier ↔ Yuen Long', dir1Zh: '往元朗', dir2Zh: '往屯門碼頭', dir1En: 'To Yuen Long', dir2En: 'To TM Ferry Pier', circular: false },
  { code: '615P', color: '#004b87', zh: '615P 屯門碼頭 ↔ 兆康', en: '615P Tuen Mun Ferry Pier ↔ Siu Hong', dir1Zh: '往兆康', dir2Zh: '往屯門碼頭', dir1En: 'To Siu Hong', dir2En: 'To TM Ferry Pier', circular: false },
  { code: '705', color: '#65a30d', zh: '705 天水圍循環線 (↺逆時針)', en: '705 Tin Shui Wai Circular (CCW)', dir1Zh: '↺ 逆時針循環', dir2Zh: '↺ 逆時針循環', dir1En: '↺ Anti-clockwise', dir2En: '↺ Anti-clockwise', circular: true },
  { code: '706', color: '#a855f7', zh: '706 天水圍循環線 (↻順時針)', en: '706 Tin Shui Wai Circular (CW)', dir1Zh: '↻ 順時針循環', dir2Zh: '↻ 順時針循環', dir1En: '↻ Clockwise', dir2En: '↻ Clockwise', circular: true },
  { code: '751', color: '#f97316', zh: '751 友愛 ↔ 天逸', en: '751 Yau Oi ↔ Tin Yat', dir1Zh: '往天逸', dir2Zh: '往友愛', dir1En: 'To Tin Yat', dir2En: 'To Yau Oi', circular: false },
  { code: '761P', color: '#6b21a8', zh: '761P 天逸 ↔ 元朗', en: '761P Tin Yat ↔ Yuen Long', dir1Zh: '往元朗', dir2Zh: '往天逸', dir1En: 'To Yuen Long', dir2En: 'To Tin Yat', circular: false },
];

export const LIGHT_RAIL_LINE_BY_CODE = Object.fromEntries(
  ALL_LIGHT_RAIL_LINES.map((l) => [l.code, l])
);
