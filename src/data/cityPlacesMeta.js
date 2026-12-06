// Category metadata, colors & filter definitions for the 6 HK City Place datasets (v3.6.0)

export const BUILDING_CATS = {
  prh: { zh: '公屋', en: 'Public Rental (PRH)', color: '#0284c7', emoji: '🏢' },
  hos: { zh: '居屋 / 資助出售', en: 'HOS / Subsidised', color: '#0d9488', emoji: '🏘️' },
  private_estate: { zh: '私人屋苑', en: 'Private Estate', color: '#4f46e5', emoji: '🏙️' },
  private_single: { zh: '單幢私樓 / 唐樓', en: 'Single-Block / Tenement', color: '#6366f1', emoji: '🏠' },
  industrial: { zh: '工廈 / 貨倉', en: 'Industrial / Godown', color: '#64748b', emoji: '🏭' },
  village: { zh: '村屋 / 洋房', en: 'Village / Villa', color: '#16a34a', emoji: '🏡' },
};

export const BUILDING_OC_META = {
  1: { zh: '✅ 有業主立案法團 (OC)', en: '✅ Owners\' Corporation (OC)', shortZh: '有法團', bg: '#dcfce7', color: '#15803d', border: '#86efac' },
  2: { zh: '🟡 有業主委員會', en: '🟡 Owners\' Committee', shortZh: '有業委會', bg: '#fef9c3', color: '#a16207', border: '#fde047' },
  0: { zh: '⚪ 未見登記業主立案法團', en: '⚪ No Registered OC Found', shortZh: '未見法團', bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' },
};

export const COMMERCIAL_CATS = {
  grade_a: { zh: '甲級寫字樓', en: 'Grade A Office', color: '#1d4ed8', emoji: '🏙️' },
  office: { zh: '商業大廈', en: 'Commercial / Office', color: '#2563eb', emoji: '🏢' },
  commercial_trade: { zh: '商貿 / 科技工廈', en: 'Trade / Tech Hub', color: '#7c3aed', emoji: '💼' },
  mixed: { zh: '商住兩用大廈', en: 'Commercial-Residential', color: '#0891b2', emoji: '🏬' },
  gov_office: { zh: '政府 / 公營大樓', en: 'Gov / Public Office', color: '#0f766e', emoji: '🏛️' },
};

export const MALL_CATS = {
  mega: { zh: '大型區域商場', en: 'Mega / Regional Mall', color: '#db2777', emoji: '🛍️' },
  mtr: { zh: '港鐵商場', en: 'MTR Mall', color: '#0075c2', emoji: '🚇' },
  estate: { zh: '屋邨 / 領展商場', en: 'Estate / Link / HA Mall', color: '#ea580c', emoji: '🏬' },
  community: { zh: '社區 / 屋苑商場', en: 'Community Mall', color: '#9333ea', emoji: '🛒' },
  specialty: { zh: '主題 / 特色商場', en: 'Specialty / Outlet', color: '#ca8a04', emoji: '✨' },
};

export const RESTAURANT_CATS = {
  chinese: { zh: '中菜 / 酒樓 / 火鍋', en: 'Chinese / Dim Sum / Hotpot', color: '#dc2626', emoji: '🥢' },
  cha_chaan_teng: { zh: '茶餐廳 / 冰室 / 粉麵', en: 'Cha Chaan Teng / Noodles', color: '#ea580c', emoji: '🍜' },
  fast_food: { zh: '快餐 / 連鎖餐飲', en: 'Fast Food / Chain', color: '#d97706', emoji: '🍔' },
  western_cafe: { zh: '西餐 / 咖啡 / 烘焙', en: 'Western / Cafe / Bakery', color: '#7c3aed', emoji: '☕' },
  asian: { zh: '日韓 / 東南亞菜', en: 'Japanese / Korean / Asian', color: '#0891b2', emoji: '🍣' },
  snack_bar: { zh: '小食 / 酒吧 / 茶飲', en: 'Light Refreshment / Bar', color: '#db2777', emoji: '🧋' },
};

export const RELIGIOUS_CATS = {
  protestant: { zh: '基督教教會', en: 'Protestant Church', color: '#2563eb', emoji: '✝️' },
  catholic: { zh: '天主教教堂', en: 'Catholic Church', color: '#7c3aed', emoji: '⛪' },
  buddhist: { zh: '佛寺 / 精舍', en: 'Buddhist Temple / Monastery', color: '#d97706', emoji: '☸️' },
  taoist_temple: { zh: '道觀 / 廟宇 / 祠堂', en: 'Taoist / Traditional Temple', color: '#dc2626', emoji: '🏮' },
  mosque_other: { zh: '清真寺 / 其他宗教', en: 'Mosque / Other Faiths', color: '#059669', emoji: '🕌' },
};

export const WELFARE_CATS = {
  ifsc: { zh: '綜合家庭 / 社工支援', en: 'IFSC / Social Work Support', color: '#e11d48', emoji: '🤝' },
  community_hall: { zh: '社區中心 / 會堂', en: 'Community Centre / Hall', color: '#0284c7', emoji: '🏛️' },
  youth_child: { zh: '青少年 / 兒童中心', en: 'Youth & Children Centre', color: '#ea580c', emoji: '🎒' },
  elderly: { zh: '長者中心 / 安老院', en: 'Elderly Centre / Home', color: '#0d9488', emoji: '👴' },
  rehab: { zh: '復康 / 殘疾支援', en: 'Rehabilitation Support', color: '#7c3aed', emoji: '♿' },
};

export const CITY_PLACE_LAYER_CATS = {
  buildings: BUILDING_CATS,
  commercial_buildings: COMMERCIAL_CATS,
  malls: MALL_CATS,
  restaurants: RESTAURANT_CATS,
  religious: RELIGIOUS_CATS,
  welfare: WELFARE_CATS,
  gov_orgs: null,
};

export const GOV_ORG_CATS = {
  dept: { zh: '政府部門/合署', en: 'Gov Dept / Offices', color: '#1e3a8a', emoji: '🏛️' },
  civic_service: { zh: '民政/入境/牌照/勞工', en: 'Civic / ImmD / TD / Labour', color: '#0369a1', emoji: '🪪' },
  statutory: { zh: '法定/公營機構', en: 'Statutory / Public Body', color: '#6d28d9', emoji: '⚖️' },
  judiciary: { zh: '法院/司法機構', en: 'Courts & Judiciary', color: '#991b1b', emoji: '👩‍⚖️' },
  disciplined: { zh: '警署/消防/救護/懲教', en: 'Police / Fire / CSD', color: '#b45309', emoji: '🛡️' },
  post: { zh: '香港郵政局', en: 'Post Office', color: '#047857', emoji: '📮' },
  consulate: { zh: '駐港領事館/代表處', en: 'Consulate / Trade Office', color: '#be185d', emoji: '🌐' },
};

CITY_PLACE_LAYER_CATS.gov_orgs = GOV_ORG_CATS;

export const SPORTS_FACILITY_CATS = {
  pool: { zh: '公眾游泳池', en: 'Swimming Pool', color: '#0284c7', emoji: '🏊' },
  sports_centre: { zh: '室內體育館', en: 'Sports Centre', color: '#0891b2', emoji: '🏢' },
  pitch_ground: { zh: '足球場/運動場/單車', en: 'Pitch / Ground / Cycling', color: '#16a34a', emoji: '⚽' },
  basketball: { zh: '籃球場', en: 'Basketball Court', color: '#ea580c', emoji: '🏀' },
  tennis: { zh: '網球場', en: 'Tennis Court', color: '#65a30d', emoji: '🎾' },
  squash: { zh: '壁球場', en: 'Squash Court', color: '#7c3aed', emoji: '🏸' },
  skate_other: { zh: '溜冰/高爾夫/滾球/其他', en: 'Skating / Golf / Bowls / Other', color: '#db2777', emoji: '⛸️' },
};

CITY_PLACE_LAYER_CATS.sports_facilities = SPORTS_FACILITY_CATS;


