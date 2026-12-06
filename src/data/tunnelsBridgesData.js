// Complete Hong Kong Tunnels & Major Road Bridges Catalog (27 crossings)
// Includes Official 2025-2026 HKeToll & Time-Varying Tolls (CHT, EHC, WHC, Tai Lam Tunnel)
// and real-time TD Journey Time + Traffic Incident matching helpers.

export const TUNNEL_BRIDGE_CATS = {
  cross_harbour: { zh: '過海隧道', en: 'Cross-Harbour', icon: '🌊', color: '#dc2626', bg: '#fef2f2', border: '#fecaca' },
  toll_tunnel: { zh: '收費隧道', en: 'Toll Tunnel', icon: '🚇', color: '#d97706', bg: '#fffbeb', border: '#fde68a' },
  free_tunnel: { zh: '免費隧道', en: 'Free Tunnel', icon: '🚇', color: '#0284c7', bg: '#f0f9ff', border: '#bae6fd' },
  bridge: { zh: '行車大橋', en: 'Road Bridge', icon: '🌉', color: '#7c3aed', bg: '#f5f3ff', border: '#ddd6fe' },
};

export const HK_TUNNELS_BRIDGES = [
  // === 3 Cross-Harbour Tunnels (Time-Varying Tolls via HKeToll) ===
  {
    id: 'tb_cht',
    zh: '紅磡海底隧道 (紅隧)',
    en: 'Cross-Harbour Tunnel (CHT)',
    cat: 'cross_harbour',
    routeNum: '1號幹線',
    lat: 22.2922,
    lng: 114.1818,
    connectsZh: '紅磡 ↔ 銅鑼灣',
    connectsEn: 'Hung Hom ↔ Causeway Bay',
    lengthKm: 1.86,
    lanes: '雙程四線',
    speedLimit: 70,
    hketoll: true,
    tollScheme: 'cht_ehc',
    taxiToll: 25,
    commercialToll: 50,
    jtLocIds: ['H1', 'H11', 'K03', 'K04'],
    keywords: ['紅磡海底隧道', '紅隧', '海底隧道', '康莊道', 'cross-harbour'],
    notesZh: '全港最繁忙過海隧道，實施「易通行」不停車繳費及三隧分流分時段收費。',
    notesEn: 'Busiest cross-harbour tunnel; HKeToll free-flow & time-varying tolling active.',
  },
  {
    id: 'tb_ehc',
    zh: '東區海底隧道 (東隧)',
    en: 'Eastern Harbour Crossing (EHC)',
    cat: 'cross_harbour',
    routeNum: '2號幹線',
    lat: 22.2950,
    lng: 114.2225,
    connectsZh: '茶果嶺 / 藍田 ↔ 鰂魚涌',
    connectsEn: 'Cha Kwo Ling / Lam Tin ↔ Quarry Bay',
    lengthKm: 2.22,
    lanes: '雙程四線',
    speedLimit: 70,
    hketoll: true,
    tollScheme: 'cht_ehc',
    taxiToll: 25,
    commercialToll: 50,
    jtLocIds: ['H2', 'K04'],
    keywords: ['東區海底隧道', '東隧', '鯉魚門道', 'eastern harbour'],
    notesZh: '連接九龍東及港島東，實施「易通行」及三隧分時段收費，與紅隧收費看齊。',
    notesEn: 'Links Kowloon East & HK Island East; HKeToll & time-varying toll aligned with CHT.',
  },
  {
    id: 'tb_whc',
    zh: '西區海底隧道 (西隧)',
    en: 'Western Harbour Crossing (WHC)',
    cat: 'cross_harbour',
    routeNum: '3號幹線',
    lat: 22.2962,
    lng: 114.1518,
    connectsZh: '西九龍 ↔ 西營盤',
    connectsEn: 'West Kowloon ↔ Sai Ying Pun',
    lengthKm: 2.0,
    lanes: '雙程六線',
    speedLimit: 80,
    hketoll: true,
    tollScheme: 'whc',
    taxiToll: 25,
    commercialToll: 50,
    jtLocIds: ['H3', 'K05'],
    keywords: ['西區海底隧道', '西隧', '西九龍公路', 'western harbour'],
    notesZh: '唯一雙程六線過海隧道，行車最寬敞暢順，實施「易通行」及分時段收費。',
    notesEn: 'Only dual 3-lane cross-harbour tunnel; HKeToll & time-varying toll active.',
  },

  // === Government Toll Tunnels (HKeToll) ===
  {
    id: 'tb_tailam',
    zh: '大欖隧道 (三號幹線)',
    en: 'Tai Lam Tunnel',
    cat: 'toll_tunnel',
    routeNum: '3號幹線',
    lat: 22.4165,
    lng: 114.0630,
    connectsZh: '元朗八鄉 ↔ 汀九',
    connectsEn: 'Pat Heung (Yuen Long) ↔ Ting Kau',
    lengthKm: 3.8,
    lanes: '雙程六線',
    speedLimit: 80,
    hketoll: true,
    tollScheme: 'tailam',
    taxiToll: 28,
    commercialToll: 43,
    jtLocIds: [],
    keywords: ['大欖隧道', '青朗公路', '八鄉', 'tai lam'],
    notesZh: '2025年5月底政府收回後大幅減價並實施「易通行」分時段收費（私家車 $18–$45、的士 $28、商用車 $43）。',
    notesEn: 'Government-operated with HKeToll time-varying tolls (Private Car $18-$45, Taxi $28, Commercial $43).',
  },
  {
    id: 'tb_lionrock',
    zh: '獅子山隧道 (獅隧)',
    en: 'Lion Rock Tunnel',
    cat: 'toll_tunnel',
    routeNum: '1號幹線',
    lat: 22.3578,
    lng: 114.1755,
    connectsZh: '大圍 / 沙田 ↔ 九龍塘',
    connectsEn: 'Tai Wai / Sha Tin ↔ Kowloon Tong',
    lengthKm: 1.43,
    lanes: '雙程四線',
    speedLimit: 70,
    hketoll: true,
    tollScheme: 'flat_8',
    taxiToll: 8,
    commercialToll: 8,
    jtLocIds: ['K01', 'K02'],
    keywords: ['獅子山隧道', '獅隧', '窩打老道', 'lion rock'],
    notesZh: '連接沙田及九龍中核心幹道，全日劃一 $8（易通行），繁忙時段常車多擠塞。',
    notesEn: 'Key Sha Tin–Kowloon link; flat $8 all day via HKeToll.',
  },
  {
    id: 'tb_eaglesnest',
    zh: '尖山隧道及沙田嶺隧道 (青沙)',
    en: "Eagle's Nest & Sha Tin Heights Tunnels",
    cat: 'toll_tunnel',
    routeNum: '8號幹線',
    lat: 22.3555,
    lng: 114.1578,
    connectsZh: '大圍 ↔ 長沙灣 / 西九龍',
    connectsEn: 'Tai Wai ↔ Cheung Sha Wan / West Kln',
    lengthKm: 3.1,
    lanes: '雙程六線',
    speedLimit: 80,
    hketoll: true,
    tollScheme: 'flat_8',
    taxiToll: 8,
    commercialToll: 8,
    jtLocIds: ['K01'],
    keywords: ['尖山隧道', '沙田嶺隧道', '青沙公路', 'eagle', 'sha tin heights'],
    notesZh: '青沙管制區核心隧道，全日劃一 $8（易通行），有效分流獅隧往西九龍車流。',
    notesEn: 'Tsing Sha Control Area tunnels; flat $8 all day via HKeToll.',
  },
  {
    id: 'tb_shingmun',
    zh: '城門隧道',
    en: 'Shing Mun Tunnels',
    cat: 'toll_tunnel',
    routeNum: '9號幹線',
    lat: 22.3782,
    lng: 114.1552,
    connectsZh: '荃灣 ↔ 沙田',
    connectsEn: 'Tsuen Wan ↔ Sha Tin',
    lengthKm: 2.6,
    lanes: '雙程四線',
    speedLimit: 70,
    hketoll: true,
    tollScheme: 'flat_5',
    taxiToll: 5,
    commercialToll: 5,
    jtLocIds: [],
    keywords: ['城門隧道', '象鼻山路', 'shing mun'],
    notesZh: '連接荃灣與沙田，全日劃一 $5（易通行）。',
    notesEn: 'Connects Tsuen Wan & Sha Tin; flat $5 all day via HKeToll.',
  },
  {
    id: 'tb_tatescairn',
    zh: '大老山隧道',
    en: "Tate's Cairn Tunnel",
    cat: 'toll_tunnel',
    routeNum: '2號幹線',
    lat: 22.3620,
    lng: 114.2122,
    connectsZh: '沙田小瀝源 ↔ 鑽石山',
    connectsEn: 'Siu Lek Yuen (Sha Tin) ↔ Diamond Hill',
    lengthKm: 3.95,
    lanes: '雙程四線',
    speedLimit: 70,
    hketoll: true,
    tollScheme: 'tates',
    taxiToll: 20,
    commercialToll: 24,
    jtLocIds: ['K03'],
    keywords: ['大老山隧道', '大老山公路', 'tate'],
    notesZh: '連接沙田／馬鞍山與九龍東，實施「易通行」，私家車／的士 $20、輕型貨車 $24。',
    notesEn: 'Links Sha Tin/Ma On Shan & Kowloon East; HKeToll $20 (car/taxi), $24+ (commercial).',
  },
  {
    id: 'tb_aberdeen',
    zh: '香港仔隧道',
    en: 'Aberdeen Tunnel',
    cat: 'toll_tunnel',
    routeNum: '1號幹線',
    lat: 22.2618,
    lng: 114.1788,
    connectsZh: '黃竹坑 / 香港仔 ↔ 跑馬地 / 銅鑼灣',
    connectsEn: 'Wong Chuk Hang ↔ Happy Valley / CWB',
    lengthKm: 1.9,
    lanes: '雙程四線',
    speedLimit: 70,
    hketoll: true,
    tollScheme: 'flat_5',
    taxiToll: 5,
    commercialToll: 5,
    jtLocIds: ['H1'],
    keywords: ['香港仔隧道', '黃竹坑道', 'aberdeen tunnel'],
    notesZh: '港島南區往返灣仔／銅鑼灣主要幹道，全日劃一 $5（易通行），上午往北行常間歇性封閉管道。',
    notesEn: 'Main Southern District–Wan Chai link; flat $5 all day via HKeToll.',
  },

  // === Free Road Tunnels ===
  {
    id: 'tb_tko',
    zh: '將軍澳隧道',
    en: 'Tseung Kwan O Tunnel',
    cat: 'free_tunnel',
    routeNum: '7號幹線',
    lat: 22.3168,
    lng: 114.2452,
    connectsZh: '將軍澳 ↔ 觀塘 / 秀茂坪',
    connectsEn: 'Tseung Kwan O ↔ Kwun Tong',
    lengthKm: 0.9,
    lanes: '雙程四線',
    speedLimit: 70,
    hketoll: false,
    tollScheme: 'free',
    taxiToll: 0,
    commercialToll: 0,
    jtLocIds: [],
    keywords: ['將軍澳隧道', '將軍澳道', 'tseung kwan o tunnel'],
    notesZh: '已豁免收費（免費通行），與將藍隧道共同疏導將軍澳對外交通。',
    notesEn: 'Toll-free since Dec 2022; primary link between TKO and Kwun Tong.',
  },
  {
    id: 'tb_tkolt',
    zh: '將軍澳—藍田隧道 (將藍隧道)',
    en: 'Tseung Kwan O – Lam Tin Tunnel',
    cat: 'free_tunnel',
    routeNum: '6號幹線',
    lat: 22.3036,
    lng: 114.2442,
    connectsZh: '將軍澳跨灣大橋 ↔ 藍田 / 東隧口',
    connectsEn: 'TKO Cross Bay Link ↔ Lam Tin / EHC',
    lengthKm: 2.2,
    lanes: '雙程四線',
    speedLimit: 80,
    hketoll: false,
    tollScheme: 'free',
    taxiToll: 0,
    commercialToll: 0,
    jtLocIds: [],
    keywords: ['將軍澳—藍田隧道', '將藍隧道', '藍田交匯處', 'lam tin tunnel'],
    notesZh: '全免收費，直駁將軍澳跨灣大橋及東區海底隧道。',
    notesEn: 'Toll-free; directly connects Cross Bay Link and Eastern Harbour Crossing.',
  },
  {
    id: 'tb_tmclk',
    zh: '屯門—赤鱲角隧道 (屯赤隧道)',
    en: 'Tuen Mun – Chek Lap Kok Tunnel',
    cat: 'free_tunnel',
    routeNum: '屯赤連接路',
    lat: 22.3410,
    lng: 113.9585,
    connectsZh: '屯門南 ↔ 港珠澳大橋口岸 / 機場',
    connectsEn: 'Tuen Mun South ↔ HZMB Port / HKIA',
    lengthKm: 5.0,
    lanes: '雙程四線',
    speedLimit: 80,
    hketoll: false,
    tollScheme: 'free',
    taxiToll: 0,
    commercialToll: 0,
    jtLocIds: [],
    keywords: ['屯門赤鱲角隧道', '屯赤隧道', '屯赤', 'tuen mun chek lap kok'],
    notesZh: '全港最長及最深行車海底隧道，全日免費通行，屯門南往機場僅約 10 分鐘。',
    notesEn: "HK's longest subsea road tunnel (5 km); toll-free, ~10 mins Tuen Mun to HKIA.",
  },
  {
    id: 'tb_cwb',
    zh: '中環及灣仔繞道隧道',
    en: 'Central – Wan Chai Bypass Tunnel',
    cat: 'free_tunnel',
    routeNum: '4號幹線',
    lat: 22.2852,
    lng: 114.1782,
    connectsZh: '中環林士街天橋 ↔ 北角東區走廊',
    connectsEn: 'Central Rumsey St ↔ North Point IEC',
    lengthKm: 3.7,
    lanes: '雙程六線',
    speedLimit: 80,
    hketoll: false,
    tollScheme: 'free',
    taxiToll: 0,
    commercialToll: 0,
    jtLocIds: ['H11'],
    keywords: ['中環及灣仔繞道', '中環灣仔繞道', '繞道隧道', 'central-wan chai bypass'],
    notesZh: '免費通行，中環往北角車程只需約 5 分鐘，大幅紓緩告士打道擠塞。',
    notesEn: 'Toll-free dual 3-lane bypass; ~5 mins between Central and North Point.',
  },
  {
    id: 'tb_lungshan',
    zh: '龍山隧道及長山隧道 (香園圍公路)',
    en: 'Lung Shan & Cheung Shan Tunnels',
    cat: 'free_tunnel',
    routeNum: '香園圍公路',
    lat: 22.5072,
    lng: 114.1670,
    connectsZh: '粉嶺公路 ↔ 香園圍 / 蓮塘口岸',
    connectsEn: 'Fanling Hwy ↔ Heung Yuen Wai Port',
    lengthKm: 4.8,
    lanes: '雙程四線',
    speedLimit: 80,
    hketoll: false,
    tollScheme: 'free',
    taxiToll: 0,
    commercialToll: 0,
    jtLocIds: [],
    keywords: ['龍山隧道', '長山隧道', '香園圍公路', 'lung shan'],
    notesZh: '全港最長陸上行車隧道（龍山隧道 4.8 公里），免費通行直達香園圍口岸。',
    notesEn: "HK's longest land road tunnel (4.8 km); toll-free direct link to Heung Yuen Wai Port.",
  },
  {
    id: 'tb_cheungching',
    zh: '長青隧道',
    en: 'Cheung Ching Tunnel',
    cat: 'free_tunnel',
    routeNum: '3號幹線',
    lat: 22.3456,
    lng: 114.1008,
    connectsZh: '青衣南 ↔ 青葵公路',
    connectsEn: 'Tsing Yi South ↔ Tsing Kwai Hwy',
    lengthKm: 1.6,
    lanes: '雙程六線',
    speedLimit: 80,
    hketoll: false,
    tollScheme: 'free',
    taxiToll: 0,
    commercialToll: 0,
    jtLocIds: [],
    keywords: ['長青隧道', '長青公路', 'cheung ching'],
    notesZh: '3號幹線往返機場、新界西及九龍免費隧道。',
    notesEn: 'Toll-free Route 3 tunnel linking Tsing Yi and West Kowloon.',
  },
  {
    id: 'tb_namwan',
    zh: '南灣隧道',
    en: 'Nam Wan Tunnel',
    cat: 'free_tunnel',
    routeNum: '8號幹線',
    lat: 22.3375,
    lng: 114.0958,
    connectsZh: '昂船洲大橋 ↔ 青馬大橋',
    connectsEn: 'Stonecutters Bridge ↔ Tsing Ma Bridge',
    lengthKm: 1.2,
    lanes: '雙程六線',
    speedLimit: 80,
    hketoll: false,
    tollScheme: 'free',
    taxiToll: 0,
    commercialToll: 0,
    jtLocIds: [],
    keywords: ['南灣隧道', '青沙公路', 'nam wan'],
    notesZh: '8號幹線免費隧道，貫通青衣南與昂船洲大橋。',
    notesEn: 'Toll-free Route 8 tunnel linking Stonecutters Bridge and Tsing Ma Bridge.',
  },
  {
    id: 'tb_kaitak',
    zh: '啟德隧道 (機場隧道)',
    en: 'Kai Tak Tunnel',
    cat: 'free_tunnel',
    routeNum: '5號幹線',
    lat: 22.3185,
    lng: 114.1972,
    connectsZh: '土瓜灣 ↔ 九龍灣 / 觀塘繞道',
    connectsEn: 'To Kwa Wan ↔ Kowloon Bay',
    lengthKm: 1.26,
    lanes: '雙程四線',
    speedLimit: 70,
    hketoll: false,
    tollScheme: 'free',
    taxiToll: 0,
    commercialToll: 0,
    jtLocIds: [],
    keywords: ['啟德隧道', '東九龍走廊', 'kai tak tunnel'],
    notesZh: '全免收費，連接土瓜灣東九龍走廊與啟德／九龍灣。',
    notesEn: 'Toll-free Route 5 tunnel connecting To Kwa Wan and Kowloon Bay.',
  },
  {
    id: 'tb_db',
    zh: '愉景灣隧道',
    en: 'Discovery Bay Tunnel',
    cat: 'toll_tunnel',
    routeNum: '愉景灣通道',
    lat: 22.3075,
    lng: 114.0182,
    connectsZh: '小蠔灣 ↔ 愉景灣',
    connectsEn: 'Siu Ho Wan ↔ Discovery Bay',
    lengthKm: 0.63,
    lanes: '單管雙程',
    speedLimit: 50,
    hketoll: false,
    tollScheme: 'db_restricted',
    taxiToll: 0,
    commercialToll: 120,
    jtLocIds: [],
    keywords: ['愉景灣隧道', 'discovery bay tunnel'],
    notesZh: '私人專營隧道，僅限持許可證巴士、市區的士（至北商場）及送貨貨車使用，不開放一般私家車。',
    notesEn: 'Private restricted tunnel for franchised buses, authorized delivery vehicles & taxis to DB North only.',
  },

  // === 9 Major Hong Kong Road Bridges ===
  {
    id: 'tb_tsingma',
    zh: '青馬大橋',
    en: 'Tsing Ma Bridge',
    cat: 'bridge',
    routeNum: '8號幹線',
    lat: 22.3515,
    lng: 114.0738,
    connectsZh: '青衣 ↔ 馬灣 (往大嶼山 / 機場)',
    connectsEn: 'Tsing Yi ↔ Ma Wan (to Lantau / HKIA)',
    lengthKm: 2.16,
    lanes: '上層雙程六線 + 下層防風雙線/鐵路',
    speedLimit: 80,
    hketoll: false,
    tollScheme: 'free',
    taxiToll: 0,
    commercialToll: 0,
    jtLocIds: [],
    keywords: ['青馬大橋', '青嶼幹線', '馬灣', 'tsing ma'],
    notesZh: '青嶼幹線地標懸索橋，免費通行。烈風／8號風球時上層封閉並開放下層防風行車道。',
    notesEn: 'Iconic Lantau Link suspension bridge (toll-free). Lower sheltered deck opens during high winds/typhoons.',
  },
  {
    id: 'tb_kapshuimun',
    zh: '汲水門大橋',
    en: 'Kap Shui Mun Bridge',
    cat: 'bridge',
    routeNum: '8號幹線',
    lat: 22.3452,
    lng: 114.0545,
    connectsZh: '馬灣 ↔ 大嶼山東北',
    connectsEn: 'Ma Wan ↔ North-East Lantau',
    lengthKm: 0.75,
    lanes: '上層雙程六線 + 下層防風雙線/鐵路',
    speedLimit: 80,
    hketoll: false,
    tollScheme: 'free',
    taxiToll: 0,
    commercialToll: 0,
    jtLocIds: [],
    keywords: ['汲水門大橋', '青嶼幹線', 'kap shui mun'],
    notesZh: '連接馬灣與大嶼山，免費通行，與青馬大橋同屬青嶼幹線。',
    notesEn: 'Toll-free cable-stayed bridge linking Ma Wan and Lantau on Lantau Link.',
  },
  {
    id: 'tb_tingkau',
    zh: '汀九橋',
    en: 'Ting Kau Bridge',
    cat: 'bridge',
    routeNum: '3號幹線',
    lat: 22.3642,
    lng: 114.0792,
    connectsZh: '青衣西北 ↔ 汀九 (往屯門公路 / 大欖隧道)',
    connectsEn: 'Tsing Yi NW ↔ Ting Kau (Tuen Mun Rd / Tai Lam)',
    lengthKm: 1.18,
    lanes: '雙程六線',
    speedLimit: 80,
    hketoll: false,
    tollScheme: 'free',
    taxiToll: 0,
    commercialToll: 0,
    jtLocIds: [],
    keywords: ['汀九橋', '屯門公路', 'ting kau'],
    notesZh: '免費通行，連接新界西往九龍及機場主幹道；強風時或實施高身車輛／電單車管制。',
    notesEn: 'Toll-free Route 3 cable-stayed bridge; high-wind vehicle restrictions apply during gales.',
  },
  {
    id: 'tb_stonecutters',
    zh: '昂船洲大橋',
    en: 'Stonecutters Bridge',
    cat: 'bridge',
    routeNum: '8號幹線',
    lat: 22.3262,
    lng: 114.1180,
    connectsZh: '青衣南 ↔ 昂船洲 / 西九龍',
    connectsEn: 'Tsing Yi South ↔ Stonecutters / West Kln',
    lengthKm: 1.6,
    lanes: '雙程六線',
    speedLimit: 80,
    hketoll: false,
    tollScheme: 'free',
    taxiToll: 0,
    commercialToll: 0,
    jtLocIds: [],
    keywords: ['昂船洲大橋', '青沙公路', 'stonecutters'],
    notesZh: '免費通行，8號幹線地標斜拉橋；強風時高身車輛須改行南灣隧道／長青橋。',
    notesEn: 'Toll-free Route 8 cable-stayed bridge; high-sided vehicles diverted during strong winds.',
  },
  {
    id: 'tb_crossbay',
    zh: '將軍澳跨灣連接路大橋',
    en: 'Cross Bay Link, Tseung Kwan O',
    cat: 'bridge',
    routeNum: '將軍澳跨灣路',
    lat: 22.2995,
    lng: 114.2625,
    connectsZh: '日出康城 ↔ 將藍隧道 / 調景嶺',
    connectsEn: 'LOHAS Park ↔ TKO-LT Tunnel / Tiu Keng Leng',
    lengthKm: 1.8,
    lanes: '雙程四線 + 單車徑及行人路',
    speedLimit: 80,
    hketoll: false,
    tollScheme: 'free',
    taxiToll: 0,
    commercialToll: 0,
    jtLocIds: [],
    keywords: ['將軍澳跨灣連接路', '跨灣大橋', '日出康城', 'cross bay link'],
    notesZh: '免費通行，全港首條集行車道、單車徑及行人路於一身的海上拱橋。',
    notesEn: "Toll-free marine viaduct combining carriageway, cycle track & footpath in TKO.",
  },
  {
    id: 'tb_hzmb',
    zh: '港珠澳大橋 (香港連接路)',
    en: 'Hong Kong–Zhuhai–Macao Bridge (HK Link)',
    cat: 'bridge',
    routeNum: '港珠澳大橋',
    lat: 22.2920,
    lng: 113.9165,
    connectsZh: '香港口岸 ↔ 珠海 / 澳門',
    connectsEn: 'HK Port ↔ Zhuhai / Macao',
    lengthKm: 12.0,
    lanes: '雙程六線',
    speedLimit: 100,
    hketoll: false,
    tollScheme: 'hzmb',
    taxiToll: 0,
    commercialToll: 60,
    jtLocIds: [],
    keywords: ['港珠澳大橋', '香港連接路', 'hzmb'],
    notesZh: '香港連接路免費，主橋過橋費私家車／金巴 ¥150 人民幣（經港珠澳大橋收費站／ETC 繳付）。',
    notesEn: 'HK Link Road free; Main Bridge toll RMB 150 for private cars (collected at Main Bridge plaza).',
  },
  {
    id: 'tb_szb',
    zh: '深圳灣公路大橋',
    en: 'Shenzhen Bay Bridge',
    cat: 'bridge',
    routeNum: '10號幹線',
    lat: 22.4675,
    lng: 113.9635,
    connectsZh: '元朗廈村 ↔ 深圳灣口岸',
    connectsEn: 'Ha Tsuen (Yuen Long) ↔ Shenzhen Bay Port',
    lengthKm: 5.5,
    lanes: '雙程六線',
    speedLimit: 100,
    hketoll: false,
    tollScheme: 'free',
    taxiToll: 0,
    commercialToll: 0,
    jtLocIds: [],
    keywords: ['深圳灣公路大橋', '深港西部通道', 'shenzhen bay bridge'],
    notesZh: '10號幹線跨境大橋，免費通行（強風或8號以上風球時全線封閉）。',
    notesEn: 'Toll-free Route 10 cross-boundary bridge (closes during Typhoon Signal 8+).',
  },
  {
    id: 'tb_apleichau',
    zh: '鴨脷洲大橋',
    en: 'Ap Lei Chau Bridge',
    cat: 'bridge',
    routeNum: '鴨脷洲橋道',
    lat: 22.2465,
    lng: 114.1588,
    connectsZh: '香港仔 / 黃竹坑 ↔ 鴨脷洲',
    connectsEn: 'Aberdeen / Wong Chuk Hang ↔ Ap Lei Chau',
    lengthKm: 0.23,
    lanes: '雙程四線',
    speedLimit: 50,
    hketoll: false,
    tollScheme: 'free',
    taxiToll: 0,
    commercialToll: 0,
    jtLocIds: [],
    keywords: ['鴨脷洲大橋', '鴨脷洲橋道', 'ap lei chau bridge'],
    notesZh: '連接鴨脷洲與港島南區唯一行車橋，免費通行。',
    notesEn: 'Sole road bridge connecting Ap Lei Chau with HK Island; toll-free.',
  },
  {
    id: 'tb_tsingtsuen',
    zh: '青荃橋 (青衣北橋)',
    en: 'Tsing Tsuen Bridge',
    cat: 'bridge',
    routeNum: '青荃路',
    lat: 22.3622,
    lng: 114.1118,
    connectsZh: '青衣北 ↔ 荃灣',
    connectsEn: 'Tsing Yi North ↔ Tsuen Wan',
    lengthKm: 0.6,
    lanes: '雙程四線',
    speedLimit: 70,
    hketoll: false,
    tollScheme: 'free',
    taxiToll: 0,
    commercialToll: 0,
    jtLocIds: [],
    keywords: ['青荃橋', '青衣北橋', 'tsing tsuen'],
    notesZh: '連接青衣北與荃灣市中心主要行車橋，免費通行。',
    notesEn: 'Toll-free bridge linking Tsing Yi North and Tsuen Wan.',
  },
];

/**
 * Compute exact real-time HKT toll for any HK tunnel/bridge right now.
 * Implements official HKSAR Time-Varying Tolls for CHT, EHC, WHC & Tai Lam Tunnel.
 */
export function computeLiveToll(item, now = new Date()) {
  const hktMs = now.getTime() + (now.getTimezoneOffset() + 480) * 60000;
  const d = new Date(hktMs);
  const dow = d.getDay(); // 0 = Sun
  const mins = d.getHours() * 60 + d.getMinutes();
  const isSunday = dow === 0;
  const scheme = item.tollScheme;

  if (scheme === 'free') {
    return {
      car: 0,
      labelZh: '免費通行',
      labelEn: 'Free',
      periodZh: '全日免費',
      periodEn: 'Toll-Free 24h',
      badgeBg: '#dcfce7',
      badgeColor: '#166534',
      scheduleZh: '所有車輛全日免費通行',
      scheduleEn: 'Toll-free for all vehicles 24/7',
    };
  }
  if (scheme === 'flat_5' || scheme === 'flat_8') {
    const amt = scheme === 'flat_5' ? 5 : 8;
    return {
      car: amt,
      labelZh: `$${amt}`,
      labelEn: `$${amt}`,
      periodZh: '全日劃一',
      periodEn: 'Flat All Day',
      badgeBg: '#e0f2fe',
      badgeColor: '#0369a1',
      scheduleZh: `所有車輛全日劃一 HK$${amt}（易通行 HKeToll）`,
      scheduleEn: `Flat HK$${amt} all day for all vehicles (HKeToll)`,
    };
  }
  if (scheme === 'tates') {
    return {
      car: 20,
      labelZh: '$20',
      labelEn: '$20',
      periodZh: '全日劃一',
      periodEn: 'Flat All Day',
      badgeBg: '#fef3c7',
      badgeColor: '#92400e',
      scheduleZh: '私家車／的士 $20 · 電單車 $15 · 輕型貨車 $24 · 中／重型貨車 $28–$35',
      scheduleEn: 'Car/Taxi $20 · Motorcycle $15 · LGV $24 · M/HGV $28–$35',
    };
  }
  if (scheme === 'hzmb') {
    return {
      car: 150,
      labelZh: '¥150 (主橋)',
      labelEn: 'RMB 150',
      periodZh: '主橋收費',
      periodEn: 'Main Bridge',
      badgeBg: '#f3e8ff',
      badgeColor: '#6b21a8',
      scheduleZh: '香港連接路免費 · 主橋私家車/穿梭巴 ¥150 · 貨櫃車 ¥115 · 普通貨車 ¥60',
      scheduleEn: 'HK Link free · Main Bridge RMB 150 (car/bus) · RMB 60-115 (goods)',
    };
  }
  if (scheme === 'db_restricted') {
    return {
      car: null,
      labelZh: '特許車輛',
      labelEn: 'Permit Only',
      periodZh: '禁私家車',
      periodEn: 'Restricted',
      badgeBg: '#f1f5f9',
      badgeColor: '#475569',
      scheduleZh: '僅限持許可證巴士、貨車 ($120–$250) 及的士至愉景北商場；一般私家車禁入',
      scheduleEn: 'Restricted to authorized buses, delivery trucks ($120-$250) & taxis to DB North',
    };
  }

  // Official CHT / EHC Time-Varying Toll (Mon–Sat: $20 off-peak / $30 normal / $40 peak; Sun: $20-$25)
  if (scheme === 'cht_ehc') {
    if (isSunday) {
      const car = mins >= 615 && mins < 1155 ? 25 : 20;
      return {
        car,
        labelZh: `$${car}`,
        labelEn: `$${car}`,
        periodZh: car === 25 ? '假日日間' : '假日非繁忙',
        periodEn: car === 25 ? 'Holiday Day' : 'Holiday Off-Peak',
        badgeBg: '#fef9c3',
        badgeColor: '#854d0e',
        scheduleZh: '週一至六：繁忙 $40 (07:30–10:15, 16:30–19:00) · 一般 $30 · 非繁忙 $20｜週日/假：$20–$25｜的士 $25｜商用車 $50',
        scheduleEn: 'Mon–Sat: Peak $40 · Normal $30 · Off-Peak $20 | Sun/PH: $20–$25 | Taxi $25 | Commercial $50',
      };
    }
    let car = 20;
    let periodZh = '非繁忙時段';
    let periodEn = 'Off-Peak';
    let badgeBg = '#dcfce7';
    let badgeColor = '#166534';
    if ((mins >= 450 && mins < 615) || (mins >= 990 && mins < 1140)) {
      car = 40;
      periodZh = '繁忙時段';
      periodEn = 'Peak Hour';
      badgeBg = '#fee2e2';
      badgeColor = '#991b1b';
    } else if (mins >= 615 && mins < 990) {
      car = 30;
      periodZh = '一般時段';
      periodEn = 'Normal';
      badgeBg = '#fef3c7';
      badgeColor = '#92400e';
    }
    return {
      car,
      labelZh: `$${car}`,
      labelEn: `$${car}`,
      periodZh,
      periodEn,
      badgeBg,
      badgeColor,
      scheduleZh: '週一至六：繁忙 $40 (07:30–10:15, 16:30–19:00) · 一般 $30 (10:15–16:30) · 非繁忙 $20｜週日/假：$20–$25｜的士 $25｜商用車 $50',
      scheduleEn: 'Mon–Sat: Peak $40 (07:30–10:15, 16:30–19:00) · Normal $30 · Off-Peak $20 | Sun/PH: $20–$25 | Taxi $25 | Commercial $50',
    };
  }

  // Official WHC Time-Varying Toll (Mon–Sat: $20 off-peak / $30 normal / $60 peak; Sun: $20-$25)
  if (scheme === 'whc') {
    if (isSunday) {
      const car = mins >= 615 && mins < 1155 ? 25 : 20;
      return {
        car,
        labelZh: `$${car}`,
        labelEn: `$${car}`,
        periodZh: car === 25 ? '假日日間' : '假日非繁忙',
        periodEn: car === 25 ? 'Holiday Day' : 'Holiday Off-Peak',
        badgeBg: '#fef9c3',
        badgeColor: '#854d0e',
        scheduleZh: '週一至六：繁忙 $60 (07:30–10:15, 16:30–19:00) · 一般 $30 · 非繁忙 $20｜週日/假：$20–$25｜的士 $25｜商用車 $50',
        scheduleEn: 'Mon–Sat: Peak $60 · Normal $30 · Off-Peak $20 | Sun/PH: $20–$25 | Taxi $25 | Commercial $50',
      };
    }
    let car = 20;
    let periodZh = '非繁忙時段';
    let periodEn = 'Off-Peak';
    let badgeBg = '#dcfce7';
    let badgeColor = '#166534';
    if ((mins >= 450 && mins < 615) || (mins >= 990 && mins < 1140)) {
      car = 60;
      periodZh = '繁忙時段';
      periodEn = 'Peak Hour';
      badgeBg = '#fee2e2';
      badgeColor = '#991b1b';
    } else if (mins >= 615 && mins < 990) {
      car = 30;
      periodZh = '一般時段';
      periodEn = 'Normal';
      badgeBg = '#fef3c7';
      badgeColor = '#92400e';
    }
    return {
      car,
      labelZh: `$${car}`,
      labelEn: `$${car}`,
      periodZh,
      periodEn,
      badgeBg,
      badgeColor,
      scheduleZh: '週一至六：繁忙 $60 (07:30–10:15, 16:30–19:00) · 一般 $30 (10:15–16:30) · 非繁忙 $20｜週日/假：$20–$25｜的士 $25｜商用車 $50',
      scheduleEn: 'Mon–Sat: Peak $60 (07:30–10:15, 16:30–19:00) · Normal $30 · Off-Peak $20 | Sun/PH: $20–$25 | Taxi $25 | Commercial $50',
    };
  }

  // Official Tai Lam Tunnel Time-Varying Toll (effective May 31, 2025)
  if (scheme === 'tailam') {
    if (isSunday) {
      return {
        car: 18,
        labelZh: '$18',
        labelEn: '$18',
        periodZh: '假日全日非繁忙',
        periodEn: 'Holiday Off-Peak',
        badgeBg: '#dcfce7',
        badgeColor: '#166534',
        scheduleZh: '週一至六：繁忙 $45 (07:15–09:45, 17:15–19:00) · 一般 $30 · 非繁忙 $18｜週日/假全日 $18｜的士 $28｜商用車 $43',
        scheduleEn: 'Mon–Sat: Peak $45 · Normal $30 · Off-Peak $18 | Sun/PH: $18 all day | Taxi $28 | Commercial $43',
      };
    }
    let car = 18;
    let periodZh = '非繁忙時段';
    let periodEn = 'Off-Peak';
    let badgeBg = '#dcfce7';
    let badgeColor = '#166534';
    if ((mins >= 435 && mins < 585) || (mins >= 1035 && mins < 1140)) {
      car = 45;
      periodZh = '繁忙時段';
      periodEn = 'Peak Hour';
      badgeBg = '#fee2e2';
      badgeColor = '#991b1b';
    } else if (mins >= 585 && mins < 1035) {
      car = 30;
      periodZh = '一般時段';
      periodEn = 'Normal';
      badgeBg = '#fef3c7';
      badgeColor = '#92400e';
    }
    return {
      car,
      labelZh: `$${car}`,
      labelEn: `$${car}`,
      periodZh,
      periodEn,
      badgeBg,
      badgeColor,
      scheduleZh: '週一至六：繁忙 $45 (07:15–09:45, 17:15–19:00) · 一般 $30 (09:45–17:15) · 非繁忙 $18｜週日/假全日 $18｜的士 $28｜商用車 $43',
      scheduleEn: 'Mon–Sat: Peak $45 (07:15–09:45, 17:15–19:00) · Normal $30 · Off-Peak $18 | Sun/PH: $18 | Taxi $28 | Commercial $43',
    };
  }

  return { car: 0, labelZh: '—', labelEn: '—', periodZh: '', periodEn: '', badgeBg: '#f1f5f9', badgeColor: '#475569', scheduleZh: '', scheduleEn: '' };
}

function haversineKmLocal(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Compute live traffic flow status, TD journey times, and nearby incidents/roadworks
 * for a given tunnel or bridge.
 */
export function evaluateTunnelBridgeLive(item, trafficData) {
  const jts = (trafficData?.journeyTimes || []).filter((j) =>
    (item.jtLocIds || []).includes(j.locId)
  );
  const kws = (item.keywords || []).map((k) => k.toLowerCase());

  const incidents = (trafficData?.incidents || []).filter((inc) => {
    const hay = `${inc.msgZh || ''} ${inc.msgEn || ''}`.toLowerCase();
    if (kws.some((k) => hay.includes(k))) return true;
    if (Number.isFinite(inc.lat) && Number.isFinite(inc.lng)) {
      return haversineKmLocal(item.lat, item.lng, inc.lat, inc.lng) <= 1.5;
    }
    return false;
  });

  const roadworks = (trafficData?.roadworks || []).filter((rw) => {
    const hay = `${rw.locDetailZh || ''} ${rw.locDetailEn || ''}`.toLowerCase();
    if (kws.some((k) => hay.includes(k))) return true;
    if (Number.isFinite(rw.lat) && Number.isFinite(rw.lng)) {
      return haversineKmLocal(item.lat, item.lng, rw.lat, rw.lng) <= 1.2;
    }
    return false;
  });

  // Determine overall congestion level from active incidents + TD Journey Time colorId (1=Red, 2=Amber, 3=Green)
  const hasActiveIncident = incidents.some((i) => i.kind !== 'cleared');
  const worstColorId = jts.length ? Math.min(...jts.map((j) => j.colorId || 3)) : null;

  let flowKey = 'smooth';
  let flowZh = '暢順';
  let flowEn = 'Smooth';
  let flowColor = '#15803d';
  let flowBg = '#dcfce7';

  if (hasActiveIncident || worstColorId === 1) {
    flowKey = 'congested';
    flowZh = hasActiveIncident ? '意外／擠塞' : '車多擠塞';
    flowEn = hasActiveIncident ? 'Incident / Congested' : 'Congested';
    flowColor = '#b91c1c';
    flowBg = '#fee2e2';
  } else if (worstColorId === 2 || roadworks.length > 0) {
    flowKey = 'moderate';
    flowZh = worstColorId === 2 ? '車多緩慢' : '工程／慢車';
    flowEn = worstColorId === 2 ? 'Slow / Moderate' : 'Roadworks / Slow';
    flowColor = '#b45309';
    flowBg = '#fef3c7';
  }

  const bestJt = jts.length ? jts[0] : null;
  return {
    flowKey,
    flowZh,
    flowEn,
    flowColor,
    flowBg,
    journeyTimes: jts,
    bestJt,
    incidents,
    roadworks,
  };
}
