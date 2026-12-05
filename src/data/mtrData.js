// Complete Hong Kong MTR Network (All 10 Heavy Rail Lines + 98 Official Stations)
// Official 3-letter station codes matching rt.data.gov.hk Next Train API

export const MTR_STATIONS = {
  // Island Line (ISL)
  KET: { code: 'KET', name_zh: '堅尼地城', name_en: 'Kennedy Town', lat: 22.28179, lng: 114.1307, districtId: 'cw' },
  HKU: { code: 'HKU', name_zh: '香港大學', name_en: 'HKU', lat: 22.28383, lng: 114.13401, districtId: 'cw' },
  SYP: { code: 'SYP', name_zh: '西營盤', name_en: 'Sai Ying Pun', lat: 22.28433, lng: 114.14165, districtId: 'cw' },
  SHW: { code: 'SHW', name_zh: '上環', name_en: 'Sheung Wan', lat: 22.2863, lng: 114.15295, districtId: 'cw' },
  CEN: { code: 'CEN', name_zh: '中環', name_en: 'Central', lat: 22.2818, lng: 114.15819, districtId: 'cw' },
  ADM: { code: 'ADM', name_zh: '金鐘', name_en: 'Admiralty', lat: 22.27941, lng: 114.16479, districtId: 'cw' },
  WAC: { code: 'WAC', name_zh: '灣仔', name_en: 'Wan Chai', lat: 22.27745, lng: 114.17207, districtId: 'wc' },
  CAB: { code: 'CAB', name_zh: '銅鑼灣', name_en: 'Causeway Bay', lat: 22.2802, lng: 114.18466, districtId: 'wc' },
  TIH: { code: 'TIH', name_zh: '天后', name_en: 'Tin Hau', lat: 22.28215, lng: 114.19184, districtId: 'wc' },
  FOH: { code: 'FOH', name_zh: '炮台山', name_en: 'Fortress Hill', lat: 22.2881, lng: 114.19407, districtId: 'ea' },
  NOP: { code: 'NOP', name_zh: '北角', name_en: 'North Point', lat: 22.29083, lng: 114.20168, districtId: 'ea' },
  QUB: { code: 'QUB', name_zh: '鰂魚涌', name_en: 'Quarry Bay', lat: 22.28818, lng: 114.20742, districtId: 'ea' },
  TAK: { code: 'TAK', name_zh: '太古', name_en: 'Tai Koo', lat: 22.28458, lng: 114.21835, districtId: 'ea' },
  SWH: { code: 'SWH', name_zh: '西灣河', name_en: 'Sai Wan Ho', lat: 22.2818, lng: 114.22205, districtId: 'ea' },
  SKW: { code: 'SKW', name_zh: '筲箕灣', name_en: 'Shau Kei Wan', lat: 22.27908, lng: 114.22842, districtId: 'ea' },
  HFC: { code: 'HFC', name_zh: '杏花邨', name_en: 'Heng Fa Chuen', lat: 22.2753, lng: 114.24075, districtId: 'ea' },
  CHW: { code: 'CHW', name_zh: '柴灣', name_en: 'Chai Wan', lat: 22.26275, lng: 114.23609, districtId: 'ea' },

  // Tsuen Wan Line (TWL)
  TST: { code: 'TST', name_zh: '尖沙咀', name_en: 'Tsim Sha Tsui', lat: 22.29463, lng: 114.17298, districtId: 'ytm' },
  JOR: { code: 'JOR', name_zh: '佐敦', name_en: 'Jordan', lat: 22.30743, lng: 114.17335, districtId: 'ytm' },
  YMT: { code: 'YMT', name_zh: '油麻地', name_en: 'Yau Ma Tei', lat: 22.31006, lng: 114.17132, districtId: 'ytm' },
  MOK: { code: 'MOK', name_zh: '旺角', name_en: 'Mong Kok', lat: 22.32223, lng: 114.16875, districtId: 'ytm' },
  PRE: { code: 'PRE', name_zh: '太子', name_en: 'Prince Edward', lat: 22.32607, lng: 114.16782, districtId: 'ytm' },
  SSP: { code: 'SSP', name_zh: '深水埗', name_en: 'Sham Shui Po', lat: 22.32688, lng: 114.16714, districtId: 'ssp' },
  CSW: { code: 'CSW', name_zh: '長沙灣', name_en: 'Cheung Sha Wan', lat: 22.33712, lng: 114.15393, districtId: 'ssp' },
  LCK: { code: 'LCK', name_zh: '荔枝角', name_en: 'Lai Chi Kok', lat: 22.33801, lng: 114.15055, districtId: 'ssp' },
  MEF: { code: 'MEF', name_zh: '美孚', name_en: 'Mei Foo', lat: 22.33616, lng: 114.13671, districtId: 'ssp' },
  LAK: { code: 'LAK', name_zh: '荔景', name_en: 'Lai King', lat: 22.34955, lng: 114.12524, districtId: 'kwt' },
  KWF: { code: 'KWF', name_zh: '葵芳', name_en: 'Kwai Fong', lat: 22.35785, lng: 114.12855, districtId: 'kwt' },
  KWH: { code: 'KWH', name_zh: '葵興', name_en: 'Kwai Hing', lat: 22.36497, lng: 114.13124, districtId: 'kwt' },
  TWH: { code: 'TWH', name_zh: '大窩口', name_en: 'Tai Wo Hau', lat: 22.37073, lng: 114.12641, districtId: 'kwt' },
  TSW: { code: 'TSW', name_zh: '荃灣', name_en: 'Tsuen Wan', lat: 22.37431, lng: 114.11636, districtId: 'tw' },

  // Kwun Tong Line (KTL)
  WHA: { code: 'WHA', name_zh: '黃埔', name_en: 'Whampoa', lat: 22.3049, lng: 114.18965, districtId: 'kc' },
  HOM: { code: 'HOM', name_zh: '何文田', name_en: 'Ho Man Tin', lat: 22.30861, lng: 114.18385, districtId: 'kc' },
  SKM: { code: 'SKM', name_zh: '石硤尾', name_en: 'Shek Kip Mei', lat: 22.33017, lng: 114.16876, districtId: 'ssp' },
  KOT: { code: 'KOT', name_zh: '九龍塘', name_en: 'Kowloon Tong', lat: 22.33615, lng: 114.17624, districtId: 'kc' },
  LOF: { code: 'LOF', name_zh: '樂富', name_en: 'Lok Fu', lat: 22.33875, lng: 114.18905, districtId: 'wts' },
  WTS: { code: 'WTS', name_zh: '黃大仙', name_en: 'Wong Tai Sin', lat: 22.34176, lng: 114.19307, districtId: 'wts' },
  DIH: { code: 'DIH', name_zh: '鑽石山', name_en: 'Diamond Hill', lat: 22.33939, lng: 114.20284, districtId: 'wts' },
  CHH: { code: 'CHH', name_zh: '彩虹', name_en: 'Choi Hung', lat: 22.33594, lng: 114.20795, districtId: 'wts' },
  KOB: { code: 'KOB', name_zh: '九龍灣', name_en: 'Kowloon Bay', lat: 22.32253, lng: 114.21428, districtId: 'kt' },
  NTK: { code: 'NTK', name_zh: '牛頭角', name_en: 'Ngau Tau Kok', lat: 22.31512, lng: 114.21997, districtId: 'kt' },
  KWT: { code: 'KWT', name_zh: '觀塘', name_en: 'Kwun Tong', lat: 22.31244, lng: 114.22617, districtId: 'kt' },
  LAT: { code: 'LAT', name_zh: '藍田', name_en: 'Lam Tin', lat: 22.30918, lng: 114.23105, districtId: 'kt' },
  YAT: { code: 'YAT', name_zh: '油塘', name_en: 'Yau Tong', lat: 22.29619, lng: 114.23833, districtId: 'kt' },
  TIK: { code: 'TIK', name_zh: '調景嶺', name_en: 'Tiu Keng Leng', lat: 22.30402, lng: 114.25243, districtId: 'sk' },

  // East Rail Line (EAL)
  EXC: { code: 'EXC', name_zh: '會展', name_en: 'Exhibition Centre', lat: 22.28174, lng: 114.17327, districtId: 'wc' },
  HUH: { code: 'HUH', name_zh: '紅磡', name_en: 'Hung Hom', lat: 22.30179, lng: 114.18221, districtId: 'kc' },
  MKK: { code: 'MKK', name_zh: '旺角東', name_en: 'Mong Kok East', lat: 22.32209, lng: 114.17256, districtId: 'ytm' },
  TAW: { code: 'TAW', name_zh: '大圍', name_en: 'Tai Wai', lat: 22.37337, lng: 114.17978, districtId: 'st' },
  SHT: { code: 'SHT', name_zh: '沙田', name_en: 'Sha Tin', lat: 22.37969, lng: 114.18535, districtId: 'st' },
  FOT: { code: 'FOT', name_zh: '火炭', name_en: 'Fo Tan', lat: 22.39119, lng: 114.19539, districtId: 'st' },
  UNI: { code: 'UNI', name_zh: '大學', name_en: 'University', lat: 22.4135, lng: 114.21004, districtId: 'st' },
  TAP: { code: 'TAP', name_zh: '大埔墟', name_en: 'Tai Po Market', lat: 22.44466, lng: 114.16888, districtId: 'tp' },
  TWO: { code: 'TWO', name_zh: '太和', name_en: 'Tai Wo', lat: 22.45123, lng: 114.16098, districtId: 'tp' },
  FAN: { code: 'FAN', name_zh: '粉嶺', name_en: 'Fanling', lat: 22.49027, lng: 114.14086, districtId: 'no' },
  SHS: { code: 'SHS', name_zh: '上水', name_en: 'Sheung Shui', lat: 22.50518, lng: 114.12331, districtId: 'no' },
  LOW: { code: 'LOW', name_zh: '羅湖', name_en: 'Lo Wu', lat: 22.52958, lng: 114.11297, districtId: 'no' },
  LMC: { code: 'LMC', name_zh: '落馬洲', name_en: 'Lok Ma Chau', lat: 22.51422, lng: 114.06342, districtId: 'yl' },

  // Tuen Ma Line (TML)
  WKS: { code: 'WKS', name_zh: '烏溪沙', name_en: 'Wu Kai Sha', lat: 22.42922, lng: 114.24385, districtId: 'st' },
  MOS: { code: 'MOS', name_zh: '馬鞍山', name_en: 'Ma On Shan', lat: 22.42522, lng: 114.23281, districtId: 'st' },
  HEO: { code: 'HEO', name_zh: '恆安', name_en: 'Heng On', lat: 22.42211, lng: 114.22747, districtId: 'st' },
  TSH: { code: 'TSH', name_zh: '大水坑', name_en: 'Tai Shui Hang', lat: 22.41027, lng: 114.22357, districtId: 'st' },
  SHM: { code: 'SHM', name_zh: '石門', name_en: 'Shek Mun', lat: 22.38915, lng: 114.20956, districtId: 'st' },
  CIO: { code: 'CIO', name_zh: '第一城', name_en: 'City One', lat: 22.38138, lng: 114.20184, districtId: 'st' },
  STW: { code: 'STW', name_zh: '沙田圍', name_en: 'Sha Tin Wai', lat: 22.37614, lng: 114.19359, districtId: 'st' },
  CKT: { code: 'CKT', name_zh: '車公廟', name_en: 'Che Kung Temple', lat: 22.37481, lng: 114.1841, districtId: 'st' },
  HIK: { code: 'HIK', name_zh: '顯徑', name_en: 'Hin Keng', lat: 22.36384, lng: 114.17027, districtId: 'st' },
  KAT: { code: 'KAT', name_zh: '啟德', name_en: 'Kai Tak', lat: 22.3283, lng: 114.19709, districtId: 'kc' },
  SUW: { code: 'SUW', name_zh: '宋皇臺', name_en: 'Sung Wong Toi', lat: 22.3255, lng: 114.19002, districtId: 'kc' },
  TKW: { code: 'TKW', name_zh: '土瓜灣', name_en: 'To Kwa Wan', lat: 22.31502, lng: 114.18767, districtId: 'kc' },
  ETS: { code: 'ETS', name_zh: '尖東', name_en: 'East Tsim Sha Tsui', lat: 22.29483, lng: 114.17377, districtId: 'ytm' },
  AUS: { code: 'AUS', name_zh: '柯士甸', name_en: 'Austin', lat: 22.30584, lng: 114.16567, districtId: 'ytm' },
  NAC: { code: 'NAC', name_zh: '南昌', name_en: 'Nam Cheong', lat: 22.32648, lng: 114.15391, districtId: 'ssp' },
  TWW: { code: 'TWW', name_zh: '荃灣西', name_en: 'Tsuen Wan West', lat: 22.37216, lng: 114.10585, districtId: 'tw' },
  KSR: { code: 'KSR', name_zh: '錦上路', name_en: 'Kam Sheung Road', lat: 22.43026, lng: 114.06645, districtId: 'yl' },
  YUL: { code: 'YUL', name_zh: '元朗', name_en: 'Yuen Long', lat: 22.44601, lng: 114.03324, districtId: 'yl' },
  LOP: { code: 'LOP', name_zh: '朗屏', name_en: 'Long Ping', lat: 22.44759, lng: 114.02275, districtId: 'yl' },
  TIS: { code: 'TIS', name_zh: '天水圍', name_en: 'Tin Shui Wai', lat: 22.44964, lng: 114.00633, districtId: 'yl' },
  SIH: { code: 'SIH', name_zh: '兆康', name_en: 'Siu Hong', lat: 22.40946, lng: 113.97829, districtId: 'tm' },
  TUM: { code: 'TUM', name_zh: '屯門', name_en: 'Tuen Mun', lat: 22.39528, lng: 113.97332, districtId: 'tm' },

  // Tung Chung Line (TCL) & Airport Express (AEL)
  HOK: { code: 'HOK', name_zh: '香港', name_en: 'Hong Kong', lat: 22.28492, lng: 114.1583, districtId: 'cw' },
  KOW: { code: 'KOW', name_zh: '九龍', name_en: 'Kowloon', lat: 22.30259, lng: 114.16038, districtId: 'ytm' },
  OLY: { code: 'OLY', name_zh: '奧運', name_en: 'Olympic', lat: 22.31867, lng: 114.16011, districtId: 'ytm' },
  TSY: { code: 'TSY', name_zh: '青衣', name_en: 'Tsing Yi', lat: 22.35872, lng: 114.10581, districtId: 'kwt' },
  SUN: { code: 'SUN', name_zh: '欣澳', name_en: 'Sunny Bay', lat: 22.33205, lng: 114.02903, districtId: 'tw' },
  TUC: { code: 'TUC', name_zh: '東涌', name_en: 'Tung Chung', lat: 22.28916, lng: 113.94141, districtId: 'is' },
  AIR: { code: 'AIR', name_zh: '機場', name_en: 'Airport', lat: 22.31777, lng: 113.93587, districtId: 'is' },
  AWE: { code: 'AWE', name_zh: '博覽館', name_en: 'AsiaWorld-Expo', lat: 22.322, lng: 113.94222, districtId: 'is' },

  // Tseung Kwan O Line (TKL)
  TKO: { code: 'TKO', name_zh: '將軍澳', name_en: 'Tseung Kwan O', lat: 22.30809, lng: 114.26192, districtId: 'sk' },
  LHP: { code: 'LHP', name_zh: '康城', name_en: 'LOHAS Park', lat: 22.29451, lng: 114.26751, districtId: 'sk' },
  HAH: { code: 'HAH', name_zh: '坑口', name_en: 'Hang Hau', lat: 22.31101, lng: 114.26612, districtId: 'sk' },
  POA: { code: 'POA', name_zh: '寶琳', name_en: 'Po Lam', lat: 22.32397, lng: 114.25686, districtId: 'sk' },

  // South Island Line (SIL)
  OCP: { code: 'OCP', name_zh: '海洋公園', name_en: 'Ocean Park', lat: 22.24826, lng: 114.17348, districtId: 'so' },
  WCH: { code: 'WCH', name_zh: '黃竹坑', name_en: 'Wong Chuk Hang', lat: 22.24828, lng: 114.16994, districtId: 'so' },
  LET: { code: 'LET', name_zh: '利東', name_en: 'Lei Tung', lat: 22.24258, lng: 114.1569, districtId: 'so' },
  SOH: { code: 'SOH', name_zh: '海怡半島', name_en: 'South Horizons', lat: 22.24235, lng: 114.14909, districtId: 'so' },

  // Disneyland Resort Line (DRL)
  DIS: { code: 'DIS', name_zh: '迪士尼', name_en: 'Disneyland Resort', lat: 22.31554, lng: 114.04687, districtId: 'tw' },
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
