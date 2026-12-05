// Complete Hong Kong MTR Network (All 10 Heavy Rail Lines + 98 Official Stations)
// Official 3-letter station codes matching rt.data.gov.hk Next Train API

export const MTR_STATIONS = {
  // Island Line (ISL)
  KET: { code: 'KET', name_zh: '堅尼地城', name_en: 'Kennedy Town', lat: 22.28123, lng: 114.12838, districtId: 'cw' },
  HKU: { code: 'HKU', name_zh: '香港大學', name_en: 'HKU', lat: 22.28398, lng: 114.13551, districtId: 'cw' },
  SYP: { code: 'SYP', name_zh: '西營盤', name_en: 'Sai Ying Pun', lat: 22.28543, lng: 114.14264, districtId: 'cw' },
  SHW: { code: 'SHW', name_zh: '上環', name_en: 'Sheung Wan', lat: 22.28684, lng: 114.15216, districtId: 'cw' },
  CEN: { code: 'CEN', name_zh: '中環', name_en: 'Central', lat: 22.28190, lng: 114.15920, districtId: 'cw' },
  ADM: { code: 'ADM', name_zh: '金鐘', name_en: 'Admiralty', lat: 22.27863, lng: 114.16552, districtId: 'cw' },
  WAC: { code: 'WAC', name_zh: '灣仔', name_en: 'Wan Chai', lat: 22.27758, lng: 114.17286, districtId: 'wc' },
  CAB: { code: 'CAB', name_zh: '銅鑼灣', name_en: 'Causeway Bay', lat: 22.27939, lng: 114.18374, districtId: 'wc' },
  TIH: { code: 'TIH', name_zh: '天后', name_en: 'Tin Hau', lat: 22.28228, lng: 114.19192, districtId: 'wc' },
  FOH: { code: 'FOH', name_zh: '炮台山', name_en: 'Fortress Hill', lat: 22.28756, lng: 114.19331, districtId: 'ea' },
  NOP: { code: 'NOP', name_zh: '北角', name_en: 'North Point', lat: 22.29091, lng: 114.20075, districtId: 'ea' },
  QUB: { code: 'QUB', name_zh: '鰂魚涌', name_en: 'Quarry Bay', lat: 22.28817, lng: 114.20899, districtId: 'ea' },
  TAK: { code: 'TAK', name_zh: '太古', name_en: 'Tai Koo', lat: 22.28464, lng: 114.21632, districtId: 'ea' },
  SWH: { code: 'SWH', name_zh: '西灣河', name_en: 'Sai Wan Ho', lat: 22.28163, lng: 114.22229, districtId: 'ea' },
  SKW: { code: 'SKW', name_zh: '筲箕灣', name_en: 'Shau Kei Wan', lat: 22.27907, lng: 114.22889, districtId: 'ea' },
  HFC: { code: 'HFC', name_zh: '杏花邨', name_en: 'Heng Fa Chuen', lat: 22.27667, lng: 114.23972, districtId: 'ea' },
  CHW: { code: 'CHW', name_zh: '柴灣', name_en: 'Chai Wan', lat: 22.26445, lng: 114.23704, districtId: 'ea' },

  // Tsuen Wan Line (TWL)
  TST: { code: 'TST', name_zh: '尖沙咀', name_en: 'Tsim Sha Tsui', lat: 22.29726, lng: 114.17240, districtId: 'ytm' },
  JOR: { code: 'JOR', name_zh: '佐敦', name_en: 'Jordan', lat: 22.30467, lng: 114.17175, districtId: 'ytm' },
  YMT: { code: 'YMT', name_zh: '油麻地', name_en: 'Yau Ma Tei', lat: 22.31280, lng: 114.17058, districtId: 'ytm' },
  MOK: { code: 'MOK', name_zh: '旺角', name_en: 'Mong Kok', lat: 22.31931, lng: 114.16937, districtId: 'ytm' },
  PRE: { code: 'PRE', name_zh: '太子', name_en: 'Prince Edward', lat: 22.32445, lng: 114.16830, districtId: 'ytm' },
  SSP: { code: 'SSP', name_zh: '深水埗', name_en: 'Sham Shui Po', lat: 22.33073, lng: 114.16234, districtId: 'ssp' },
  CSW: { code: 'CSW', name_zh: '長沙灣', name_en: 'Cheung Sha Wan', lat: 22.33551, lng: 114.15616, districtId: 'ssp' },
  LCK: { code: 'LCK', name_zh: '荔枝角', name_en: 'Lai Chi Kok', lat: 22.33740, lng: 114.14841, districtId: 'ssp' },
  MEF: { code: 'MEF', name_zh: '美孚', name_en: 'Mei Foo', lat: 22.33889, lng: 114.13656, districtId: 'ssp' },
  LAK: { code: 'LAK', name_zh: '荔景', name_en: 'Lai King', lat: 22.34832, lng: 114.12606, districtId: 'kwt' },
  KWF: { code: 'KWF', name_zh: '葵芳', name_en: 'Kwai Fong', lat: 22.35692, lng: 114.12790, districtId: 'kwt' },
  KWH: { code: 'KWH', name_zh: '葵興', name_en: 'Kwai Hing', lat: 22.36317, lng: 114.13120, districtId: 'kwt' },
  TWH: { code: 'TWH', name_zh: '大窩口', name_en: 'Tai Wo Hau', lat: 22.37082, lng: 114.12501, districtId: 'kwt' },
  TSW: { code: 'TSW', name_zh: '荃灣', name_en: 'Tsuen Wan', lat: 22.37374, lng: 114.11764, districtId: 'tw' },

  // Kwun Tong Line (KTL)
  WHA: { code: 'WHA', name_zh: '黃埔', name_en: 'Whampoa', lat: 22.30495, lng: 114.18954, districtId: 'kc' },
  HOM: { code: 'HOM', name_zh: '何文田', name_en: 'Ho Man Tin', lat: 22.30952, lng: 114.18262, districtId: 'kc' },
  SKM: { code: 'SKM', name_zh: '石硤尾', name_en: 'Shek Kip Mei', lat: 22.33202, lng: 114.16885, districtId: 'ssp' },
  KOT: { code: 'KOT', name_zh: '九龍塘', name_en: 'Kowloon Tong', lat: 22.33700, lng: 114.17586, districtId: 'kc' },
  LOF: { code: 'LOF', name_zh: '樂富', name_en: 'Lok Fu', lat: 22.33802, lng: 114.18723, districtId: 'wts' },
  WTS: { code: 'WTS', name_zh: '黃大仙', name_en: 'Wong Tai Sin', lat: 22.34157, lng: 114.19401, districtId: 'wts' },
  DIH: { code: 'DIH', name_zh: '鑽石山', name_en: 'Diamond Hill', lat: 22.34003, lng: 114.20165, districtId: 'wts' },
  CHH: { code: 'CHH', name_zh: '彩虹', name_en: 'Choi Hung', lat: 22.33499, lng: 114.20882, districtId: 'wts' },
  KOB: { code: 'KOB', name_zh: '九龍灣', name_en: 'Kowloon Bay', lat: 22.32347, lng: 114.21409, districtId: 'kt' },
  NTK: { code: 'NTK', name_zh: '牛頭角', name_en: 'Ngau Tau Kok', lat: 22.31545, lng: 114.21896, districtId: 'kt' },
  KWT: { code: 'KWT', name_zh: '觀塘', name_en: 'Kwun Tong', lat: 22.31213, lng: 114.22651, districtId: 'kt' },
  LAT: { code: 'LAT', name_zh: '藍田', name_en: 'Lam Tin', lat: 22.30689, lng: 114.23308, districtId: 'kt' },
  YAT: { code: 'YAT', name_zh: '油塘', name_en: 'Yau Tong', lat: 22.29779, lng: 114.23716, districtId: 'kt' },
  TIK: { code: 'TIK', name_zh: '調景嶺', name_en: 'Tiu Keng Leng', lat: 22.30408, lng: 114.25237, districtId: 'sk' },

  // East Rail Line (EAL)
  EXC: { code: 'EXC', name_zh: '會展', name_en: 'Exhibition Centre', lat: 22.28161, lng: 114.17569, districtId: 'wc' },
  HUH: { code: 'HUH', name_zh: '紅磡', name_en: 'Hung Hom', lat: 22.30290, lng: 114.18225, districtId: 'kc' },
  MKK: { code: 'MKK', name_zh: '旺角東', name_en: 'Mong Kok East', lat: 22.32219, lng: 114.17271, districtId: 'ytm' },
  TAW: { code: 'TAW', name_zh: '大圍', name_en: 'Tai Wai', lat: 22.37305, lng: 114.17845, districtId: 'st' },
  SHT: { code: 'SHT', name_zh: '沙田', name_en: 'Sha Tin', lat: 22.38300, lng: 114.18774, districtId: 'st' },
  FOT: { code: 'FOT', name_zh: '火炭', name_en: 'Fo Tan', lat: 22.39529, lng: 114.19811, districtId: 'st' },
  UNI: { code: 'UNI', name_zh: '大學', name_en: 'University', lat: 22.41357, lng: 114.21010, districtId: 'st' },
  TAP: { code: 'TAP', name_zh: '大埔墟', name_en: 'Tai Po Market', lat: 22.44465, lng: 114.17063, districtId: 'tp' },
  TWO: { code: 'TWO', name_zh: '太和', name_en: 'Tai Wo', lat: 22.45107, lng: 114.16106, districtId: 'tp' },
  FAN: { code: 'FAN', name_zh: '粉嶺', name_en: 'Fanling', lat: 22.49199, lng: 114.13881, districtId: 'no' },
  SHS: { code: 'SHS', name_zh: '上水', name_en: 'Sheung Shui', lat: 22.50116, lng: 114.12803, districtId: 'no' },
  LOW: { code: 'LOW', name_zh: '羅湖', name_en: 'Lo Wu', lat: 22.52818, lng: 114.11334, districtId: 'no' },
  LMC: { code: 'LMC', name_zh: '落馬洲', name_en: 'Lok Ma Chau', lat: 22.51446, lng: 114.06568, districtId: 'yl' },

  // Tuen Ma Line (TML)
  WKS: { code: 'WKS', name_zh: '烏溪沙', name_en: 'Wu Kai Sha', lat: 22.42913, lng: 114.24390, districtId: 'st' },
  MOS: { code: 'MOS', name_zh: '馬鞍山', name_en: 'Ma On Shan', lat: 22.42482, lng: 114.23161, districtId: 'st' },
  HEO: { code: 'HEO', name_zh: '恆安', name_en: 'Heng On', lat: 22.41751, lng: 114.22575, districtId: 'st' },
  TSH: { code: 'TSH', name_zh: '大水坑', name_en: 'Tai Shui Hang', lat: 22.40860, lng: 114.22280, districtId: 'st' },
  SHM: { code: 'SHM', name_zh: '石門', name_en: 'Shek Mun', lat: 22.38766, lng: 114.20832, districtId: 'st' },
  CIO: { code: 'CIO', name_zh: '第一城', name_en: 'City One', lat: 22.38288, lng: 114.20355, districtId: 'st' },
  STW: { code: 'STW', name_zh: '沙田圍', name_en: 'Sha Tin Wai', lat: 22.37703, lng: 114.19499, districtId: 'st' },
  CKT: { code: 'CKT', name_zh: '車公廟', name_en: 'Che Kung Temple', lat: 22.37477, lng: 114.18618, districtId: 'st' },
  HIK: { code: 'HIK', name_zh: '顯徑', name_en: 'Hin Keng', lat: 22.36446, lng: 114.17096, districtId: 'st' },
  KAT: { code: 'KAT', name_zh: '啟德', name_en: 'Kai Tak', lat: 22.33050, lng: 114.19937, districtId: 'kc' },
  SUW: { code: 'SUW', name_zh: '宋皇臺', name_en: 'Sung Wong Toi', lat: 22.32590, lng: 114.19133, districtId: 'kc' },
  TKW: { code: 'TKW', name_zh: '土瓜灣', name_en: 'To Kwa Wan', lat: 22.31697, lng: 114.18765, districtId: 'kc' },
  ETS: { code: 'ETS', name_zh: '尖東', name_en: 'East Tsim Sha Tsui', lat: 22.29556, lng: 114.17507, districtId: 'ytm' },
  AUS: { code: 'AUS', name_zh: '柯士甸', name_en: 'Austin', lat: 22.30424, lng: 114.16660, districtId: 'ytm' },
  NAC: { code: 'NAC', name_zh: '南昌', name_en: 'Nam Cheong', lat: 22.32636, lng: 114.15358, districtId: 'ssp' },
  TWW: { code: 'TWW', name_zh: '荃灣西', name_en: 'Tsuen Wan West', lat: 22.36835, lng: 114.10993, districtId: 'tw' },
  KSR: { code: 'KSR', name_zh: '錦上路', name_en: 'Kam Sheung Road', lat: 22.43480, lng: 114.06342, districtId: 'yl' },
  YUL: { code: 'YUL', name_zh: '元朗', name_en: 'Yuen Long', lat: 22.44622, lng: 114.03529, districtId: 'yl' },
  LOP: { code: 'LOP', name_zh: '朗屏', name_en: 'Long Ping', lat: 22.44767, lng: 114.02545, districtId: 'yl' },
  TIS: { code: 'TIS', name_zh: '天水圍', name_en: 'Tin Shui Wai', lat: 22.44770, lng: 114.00426, districtId: 'yl' },
  SIH: { code: 'SIH', name_zh: '兆康', name_en: 'Siu Hong', lat: 22.41186, lng: 113.97882, districtId: 'tm' },
  TUM: { code: 'TUM', name_zh: '屯門', name_en: 'Tuen Mun', lat: 22.39495, lng: 113.97311, districtId: 'tm' },

  // Tung Chung Line (TCL) & Airport Express (AEL)
  HOK: { code: 'HOK', name_zh: '香港', name_en: 'Hong Kong', lat: 22.28499, lng: 114.15817, districtId: 'cw' },
  KOW: { code: 'KOW', name_zh: '九龍', name_en: 'Kowloon', lat: 22.30493, lng: 114.16160, districtId: 'ytm' },
  OLY: { code: 'OLY', name_zh: '奧運', name_en: 'Olympic', lat: 22.31770, lng: 114.16028, districtId: 'ytm' },
  TSY: { code: 'TSY', name_zh: '青衣', name_en: 'Tsing Yi', lat: 22.35850, lng: 114.10675, districtId: 'kwt' },
  SUN: { code: 'SUN', name_zh: '欣澳', name_en: 'Sunny Bay', lat: 22.33198, lng: 114.02891, districtId: 'tw' },
  TUC: { code: 'TUC', name_zh: '東涌', name_en: 'Tung Chung', lat: 22.28924, lng: 113.94137, districtId: 'is' },
  AIR: { code: 'AIR', name_zh: '機場', name_en: 'Airport', lat: 22.31592, lng: 113.93655, districtId: 'is' },
  AWE: { code: 'AWE', name_zh: '博覽館', name_en: 'AsiaWorld-Expo', lat: 22.32199, lng: 113.94222, districtId: 'is' },

  // Tseung Kwan O Line (TKL)
  TKO: { code: 'TKO', name_zh: '將軍澳', name_en: 'Tseung Kwan O', lat: 22.30736, lng: 114.25992, districtId: 'sk' },
  LHP: { code: 'LHP', name_zh: '康城', name_en: 'LOHAS Park', lat: 22.29556, lng: 114.26875, districtId: 'sk' },
  HAH: { code: 'HAH', name_zh: '坑口', name_en: 'Hang Hau', lat: 22.31459, lng: 114.26468, districtId: 'sk' },
  POA: { code: 'POA', name_zh: '寶琳', name_en: 'Po Lam', lat: 22.32249, lng: 114.25790, districtId: 'sk' },

  // South Island Line (SIL)
  OCP: { code: 'OCP', name_zh: '海洋公園', name_en: 'Ocean Park', lat: 22.24858, lng: 114.17437, districtId: 'so' },
  WCH: { code: 'WCH', name_zh: '黃竹坑', name_en: 'Wong Chuk Hang', lat: 22.24786, lng: 114.16751, districtId: 'so' },
  LET: { code: 'LET', name_zh: '利東', name_en: 'Lei Tung', lat: 22.24219, lng: 114.15583, districtId: 'so' },
  SOH: { code: 'SOH', name_zh: '海怡半島', name_en: 'South Horizons', lat: 22.24284, lng: 114.14875, districtId: 'so' },

  // Disneyland Resort Line (DRL)
  DIS: { code: 'DIS', name_zh: '迪士尼', name_en: 'Disneyland Resort', lat: 22.31539, lng: 114.04514, districtId: 'tw' },
};

// All 10 MTR Lines with exact ordered station sequences
export const ALL_MTR_LINES = [
  {
    code: 'ISL',
    name_zh: '港島線',
    name_en: 'Island Line',
    color: '#0075c2',
    stations: ['KET', 'HKU', 'SYP', 'SHW', 'CEN', 'ADM', 'WAC', 'CAB', 'TIH', 'FOH', 'NOP', 'QUB', 'TAK', 'SWH', 'SKW', 'HFC', 'CHW'],
  },
  {
    code: 'TWL',
    name_zh: '荃灣線',
    name_en: 'Tsuen Wan Line',
    color: '#e2231a',
    stations: ['CEN', 'ADM', 'TST', 'JOR', 'YMT', 'MOK', 'PRE', 'SSP', 'CSW', 'LCK', 'MEF', 'LAK', 'KWF', 'KWH', 'TWH', 'TSW'],
  },
  {
    code: 'KTL',
    name_zh: '觀塘線',
    name_en: 'Kwun Tong Line',
    color: '#00ab4e',
    stations: ['WHA', 'HOM', 'YMT', 'MOK', 'PRE', 'SKM', 'KOT', 'LOF', 'WTS', 'DIH', 'CHH', 'KOB', 'NTK', 'KWT', 'LAT', 'YAT', 'TIK'],
  },
  {
    code: 'EAL',
    name_zh: '東鐵線',
    name_en: 'East Rail Line',
    color: '#5eb6e4',
    stations: ['ADM', 'EXC', 'HUH', 'MKK', 'KOT', 'TAW', 'SHT', 'FOT', 'UNI', 'TAP', 'TWO', 'FAN', 'SHS', 'LOW'],
    branches: [['SHS', 'LMC']],
  },
  {
    code: 'TML',
    name_zh: '屯馬線',
    name_en: 'Tuen Ma Line',
    color: '#9a3b26',
    stations: ['WKS', 'MOS', 'HEO', 'TSH', 'SHM', 'CIO', 'STW', 'CKT', 'TAW', 'HIK', 'DIH', 'KAT', 'SUW', 'TKW', 'HOM', 'HUH', 'ETS', 'AUS', 'NAC', 'MEF', 'TWW', 'KSR', 'YUL', 'LOP', 'TIS', 'SIH', 'TUM'],
  },
  {
    code: 'TCL',
    name_zh: '東涌線',
    name_en: 'Tung Chung Line',
    color: '#f38b00',
    stations: ['HOK', 'KOW', 'OLY', 'NAC', 'LAK', 'TSY', 'SUN', 'TUC'],
  },
  {
    code: 'TKL',
    name_zh: '將軍澳線',
    name_en: 'Tseung Kwan O Line',
    color: '#7d499d',
    stations: ['NOP', 'QUB', 'YAT', 'TIK', 'TKO', 'HAH', 'POA'],
    branches: [['TKO', 'LHP']],
  },
  {
    code: 'SIL',
    name_zh: '南港島線',
    name_en: 'South Island Line',
    color: '#b6bd00',
    stations: ['ADM', 'OCP', 'WCH', 'LET', 'SOH'],
  },
  {
    code: 'AEL',
    name_zh: '機場快線',
    name_en: 'Airport Express',
    color: '#00888a',
    stations: ['HOK', 'KOW', 'TSY', 'AIR', 'AWE'],
  },
  {
    code: 'DRL',
    name_zh: '迪士尼線',
    name_en: 'Disneyland Resort Line',
    color: '#f173ac',
    stations: ['SUN', 'DIS'],
  },
];

// Build station -> lines lookup
export const MTR_STATION_LIST = Object.values(MTR_STATIONS).map((st) => {
  const lines = ALL_MTR_LINES.filter(
    (line) =>
      line.stations.includes(st.code) ||
      (line.branches || []).some((b) => b.includes(st.code))
  ).map((line) => ({
    code: line.code,
    name_zh: line.name_zh,
    name_en: line.name_en,
    color: line.color,
  }));
  return {
    ...st,
    lines,
    isInterchange: lines.length > 1,
  };
});

export const MTR_LINE_BY_CODE = Object.fromEntries(
  ALL_MTR_LINES.map((l) => [l.code, l])
);

// Fetch real-time next train arrivals from official HK Gov MTR API
export async function fetchMtrStationSchedule(stationCode, lines) {
  const results = await Promise.all(
    lines.map(async (line) => {
      try {
        const url = `https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line=${line.code}&sta=${stationCode}&lang=TC`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const key = `${line.code}-${stationCode}`;
        const slot = json.data?.[key] || {};
        return {
          lineCode: line.code,
          lineZh: line.name_zh,
          lineEn: line.name_en,
          color: line.color,
          isDelay: json.isdelay === 'Y',
          currTime: slot.curr_time && slot.curr_time !== '-' ? slot.curr_time : json.curr_time,
          up: (slot.UP || []).slice(0, 4),
          down: (slot.DOWN || []).slice(0, 4),
        };
      } catch (err) {
        return {
          lineCode: line.code,
          lineZh: line.name_zh,
          lineEn: line.name_en,
          color: line.color,
          error: true,
          up: [],
          down: [],
        };
      }
    })
  );
  return results;
}
