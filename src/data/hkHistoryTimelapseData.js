/**
 * Animated Historical Map Evolution of Hong Kong (1841 – 2026):
 * Territorial treaties (1842 / 1860 / 1898), cumulative coastal reclamations,
 * Battle of Hong Kong (Dec 1941 Gin Drinkers Line & invasion routes),
 * major railways/tunnels, Kai Tak -> Chek Lap Kok relocation, and modern megaprojects.
 */

export const HK_HISTORY_ERAS = [
  {
    idx: 0,
    year: '1841–1859',
    shortZh: '1841 開埠',
    shortEn: '1841 Founding',
    titleZh: '香港開埠・維多利亞城與首次填海',
    titleEn: 'Free Port Founding, Victoria City & First Reclamation',
    themeColor: '#b45309',
    center: [22.279, 114.158],
    zoom: 13,
    summaryZh:
      '1841 年英軍於水坑口登陸，1842 年《南京條約》割讓香港島。中環至上環一帶建立「維多利亞城（四環九約）」，1852 年展開全港首次正式填海（上環文咸填海），並建成跑馬地馬場（1846）與文武廟（1847）。',
    summaryEn:
      'Following the 1842 Treaty of Nanking, Hong Kong Island became a free port. Victoria City rose along Central & Sheung Wan with HK’s first formal reclamation at Bonham Strand (1852).',
    reclamations: [
      {
        nameZh: '文咸填海（全港首次正式填海 · 1852）',
        nameEn: 'Bonham Strand Reclamation (1852)',
        coords: [[22.2865, 114.1475], [22.2876, 114.1525], [22.2852, 114.1530], [22.2845, 114.1480]],
      },
    ],
    lines: [],
    markers: [
      { lat: 22.2855, lng: 114.1478, zh: '水坑口（1841 登陸點）', color: '#b45309', noteZh: '1841 年 1 月香港開埠歷史起點。' },
      { lat: 22.2814, lng: 114.1541, zh: '維多利亞城／中區警署', color: '#b45309', noteZh: '開埠初期行政與司法核心。' },
      { lat: 22.2730, lng: 114.1806, zh: '跑馬地馬場（1846）', color: '#b45309', noteZh: '疏導黃泥涌沼澤建成。' },
    ],
  },
  {
    idx: 1,
    year: '1860–1897',
    shortZh: '1860 九龍',
    shortEn: '1860 Kowloon',
    titleZh: '割讓九龍半島・海旁填海與山頂纜車',
    titleEn: 'Kowloon Cession, Praya Reclamation & Peak Tram',
    themeColor: '#c2410c',
    center: [22.298, 114.165],
    zoom: 12,
    summaryZh:
      '1860 年《北京條約》將界限街以南九龍半島及昂船洲納入香港版圖（九龍寨城仍為清朝飛地）。1888 年亞洲首條山頂纜車通車，1890 年代展開大規模「中環海旁填海計劃（德輔道中至干諾道中）」，鯉魚門炮台（1887）鎮守維港東口。',
    summaryEn:
      'The 1860 Convention of Peking added Kowloon south of Boundary Street and Stonecutters Island. The Peak Tram opened (1888) alongside the Central Praya Reclamation.',
    reclamations: [
      {
        nameZh: '中環海旁填海計劃（Praya Central · 1890–1904）',
        nameEn: 'Praya Central Reclamation (1890–1904)',
        coords: [[22.2870, 114.1510], [22.2832, 114.1630], [22.2806, 114.1620], [22.2850, 114.1505]],
      },
      {
        nameZh: '油麻地及紅磡早期填海（1880s）',
        nameEn: 'Early Yau Ma Tei & Hung Hom Reclamation',
        coords: [[22.3130, 114.1665], [22.3065, 114.1680], [22.3065, 114.1710], [22.3130, 114.1695]],
      },
    ],
    lines: [
      {
        nameZh: '1860 年界限街邊界（中英舊界線）',
        color: '#dc2626',
        dash: '6 5',
        coords: [[22.3264, 114.1600], [22.3264, 114.1915]],
      },
      {
        nameZh: '山頂纜車（1888 通車）',
        color: '#b45309',
        coords: [[22.2776, 114.1592], [22.2712, 114.1499]],
      },
    ],
    markers: [
      { lat: 22.3264, lng: 114.1725, zh: '界限街（1860 邊界）', color: '#dc2626', noteZh: '1860–1898 年間分隔英屬九龍與清朝新界。' },
      { lat: 22.3322, lng: 114.1903, zh: '九龍寨城（清朝駐軍飛地）', color: '#991b1b', noteZh: '1847 年建成，清代大鵬協副將駐地。' },
      { lat: 22.2819, lng: 114.2355, zh: '鯉魚門海防炮台（1887）', color: '#b45309', noteZh: '扼守維港東面咽喉。' },
    ],
  },
  {
    idx: 2,
    year: '1898–1940',
    shortZh: '1898 新界/鐵路',
    shortEn: '1898 NT & KCR',
    titleZh: '展拓新界・九廣鐵路與啟德航空啟航',
    titleEn: 'New Territories Lease, KCR Railway & Kai Tak Airport',
    themeColor: '#0f766e',
    center: [22.375, 114.150],
    zoom: 11,
    summaryZh:
      '1898 年《展拓香港界址專條》租借深圳河以南新界及 235 個離島 99 年，確立現代香港版圖。1904 年電車通車、1910 年九廣鐵路（尖沙咀至羅湖）啟用、1911 年香港大學創校，1925 年啟德機場正式起飛並完成灣仔東大填海。',
    summaryEn:
      'The 1898 New Territories lease established HK’s modern borders. Trams (1904), the Kowloon–Canton Railway (1910), HKU (1911), and Kai Tak Airport (1925) launched a new era.',
    reclamations: [
      {
        nameZh: '灣仔海旁東填海（軒尼詩道至告士打道 · 1921–1931）',
        nameEn: 'Praya East Reclamation, Wan Chai (1921–31)',
        coords: [[22.2800, 114.1680], [22.2812, 114.1845], [22.2772, 114.1845], [22.2768, 114.1680]],
      },
      {
        nameZh: '舊啟德機場填海（1925）',
        nameEn: 'Original Kai Tak Airfield (1925)',
        coords: [[22.3335, 114.1945], [22.3335, 114.2055], [22.3260, 114.2055], [22.3260, 114.1945]],
      },
    ],
    lines: [
      {
        nameZh: '九廣鐵路（1910 通車 · 尖沙咀 ↔ 羅湖）',
        color: '#0284c7',
        coords: [
          [22.2937, 114.1695], [22.3030, 114.1816], [22.3369, 114.1761],
          [22.3820, 114.1880], [22.4475, 114.1645], [22.4920, 114.1390], [22.5282, 114.1133],
        ],
      },
    ],
    markers: [
      { lat: 22.2937, lng: 114.1695, zh: '尖沙咀九廣鐵路總站（1915）', color: '#0284c7', noteZh: '歐亞鐵路南端終點，現存法定古蹟鐘樓。' },
      { lat: 22.3295, lng: 114.2000, zh: '啟德機場啟用（1925）', color: '#0f766e', noteZh: '香港航空史起點。' },
      { lat: 22.5282, lng: 114.1133, zh: '深圳河邊界（1898 確立）', color: '#0f766e', noteZh: '新界租借確立現代北界。' },
    ],
  },
  {
    idx: 3,
    year: '1941.12',
    shortZh: '1941 保衛戰',
    shortEn: '1941 Battle of HK',
    titleZh: '香港保衛戰（18 日戰火：醉酒灣防線與港島決戰）',
    titleEn: 'Battle of Hong Kong (Dec 8–25, 1941 · War Fronts)',
    themeColor: '#dc2626',
    center: [22.315, 114.185],
    zoom: 12,
    isWarEra: true,
    summaryZh:
      '1941 年 12 月 8 日日軍突襲啟德機場並跨過深圳河南侵。英聯邦及華籍守軍於新界依託「醉酒灣防線（葵涌—城門碉堡—獅子山—飛鵝山）」頑抗；12 月 18 日晚日軍強渡鯉魚門登陸港島北角，雙方於黃泥涌峽、淺水灣及赤柱激戰至 12 月 25 日「黑色聖誕」停火，展開三年零八個月日佔時期。',
    summaryEn:
      'On Dec 8, 1941, Japanese forces crossed the Shenzhen River, breaching the Gin Drinkers Line at Shing Mun Redoubt before crossing Lei Yue Mun on Dec 18. Fierce fighting raged at Wong Nai Chung Gap and Stanley until Dec 25.',
    reclamations: [],
    lines: [
      {
        nameZh: '醉酒灣防線（Gin Drinkers Line · 守軍防線）',
        color: '#2563eb',
        weight: 4.5,
        coords: [
          [22.3575, 114.1220], [22.3755, 114.1510], [22.3530, 114.1680],
          [22.3526, 114.1869], [22.3450, 114.2220], [22.3330, 114.2540],
        ],
      },
      {
        nameZh: '日軍新界進攻路線（12.08–12.12）',
        color: '#dc2626',
        dash: '7 5',
        weight: 3.5,
        coords: [
          [22.5280, 114.1130], [22.4500, 114.1650], [22.3820, 114.1880],
          [22.3755, 114.1510], [22.3260, 114.2050],
        ],
      },
      {
        nameZh: '日軍強渡維港登陸北角／鯉魚門（12.18 夜）',
        color: '#dc2626',
        dash: '5 4',
        weight: 3.8,
        coords: [
          [22.2940, 114.2360], [22.2830, 114.2330], [22.2910, 114.2020],
          [22.2575, 114.1920], [22.2190, 114.2120],
        ],
      },
    ],
    markers: [
      { lat: 22.3755, lng: 114.1510, zh: '城門碉堡激戰（12.09–10）', color: '#dc2626', noteZh: '醉酒灣防線核心據點遭夜襲突破。' },
      { lat: 22.2910, lng: 114.2005, zh: '北角登陸戰（12.18 夜）', color: '#dc2626', noteZh: '日軍由九龍強渡維港登陸北角發電廠。' },
      { lat: 22.2575, lng: 114.1920, zh: '黃泥涌峽決戰（12.19）', color: '#dc2626', noteZh: '港島戰役最慘烈戰場，羅遜准將陣亡。' },
      { lat: 22.2188, lng: 114.2128, zh: '赤柱炮台最後抵抗（12.25）', color: '#991b1b', noteZh: '守軍於赤柱半島堅守至最後一刻。' },
    ],
  },
  {
    idx: 4,
    year: '1945–1969',
    shortZh: '1953 公屋/啟德',
    shortEn: '1953 Housing/KaiTak',
    titleZh: '戰後重光・公屋誕生、觀塘工業區與啟德跑道',
    titleEn: 'Postwar Recovery, Public Housing & Kai Tak Runway',
    themeColor: '#d97706',
    center: [22.325, 114.205],
    zoom: 12,
    summaryZh:
      '1945 年重光後人口激增。1953 年石硤尾大火催生香港公營房屋制度；1950 年代末展開觀塘及荃灣填海，打造香港首代衛星工業城；1958 年啟德機場 13/31 號伸出海面跑道落成；1968 年建成全球首個海中水庫「船灣淡水湖」。',
    summaryEn:
      'The 1953 Shek Kip Mei fire launched HK’s public housing programme. Kwun Tong & Tsuen Wan industrial reclamations, Kai Tak’s 1958 bay runway, and Plover Cove Reservoir (1968) reshaped the map.',
    reclamations: [
      {
        nameZh: '啟德機場 13/31 伸出海面跑道（1958）',
        nameEn: 'Kai Tak Promontory Runway (1958)',
        coords: [[22.3260, 114.1995], [22.3272, 114.2028], [22.3065, 114.2162], [22.3048, 114.2130]],
      },
      {
        nameZh: '觀塘衛星工業城填海（1955–1965）',
        nameEn: 'Kwun Tong Industrial Reclamation (1955–65)',
        coords: [[22.3160, 114.2125], [22.3110, 114.2255], [22.3060, 114.2225], [22.3115, 114.2100]],
      },
      {
        nameZh: '荃灣衛星城早期填海（1960s）',
        nameEn: 'Tsuen Wan New Town Reclamation (1960s)',
        coords: [[22.3735, 114.1085], [22.3700, 114.1190], [22.3655, 114.1165], [22.3685, 114.1065]],
      },
    ],
    lines: [],
    markers: [
      { lat: 22.3338, lng: 114.1635, zh: '石硤尾美荷樓（1954 首批徙置大廈）', color: '#d97706', noteZh: '1953 聖誕夜大火後興建，開啟公屋歷史。' },
      { lat: 22.3145, lng: 114.2095, zh: '啟德伸海跑道（1958）', color: '#0284c7', noteZh: '著名的「九龍城格仔山轉彎降落」時代。' },
      { lat: 22.4680, lng: 114.2520, zh: '船灣淡水湖（1968 海中築壩）', color: '#0f766e', noteZh: '全球首個在海灣築堤建成的淡水湖。' },
    ],
  },
  {
    idx: 5,
    year: '1970–1989',
    shortZh: '1979 港鐵/新市鎮',
    shortEn: '1979 MTR & NewTowns',
    titleZh: '紅隧、地下鐵路通車與九大新市鎮填海',
    titleEn: 'Cross-Harbour Tunnel, MTR Launch & New Towns',
    themeColor: '#2563eb',
    center: [22.345, 114.165],
    zoom: 11,
    summaryZh:
      '1972 年紅磡海底隧道通車打破港九隔絕；1979 年地下鐵路（觀塘綫）通車並迅速擴展至荃灣綫與港島綫；沙田城門河兩岸、屯門、大埔與葵涌貨櫃碼頭大規模填海，將數百萬人口疏導至新界新市鎮。',
    summaryEn:
      'The Cross-Harbour Tunnel (1972) and MTR (1979) revolutionized urban mobility, while huge reclamations created Sha Tin, Tuen Mun, Tai Po New Towns and Kwai Chung Container Terminals.',
    reclamations: [
      {
        nameZh: '沙田新市鎮（城門河谷大填海 · 1973–1985）',
        nameEn: 'Sha Tin New Town Reclamation (1973–85)',
        coords: [[22.3750, 114.1830], [22.3920, 114.1995], [22.3840, 114.2070], [22.3700, 114.1900]],
      },
      {
        nameZh: '葵涌貨櫃碼頭填海（1972–1988）',
        nameEn: 'Kwai Chung Container Terminals',
        coords: [[22.3530, 114.1155], [22.3500, 114.1270], [22.3320, 114.1325], [22.3340, 114.1185]],
      },
      {
        nameZh: '屯門新市鎮填海（青山灣 · 1973–1985）',
        nameEn: 'Tuen Mun New Town Reclamation',
        coords: [[22.3980, 113.9670], [22.3970, 113.9800], [22.3810, 113.9780], [22.3820, 113.9660]],
      },
    ],
    lines: [
      {
        nameZh: '紅磡海底隧道（1972 通車）',
        color: '#dc2626',
        weight: 4,
        coords: [[22.3017, 114.1806], [22.2825, 114.1820]],
      },
      {
        nameZh: '地下鐵路早期路網（1979–1985）',
        color: '#2563eb',
        weight: 3.5,
        coords: [
          [22.3735, 114.1178], [22.3378, 114.1376], [22.3193, 114.1694],
          [22.2976, 114.1722], [22.2819, 114.1583], [22.2790, 114.1655],
          [22.2800, 114.1850], [22.2879, 114.2097], [22.2648, 114.2372],
        ],
      },
    ],
    markers: [
      { lat: 22.3017, lng: 114.1806, zh: '紅磡海底隧道（1972）', color: '#dc2626', noteZh: '香港首條過海行車隧道。' },
      { lat: 22.3822, lng: 114.1885, zh: '沙田新市鎮（1973 起）', color: '#2563eb', noteZh: '填平沙田海建成旗艦新市鎮。' },
      { lat: 22.3620, lng: 114.3650, zh: '萬宜水庫（1978 建成）', color: '#0f766e', noteZh: '阻隔官門海峽興建，全港最大水庫。' },
    ],
  },
  {
    idx: 6,
    year: '1990–1999',
    shortZh: '1997 回歸/新機場',
    shortEn: '1997 Handover/HKIA',
    titleZh: '玫瑰園十大基建・赤鱲角新機場、西九填海與九七回歸',
    titleEn: 'Airport Core Programme, West Kowloon & 1997 Handover',
    themeColor: '#7c3aed',
    center: [22.315, 114.080],
    zoom: 11,
    summaryZh:
      '九十年代香港展開史上最宏大的「機場核心計劃（玫瑰園計劃）」：削平赤鱲角與欖洲填海建成 1,248 公頃新國際機場（1998 啟用，啟德機場同年退役），並完成 334 公頃西九龍填海、青馬大橋、西隧與機場快綫。1997 年 7 月 1 日香港回歸祖國成立特區。',
    summaryEn:
      'The mega Airport Core Programme created the 1,248-ha Chek Lap Kok Airport (1998, replacing Kai Tak), 334-ha West Kowloon Reclamation, Tsing Ma Bridge, and Airport Express alongside the 1997 Handover.',
    reclamations: [
      {
        nameZh: '赤鱲角香港國際機場人工島（1,248 公頃 · 1998）',
        nameEn: 'Chek Lap Kok HKIA Island (1,248 ha · 1998)',
        coords: [[22.3195, 113.8905], [22.3235, 113.9440], [22.2950, 113.9410], [22.2930, 113.8930]],
      },
      {
        nameZh: '西九龍填海計劃（334 公頃 · 1991–1997）',
        nameEn: 'West Kowloon Reclamation (334 ha · 1991–97)',
        coords: [[22.3320, 114.1470], [22.3230, 114.1610], [22.2995, 114.1645], [22.3015, 114.1510]],
      },
      {
        nameZh: '將軍澳新市鎮填海（1990s）',
        nameEn: 'Tseung Kwan O New Town Reclamation',
        coords: [[22.3240, 114.2500], [22.3220, 114.2700], [22.2980, 114.2720], [22.3010, 114.2520]],
      },
    ],
    lines: [
      {
        nameZh: '青嶼幹線及機場快綫走廊（1997–1998）',
        color: '#0f766e',
        weight: 4,
        coords: [
          [22.2848, 114.1581], [22.3048, 114.1615], [22.3585, 114.1072],
          [22.3517, 114.0762], [22.3452, 114.0545], [22.3160, 113.9365],
        ],
      },
    ],
    markers: [
      { lat: 22.2840, lng: 114.1738, zh: '灣仔會展（1997.7.1 回歸）', color: '#dc2626', noteZh: '香港特別行政區成立交接儀式。' },
      { lat: 22.3145, lng: 113.9365, zh: '赤鱲角新機場啟用（1998.7.6）', color: '#7c3aed', noteZh: '取代啟德機場成為國際航空樞紐。' },
      { lat: 22.3517, lng: 114.0762, zh: '青馬大橋（1997 通車）', color: '#0f766e', noteZh: '全球最長行車鐵路兩用懸索橋之一。' },
    ],
  },
  {
    idx: 7,
    year: '2000–2017',
    shortZh: '2005 迪士尼/西鐵',
    shortEn: '2005 Disney/Rail',
    titleZh: '竹篙灣迪士尼・中環灣仔填海與鐵路大擴張',
    titleEn: 'HK Disneyland, Central-Wan Chai Reclamation & Rail Boom',
    themeColor: '#0284c7',
    center: [22.320, 114.145],
    zoom: 11,
    summaryZh:
      '2005 年竹篙灣填海建成香港迪士尼樂園；中環至灣仔北新海濱與繞道填海重塑維港岸線；西鐵綫（2003）、馬鞍山綫（2004）、深圳灣大橋（2007）、啟德郵輪碼頭（2013）及南港島綫（2016）全面貫通全港 18 區。',
    summaryEn:
      'Penny’s Bay reclamation created HK Disneyland (2005); West Rail, Shenzhen Bay Bridge (2007), Kai Tak Cruise Terminal (2013), and South Island Line (2016) linked all 18 districts by rail.',
    reclamations: [
      {
        nameZh: '竹篙灣迪士尼填海（280 公頃 · 2005）',
        nameEn: 'Penny’s Bay Disneyland Reclamation (2005)',
        coords: [[22.3210, 114.0340], [22.3210, 114.0490], [22.3060, 114.0490], [22.3060, 114.0340]],
      },
      {
        nameZh: '中環及灣仔新海濱填海（2003–2017）',
        nameEn: 'Central & Wan Chai Waterfront Reclamation',
        coords: [[22.2865, 114.1580], [22.2855, 114.1850], [22.2818, 114.1850], [22.2825, 114.1580]],
      },
    ],
    lines: [
      {
        nameZh: '深港西部通道／深圳灣大橋（2007）',
        color: '#0d9488',
        weight: 3.5,
        coords: [[22.4350, 113.9900], [22.4680, 113.9800], [22.5038, 113.9448]],
      },
    ],
    markers: [
      { lat: 22.3130, lng: 114.0413, zh: '香港迪士尼樂園（2005）', color: '#0284c7', noteZh: '竹篙灣填海 280 公頃建成。' },
      { lat: 22.3068, lng: 114.2129, zh: '啟德郵輪碼頭（2013）', color: '#0284c7', noteZh: '舊啟德跑道末端蛻變為郵輪樞紐。' },
      { lat: 22.2485, lng: 114.1682, zh: '南港島綫通車（2016）', color: '#84cc16', noteZh: '港鐵正式覆蓋全港 18 區。' },
    ],
  },
  {
    idx: 8,
    year: '2018–2026',
    shortZh: '2026 現代香港',
    shortEn: '2026 Modern HK',
    titleZh: '大灣區超級基建・機場三跑、啟德體育園與北部都會區',
    titleEn: 'HZMB, High Speed Rail, 3-Runway HKIA & Northern Metropolis',
    themeColor: '#4f46e5',
    center: [22.345, 114.100],
    zoom: 11,
    summaryZh:
      '港珠澳大橋與高鐵西九龍站（2018）貫通粵港澳大灣區；屯馬綫全線（2021）、東鐵綫過海段（2022）及將軍澳跨灣大橋（2022）相繼通車；機場三跑道系統填海 650 公頃（2024 全面啟用）、東涌東填海、西九文化區與啟德體育園（2025）勾勒當代香港新貌。',
    summaryEn:
      'HZMB & High Speed Rail (2018), Tuen Ma & East Rail harbour crossing (2021–22), 650-ha 3-Runway Airport expansion (2024), Tung Chung East, Kai Tak Sports Park (2025), and the Northern Metropolis define modern HK.',
    reclamations: [
      {
        nameZh: '機場三跑道系統填海（650 公頃 · 2024 啟用）',
        nameEn: 'HKIA Three-Runway Reclamation (650 ha · 2024)',
        coords: [[22.3325, 113.8890], [22.3370, 113.9380], [22.3205, 113.9400], [22.3185, 113.8895]],
      },
      {
        nameZh: '港珠澳大橋香港口岸人工島（150 公頃 · 2018）',
        nameEn: 'HZMB HK Port Artificial Island (2018)',
        coords: [[22.3250, 113.9460], [22.3250, 113.9590], [22.3090, 113.9590], [22.3090, 113.9460]],
      },
      {
        nameZh: '東涌東新市鎮擴展填海（130 公頃）',
        nameEn: 'Tung Chung East Extension Reclamation (130 ha)',
        coords: [[22.3025, 113.9480], [22.3020, 113.9635], [22.2920, 113.9610], [22.2930, 113.9465]],
      },
    ],
    lines: [
      {
        nameZh: '港珠澳大橋香港連接路（2018）',
        color: '#0284c7',
        weight: 4,
        coords: [[22.3164, 113.9507], [22.2900, 113.8850], [22.2750, 113.8400]],
      },
      {
        nameZh: '廣深港高鐵香港段（2018）',
        color: '#ea580c',
        weight: 3.5,
        coords: [[22.3036, 114.1648], [22.3900, 114.1000], [22.5150, 114.0700]],
      },
      {
        nameZh: '東鐵綫過海段（紅磡 ↔ 金鐘 · 2022）',
        color: '#0ea5e9',
        weight: 4,
        coords: [[22.3029, 114.1816], [22.2815, 114.1755], [22.2790, 114.1655]],
      },
    ],
    markers: [
      { lat: 22.3036, lng: 114.1648, zh: '高鐵西九龍站・西九文化區', color: '#4f46e5', noteZh: 'M+ 博物館、香港故宮與高鐵樞紐。' },
      { lat: 22.3235, lng: 114.1972, zh: '啟德體育園（2025 啟用）', color: '#4f46e5', noteZh: '昔日啟德機場變身 5 萬座世界級主場館。' },
      { lat: 22.3310, lng: 113.9150, zh: '機場三跑道系統（2024）', color: '#0284c7', noteZh: '填海 650 公頃大幅提升國際運力。' },
      { lat: 22.5050, lng: 114.0850, zh: '北部都會區發展走廊', color: '#059669', noteZh: '古洞北、新田科技城與洪水橋未來引擎。' },
    ],
  },
];
