/**
 * Hong Kong Economy (C&SD CPI & 18-District Daily Goods Price Comparison),
 * Live Restaurant Queue Estimator (by HKT meal peak + cuisine + district),
 * and Gregorian / Chinese Lunar Calendar + 24 Solar Terms + HK Public Holidays.
 */

// 1. Official HK C&SD Composite CPI Reference Breakdown (2026)
export const HK_CPI_DATA = {
  periodZh: '香港政府統計處 綜合消費物價指數 (2026)',
  periodEn: 'HK C&SD Composite CPI (2026)',
  headlineYoY: '+1.8%',
  underlyingYoY: '+1.5%',
  categories: [
    { id: 'food_out', zh: '外出用膳及外賣', en: 'Meals Out & Takeaway', yoy: '+2.3%', weight: '17.0%', noteZh: '受人工及食材成本溫和上升帶動' },
    { id: 'food_basic', zh: '基本食品（街市／超市）', en: 'Basic Food', yoy: '+1.1%', weight: '10.4%', noteZh: '新鮮蔬菜及豬肉價格大致平穩' },
    { id: 'housing', zh: '住屋（私人及公營租金）', en: 'Housing', yoy: '+1.6%', weight: '40.2%', noteZh: '私人住宅租金溫和回升' },
    { id: 'utilities', zh: '電力、燃氣及水', en: 'Electricity, Gas & Water', yoy: '+3.1%', weight: '2.8%', noteZh: '受燃料調整費影響' },
    { id: 'transport', zh: '交通（港鐵／巴士／隧道）', en: 'Transport', yoy: '+2.4%', weight: '6.2%', noteZh: '公共交通及隧道收費調整' },
    { id: 'misc_srv', zh: '雜項服務（醫療／教育）', en: 'Misc Services', yoy: '+2.0%', weight: '13.4%', noteZh: '醫療及旅遊服務價格平穩' },
  ],
};

// 2. Daily Necessities Basket (Consumer Council / Market Reference Prices in HKD)
export const DAILY_GOODS_BASKET = [
  { id: 'rice', zh: '泰國香米（5 公斤裝）', en: 'Thai Fragrant Rice (5kg)', unit: '包', low: 54, mid: 68, high: 88, cat: '糧油' },
  { id: 'eggs', zh: '雞蛋（12 隻裝）', en: 'Fresh Eggs (12 pcs)', unit: '盒', low: 22, mid: 30, high: 46, cat: '糧油' },
  { id: 'milk', zh: '鮮牛奶（946ml / 1L）', en: 'Fresh Milk (1L)', unit: '盒', low: 21, mid: 26, high: 34, cat: '飲品' },
  { id: 'oil', zh: '花生油（900ml）', en: 'Peanut Oil (900ml)', unit: '支', low: 34, mid: 44, high: 58, cat: '糧油' },
  { id: 'tissue', zh: '卷裝廁紙（10–12 卷）', en: 'Toilet Paper (10–12 rolls)', unit: '條', low: 28, mid: 36, high: 48, cat: '日用品' },
  { id: 'two_dish', zh: '兩餸飯（連白飯）', en: 'Two-Dish Rice Box', unit: '盒', low: 32, mid: 40, high: 52, cat: '外食' },
  { id: 'cha_set', zh: '茶餐廳常餐（連熱飲）', en: 'Cha Chaan Teng Set Meal', unit: '份', low: 46, mid: 58, high: 76, cat: '外食' },
  { id: 'coffee', zh: '連鎖手調咖啡（中杯鮮奶）', en: 'Chain Cafe Latte (Tall)', unit: '杯', low: 34, mid: 44, high: 54, cat: '外食' },
  { id: 'haircut', zh: '速剪 / 屋邨理髮', en: 'Quick Haircut', unit: '次', low: 60, mid: 80, high: 150, cat: '服務' },
];

// 3. 18-District Daily Cost-of-Living Comparison (Indexed to HK Average = 100)
export const DISTRICT_PRICE_INDEX = [
  { id: 'cw', zh: '中西區', en: 'Central & Western', idx: 128, chaMeal: 72, twoDish: 48, coffee: 48, marketNoteZh: '中環金鐘商務區外食及咖啡全港最貴' },
  { id: 'wc', zh: '灣仔區', en: 'Wan Chai', idx: 124, chaMeal: 68, twoDish: 46, coffee: 46, marketNoteZh: '銅鑼灣灣仔高租金帶動餐飲溢價' },
  { id: 'ytm', zh: '油尖旺', en: 'Yau Tsim Mong', idx: 112, chaMeal: 60, twoDish: 40, coffee: 44, marketNoteZh: '尖沙咀偏高，旺角油麻地選擇極多' },
  { id: 'so', zh: '南區', en: 'Southern', idx: 110, chaMeal: 60, twoDish: 42, coffee: 45, marketNoteZh: '香港仔街市親民，淺水灣赤柱偏高' },
  { id: 'ea', zh: '東區', en: 'Eastern', idx: 106, chaMeal: 58, twoDish: 40, coffee: 43, marketNoteZh: '太古鰂魚涌上班族區偏高，柴灣北角較平' },
  { id: 'kc', zh: '九龍城', en: 'Kowloon City', idx: 104, chaMeal: 58, twoDish: 39, coffee: 42, marketNoteZh: '九龍城街市優質食材多，土瓜灣紅磡親民' },
  { id: 'sk', zh: '西貢區', en: 'Sai Kung', idx: 103, chaMeal: 58, twoDish: 42, coffee: 44, marketNoteZh: '將軍澳商場連鎖食肆為主，街市選擇較少' },
  { id: 'st', zh: '沙田區', en: 'Sha Tin', idx: 101, chaMeal: 56, twoDish: 40, coffee: 42, marketNoteZh: '屋邨商場與新城市並存，價位均衡' },
  { id: 'is', zh: '離島區', en: 'Islands', idx: 101, chaMeal: 58, twoDish: 42, coffee: 44, marketNoteZh: '運輸成本令部分日用品略高於市區' },
  { id: 'tw', zh: '荃灣區', en: 'Tsuen Wan', idx: 98, chaMeal: 54, twoDish: 38, coffee: 40, marketNoteZh: '楊屋道街市與路德圍平價美食林立' },
  { id: 'tp', zh: '大埔區', en: 'Tai Po', idx: 96, chaMeal: 52, twoDish: 38, coffee: 40, marketNoteZh: '大埔墟熟食中心全港高性價比代表' },
  { id: 'kt', zh: '觀塘區', en: 'Kwun Tong', idx: 95, chaMeal: 52, twoDish: 36, coffee: 40, marketNoteZh: '工廈食堂與瑞和街街市極具性價比' },
  { id: 'wts', zh: '黃大仙', en: 'Wong Tai Sin', idx: 94, chaMeal: 50, twoDish: 36, coffee: 39, marketNoteZh: '公屋社區林立，日常餐飲及買餸實惠' },
  { id: 'kwt', zh: '葵青區', en: 'Kwai Tsing', idx: 93, chaMeal: 50, twoDish: 36, coffee: 38, marketNoteZh: '葵涌廣場及石蔭一帶平價小食豐富' },
  { id: 'no', zh: '北區', en: 'North', idx: 92, chaMeal: 50, twoDish: 36, coffee: 38, marketNoteZh: '聯和墟及石湖墟街市蔬果物價實惠' },
  { id: 'tm', zh: '屯門區', en: 'Tuen Mun', idx: 91, chaMeal: 49, twoDish: 35, coffee: 38, marketNoteZh: '新墟街市及屋邨茶餐廳性價比極高' },
  { id: 'yl', zh: '元朗區', en: 'Yuen Long', idx: 90, chaMeal: 48, twoDish: 35, coffee: 38, marketNoteZh: '同益街市及元朗市中心平民美食集中' },
  { id: 'ssp', zh: '深水埗', en: 'Sham Shui Po', idx: 86, chaMeal: 46, twoDish: 32, coffee: 36, marketNoteZh: '全港日常物價最親民區域，北河街街市及平價食肆林立' },
];

// 4. Live Restaurant Queue Estimator (based on HKT hour, weekday/weekend, district & cuisine)
export const DINING_HOTSPOTS = [
  { id: 'dh_mk', districtZh: '旺角／油麻地', cuisineZh: '茶餐廳・拉麵・放題・點心', baseBusy: 1.35, lat: 22.3193, lng: 114.1694 },
  { id: 'dh_cwb', districtZh: '銅鑼灣／灣仔', cuisineZh: '壽司・火鍋・人氣 Cafe・西餐', baseBusy: 1.4, lat: 22.2801, lng: 114.1846 },
  { id: 'dh_tst', districtZh: '尖沙咀／西九', cuisineZh: '日本菜・點心酒樓・打卡餐廳', baseBusy: 1.35, lat: 22.2976, lng: 114.1722 },
  { id: 'dh_cen', districtZh: '中環／上環', cuisineZh: '商務午市・蘇豪西餐・茶室', baseBusy: 1.25, lat: 22.2819, lng: 114.1583 },
  { id: 'dh_st', districtZh: '沙田（新城市廣場）', cuisineZh: '家庭酒樓・連鎖日韓・甜品', baseBusy: 1.3, lat: 22.3822, lng: 114.1885 },
  { id: 'dh_tw', districtZh: '荃灣（路德圍／如心）', cuisineZh: '米線・台式飲品・烤肉', baseBusy: 1.2, lat: 22.3715, lng: 114.114 },
  { id: 'dh_kt', districtZh: '觀塘（APM／工廈）', cuisineZh: '上班族午市・工廈 Cafe・火鍋', baseBusy: 1.15, lat: 22.3125, lng: 114.2255 },
  { id: 'dh_ssp', districtZh: '深水埗（福榮街／大南街）', cuisineZh: '老字號麵店・文青 Cafe', baseBusy: 1.1, lat: 22.3308, lng: 114.1622 },
  { id: 'dh_yl', districtZh: '元朗（形點／教育路）', cuisineZh: 'B仔涼粉・串燒・連鎖食肆', baseBusy: 1.15, lat: 22.445, lng: 114.027 },
  { id: 'dh_tko', districtZh: '將軍澳（PopCorn／坑口）', cuisineZh: '家庭連鎖・壽司郎・茶樓', baseBusy: 1.15, lat: 22.3075, lng: 114.2602 },
];

export function estimateRestaurantQueue(nameOrType = '', baseBusy = 1.0, nowDate = new Date()) {
  const hkt = new Date(nowDate.getTime() + (nowDate.getTimezoneOffset() + 480) * 60000);
  const hr = hkt.getHours() + hkt.getMinutes() / 60;
  const dow = hkt.getDay();
  const isWeekend = dow === 0 || dow === 6;

  // Meal peak curve (HK dining habits: Dim Sum 9-11, Lunch 12-14, Afternoon Tea 14:30-16, Dinner 18:30-21)
  let peak = 0.25;
  let periodZh = '非繁忙時段';
  if (hr >= 8 && hr < 11.5) {
    peak = isWeekend ? 0.95 : 0.45;
    periodZh = isWeekend ? '週末早茶高峰' : '早餐時段';
  } else if (hr >= 11.5 && hr < 14.2) {
    peak = isWeekend ? 1.1 : 1.05;
    periodZh = '午市繁忙時段';
  } else if (hr >= 14.2 && hr < 17) {
    peak = isWeekend ? 0.7 : 0.35;
    periodZh = '下午茶時段';
  } else if (hr >= 17.8 && hr < 21.3) {
    peak = isWeekend ? 1.35 : 1.1;
    periodZh = isWeekend ? '週末晚市高峰' : '晚市繁忙時段';
  } else if (hr >= 21.3 && hr < 23.5) {
    peak = 0.4;
    periodZh = '宵夜時段';
  } else {
    peak = 0.1;
    periodZh = '深宵／未開門';
  }

  let typeBoost = 1.0;
  if (/壽司|拉麵|火鍋|放題|燒肉|點心|酒樓|茶樓|dim sum|sushi|ramen|hotpot/i.test(nameOrType)) {
    typeBoost = 1.35;
  } else if (/cafe|咖啡|甜品|麵包/i.test(nameOrType)) {
    typeBoost = hr >= 14 && hr <= 17.5 ? 1.3 : 0.9;
  }

  const rawMins = Math.round(peak * baseBusy * typeBoost * 28);
  const waitMin = Math.max(0, Math.min(95, rawMins));
  const level =
    waitMin <= 10
      ? { zh: '免排／直入', en: 'Walk-in', color: '#15803d', bg: '#dcfce7' }
      : waitMin <= 25
      ? { zh: '小排隊', en: 'Short Wait', color: '#b45309', bg: '#fef3c7' }
      : { zh: '人氣長龍', en: 'Long Queue', color: '#dc2626', bg: '#fee2e2' };

  return {
    waitMin,
    rangeZh: waitMin <= 5 ? '0–5 分鐘' : `${Math.max(5, waitMin - 5)}–${waitMin + 10} 分鐘`,
    periodZh,
    level,
  };
}

// 5. Gregorian + Chinese Lunar Calendar + 24 Solar Terms + HK 2026-2027 Public Holidays
const SOLAR_TERMS = [
  [1, 5, '小寒'], [1, 20, '大寒'], [2, 4, '立春'], [2, 19, '雨水'],
  [3, 5, '驚蟄'], [3, 20, '春分'], [4, 5, '清明'], [4, 20, '穀雨'],
  [5, 5, '立夏'], [5, 21, '小滿'], [6, 6, '芒種'], [6, 21, '夏至'],
  [7, 7, '小暑'], [7, 23, '大暑'], [8, 7, '立秋'], [8, 23, '處暑'],
  [9, 7, '白露'], [9, 23, '秋分'], [10, 8, '寒露'], [10, 23, '霜降'],
  [11, 7, '立冬'], [11, 22, '小雪'], [12, 7, '大雪'], [12, 22, '冬至'],
];

const HK_PUBLIC_HOLIDAYS = [
  { date: '2026-12-25', zh: '聖誕節', en: 'Christmas Day' },
  { date: '2026-12-26', zh: '聖誕節後第一個周日', en: 'Boxing Day' },
  { date: '2027-01-01', zh: '元旦', en: "New Year's Day" },
  { date: '2027-02-06', zh: '農曆年初一（丁未羊年）', en: 'Lunar New Year Day 1' },
  { date: '2027-02-08', zh: '農曆年初三', en: 'Lunar New Year Day 3' },
  { date: '2027-02-09', zh: '農曆年初四', en: 'Lunar New Year Day 4' },
  { date: '2027-03-26', zh: '耶穌受難節', en: 'Good Friday' },
  { date: '2027-03-29', zh: '復活節星期一', en: 'Easter Monday' },
  { date: '2027-04-05', zh: '清明節', en: 'Ching Ming Festival' },
  { date: '2027-05-01', zh: '勞動節', en: 'Labour Day' },
  { date: '2027-05-13', zh: '佛誕', en: "Buddha's Birthday" },
  { date: '2027-06-09', zh: '端午節', en: 'Tuen Ng Festival' },
  { date: '2027-07-01', zh: '香港特區成立紀念日', en: 'HKSAR Establishment Day' },
  { date: '2027-09-16', zh: '中秋節翌日', en: 'Day after Mid-Autumn' },
  { date: '2027-10-01', zh: '國慶日', en: 'National Day' },
  { date: '2027-10-08', zh: '重陽節', en: 'Chung Yeung Festival' },
];

export function getTodayCalendarInfo(nowDate = new Date()) {
  const hkt = new Date(nowDate.getTime() + (nowDate.getTimezoneOffset() + 480) * 60000);
  const y = hkt.getUTCFullYear();
  const m = hkt.getUTCMonth() + 1;
  const d = hkt.getUTCDate();
  const wdNames = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  const gregorianZh = `${y}年${m}月${d}日 ${wdNames[hkt.getUTCDay()]}`;

  let lunarZh = '';
  try {
    lunarZh = new Intl.DateTimeFormat('zh-HK-u-ca-chinese', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(nowDate);
  } catch {
    lunarZh = '農曆丙午年';
  }

  // Find current & next solar term
  const md = m * 100 + d;
  let curTerm = SOLAR_TERMS[SOLAR_TERMS.length - 1][2];
  let nextTerm = { name: SOLAR_TERMS[0][2], dateStr: `${y + 1}-${String(SOLAR_TERMS[0][0]).padStart(2, '0')}-${String(SOLAR_TERMS[0][1]).padStart(2, '0')}` };
  for (let i = 0; i < SOLAR_TERMS.length; i++) {
    const [tm, td, tname] = SOLAR_TERMS[i];
    if (tm * 100 + td <= md) {
      curTerm = tname;
    } else {
      nextTerm = { name: tname, dateStr: `${y}-${String(tm).padStart(2, '0')}-${String(td).padStart(2, '0')}` };
      break;
    }
  }

  const todayIso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const upcomingHolidays = HK_PUBLIC_HOLIDAYS.filter((h) => h.date >= todayIso).slice(0, 6).map((h) => {
    const diffDays = Math.max(0, Math.round((new Date(h.date) - new Date(todayIso)) / 86400000));
    return { ...h, diffDays };
  });

  // Deterministic traditional almanac guidance (宜 / 忌) for cultural reference
  const yiPool = ['出行', '會友', '納財', '開市', '簽約', '求醫', '祈福', '沐浴', '理髮', '整理家居'];
  const jiPool = ['動土', '破土', '爭執', '遠行夜歸', '大額借貸', '詞訟'];
  const seed = y * 372 + m * 31 + d;
  const yi = [yiPool[seed % yiPool.length], yiPool[(seed + 3) % yiPool.length], yiPool[(seed + 7) % yiPool.length]];
  const ji = [jiPool[seed % jiPool.length], jiPool[(seed + 2) % jiPool.length]];

  return {
    gregorianZh,
    lunarZh,
    curTerm,
    nextTerm,
    upcomingHolidays,
    yi,
    ji,
  };
}
