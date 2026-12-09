export const APP_VERSION = 'v4.3.2';
export const APP_RELEASE_DATE = '2026-12-08';

export const CHANGELOG_RELEASES = [
  {
    version: 'v4.3.2',
    date: '2026-12-08',
    latest: true,
    titleZh: '以地政總署最新海岸線自動運算補齊全港 45 處未分類填海區（嚴絲合縫對齊現代岸線）',
    titleEn: 'Exact 2025 LandsD Coastline Subtraction Auto-Fill for All 45 Modern Reclamations (936 Total Polygons)',
    highlightsZh: '直接以地政總署最新官方水體／海岸線多邊形扣減 CEDD 2000 年 891 個地質岩層，自動計算並嚴絲合縫填滿全港 45 處空白填海土地（機場三跑 644 公頃、竹篙灣迪士尼 260 公頃、港珠澳口岸島 189 公頃、東涌東 141 公頃、青衣九號碼頭 121 公頃、將軍澳 137 區 102 公頃、落馬洲河套區 89 公頃、白石角科學園 66 公頃、日出康城 52 公頃、中環灣仔及南丫發電廠等），總計 936 個精準多邊形！',
    highlightsEn: 'Computed exact geometric difference (2025 LandsD modern HK land coastline minus CEDD 2000 891 geological polygons) to seamlessly fill all 45 post-2000 reclamations with exact shoreline edges and calculated hectare areas (936 total polygons).',
    items: [
      {
        type: 'feature',
        zh: '全港 45 處未分類空白陸地按官方最新海岸線自動生成「現代填海造地」多邊形並標註實測面積（公頃），零遺漏、零縫隙。',
        en: 'All 45 unclassified modern coastal reclamations automatically generated to exact 2025 LandsD shoreline geometry with computed hectare areas.',
      },
    ],
  },
  {
    version: 'v4.3.1',
    date: '2026-12-08',
    latest: false,
    titleZh: '補全 2000 年後大型填海地質分區（竹篙灣迪士尼、三跑、港珠澳口岸島、東涌東、中環灣仔及屯赤人工島）',
    titleEn: 'Supplemented Post-2000 Modern Reclamations on HK Geological Map (Penny’s Bay, 3-Runway, HZMB, Tung Chung East)',
    highlightsZh: '由於 CEDD 1:100,000 官方地質圖於 2000 年測繪，現補齊全部 6 處 2000 年後大型填海土地（`R_POST2000` 現代人工填土），涵蓋竹篙灣香港迪士尼樂園、機場三跑道系統、港珠澳大橋人工島、東涌東、中環灣仔繞道海濱及屯赤連接路北面人工島，並柔化岩層邊界線條。',
    highlightsEn: 'Filled the 6 major post-2000 Hong Kong reclamations missing from CEDD’s year-2000 1:100,000 geological survey (Penny’s Bay Disneyland, HKIA 3-Runway, HZMB Island, Tung Chung East, Central–Wan Chai Phase III, and TM-CLKL) under R_POST2000.',
    items: [
      {
        type: 'fix',
        zh: '補齊竹篙灣迪士尼、機場三跑、港珠澳口岸島、東涌東等 6 大 2000 年後填海地質分區（共 897 個多邊形），不再出現空白未分類陸地。',
        en: 'Added 6 post-2000 reclamation polygons (897 total geological polygons) eliminating unclassified land gaps.',
      },
    ],
  },
  {
    version: 'v4.3.0',
    date: '2026-12-08',
    latest: false,
    titleZh: '全新「官方 1:100,000 香港地質地圖（CEDD）」＋「1841–2026 香港歷史今昔動畫地圖（含 1941 戰爭防線）」',
    titleEn: 'Official CEDD 1:100,000 HK Geological Map + Animated 1841–2026 Historical Evolution Map (incl. 1941 Battle of HK)',
    highlightsZh: '兩大重量級地理歷史圖層：(1) 直接載入土木工程拓展署（CEDD）官方 1:100,000 香港地質圖（891 個基岩及填海多邊形、51 種官方岩層編碼中英詳細岩性簡介、389 條斷層線、5 大古礦場），支援按 7 大岩類篩選及點擊任何岩層查閱年代與成因；(2) 全新「1841–2026 香港歷史今昔動畫地圖」，支援自動播放與時間軸拖曳，動態展示開埠填海擴張、1860 界限街、1898 新界、1941 香港保衛戰醉酒灣防線與日軍進攻路線、啟德至赤鱲角機場變遷、三跑與北部都會區！',
    highlightsEn: 'Two major geospatial-history upgrades: (1) Official HK CEDD 1:100,000 Geological Map (891 bedrock/reclamation polygons across 51 rock units + 389 fault lines + 5 historic mines) with interactive rock-type filtering and click-anywhere geological popups; (2) Interactive 1841–2026 Animated Historical Map Timelapse showing cumulative coastal reclamations, treaty borders, 1941 Battle of Hong Kong defense/invasion fronts, railways, and modern megaprojects.',
    items: [
      {
        type: 'feature',
        zh: '官方 CEDD 1:100,000 香港地質地圖（891 岩層＋389 斷層＋5 古礦場）：涵蓋早白堊世六角火山岩柱、九龍花崗岩、4億年泥盆紀黃竹角咀、元朗石炭紀大理岩、赤洲白堊紀紅層、5,500萬年東平洲頁岩及現代填海地層，附設 7 大岩類快速篩選列。',
        en: 'Official CEDD 1:100,000 Geological Map with 891 polygons, 51 decoded rock formations, 389 fault lines, 5 historic mines, and interactive 7-category rock filter.',
      },
      {
        type: 'feature',
        zh: '1841–2026 香港歷史今昔動畫地圖（9 大時代）：內置播放／暫停與時間軸滑桿，動態呈現百多年維港及新市鎮累積填海演變、1941 年 12 月香港保衛戰（醉酒灣防線、城門碉堡、鯉魚門登陸、黃泥涌峽、赤柱）與歷代基建跨越。',
        en: '9-era 1841–2026 Animated Historical Map Player with Play/Pause, era scrubber, cumulative reclamation growth, 1941 Battle of Hong Kong war fronts, and infrastructure evolution.',
      },
    ],
  },
  {
    version: 'v4.2.2',
    date: '2026-12-08',
    latest: false,
    titleZh: '新增「轉乘看板（21 大樞紐實時發車表）」＋ 修復手機彈窗「詳情 ›」無法點擊問題',
    titleEn: 'New 21-Hub HK Live Multi-Modal Transfer Board + Mobile Popup Details Tap Fix',
    highlightsZh: '兩大核心升級：(1) 全新「轉乘看板」整合全港 21 大轉乘樞紐（金鐘4線、中環/香港站、尖沙咀/尖東、西九/九龍/柯士甸、紅磡、美孚、南昌、元朗/天水圍/兆康/屯門屯馬＋輕鐵聯運等），以極簡色條、月台、方向、預計時間與即時倒數一目了然展示所有轉乘列車；(2) 徹底修復 iOS/Android 手機點擊地圖彈窗「詳情 ›」無反應及實時車輛標示無法展開詳情的問題！',
    highlightsEn: 'Two major upgrades: (1) New 21-Hub HK Live Transfer Departure Board unifying MTR + walking-interchange partner stations + Light Rail live departures chronologically with line colors, platform pills, walk times, and live countdowns; (2) Fixed mobile iOS/Android touch propagation on popup "Details ›" button and enabled Details expansion for live vehicle markers.',
    items: [
      {
        type: 'feature',
        zh: '全港 21 大轉乘樞紐實時看板：串聯港鐵官方 Next Train API 與輕鐵實時到站 API（支援元朗／天水圍／兆康／屯門輕鐵聯運及中環↔香港／尖沙咀↔尖東步行轉乘時間），每 30 秒自動刷新。',
        en: '21-hub real-time transfer departure board uniting official MTR + Light Rail APIs with platform badges, walking times, and 30s auto-refresh.',
      },
      {
        type: 'fix',
        zh: '修復手機按不到地圖彈窗「詳情 ›」按鈕：於彈窗底部停用 Leaflet 事件攔截、綁定觸控 `touchend` + `click` 防重覆觸發，並補齊實時車輛標示的詳情資料。',
        en: 'Fixed mobile tap handling on Leaflet popup Details button (disableClickPropagation + touchend/click) and wired live vehicle markers to PoiDetailDrawer.',
      },
    ],
  },
  {
    version: 'v4.2.1',
    date: '2026-12-07',
    latest: false,
    titleZh: '新增全港地質、歷史年表、18大古蹟文物與十八區簡介全覽',
    titleEn: 'Hong Kong Overview, Geology (12 Zones), Heritage Monuments (18) & History Timeline (10 Eras)',
    highlightsZh: '全新「香港全覽（地質・古蹟・歷史・簡介）」專區及地圖圖層：(1) 涵蓋香港 4 億年地質演變（萬宜東壩六角岩柱、東平洲、赤洲紅層、黃竹角咀鬼手岩、馬屎洲、維港花崗岩盆地等 12 大地質區）；(2) 精選 18 大法定古蹟及歷史建築（大館、文武廟、藍屋、李鄭屋漢墓、九龍寨城、屏山文物徑、三棟屋、東涌炮台、大澳水鄉等）並可一鍵展開全港 174 項法定古蹟與 306 個景點；(3) 6,000 年歷史年表＋全部 18 區及三大區域專屬地質與歷史簡介！',
    highlightsEn: 'Added comprehensive Hong Kong Atlas (Overview, Geology, Heritage & History) drawer, 40-site vector pin map layer (12 geological formations + 18 flagship heritage monuments + 10 historical milestones), and tailored geology & history cards inside every Region/District inspector.',
    items: [
      {
        type: 'feature',
        zh: '全港地質專區（12 大地質區）：從 4 億年前泥盆紀黃竹角咀至 5,500 萬年前東平洲及 1.4 億年前世界地質公園六角火山岩柱，點擊直飛地圖現場。',
        en: '12 major HK geological formations spanning 400 Ma Devonian strata to 140 Ma UNESCO Geopark hexagonal volcanic columns.',
      },
      {
        type: 'feature',
        zh: '精選 18 大古蹟文物地標與 6,000 年歷史年表：涵蓋法定古蹟、圍村文物徑、歷史炮台與博物館，並可一鍵疊加 174 項法定古蹟與 306 個景點。',
        en: '18 flagship monuments & heritage landmarks plus a 10-era 6,000-year historical timeline with 1-tap toggle for all 174 statutory monuments & 306 attractions.',
      },
      {
        type: 'feature',
        zh: '全港三大區域及 18 區專屬地質與歷史簡介：點擊任何分區即於詳情欄顯示該區簡介、地質成因與歷史沿革。',
        en: 'Tailored Overview, Geology, and History cards integrated into InspectorDrawer for all 3 regions and 18 districts.',
      },
    ],
  },
  {
    version: 'v4.2.0',
    date: '2026-12-07',
    latest: false,
    titleZh: '手機極簡清爽介面大革新 ＋ 香港即時新聞及發生位置地圖 ＋ 現代幾何向量標示圖示',
    titleEn: 'Clean-Start Mobile UX Redesign + Live HK News with Geocoded Map Pins + Modern Vector SVG Icons',
    highlightsZh: '全面解決手機版面花碌碌問題：(1) 啟動時預設純淨清晰香港地圖（零預設雜亂圖層及色塊，側欄支援「一鍵清空圖層」）；(2) 手機頂部資訊列精簡至 5 項核心實時狀態、浮動按鈕減至 3 鍵、底部導覽欄升級為「地圖／圖層／新聞／路線／分析」；(3) 新增香港即時新聞（RTHK 港台＋政府新聞網）並自動識別新聞發生地點釘選地圖；(4) 全面汰換傳統 Emoji 標示，升級現代高對比幾何向量 SVG 地圖圖示！',
    highlightsEn: 'Major mobile & visual UX upgrade: (1) clean-start blank HK map (no default clutter overlays or choropleth fill + 1-tap Clear Layers); (2) streamlined 5-chip mobile KPI bar, 3-button map HUD, and thumb-friendly Map/Layers/News/Routes/Stats bottom nav; (3) real-time HK News (RTHK + HKGov RSS) with automatic HK location geocoding & map pins; (4) replaced traditional emoji pins with sleek modern geometric vector SVG map icons.',
    items: [
      {
        type: 'feature',
        zh: '乾淨啟動預設：首次進入不再預設開啟港鐵／輕鐵／天氣／盛事／公路及分區填色，按需要一鍵開關或「清空圖層」。',
        en: 'Clean-start map defaults with zero clutter overlays on initial load and 1-tap Clear Layers.',
      },
      {
        type: 'feature',
        zh: '手機版面整合去重：手機頂部 KPI 精簡為核心 5 項、地圖浮動按鈕精簡為「定位／車程／全港」，底部新增「圖層」與「即時新聞」直達分頁。',
        en: 'Streamlined mobile HUD removing duplicate buttons/chips and upgrading bottom nav with Layers & Live News tabs.',
      },
      {
        type: 'feature',
        zh: '新增香港即時新聞及發生位置：實時抓取 RTHK 港台及政府新聞網，自動提取香港地標／醫院／口岸／18區座標，點擊新聞直飛發生地點。',
        en: 'Real-time HK News (RTHK + Gov News) with automatic HK location extraction and interactive map pins.',
      },
      {
        type: 'feature',
        zh: '現代幾何向量 SVG 地圖圖示：交通意外、工程、停水、停電、即時新聞、隧道及大橋全面改用現代簡約向量 SVG 圖示（取代傳統 Emoji）。',
        en: 'Modern minimalist geometric vector SVG map pin icons replacing traditional OS emoji markers.',
      },
    ],
  },
  {
    version: 'v4.1.24',
    date: '2026-12-07',
    latest: false,
    titleZh: '類 Google Maps 實時變色公路幹線路段（移除圓圈範圍）＋清晰區分「🚨 意外」與「🔴 擠塞」',
    titleEn: 'Google Maps Style Live Colored Road Segments (No Circle Halos) + Distinct 🚨 Accident vs 🔴 Congestion',
    highlightsZh: '全面升級地圖路況顯示：(1) 清楚區分「🚨 交通意外」（深紅 `#dc2626`）、「🔴 車多擠塞」（深橙 `#ea580c`）、「🟡 車多緩慢／🚧 道路工程」（琥珀 `#f59e0b`）與「🟢 暢順」（翠綠 `#16a34a`）；(2) 移除圓圈光環，直接載入地政總署 1,056 條官方路面折線（`hk-highway-segments.json`），以類 Google Maps 實際路段變色顯示受影響公路範圍！',
    highlightsEn: 'Upgraded live traffic map visualization: (1) separated 🚨 Accident (#dc2626), 🔴 Congested (#ea580c), 🟡 Slow / 🚧 Roadworks (#f59e0b), and 🟢 Smooth (#16a34a); (2) replaced circular halos with actual colored HK LandsD road segment polylines (1,056 survey-grade lines across 39 highway sub-segments) just like Google Maps Traffic.',
    items: [
      {
        type: 'feature',
        zh: '分開統計及標示「🚨 交通意外」與「🔴 車多擠塞」，面板頂部及地圖標籤一眼分辨事故與純車多擠塞。',
        en: 'Separate counters, colors, and map badges for 🚨 Accidents vs 🔴 Congestion.',
      },
      {
        type: 'feature',
        zh: '類 Google Maps 實際受影響路段變色：移除圓圈範圍，39 條公路細分段按地政總署官方道路中心線直接著色顯示暢順／慢車／擠塞／意外路段，點擊路面任何位置均可查閱詳情。',
        en: 'Google Maps style colored LandsD road polylines across all 39 highway sub-segments with click-anywhere popups (no circular range rings).',
      },
      {
        type: 'fix',
        zh: '修正青衣一帶 6 個過海大橋與隧道標示偏移（長青隧道、南灣隧道、青馬大橋、汀九橋、昂船洲大橋、青荃橋），全數精準對齊地政總署官方道路中心線。',
        en: 'Aligned 6 Tsing Yi crossings (Cheung Ching Tunnel, Nam Wan Tunnel, Tsing Ma, Ting Kau, Stonecutters, Tsing Tsuen Bridges) to exact HK LandsD Road Centrelines.',
      },
    ],
  },
  {
    version: 'v4.1.23',
    date: '2026-12-07',
    latest: false,
    titleZh: '全部 39 條細分公路幹線段全面對齊地政總署 (LandsD) 官方道路中心線座標',
    titleEn: 'Snapped All 39 Highway Sub-Segments to Exact HK LandsD Official Road Centrelines',
    highlightsZh: '直接從香港地政總署 CSDI 官方道路中心線資料庫，將全部 39 條細分公路幹線段（屯門公路、吐露港、粉嶺／元朗／新田公路、青山／大埔公路、龍翔道、東廊、西九龍、北大嶼山公路等）精準對齊至真實路面中心線（修正多處 200m–890m 偏移）。',
    highlightsEn: 'Snapped all 39 finely-divided HK highway sub-segments to exact survey-grade HK LandsD official Road Centreline vertices, eliminating 200m–890m off-road marker offsets.',
    items: [
      {
        type: 'fix',
        zh: '全港 39/39 條公路幹線細分段對齊地政總署官方道路中心線，確保所有標記及意外警示光環 100% 落在真實公路路面上。',
        en: 'Snapped 39/39 highway sub-segments to exact LandsD road centreline coordinates.',
      },
    ],
  },
  {
    version: 'v4.1.22',
    date: '2026-12-07',
    latest: false,
    titleZh: '隧道及公路幹線新增「多選勾選幹線」＋地圖即時意外／擠塞浮動警示牌',
    titleEn: 'Multi-Select Trunk Route Checkboxes + Live Map Incident & Congestion Badges on Highway Segments',
    highlightsZh: '於「全港隧道、大橋及公路幹線」面板新增 12 個可多選勾選的幹線及主要公路標籤（1–10 號幹線、青山／大埔／西貢公路）；同時在地圖上自動為任何出現意外、擠塞或道路工程的路段加上紅／橙警示光環與可點按浮動標籤，暢順路段保持簡潔綠點不遮擋底圖。',
    highlightsEn: 'Added 12 multi-select trunk route & highway filter checkboxes (Routes 1–10, Castle Peak / Tai Po / Sai Kung Roads) and automatic live map halo rings + clickable status badges whenever any tunnel, bridge, or highway sub-segment has an accident, congestion, or roadworks.',
    items: [
      {
        type: 'feature',
        zh: '支援多選勾選 1–10 號幹線及青山／大埔／西貢公路，即時篩選對應隧道、大橋及細分公路幹線段。',
        en: 'Multi-select checkboxes for Routes 1–10 and major NT corridors inside the live traffic flow drawer.',
      },
      {
        type: 'feature',
        zh: '地圖即時路段異常高亮：任何隧道、大橋或公路細分段有意外、擠塞或工程時，地圖即時顯示紅／橙虛線光環及浮動警示牌（點擊即開該段詳情）。',
        en: 'Automatic red/amber halo rings and floating status badges on the map for any segment with live incidents, congestion, or roadworks.',
      },
    ],
  },
  {
    version: 'v4.1.21',
    date: '2026-12-07',
    latest: false,
    titleZh: '「實時車流 · 收費 · 易通行」新增全港 39 條細分公路幹線段（屯門公路／吐露港／粉嶺／元朗／新田／青山／大埔公路／龍翔道／東廊等）',
    titleEn: 'Added 39 Finely-Divided HK Highway & Trunk-Road Sub-Segments to Live Traffic Flow & Tolls Dashboard',
    highlightsZh: '於「全港隧道、大橋及公路幹線實時狀況」新增「🛣️ 公路幹線分段」分類，涵蓋全港 39 條細分公路段（總計 66 個交通節點）：屯門公路 3 段、吐露港 3 段、粉嶺／元朗／新田公路各 2 段、青山公路 4 段、大埔公路 3 段、龍翔道／呈祥道 3 段、觀塘繞道／觀塘道 3 段、東區走廊 3 段、干諾道／告士打道 2 段、西九龍／葵涌道／荃灣路 3 段、北大嶼山公路 2 段及大老山／將軍澳／西貢／薄扶林道 4 段，並採精準 1.0km 範圍配對即時意外與工程。',
    highlightsEn: 'Added 39 finely-divided HK highway & trunk-road sub-segments (66 total crossings/segments) under a new "Highway Segs" category with tight 1.0 km incident/roadwork matching and distinct Canvas map markers.',
    items: [
      {
        type: 'feature',
        zh: '新增 39 條細分一般公路幹線段（連同原有 27 條隧道及大橋共 66 段），即時顯示車流暢順／擠塞狀態、時速限制、行車線數、周邊意外及道路工程。',
        en: 'Added 39 finely-divided highway sub-segments across HK Island, Kowloon, and NT with live flow, speed limits, lanes, and nearby incidents/roadworks.',
      },
      {
        type: 'fix',
        zh: '收緊公路細分段意外配對半徑至 1.0km（工程 0.9km），確保如青山公路深井段意外只觸發該細分段亮燈，不誤報其他路段。',
        en: 'Tightened incident/roadwork matching radius to 1.0 km / 0.9 km for highway sub-segments to prevent cross-segment false alarms.',
      },
    ],
  },
  {
    version: 'v4.1.20',
    date: '2026-12-07',
    latest: false,
    titleZh: '匯東街改用香港地政總署 (LandsD) 官方道路中心線座標（精準貼合怡東路彎位及匯東街路面）',
    titleEn: 'Exact HK LandsD Official Road Centreline for Wui Tung Street & Yi Tung Road Junction',
    highlightsZh: '直接採用地政總署 CSDI 官方道路中心線（怡東路 STREETCODE 13864＋匯東街 STREETCODE 14550）共 17 個測繪點，令所有途經東涌東匯東街的巴士路線雙向完全貼合真實路面及路口彎位。',
    highlightsEn: 'Replaced the estimated Wui Tung Street bridge with the exact 17-vertex HK LandsD official Road Centreline (Yi Tung Road + Wui Tung Street) so all Tung Chung East bus routes hug the true road alignment.',
    items: [
      {
        type: 'fix',
        zh: '匯東街及怡東路路口改用香港地政總署 (LandsD) 官方測繪道路中心線，消除橫切草地／偏離路面現象。',
        en: 'Applied exact HK LandsD Road Centreline coordinates for Yi Tung Road and Wui Tung Street.',
      },
    ],
  },
  {
    version: 'v4.1.19',
    date: '2026-12-06',
    latest: false,
    titleZh: '東涌東「匯東街」巴士走線修正（E11A/B、E21A/D/X、E32A、E36A、N31、37A 等直駁海濱新路，消除 2km 舊圖繞道）',
    titleEn: 'Tung Chung East Wui Tung Street Bus Route Fix (Direct Seawall Alignment for E11A/B, E21A/D/X, E32A, E36A, N31, 37A)',
    highlightsZh: '核實運輸署 2026 年東涌東改道後，發現政府 CSDI 及 OSRM 舊路網仍未接通「匯東街」海濱新路段，導致 E36A、E32A、E11A/B、E21A/D/X、N31、37A 等路線在裕雅苑與裕興苑／翔東邨之間被迫折返迎禧路繞行 2 公里。現已於路線幾何引擎自動偵測並修補雙向匯東街直通路段。',
    highlightsEn: 'Verified 2026 Tung Chung East bus diversions along Wui Tung Street: detected that HK CSDI and OSRM road graphs still lack the newly opened Wui Tung Street seawall link between Yu Nga Court and Yu Hing Court, causing a 2 km southern detour via Ying Hei Rd. Added automatic bidirectional Wui Tung Street geometry patching in `roadRouteGeometry.js`.',
    items: [
      {
        type: 'fix',
        zh: '自動修補東涌東匯東街雙向走線（裕雅苑怡東路北端 ↔ 匯東街裕豐苑／裕興苑），消除 CSDI／OSRM 舊圖造成的 2 公里折返迎禧路假繞道。',
        en: 'Automatically patches stale CSDI/OSRM 2 km southern detours between Yu Nga Court and Wui Tung Street with the real seawall carriageway in both directions.',
      },
    ],
  },
  {
    version: 'v4.1.18',
    date: '2026-12-06',
    latest: false,
    titleZh: '全面校準特別交通消息／停水公告定位（青山公路各段＋大埔公路＋屋苑轉車站＋ALS 街道精準定位）＋港鐵氣泡卡即時列車時刻表',
    titleEn: 'Alert & Water-Notice Geocoder Accuracy Audit (Castle Peak / Tai Po Rd Sections, Estates, Toll Plazas & ALS Street Lookup) + MTR Popup Live Timetable',
    highlightsZh: '全面檢修所有實時消息定位：修正「青山公路－深井段近碧堤半島」等長公路路段誤落山頭的問題，補齊青山公路 17 段、大埔公路 7 段、主要轉車站及大型屋苑精準座標，拆分全港細分區域錨點，並升級水務署停水公告改用政府 ALS 街道精準定位（移除 ±800m 大幅偏移）；同時於港鐵站地圖氣泡卡直接顯示基本服務時間、班距及實時下一班列車到站時間。',
    highlightsEn: 'Audited and upgraded all alert geocoders: fixed Castle Peak Rd mountain misplacement, added exact anchors for all 17 Castle Peak Rd & 7 Tai Po Rd sections, major estates & bus interchanges, split fine-grained HK sub-area anchors, and upgraded WSD water suspensions to HK Gov ALS street-level geocoding; also added basic service hours + live next-train arrivals directly inside MTR station map popups.',
    items: [
      {
        type: 'fix',
        zh: '特別交通消息定位全面校準：支援「青山公路－深井段近碧堤半島」等帶破折號路段與「半島／園／城／灣／村／轉車站」地標解析，移除青山公路誤落山坡的舊座標並補齊 50+ 精準路段／屋苑／轉車站座標。',
        en: 'Upgraded TD Special Traffic News parser for dashed road sections and estate/interchange landmarks, fixing off-road Castle Peak Rd placement and adding 50+ exact road-section/estate anchors.',
      },
      {
        type: 'fix',
        zh: '水務署停水及停電公告改用政府地址搜尋服務 (ALS) 街道精準定位，並將後備錨點細分至深井、汀九、青龍頭、青衣、馬鞍山、天水圍、西貢、柴灣等獨立社區（消除 ±800m 亂飄）。',
        en: 'Upgraded WSD water suspension & outage feeds to HK Gov ALS street lookup with fine-grained sub-area fallbacks (eliminating ±800m random scatter).',
      },
      {
        type: 'feature',
        zh: '港鐵站地圖氣泡卡新增基本時刻表（首尾班及班距）＋即時下一班列車到站時間與月台（rt.data.gov.hk），點按「詳情 ›」可展開完整多班次側欄。',
        en: 'Added basic service schedule (first/last train & headway) plus live next-train arrivals and platforms directly inside MTR station Leaflet popups.',
      },
    ],
  },
  {
    version: 'v4.1.17',
    date: '2026-12-06',
    latest: false,
    titleZh: '中環↔香港站直達轉乘（地圖連接線＋路線規劃）＋全圖層地圖氣泡資訊卡「詳情 ›」按鈕',
    titleEn: 'Central ↔ Hong Kong Direct Paid-Area Interchange + Universal Map Popup "Details ›" Button Across All Layers',
    highlightsZh: '打通港鐵中環站↔香港站（站內直達轉乘，同時支援尖沙咀↔尖東隧道轉乘）於路線規劃及地圖實時連接線顯示；並將「細資訊卡 → 詳情」整合至全港 50+ 圖層（連同港鐵站）的地圖氣泡卡底部，點按標記先顯示即時精簡氣泡卡，再按「詳情 ›」才開啟詳細側欄。',
    highlightsEn: 'Enabled direct paid-area interchange between Central (CEN) and Hong Kong (HOK) (plus TST ↔ East TST subway transfer) in journey planning and map connector bars; integrated a universal "Details ›" button directly into every Leaflet map popup across all 50+ layers (including MTR stations) so tapping any pin shows the compact map bubble first.',
    items: [
      {
        type: 'feature',
        zh: '中環站 (CEN) ↔ 香港站 (HOK) 站內直達轉乘（及尖沙咀↔尖東隧道轉乘）：路線規劃引擎自動支援港島／荃灣綫與東涌／機場快綫直達轉線，地圖同步繪製黑白虛線轉乘通道標示。',
        en: 'Added direct CEN ↔ HOK paid-area transfer (and TST ↔ ETS subway transfer) to the MTR routing graph, interchange summaries, and map connector bars.',
      },
      {
        type: 'feature',
        zh: '全圖層地圖氣泡資訊卡「詳情 ›」按鈕：點按任何標記（含輕鐵實時到站、港鐵站、巴士、停車場、醫院等 50+ 圖層）先於標記上方顯示地圖氣泡資訊卡，按「詳情 ›」才開啟完整詳細資訊側欄。',
        en: 'Added a universal "Details ›" footer button inside every Leaflet map popup across all 50+ layers (including MTR stations and async live-ETA popups), opening the full detail drawer only on tap.',
      },
    ],
  },
  {
    version: 'v4.1.16',
    date: '2026-12-06',
    latest: false,
    titleZh: '緊急修復點按圖示空白當機＋輕鐵六站精細校準（天水圍三軌分離、大興(北)撇除 3 號迴圈、元朗 761P、天逸 1/2 號月台、市中心外側 1 號月台、屯門碼頭接軌）',
    titleEn: 'Hotfix: Marker Click Blank Screen + 6 Light Rail Station Refinements (TSW 3-Track Split, Tai Hing North P3 Bypass, Yuen Long 761P, Tin Yat P1/P2, Town Centre Outer P1, Tuen Mun Pier)',
    highlightsZh: '修正啟用 GPS 定位時點按任何地圖圖示導致細資訊卡 `haversineKm` 參數格式錯誤白屏的問題並加上 ErrorBoundary 保護；同時依官方月台圖精細校準天水圍（1/2/3 號三軌完全分離＋西南迴圈方向）、大興(北)（507/610 不經 3 號專用迴圈）、元朗（761P 西行平滑匯出）、天逸（751 歸位最東 1 號月台、761P 歸位中軌 2 號月台）、市中心（北行移至最西外側 1 號月台）及屯門碼頭（消除起點接軌凸點）。',
    highlightsEn: 'Fixed white-screen crash on tapping any map marker when GPS is active (`haversineKm` tuple signature in `PoiMiniCard`) and wrapped it in `ErrorBoundary`; refined 6 Light Rail stations strictly to official diagrams (Tin Shui Wai 3-track split + SW loop, Tai Hing North P3 loop bypass, Yuen Long 761P exit, Tin Yat P1/P2 split, Town Centre true outer P1, Tuen Mun Ferry Pier seamless junctions).',
    items: [
      {
        type: 'fix',
        zh: '修復點按任何圖示出現白屏：修正 `PoiMiniCard` 呼叫 `haversineKm([lat1, lng1], [lat2, lng2])` 參數格式並加入 `ErrorBoundary` 防護。',
        en: 'Fixed white-screen crash when tapping markers with GPS enabled by passing `[lat, lng]` tuples to `haversineKm` and wrapping `PoiMiniCard` in `ErrorBoundary`.',
      },
      {
        type: 'fix',
        zh: '天水圍站 3 條月台軌完全分離（1 號 705、2 號 751 往天逸、3 號 706＋751 往友愛）及西南迴圈（705/751 經西北側入站、706/751 經東南側出站）。',
        en: 'Separated all 3 Tin Shui Wai platform tracks (P1 705, P2 751 NB, P3 706 + 751 SB) and aligned the SW junction loop directions.',
      },
      {
        type: 'fix',
        zh: '大興(北)站 507／610 改走 1／2 號主線月台，不再誤入 3 號專用月台迴圈；元朗站 761P 消除西北端凸出平滑匯出主線。',
        en: 'Routed 507/610 strictly along Tai Hing (North) P1/P2 mainline bypassing the P3 special-use loop; smoothed 761P westbound exit at Yuen Long.',
      },
      {
        type: 'fix',
        zh: '天逸站 751 歸位最東 1 號月台、761P 歸位中軌 2 號月台（3 號備用空置）；市中心站北行歸位最西外側 1 號月台；屯門碼頭消除起點接軌小凸點。',
        en: 'Aligned Tin Yat 751 to eastmost P1 and 761P to middle P2; moved Town Centre NB to true westmost outer P1; removed Tuen Mun Ferry Pier junction notches.',
      },
    ],
  },
  {
    version: 'v4.1.15',
    date: '2026-12-06',
    latest: false,
    titleZh: '香港鐵路大典月台核對：天水圍（1/2/3 號月台分軌）、市中心（外側 1/4 號月台）、田景（507 3 號月台＋田景小迴圈→2 號月台）',
    titleEn: 'HK Rail Wiki Verified Alignments: Tin Shui Wai (P1/P2/P3), Town Centre (Outer P1/P4) & Tin King (507 P3 + Closed Tin King Loop -> P2)',
    highlightsZh: '全面對照《香港鐵路大典》校準三大樞紐站：(1) 天水圍站 1 號月台（西北 E1：705 往天慈）、2 號月台（中軌 E2：751 往天逸）、3 號月台（東南 E3：706 往天耀＋751 往友愛）；(2) 市中心站全部常規路線使用外側 1 號（北行）及 4 號（南行）月台，2／3 號備用空置；(3) 田景站 507 完整繞行 3 號總站月台及「田景小迴圈」折返 2 號月台第二次上客。',
    highlightsEn: 'Aligned Tin Shui Wai, Town Centre, and Tin King strictly to HK Rail Wiki: Tin Shui Wai P1 (NW E1: 705), P2 (mid E2: 751 NB), P3 (SE E3: 706 + 751 SB); Town Centre outer P1 (NB) & P4 (SB) with P2/P3 reserved; Tin King 507 closed P3 + Tin King loop back into P2.',
    items: [
      {
        type: 'fix',
        zh: '天水圍站三個月台精準對應 E1／E2／E3 出口：1 號月台（705 往天慈）、2 號月台（751 往天逸）、3 號月台（706 往天耀＋751 往友愛共用）。',
        en: 'Matched Tin Shui Wai P1 (705), P2 (751 NB), and P3 (706 + 751 SB) to their exact E1/E2/E3 OSM tracks.',
      },
      {
        type: 'fix',
        zh: '市中心站外側 1／4 號月台分流：505／507／614／614P／751 北行全數行西側 1 號月台、南行全數行東側 4 號月台，內側 2／3 號月台保持備用。',
        en: 'Aligned all 5 regular routes at Town Centre to outer P1 (west NB) and P4 (east SB), keeping inner P2/P3 reserved.',
      },
      {
        type: 'fix',
        zh: '田景站 507「田景小迴圈」完整閉合：507 由北側 3 號總站月台完整繞行田景小迴圈進入 2 號月台第二次上客，0 斷頭。',
        en: 'Closed the Tin King small turning loop for route 507 from north P3 back into P2 with zero dead-end stub.',
      },
    ],
  },
  {
    version: 'v4.1.14',
    date: '2026-12-06',
    latest: false,
    titleZh: '元朗總站官方月台圖校準（逆時針東端迴圈 · 2 號 614、3 號 610、4 號 615、5 號 761P）',
    titleEn: 'Yuen Long Terminus Official Track Diagram Alignment (CCW East Teardrop Loop · P2=614, P3=610, P4=615, P5=761P)',
    highlightsZh: '依官方元朗輕鐵站月台配置圖精準修正：列車由南側落客軌逆時針繞行東端水滴形迴圈後，順滑分流至 2 號（614）、3 號（610）、4 號（615）及最北側 5 號（761P）月台西行開出，1 號月台保留給輕鐵發現號專線。',
    highlightsEn: 'Aligned Yuen Long terminus strictly to official platform layout: trains arrive via south track, loop counter-clockwise around the east teardrop, and depart smoothly via P2 (614), P3 (610), P4 (615), and northmost P5 (761P), keeping P1 reserved.',
    items: [
      {
        type: 'fix',
        zh: '元朗總站逆時針掉頭與官方 2–5 號月台對應：2 號月台（614）、3 號月台（610）、4 號月台（615）、5 號月台（761P 貼近屯馬綫元朗站），全線平滑貼合 OSM 彎道、0 折角。',
        en: 'Matched Yuen Long official CCW teardrop loop and Platforms 2 (614), 3 (610), 4 (615), and 5 (761P) with smooth OSM curves.',
      },
      {
        type: 'fix',
        zh: '天逸總站官方月台圖校準：西側天瑞路直軌對應 5 號月台（706 往天恒及 751／761P 落客）與 4 號月台（705 往天富）；751／761P 順時針繞行北端迴圈後於東側天逸邨 1 號（751）／2 號（761P）月台開出。',
        en: 'Matched Tin Yat official diagram: west Tin Shui Rd straight tracks for P5 (706 + 751/761P drop-off) & P4 (705); CW north turning loop to east P1 (751) & P2 (761P) departure.',
      },
    ],
  },
  {
    version: 'v4.1.13',
    date: '2026-12-06',
    latest: false,
    titleZh: '全圖層「細資訊卡 → 點擊詳情展開」兩段式體驗 · 輕鐵天水圍站 1／2 號月台及方向分流校準',
    titleEn: 'Universal 2-Stage Compact Mini Info Card -> Details Drawer Across All Layers · Tin Shui Wai Light Rail Platform 1/2 & Direction Separation',
    highlightsZh: '全面升級地圖點選體驗：點擊任何圖層（輕鐵、港鐵、巴士／小巴、停車場、急症室、天氣／AQHI、運動場、燒烤場、山峰景點、公廁、學校、保護區等 50+ 圖層）先於底部顯示精簡「細資訊卡」（不遮擋地圖，附路線色徽／關鍵實時數據），點擊「詳情 ›」才展開完整資訊抽屜；同步校準輕鐵天水圍站 1 號月台（705／751 往天慈）與 2 號月台（706／751 往天耀／友愛）分軌及方向箭嘴。',
    highlightsEn: 'Upgraded map tap UX across all 50+ layers: tapping any station or POI now shows a sleek bottom Compact Mini Info Card first (keeping the map unobstructed with route badges or live status) and opens the full Detail Drawer only when tapping "Details ›"; also separated Tin Shui Wai Light Rail Platform 1 (705/751 NE-bound) and Platform 2 (706/751 SW-bound).',
    items: [
      {
        type: 'feat',
        zh: '全圖層統一「細資訊卡 → 詳情」兩段式交互：點選任何地點／車站不再彈出巨大氣泡遮擋地圖，先於底部呈現精簡資訊卡（名稱、類別、距離、路線徽章或實時狀態），按「詳情 ›」才展開完整時刻表與詳細面板。',
        en: 'Universal 2-stage Compact Mini Info Card -> Details Drawer across all 50+ map layers, suppressing oversized blocking map popups.',
      },
      {
        type: 'fix',
        zh: '輕鐵天水圍站月台及方向校準：分流東南側 1 號月台（705／751 往天慈方向 ↗）與西北側 2／3 號月台（706／751 往天耀／友愛方向 ↙），消除出口 D/E2 處交叉重疊。',
        en: 'Separated Tin Shui Wai Light Rail Platform 1 (SE rail NE-bound: 705 & 751 dir1) and Platform 2/3 (NW rail SW-bound: 706 & 751 dir2).',
      },
      {
        type: 'fix',
        zh: '屯門碼頭官方月台圖校準：依官方配置（1、6 號備用空置；2 號 507；3 號 615／615P；4 號 610；5 號 614／614P；東側 7 號落客迴圈供 610／615／615P→614P 折返直通）完整對齊 OSM 路軌。',
        en: 'Aligned Tuen Mun Ferry Pier to official track diagram: P1 & P6 reserved; P2=507, P3=615/615P, P4=610, P5=614/614P, and P7 east drop-off loop for 610/615/615P->614P through-running.',
      },
    ],
  },
  {
    version: 'v4.1.12',
    date: '2026-12-06',
    latest: false,
    titleZh: '輕鐵三大總站 OSM 精細曲線與月台編號校準：屯門碼頭 1–6 號月台全數獨立對應 + 614P/615P 直通 · 天逸外側 1 號月台（706/751/761P）· 元朗平順接軌',
    titleEn: 'OSM-Exact Terminus Curves & Platform Numbering: Tuen Mun Ferry Pier Distinct P1–P6 + 614P↔615P Through-Running · Tin Yat Outer P1 (706/751/761P) · Smooth Yuen Long Switches',
    highlightsZh: '逐一對照 OSM 路軌底圖精細微調三大總站：(1) 屯門碼頭依官方月台編號由東至西嚴格分列 6 條獨立月台軌（1 號 507、2 號 614P、3 號 615P、4 號 614、5 號 610、6 號 615），補齊遺漏的 2 號月台軌並貫通 614P↔615P 直通運行；(2) 天逸站 706、751 及 761P 統一使用最外側東行 1 號月台（706 絕不入總站 4 號月台），同時移除 761P 南端突出斷頭；(3) 元朗站貼合 OSM 彎道平滑進入 1–4 號月台，消除 Z 字折角。',
    highlightsEn: 'Fine-tuned all three major Light Rail termini directly against OSM rail geometry: (1) Tuen Mun Ferry Pier now cleanly populates all 6 distinct platforms east-to-west (P1 507, P2 614P, P3 615P, P4 614, P5 610, P6 615) with 614P↔615P through-running; (2) Tin Yat aligns 706, 751, and 761P onto the outermost east Platform 1 (706 never enters P4) and removes the 761P southwest stub; (3) Yuen Long smoothly hugs OSM switch curves into Platforms 1–4.',
    items: [
      {
        type: 'fix',
        zh: '屯門碼頭 1–6 號月台精準編號對應與 614P↔615P 直通：由東至西嚴格對應 1 號（507）、2 號（614P）、3 號（615P）、4 號（614）、5 號（610）、6 號（615）六條獨立 OSM 月台軌，零空軌、零尖角。',
        en: 'Populated all 6 distinct Tuen Mun Ferry Pier platforms strictly east-to-west (P1 507 -> P6 615) with 614P↔615P through-running.',
      },
      {
        type: 'fix',
        zh: '天逸外側 1 號月台對齊與除斷頭：706（往天恒）、751 及 761P（落客）齊用最外側東面 1 號月台（706 不入 4 號總站月台），移除 761P 西南突出短線。',
        en: 'Aligned 706/751/761P onto Tin Yat outermost east Platform 1 (706 stays off P4) and removed the 761P southwest stub.',
      },
      {
        type: 'fix',
        zh: '元朗站 1–4 號月台 OSM 彎道平滑化：修正東端道岔進入 2／3 號月台及西端 4 號月台出口彎位，全線緊貼 OSM 鐵路曲線。',
        en: 'Smoothed Yuen Long switch entries into Platforms 1–4 and west exit curves to match OSM rail geometry.',
      },
    ],
  },
  {
    version: 'v4.1.11',
    date: '2026-12-06',
    latest: false,
    titleZh: '輕鐵三大總站完整掉頭迴圈與真實月台停泊走線（屯門碼頭 1–6 號月台 · 天逸北端迴圈 · 元朗東端水滴形迴圈與 1–5 號月台）',
    titleEn: 'Complete Closed Terminus Turning Loops & Real Platform Tracks at Tuen Mun Ferry Pier (P1–P6), Tin Yat (North Loop + P1/P4/P5) & Yuen Long (East Teardrop Loop + P1–P5)',
    highlightsZh: '徹底消除屯門碼頭、天逸及元朗三大總站的斷頭路軌，依官方時刻表月台分配繪製完整閉合掉頭迴圈：(1) 屯門碼頭全部 6 線（507 1 號、614P 2 號、615P 3 號、614 4 號、610 5 號、615 6 號）完整逆時針繞行海濱迴圈並分流各自月台；(2) 天逸 751／761P 經東側 1 號落客月台繞行北端迴圈再由西側 4／5 號月台開出；(3) 元朗 761P／610／614／615 經北側 5 號落客月台完整繞行東端水滴形掉頭迴圈並精準分流 1、2、3、4 號上客月台。',
    highlightsEn: 'Eliminated all dead-end stubs at the three major Light Rail termini with complete closed turning loops & official platform tracks: (1) Tuen Mun Ferry Pier full CCW seafront loop across Platforms 1–6 (507/614P/615P/614/610/615); (2) Tin Yat 751/761P full CCW north turning loop from east Platform 1 to west Platforms 4/5; (3) Yuen Long 761P/610/614/615 full CW east teardrop loop from Platform 5 arrival to distinct Platforms 1/2/3/4 departure.',
    items: [
      {
        type: 'fix',
        zh: '屯門碼頭總站閉合逆時針迴圈：507（1 號）、614P（2 號）、615P（3 號）、614（4 號）、610（5 號）、615（6 號）全數完整連接海濱掉頭迴圈與真實月台軌，0 斷頭。',
        en: 'Closed CCW seafront turning loop & exact Platforms 1–6 at Tuen Mun Ferry Pier for 507/614P/615P/614/610/615.',
      },
      {
        type: 'fix',
        zh: '天逸總站北端掉頭迴圈：751（4 號）及 761P（5 號）完整由東側 1 號落客月台繞行北端迴圈至西側上客月台開出。',
        en: 'Closed Tin Yat north turning loop for 751 (P4) & 761P (P5) from east arrival Platform 1 to west departure platforms.',
      },
      {
        type: 'fix',
        zh: '元朗總站東端水滴形迴圈與 1–5 號月台分流：761P（1 號）、610（2 號）、614（3 號）、615（4 號）經 5 號落客月台完整繞行東端迴圈後分流四條獨立上客月台軌西行。',
        en: 'Closed Yuen Long east teardrop loop from Platform 5 arrival into 4 distinct departure tracks: 761P (P1), 610 (P2), 614 (P3), 615 (P4).',
      },
    ],
  },
  {
    version: 'v4.1.10',
    date: '2026-12-06',
    latest: false,
    titleZh: '輕鐵精細走線三項修正：鳴琴直軌消除凸彎 · 兆康 614P/615P 無縫直通運行 · 天榮 6 號直軌（706/751）及 4 號基座月台（705/751）完全並行',
    titleEn: 'Light Rail Precision Polish: Dead-Straight Ming Kum Approach (610/615/615P), Seamless Siu Hong 614P↔615P Through-Running & Tin Wing Platform 4/6 Parallel Alignment',
    highlightsZh: '根據實地月台走線精準修正三處關鍵路口：(1) 青雲至鳴琴分叉口 610/615/615P 改行直線主軌，徹底消除向右凸彎；(2) 兆康站 614P（粉紅）與 615P（深藍）於 3–6 號月台曲線 0.00m 無縫銜接直通運行，消除突出尾段；(3) 天榮站（YOHO WEST）消除 751 舊西側繞道，往天水圍方向（706/751）並行 6 號月台直路軌、往天逸／天悅方向（705/751）完全並行 4 號月台基座總站。',
    highlightsEn: 'Fixed three key Light Rail alignments: (1) straightened 610/615/615P along the exact straight rail south of Ming Kum junction; (2) joined 614P and 615P seamlessly (0.00m gap, zero dead-end stub) for through-running at Siu Hong; (3) aligned Tin Wing (YOHO WEST) Platform 6 straight rail (706 + 751 southbound) and Platform 4 podium track (705 + 751 northbound) in exact 0.00m parallel.',
    items: [
      {
        type: 'fix',
        zh: '青雲—鳴琴分叉口直線化：610、615、615P 嚴格沿筆直主軌行進，消除分叉口前向右偏移凸彎。',
        en: 'Straightened 610/615/615P between Tsing Wun and Ming Kum junction onto the exact straight rail.',
      },
      {
        type: 'fix',
        zh: '兆康 614P／615P 直通運行銜接：兩線於兆康月台曲線精準 0.00m 接軌，消除 614P 突出斷頭。',
        en: 'Joined 614P and 615P with 0.00m gap on the Siu Hong Platform 3–6 curve for seamless through-running.',
      },
      {
        type: 'fix',
        zh: '天榮站 6 號／4 號月台分流與並行：往天水圍方向（706、751）完全並行 6 號月台直路軌；往天逸／天悅方向（705、751）完全並行 4 號月台基座總站，移除多餘繞道迴圈。',
        en: 'Aligned Tin Wing Platform 6 straight rail (706 & 751 southbound) and Platform 4 podium track (705 & 751 northbound) in exact parallel, removing the erroneous west loop.',
      },
    ],
  },
  {
    version: 'v4.1.9',
    date: '2026-12-06',
    latest: false,
    titleZh: '輕鐵全線真實月台走線及總站迴圈校準（兆康／友愛／屯門碼頭／元朗／天逸／三聖／田景／天榮）',
    titleEn: 'Exact Real Platform & Terminus Loop Alignments Across All Multi-Platform Light Rail Hubs (Siu Hong / Yau Oi / TM Ferry Pier / Yuen Long / Tin Yat / Sam Shing / Tin King / Tin Wing)',
    highlightsZh: '全面校準全部 8 個多月台及總站迴圈輕鐵站的真實走線：751 往友愛方向嚴格經友愛路北段單向迴圈（不再逆行安定）、兆康分流過路月台（1–2 號：610/614/615/751）與總站月台（3–6 號：505/614P/615P）、天逸分流東側過路月台（705/706）與西側總站月台（751/761P）、屯門碼頭 1–6 號真實月台與迴圈、元朗／三聖／田景總站掉頭迴圈及天榮支線月台。',
    highlightsEn: 'Calibrated exact per-route platform tracks and terminus loops across all 8 multi-platform Light Rail hubs: 751 southbound now strictly follows the Yau Oi Rd north one-way loop (no longer backtracking via On Ting); separated Siu Hong through (P1-2) vs terminus (P3-6) platforms, Tin Yat through (east) vs terminus (west) platforms, Tuen Mun Ferry Pier P1-6, Yuen Long/Sam Shing/Tin King turning loops, and Tin Wing branch platform.',
    items: [
      {
        type: 'fix',
        zh: '751 友愛單向迴圈與雙向完整繪製：修復 751 往友愛方向經安定逆行的問題，改由市中心沿友愛路北段單向軌進入友愛月台，並於全線圖層完整顯示整個友愛單向迴圈。',
        en: 'Fixed 751 southbound entering Yau Oi via the real north one-way loop (110.9m clear of On Ting) and rendering the complete Yau Oi loop.',
      },
      {
        type: 'fix',
        zh: '多月台分流與總站迴圈校準：兆康（610/614/615/751 東側過路 vs 505/614P/615P 西側總站）、天逸（705/706 東側 vs 751/761P 西側）、屯門碼頭 1–6 號月台、元朗／三聖／田景掉頭迴圈及天榮 751 翠湖支線月台全數依 OSM 真實路軌走線繪製（0 個 >40m 跳點）。',
        en: 'Calibrated exact platform tracks for Siu Hong, Tin Yat, Tuen Mun Ferry Pier (P1–P6), Yuen Long, Sam Shing, Tin King (507 loop), and Tin Wing (751 branch) with 0 jumps >40m.',
      },
    ],
  },
  {
    version: 'v4.1.8',
    date: '2026-12-06',
    latest: false,
    titleZh: '輕鐵全線重鐵級平滑曲線重構：收緊 5.5 米精準融合消除雙軌左右折返鋸齒及尖角',
    titleEn: 'Heavy-Rail-Grade Smooth Light Rail Curves: 5.5m Precision Rail Graph Fusion Eliminating Dual-Rail Zig-Zags & Sharp Kinks',
    highlightsZh: '徹底修復鳴琴／山景／99 COMMONS 等雙軌路段因 18 米寬鬆融合導致路線在上下行路軌間左右跳線形成鋸齒尖角的問題：收緊頂點融合半徑至 5.5 米（10 米加密 + 8 倍跨軌懲罰）並加入三輪平滑曲線濾波，全網 11 條輕鐵路線實測 0 個 >40m 跳點、鳴琴／山景走廊 0 個折角，呈現與重鐵同等順滑的 OSM 真實曲線。',
    highlightsEn: 'Fixed dual-rail ping-pong zig-zags and V-kinks (e.g. Ming Kum / Shan King / 99 COMMONS) caused by overly wide 18m vertex merging: tightened rail graph fusion to 5.5m with 10m densification, 8x cross-track penalty, and 3-pass curve smoothing — verified 0 jumps >40m across all 11 routes and 0 kinks in the Ming Kum/Shan King corridor.',
    items: [
      {
        type: 'fix',
        zh: '消除雙軌左右跳線鋸齒：將 OSM 輕鐵路軌圖融合半徑由 18 米收緊至 5.5 米並加重跨軌懲罰（8x），確保每條路線嚴格沿單一真實路軌行進，絕不在雙線間左右折返。',
        en: 'Tightened OSM rail graph merge radius from 18m to 5.5m with 8x cross-track penalty so routes stay strictly on a single rail without zig-zagging between UP/DOWN tracks.',
      },
      {
        type: 'perf',
        zh: '重鐵級三輪平滑曲線處理：對全部 11 條輕鐵路線及單雙向路軌套用保端點平滑濾波，全線 0 個 >40m 跳點、鳴琴／山景路段 0 個銳角折點，615／615P 共軌誤差 0.00m。',
        en: 'Applied endpoint-preserving 3-pass curve smoothing across all 11 routes — 0 jumps >40m, 0 kinks in Ming Kum/Shan King, and 0.00m alignment between shared routes (615/615P).',
      },
    ],
  },
  {
    version: 'v4.1.7',
    date: '2026-12-06',
    latest: false,
    titleZh: '輕鐵方向箭嘴精準化：僅於單向／循環路段（705 ↺、706 ↻、505 山景／麒麟、751 友愛／安定）自動顯示箭嘴，雙向路段保持簡潔並行曲線',
    titleEn: 'Precision Light Rail Direction Arrows: Auto-Arrows Only on One-Way & Circular Segments (705/706/505/751); Clean Parallel Curves on Two-Way Segments',
    highlightsZh: '依循專業鐵路圖規範，自動比對雙向路軌差異：僅於單向途經路段（505 山景／麒麟／鳴琴單向迴圈、751 友愛／安定單向迴圈）及單向循環線（705 逆時針、706 順時針）自動顯示白邊方向箭嘴；雙向對開路段保持簡潔 OSM 真實曲線與並行分色。',
    highlightsEn: 'Automatically detects one-way vs two-way segments across all 11 Light Rail routes: renders directional arrows only on circular loops (705/706) and one-way segments (505 Shan King/Kei Lun/Ming Kum, 751 Yau Oi/On Ting), keeping two-way corridors clean.',
    items: [
      {
        type: 'perf',
        zh: '單向路段自動標箭嘴、雙向路段免冗餘箭嘴：705 ↺、706 ↻、505（山景／麒麟／鳴琴）及 751（友愛／安定）單向路段自動顯示方向箭嘴；雙向對開路段（507/610/614/614P/615/615P/761P 等）維持純淨 OSM 真實曲線並行顯示。',
        en: 'Arrows automatically appear only on one-way/circular Light Rail segments (705, 706, 505 loop, 751 loop); two-way corridors stay uncluttered.',
      },
    ],
  },
  {
    version: 'v4.1.6',
    date: '2026-12-06',
    latest: false,
    titleZh: '輕鐵 11 線 15 米加密真實彎曲路軌重建（0 直線跳點）· 路口平順收斂偏移 · 自動顯示高對比 SVG 行車方向箭嘴',
    titleEn: '15m-Densified Exact Curved Light Rail Geometry (Zero Straight Jumps) · Smooth Junction Tapering · Automatic SVG Direction Arrows',
    highlightsZh: '將 OSM 輕鐵路軌每 15 米加密融合所有 T 字道岔，徹底消除全部 11 條輕鐵路線的直線回退跳點（全線 0 個 >40m 跳點，每線達 212–509 個真實彎曲路軌節點）；同步於路口分岔處平順收斂並行偏移避免離軌，並自動於地圖最上層（mtrStationPane）繪製白邊高對比 SVG 行車方向箭嘴。',
    highlightsEn: 'Densified OSM Light Rail segments every 15m before graph fusion so all T-junctions connect seamlessly with 0 straight-line fallbacks across all 11 routes (212–509 exact curved rail vertices per route); tapered parallel offsets smoothly at rail switches; added automatic high-contrast SVG direction chevrons on mtrStationPane.',
    items: [
      {
        type: 'fix',
        zh: '輕鐵 11 線 0 跳點真實曲線路軌：修復 T 字路口未連接導致的 794 米直線跳點，全部 11 線實測 0 個 >40m 異常跳點，100% 貼合真實鐵路曲線。',
        en: 'Eliminated all T-junction straight-line fallbacks via 15m rail densification — verified 0 jumps >40m across all 11 Light Rail routes.',
      },
      {
        type: 'fix',
        zh: '路口道岔平順收斂：共軌並行演算法於道岔分岔及急彎自動收斂並限制最大偏移 ≤5.5px，徹底解決路口離軌現象。',
        en: 'Tapered parallel offsets cleanly at rail switches & sharp turns with 5.5px max cap so tracks never swing off junctions.',
      },
      {
        type: 'feat',
        zh: '自動顯示方向箭嘴：無須手動切換，放大檢視或選線時自動於路軌上方繪製白邊高對比 SVG 方向箭嘴（涵蓋 705 ↺、706 ↻、505 單向路段及任何已選路線）。',
        en: 'Automatically renders crisp white-halo SVG direction arrows on mtrStationPane along circular, one-way, and selected Light Rail routes.',
      },
    ],
  },
  {
    version: 'v4.1.5',
    date: '2026-12-06',
    latest: false,
    titleZh: '重構共軌並行演算法（消除轉車站錯位與反向重疊）· 新增輕鐵單向／雙向行車方向選擇、地圖行車箭嘴及單向途經站標示',
    titleEn: 'Reference-Normal Parallel Track Engine (Zero Crossing Shift / Zero Opposite-Direction Overlap) + Light Rail Direction Selector & On-Map Arrows',
    highlightsZh: '全面升級共軌並行偏移演算法為「路段方向匹配＋基準線法線」模式，轉車站交叉路口維持零偏移居中、反向共軌路段（如 705 逆時針／706 順時針、機場快綫／東涌綫）嚴格向兩側分開不重疊；同時為全部 11 條輕鐵路線新增「雙向／方向一／方向二」切換，於地圖繪製沿軌行車箭嘴（➤）並自動篩選及標註單向途經車站（如 505 麒麟／山景路段）。',
    highlightsEn: 'Rebuilt parallelTracks.js with segment-level parallel matching (|dot|>=0.82) and shared reference normals so perpendicular interchanges never shift and opposite-direction shared tracks never overlap; added Light Rail direction switcher (Both / Dir 1 / Dir 2) with on-map directional arrows and one-way station badges.',
    items: [
      {
        type: 'fix',
        zh: '修復共軌偏移錯位與重疊：改以路段平行度（|cos| ≥ 0.82）判斷真正共軌路段並共用基準線法線，徹底解決轉車站交叉位誤移位及反向路線重疊問題。',
        en: 'Fixed false shifts at railway crossings and opposite-direction overlaps using segment-level parallel matching and shared reference normals.',
      },
      {
        type: 'feat',
        zh: '輕鐵行車方向切換與地圖箭嘴（➤）：單選輕鐵路線時可切換「雙向全線／方向一／方向二」，地圖即時顯示該方向真實曲線路軌、沿線行車箭嘴及所經站點，並標註「僅指定方向途經」車站。',
        en: 'Added direction switcher (Both / Dir 1 / Dir 2) for Light Rail routes with on-map directional arrows, direction-specific curved tracks, and one-way station indicators.',
      },
    ],
  },
  {
    version: 'v4.1.4',
    date: '2026-12-06',
    latest: false,
    titleZh: '輕鐵 11 線與港鐵共軌並行全面貼合原本鐵路真實曲線（消除直線化與彎位折角）',
    titleEn: 'Exact Curved OSM Rail Geometry for All 11 Parallel Light Rail Routes & Continuous Curve Normals on MTR',
    highlightsZh: '沿原本輕鐵真實彎曲路軌網為全部 11 條輕鐵路線重建精確曲線路徑（69–199 個真實曲線節點／線），並優化並行偏移演算法採用連續曲線法線，確保港鐵與輕鐵於任何彎道及共軌並行路段均平滑貼合原鐵路曲線。',
    highlightsEn: 'Rebuilt all 11 individual Light Rail routes along the exact curved OSM rail graph (69–199 curved vertices per route) and upgraded parallelTracks.js to continuous curve normals so both MTR and Light Rail stay smoothly curved on every turn and shared corridor.',
    items: [
      {
        type: 'fix',
        zh: '輕鐵 11 線真實曲線路徑：以真實彎曲路軌網為 505/507/610/614/614P/615/615P/705/706/751/761P 逐線生成精確曲線路軌（完全取代站點直線連接）。',
        en: 'Routed all 11 Light Rail lines along the exact curved OSM rail network instead of straight station-to-station segments.',
      },
      {
        type: 'perf',
        zh: '連續曲線法線並行偏移：修正彎位法線翻轉折角，港鐵與輕鐵在共軌並行時依然 100% 貼合真實鐵路弧度。',
        en: 'Upgraded parallel offset normals to stay strictly continuous along curves, eliminating mid-turn kinks on both MTR and Light Rail.',
      },
    ],
  },
  {
    version: 'v4.1.3',
    date: '2026-12-06',
    latest: false,
    titleZh: '輕鐵全部 11 條路線獨立官方專屬配色 · 支援單選／多選揀線、自動對焦及共軌並行顯示',
    titleEn: 'Light Rail All 11 Routes Exclusive Official Colors · Multi-Select Line Picker, Auto-Fit & Parallel Shared Corridors',
    highlightsZh: '全新加入輕鐵 11 線分色選擇器（505 鮮紅、507 正綠、610 深啡紅、614 天藍、614P 粉紅、615 金黃、615P 深藍、705 青綠、706 淺紫、751 鮮橙、761P 深紫），支援單選／複選個別輕鐵路線並同步篩選沿途車站；多線共軌路段自動並行偏移顯示，各車站實時到站彈窗亦同步套用各線專屬色標。',
    highlightsEn: 'Added exclusive official MTR colors for all 11 Light Rail routes (505, 507, 610, 614, 614P, 615, 615P, 705, 706, 751, 761P) with a collapsible multi-select line picker, automatic station filtering, parallel shared-corridor rendering, and color-coded station ETA popups.',
    items: [
      {
        type: 'feat',
        zh: '輕鐵 11 線獨立官方專屬顏色＋並行繪製：全部 11 條輕鐵路線各配專屬官方顏色，共軌路段按縮放級別自動並行展開，避免互相重疊。',
        en: 'All 11 Light Rail routes rendered in exclusive official colors with zoom-aware parallel separation on shared tracks.',
      },
      {
        type: 'feat',
        zh: '輕鐵揀線器（單選／多選）：於「交通」分頁「輕鐵全部 11 線」下方可自由勾選單一或多條輕鐵路線，單選時自動縮放對焦該路線並只顯示所經輕鐵站。',
        en: 'Collapsible Light Rail 11-route picker in Transit hub with single/multi-select, station filtering, and single-line auto-fit.',
      },
    ],
  },
  {
    version: 'v4.1.2',
    date: '2026-12-06',
    latest: false,
    titleZh: '升級民政事務總署官方 18 區法定行政區界線：完整覆蓋全港 100% 海岸線、最新填海區及所有離島',
    titleEn: 'Upgraded to Official HKSAR HAD 18 Statutory District Boundaries Covering 100% of Coastlines, Reclamations & Outlying Islands',
    highlightsZh: '將全港 18 區地圖界線全面替換為民政事務總署（HAD）最新官方行政區劃邊界，徹底修正舊版陸地裁切界線導致部分海岸線、最新填海區（灣仔北、西九龍、啟德跑道區、機場三跑、港珠澳大橋人工島、東涌東、將軍澳 137 區）及小型離島未獲涵蓋的現象。',
    highlightsEn: 'Replaced legacy clipped land polygons with official HKSAR Home Affairs Department (HAD) 18 Administrative District Boundaries, eliminating coastline gaps across all reclamations (Wan Chai North, West Kowloon, Kai Tak, Airport 3RS, HZMB Port, Tung Chung East, TKO Area 137) and outlying islands.',
    items: [
      {
        type: 'fix',
        zh: '全港海岸線完整包覆（0 遺漏）：直接採用民政事務總署官方 `hksar_18_district_boundary.json`（18 區法定邊界），所有海濱長廊、碼頭防波堤、最新填海區及 260+ 離島 100% 完整納入所屬分區（實測 15/15 處填海及離島海岸點全數吻合）。',
        en: '100% coastline, pier, reclamation & outlying island coverage using official HAD `hksar_18_district_boundary.json` (15/15 coastal verification points passed).',
      },
      {
        type: 'feat',
        zh: '受保護／限制範圍詳盡法規及守則簡介：點擊任何一個 228 區受保護範圍（郊野公園、世界地質公園、海岸公園／保護區、加強保育地點、法定古蹟），詳情卡即顯示區域簡介、香港法例依據（第 208／476／170／53 章）、進出許可證要求（如鶴咀海岸保護區／米埔拉姆薩爾濕地禁區標示）、限制事項守則及政府官網連結。',
        en: 'Enriched all 228 protected/restricted area detail cards with statutory ordinances (Cap. 208/476/170/53), permit notices, visitor restriction guidelines, and official HK government links.',
      },
    ],
  },
  {
    version: 'v4.1.1',
    date: '2026-12-06',
    latest: false,
    titleZh: '刪除重複「康文署體育館」圖層 · 全港運動設施及泳池地圖直接顯示對應分類圖示（🏀 籃球、🏊 泳池、⚽ 足球、🎾 網球、🏸 壁球、🏢 體育館、⛸️ 溜冰等）',
    titleEn: 'Removed Redundant LCSD Sports Centres Layer · Category Emoji Badges on Map for All 1,929 Sports Facilities',
    highlightsZh: '移除與「全港所有運動設施及泳池 (1,929 · 7類)」重複之舊版「康文署體育館 (200)」圖層，並將運動設施地圖標記升級為 60fps Canvas 類別圖示徽章（籃球場顯示 🏀、泳池顯示 🏊、足球場顯示 ⚽、網球場顯示 🎾、壁球場顯示 🏸、室內體育館顯示 🏢、溜冰/高爾夫顯示 ⛸️），一望即知各場地類型。',
    highlightsEn: 'Removed the redundant LCSD Sports Centres (200) layer now unified inside All HK Sports Facilities & Pools (1,929 · 7 Types), and upgraded map markers to crisp 60fps Canvas category emoji badges (🏀, 🏊, ⚽, 🎾, 🏸, 🏢, ⛸️).',
    items: [
      {
        type: 'perf',
        zh: '刪除重複「康文署體育館 (200)」圖層：統一由「全港所有運動設施及泳池 (1,929 · 7 類)」內的「🏢 室內體育館」管理，避免介面冗餘與重疊。',
        en: 'Removed redundant LCSD Sports Centres (200) toggle; unified under All HK Sports Facilities & Pools (1,929 · 7 Types).',
      },
      {
        type: 'feat',
        zh: '運動設施原裝分類圖示（60fps Canvas 繪製）：籃球場 🏀、公眾游泳池 🏊、足球場/運動場 ⚽、網球場 🎾、壁球場 🏸、室內體育館 🏢、溜冰/高爾夫/滾球 ⛸️ 直接於地圖顯示清晰分類徽章。',
        en: 'Added 60fps Canvas emojiBadge markers for all 7 sports facility categories (🏀, 🏊, ⚽, 🎾, 🏸, 🏢, ⛸️).',
      },
    ],
  },
  {
    version: 'v4.1.0',
    date: '2026-12-06',
    latest: false,
    titleZh: '全面核實康文署全港 26 個田徑運動場官方資料與實時封場 · 全站圖層重疊去重與分層修正 · 多選分類篩選 · 雙平台每小時自動數據同步',
    titleEn: 'Official LCSD Verification for All 26 Athletics Sports Grounds + Live Closures · Layer Overlap Fixes · Multi-Select Filters · Hourly Live Data Sync',
    highlightsZh: '直接對接康文署官方開放數據與場地通告，全面修正全港 26 個田徑運動場（25 個康文署＋啟德青年運動場）之跑道長度/線數、每週保養日、每日開放時間、電話地址及實時工程封場（九龍灣運動場、長洲運動場、元朗大球場）；同時修復圖層重疊問題、開放全站主要圖層多選分類篩選，並設立每小時自動同步工作流確保 Vercel 及 GitHub Pages 所有數據長期保持最新。',
    highlightsEn: 'Verified all 26 HK athletics sports grounds (25 LCSD + Kai Tak Youth Sports Ground) against live LCSD Open Data & closure notices; resolved map layer overlaps via protectedPane and automatic deduplication; upgraded inline category filters to multi-select; added hourly GitHub Actions sync so both Vercel and GitHub Pages stay continuously updated.',
    items: [
      {
        type: 'fix',
        zh: '全港 26 個田徑運動場官方核實：補齊九龍仔、巴富街、銅鑼灣、兆麟及粉嶺遊樂場 5 個官方場地，修正全部錯誤每週保養日（如灣仔逢星期六、香港仔逢星期三及五下午、沙田/九龍灣逢星期三、城門谷/斧山道/小西灣/深水埗/大埔逢星期一）、跑道規格（和宜合道 300m 6線、長洲 250m 5線、啟德青年運動場 400m 9線）、個別開放時間及實時工程封場通告。',
        en: 'Verified all 26 sports grounds from official LCSD APIs: fixed maintenance days, track specs (Wo Yi Hop 300m, Cheung Chau 250m, Kai Tak 400m 9-lane), exact per-ground hours, and live closure detection (Kowloon Bay, Cheung Chau, Yuen Long Stadium).',
      },
      {
        type: 'feat',
        zh: '多選分類篩選：受保護範圍框線、全港特色景點、燒烤場、大型活動、綠在區區及 8 大城建／運動設施圖層全部升級為「可多選」篩選模式，可同時勾選多個類別即時疊加檢視。',
        en: 'Upgraded inline category filters to multi-select across Protected Areas, Attractions, BBQ Sites, Events, GREEN@COMMUNITY, and all 8 City Places & Sports Facilities layers.',
      },
      {
        type: 'perf',
        zh: '圖層重疊檢查與修復：受保護範圍多邊形移至專屬 protectedPane（z-index 425，高於分區底色、低於所有點位標記）；同時開啟運動設施＋田徑場／體育館時自動去除 132 個重複疊點；醫院急症室與專科門診同座標時自動微移避免遮擋。',
        en: 'Eliminated layer overlaps: moved Protected Area polygons to dedicated protectedPane (z-index 425), auto-deduplicated 132 overlapping sports_facilities markers against sports_grounds/sports, and offset overlapping SOPC/Hospital pins.',
      },
      {
        type: 'feat',
        zh: '雙平台全自動數據持續更新：新增每小時自動同步工作流（refresh-data.yml）並擴充 deploy.yml，定時自動更新口岸、航班、停水、油價、盛事、燒烤場封閉狀態、康文署運動場封場及醫管局專科輪候，自動同步至 Vercel 及 GitHub Pages。',
        en: 'Added hourly live data sync workflow (refresh-data.yml) and expanded deploy.yml so Border, Flights, Water, Fuel, Events, BBQ live status, LCSD Sports Grounds, and HA SOPC waits continuously update on both Vercel and GitHub Pages.',
      },
      {
        type: 'feat',
        zh: '重疊鐵路線自動並行顯示：機場快綫／東涌綫、觀塘綫／荃灣綫、港島綫／將軍澳綫等共軌路段按縮放級別實時計算像素法線偏移，並行並排清晰展示各條線路顏色。',
        en: 'Zoom-aware pixel-space parallel rendering for shared MTR corridors (AEL+TCL, KTL+TWL, ISL+TKL) so overlapping railway lines stay cleanly separated side-by-side.',
      },
      {
        type: 'fix',
        zh: '機場巴士路線詳情點擊支援：於香港國際機場抽屜「巴士 (65)」分頁點擊任何城巴／龍運機場巴士路線即可開啟完整路線圖、沿途站點與實時到站，並支援一鍵返回機場頁面。',
        en: 'Made all 65 airport bus routes in AirportDrawer clickable to open full route map, stops & live ETAs in RouteSearchDrawer with one-click return to Airport.',
      },
    ],
  },
  {
    version: 'v4.0.0',
    date: '2026-12-06',
    latest: false,
    titleZh: '全港受保護範圍真實邊界框線（228 區）· 75 座山峰 · 306 個特色景點 · 198 個燒烤場實時狀況 · 已恢復供水供電自動消警及系統排版優化',
    titleEn: 'HK Protected Area Boundary Frames (228) · 75 Peaks · 306 Attractions · 198 BBQ Sites Live Status · Auto-Clear Restored Water/Power Alerts & Layout Polish',
    highlightsZh: '全新引入 4 大全港郊野與旅遊圖層：228 個附帶真實彩色邊界框線的受保護範圍（25 個郊野公園、8 個聯合國世界地質公園景區、9 個海岸公園／保護區、12 個加強保育地點、174 個法定古蹟官方多邊形範圍）、75 座香港山峰海拔及難度、306 個全港特色景點（7 大分類）及 198 個漁護署／康文署燒烤場實時開放／封閉狀況；同步過濾已恢復供水供電的過期警報，並全面理順手機頂欄標題截斷、圖例大小與介面排版。',
    highlightsEn: 'Added 4 major outdoors & tourism layers: 228 real polygon-framed protected areas (25 Country Parks, 8 UNESCO Global Geopark geo-areas, 9 Marine Parks & Reserve, 12 Conservation Sites, 174 Declared Monuments), 75 HK mountain peaks, 306 featured attractions (7 categories), and 198 AFCD/LCSD BBQ sites with live open/closed status; filtered out already-restored water/power alerts; polished mobile TopBar truncation, legend sizing, and overall layout.',
    items: [
      {
        type: 'feat',
        zh: '全港受保護範圍真實多邊形框線（228 區）：整合香港地理數據站 CSDI 官方多邊形及漁護署／古物古蹟辦事處界線，涵蓋 25 個郊野公園（含 2024 紅花嶺）、8 個世界地質公園景區、9 個海岸公園／海岸保護區、12 個加強保育地點及 174 個法定古蹟保護範圍，支援 5 類即時篩選與懸停高亮。',
        en: '228 real polygon boundary frames for Country Parks (25), UNESCO Global Geopark (8), Marine Parks/Reserve (9), Priority Conservation Sites (12), and Declared Monuments (174) with 5-category filtering.',
      },
      {
        type: 'feat',
        zh: '全港山峰（75 座）及特色景點（306 個）：涵蓋大帽山 (957m) 至嘉頓山 (90m) 官方測繪高度與難度分級，以及 306 個主題樂園、地標名勝、博物館、觀景台、郊野地質奇觀、古蹟文化街區及離島漁村景點，全部支援全站即時搜尋。',
        en: '75 HK mountain peaks with Survey & Mapping elevations and 306 featured attractions across 7 categories, all indexed in Universal Search.',
      },
      {
        type: 'feat',
        zh: '全港燒烤場位置及實時狀況（198 個）：整合漁護署郊野公園（155 個）及康文署泳灘／公園（43 個）燒烤場，實時比對漁護署封閉設施清單，地圖清晰區分 🟢 正常開放 (192) 與 🔴 暫時封閉 (6)，並標示無障礙燒烤爐與查詢電話。',
        en: '198 official AFCD (155) & LCSD (43) BBQ sites cross-matched with AFCD live closed facilities feed (192 open, 6 closed) plus wheelchair accessibility tags.',
      },
      {
        type: 'fix',
        zh: '已恢復供水／供電不再提醒：後端抓取與前端實時監察雙重過濾「供水已恢復 / Supply resumed / 已取消 / 已完成」等已完成紀錄，頂欄紅點及城市警報抽屜只保留真正受影響之區域。',
        en: 'Dual-layer filtering in both data ingestion and live frontend removes already-restored water suspensions and power outages from alerts and TopBar counters.',
      },
      {
        type: 'perf',
        zh: '全系統排版與手機體驗優化：修正手機頂欄標題於窄屏與版本膠囊碰撞截斷問題、精簡手機地圖圖例尺寸、重整「城建/景點」與「郊野/運動」分頁結構。',
        en: 'Fixed mobile TopBar brand title clipping, tightened mobile map legend sizing, and reorganized Places/Sights & Nature/Sport hub tabs.',
      },
    ],
  },
  {
    version: 'v3.11.0',
    date: '2026-12-06',
    latest: false,
    titleZh: '擴充 12 大專職醫療門診（物理治療／職業治療／言語治療／營養／足病／臨床心理等 · 56 院）及 2 項預約手術輪候時間（白內障／全關節置換）',
    titleEn: '12 HA Allied Health Outpatient Services (Physiotherapy, OT, Speech, etc. · 56 Clinics) + Elective Cataract & Joint Replacement Surgery Waits',
    highlightsZh: '於醫院專科輪候專頁及每間公立醫院資訊卡新增醫管局官方 12 大專職醫療門診名錄（物理治療、職業治療、言語治療、營養服務、足病診療、臨床心理、義肢及矯形、聽力學、視光學、視覺矯正、遺傳輔導、醫務社會工作，涵蓋 56 間醫院／門診、2025-26 年度求診人次及 HA Go 預約通支援標記），同時加入官方白內障及全關節置換預約手術 7 大聯網輪候月數與輪候宗數對比。',
    highlightsEn: 'Added official HA 12 Allied Health Outpatient Services directory (Physiotherapy, OT, Speech, Dietetics, Podiatry, Clinical Psychology, P&O, Audiology, Optometry, Orthoptics, Genetic Counselling & MSW across 56 hospitals/clinics with FY2025-26 attendances & HA Go booking badges) plus official Cataract & Total Joint Replacement elective surgery waiting times across all 7 clusters.',
    items: [
      {
        type: 'feat',
        zh: '12 大專職醫療門診分類（物理治療 42 院 · 職業治療 46 院 · 言語治療 34 院 · 營養 38 院 · 足病 32 院等）：標示各醫院服務量及是否支援 HA Go「預約通」遞交轉介信，並清晰說明醫管局不公開專職醫療輪候時間表。',
        en: '12 Allied Health departments across 56 HA hospitals/clinics with FY2025-26 attendances and HA Go BookHA eligibility badges.',
      },
      {
        type: 'feat',
        zh: '白內障手術 & 全關節置換手術（膝／髖）官方輪候時間：比較全港 7 大聯網輪候中位數（月）、第 90 百分位最長輪候（月）、輪候宗數及全年完成手術宗數，並同步顯示於每間公立醫院詳情卡。',
        en: 'Official HA Elective Cataract & Total Joint Replacement Surgery waiting times (median & 90th-pct months, waitlist & completed counts) across all 7 clusters and inside every public hospital card.',
      },
    ],
  },
  {
    version: 'v3.10.0',
    date: '2026-12-06',
    latest: false,
    titleZh: '全港公立醫院 8 大專科門診輪候時間及分類資訊（7 聯網對比 · 49 間專科診所）· 修正回收圖示點擊空白問題並加入錯誤保護邊界',
    titleEn: 'HA 8-Specialty Outpatient Waiting Times & 7-Cluster Comparison (49 Clinics) + Icon Click Crash Fix & ErrorBoundary',
    highlightsZh: '接入醫院管理局官方開放數據，新增全港 8 大專科（內科、外科、骨科、眼科、耳鼻喉科、婦科、兒科、精神科）跨越 7 大醫院聯網的緊急／半緊急／穩定新症中位數及第 90 百分位最長輪候時間、各專科涵蓋次專科與預約須知，以及 49 間官方專科門診診所地圖圖層；點擊任何公立醫院或專科診所亦會即時列出所屬聯網全部 8 大專科輪候時間；同時修正點擊綠在區區／回收點圖示因陣列型別引致的空白頁問題，並為資訊抽屜加入 React ErrorBoundary 防白屏保護。',
    highlightsEn: 'Integrated official Hospital Authority SOPC Open Data covering all 8 specialties across 7 hospital clusters (Urgent/Semi-urgent/Stable median & 90th-percentile waits, subspecialties & booking guide) plus 49 official SOPC clinic locations on the map; clicking any public hospital or SOPC clinic shows its cluster\'s categorized 8-specialty wait times; fixed the green_stations/recycling icon click crash and added React ErrorBoundary protection.',
    items: [
      {
        type: 'feat',
        zh: '全港醫院 8 大專科門診輪候時間專頁（按專科／按聯網雙重分類）：支援按內科、外科、骨科、眼科、耳鼻喉科、婦科、兒科、精神科即時比較全港 7 大醫院聯網輪候時間（自動由最快聯網排序並標示 🏆 最快聯網），或按聯網查看全部 8 科及轄下 49 間官方專科門診診所。',
        en: 'Dedicated HA SOPC Waiting Times Drawer with dual categorization (By 8 Specialties ranked fastest-first across 7 clusters, or By 7 Hospital Clusters with all 49 official SOPC clinics).',
      },
      {
        type: 'feat',
        zh: '公立醫院資訊卡同步顯示專科輪候時間：點擊地圖上任何 18 間公立醫院或 49 間醫管局專科門診診所，即可於資訊卡按專科篩選查看緊急／半緊急／穩定新症輪候時間，並一鍵跳轉比較全港 7 大聯網。',
        en: 'Every public hospital and SOPC clinic detail card now displays its cluster\'s categorized 8-specialty waiting times with inline specialty filters.',
      },
      {
        type: 'fix',
        zh: '修正點擊綠在區區／社區回收點／垃圾站圖示時因 `itemsZh` 陣列呼叫 `.split()` 導致資訊卡空白的問題，並為抽屜加入 `ErrorBoundary` 防止任何異常引致全頁白屏。',
        en: 'Fixed TypeError crash when clicking GREEN@COMMUNITY / recycling / refuse station map markers (array vs string itemsZh) and wrapped detail drawers in React ErrorBoundary.',
      },
    ],
  },
  {
    version: 'v3.9.0',
    date: '2026-12-06',
    latest: false,
    titleZh: '全港 27 條隧道及行車橋實時收費車流 · 綠在區區 1,152 點（含 585 街站及今日可回收篩選）· 分清社區回收與垃圾站 · 全港 1,929 運動設施及泳池 · 自由切換顏色圖層與 18 區分區色統 · 情境模式單選及再點即關',
    titleEn: '27 HK Tunnels & Bridges Live Tolls/Flow · 1,152 GREEN@COMMUNITY (585 Street Booths + Open Today) · Separate Refuse Stations · 1,929 Sports Facilities & Pools · Free Color Layer & 18-District Palette · Toggleable Scenario Presets',
    highlightsZh: '全面升級香港交通、環保回收、運動及地圖體驗：加入全港 27 條主要隧道及行車大橋實時分時段收費、車流及行車時間；按環保署官方數據將「綠在區區」細分為 4 類共 1,152 點（含全部 585 個流動街站、營運機構、最近可回收時間、「只顯示今日可回收街站」及全面修正官方開放時間），並將食環署 587 個垃圾收集站與 169 個 NGO 社區回收點徹底分開；新增地政總署 1,929 個全港運動設施（含 46 個公眾泳池）；支援在地圖圖例直接自由切換顏色圖層（無色純底圖 / 18 區分區色統 / 22 項統計指標）；快捷情境模式改為單選不疊加，再按一下即可即時關閉清空。',
    highlightsEn: 'Major upgrade across transit, recycling, sports & map UX: added all 27 HK tunnels & road bridges with live HKT time-varying tolls & flow; sub-categorized 1,152 official EPD GREEN@COMMUNITY locations into 4 types (incl. 585 street booths with operating station, next recycling window, "Open Today" filter & corrected official opening hours) and cleanly separated 587 FEHD Refuse Collection Points from 169 NGO Community Recycling Points; added 1,929 LandsD sports facilities & 46 swimming pools; added interactive color-layer switcher (No Fill / 18-District Distinct Palette / 22 metrics); made Quick Scenario Presets exclusive single-select with tap-again-to-close.',
    items: [
      {
        type: 'feat',
        zh: '全港 27 條隧道及行車大橋實時狀況、收費及車流：涵蓋三條過海隧道（紅隧／東隧／西隧實時分時段收費對比）、6 條收費隧道（含大欖隧道最新分時段收費及易通行）、9 條免費隧道及 9 條跨海／主要行車大橋，整合運輸署實時行車時間與周邊突發意外／工程。',
        en: 'All 27 HK Tunnels & Road Bridges with live HKT time-varying tolls (CHT/EHC/WHC & Tai Lam Tunnel + HKeToll), real-time TD journey times & nearby incidents/roadworks.',
      },
      {
        type: 'feat',
        zh: '綠在區區細分 4 類及全部 585 個流動街站（1,152 點 · 修正官方開放時間）：細分回收環保站 (12)、回收便利點 (83)、流動街站 (585) 及智能回收箱 (472)；逐點標示環保署官方正確開放時間、街站營運的綠在區區、可回收種類及乾淨回收小貼士，並實時計算「最近幾時可以回收」及支援一鍵篩選「🔥 今日可以回收的街站」。',
        en: 'Official EPD GREEN@COMMUNITY (1,152 items across Stations, Stores, 585 Street Booths & 472 Smart Bins) with corrected official opening hours, operating station, accepted recyclables, clean-recycling tips, live next-recycling window & "Open Today" filter.',
      },
      {
        type: 'feat',
        zh: '清晰區分「社區回收點 (169)」與「食環署垃圾收集站 (587)」：將過往混雜於回收點中的垃圾收集站完全分拆為獨立圖層，資訊卡及地圖標記明確標註用途，不再混淆。',
        en: 'Cleanly separated 169 NGO/Street-Corner Community Recycling Points from 587 FEHD Refuse Collection Points into distinct layers and detail cards.',
      },
      {
        type: 'feat',
        zh: '全港 1,929 個運動設施（含 46 個公眾泳池）：整合地政總署 iGeoCom 官方數據，細分公眾泳池 (46)、體育館／室內場 (108)、球場／運動場 (654)、籃球場 (642)、網球場 (234)、壁球場 (86) 及滾軸／單車／其他運動設施 (159)，支援 7 類即時篩選與萬能搜尋。',
        en: '1,929 official LandsD sports facilities across 7 sub-categories: Swimming Pools (46), Sports Centres (108), Pitches/Grounds (654), Basketball (642), Tennis (234), Squash (86) & Skate/Other (159).',
      },
      {
        type: 'feat',
        zh: '自由選擇顏色圖層 ＋ 18 區分區色統：地圖左下角圖例與左側面板均提供即時下拉切換，隨時切換「🚫 無顏色填滿（純底圖）」、「🎨 18 區分區色統（每區專屬顏色）」或任何 22 項人口／入息／樓價色階指標。',
        en: 'Interactive color-layer switcher right inside the map legend and sidebar: choose No Fill (clean basemap), 18-District Distinct Palette, or any of the 22 choropleth metrics.',
      },
      {
        type: 'ui',
        zh: '快捷情境模式改為單選及「再點即關」：點擊情境按鈕不再疊加舊圖層造成畫面雜亂；再點已啟用的情境按鈕（附 ✕ 標記）即可一鍵關閉，並新增「🧹 清空圖層」按鈕。',
        en: 'Quick Scenario Presets are now exclusive single-select (no layer pile-up) and toggle OFF cleanly when tapped again, plus a 1-tap Clear All Layers button.',
      },
      {
        type: 'fix',
        zh: '完善屯門—赤鱲角隧道北面連接路填海半島海岸線（屯門區界線）。',
        en: 'Completed Tuen Mun–Chek Lap Kok Tunnel Northern Connection peninsula coastline in Tuen Mun district polygon.',
      },
    ],
  },
  {
    version: 'v3.8.0',
    date: '2026-12-06',
    latest: false,
    titleZh: '全港 999 個政府部門及公營機構資料庫（地址／電話／職能／開放時間）· 完善赤鱲角機場三跑道系統界線',
    titleEn: '999 Official HK Gov Departments & Public Bodies Directory + Complete HKIA Third Runway System (3RS) Coastline',
    highlightsZh: '接入地政總署 iGeoCom 官方政府及公營機構名錄，加入全港 999 個政府部門、法定機構、法院、民政／入境／運輸署牌照／勞工處辦事處、警署／消防／救護／懲教設施、郵政局及駐港領事館，逐一提供中英文地址、一按直撥電話、核心職能、開放時間及官網連結；同時修正離島區赤鱲角機場邊界，完整涵蓋香港國際機場三跑道系統（3RS）填海陸地與港珠澳大橋香港口岸。',
    highlightsEn: 'Integrated 999 official HK Government Departments, Statutory Bodies, Courts, Civic Service Offices (HAD/ImmD/TD/Labour), Disciplined Services, Post Offices & Consulates with bilingual addresses, clickable phone numbers, core functions, opening hours & official websites; updated Islands District coastline to include the complete HKIA Third Runway System (3RS) reclamation and HZMB HK Port.',
    items: [
      {
        type: 'feat',
        zh: '全港 999 個政府部門及公營機構（細分 7 類）：政府部門／合署 (130)、民政／入境／牌照／勞工 (125)、法定及公營機構如廉署／金管局／證監會／消委會／平機會／私隱署／申訴專員／積金局／醫管局 (82)、法院及司法機構 (20)、紀律部隊警署／消防／救護／懲教 (401)、郵政局 (119)、駐港領事館及代表處 (122)。',
        en: '999 HK Gov & Public Bodies across 7 sub-categories: Gov Depts/Offices (130), Civic/ImmD/TD/Labour (125), Statutory/Public Bodies (82), Courts (20), Police/Fire/Ambulance/CSD (401), Post Offices (119) & Consulates (122).',
      },
      {
        type: 'feat',
        zh: '完整部門詳情與萬能搜尋整合：點擊任何政府部門或機構圖示，即時顯示主要職能、開放／辦公時間、詳細地址、一按致電熱線、傳真及官網連結，並已納入左側全港萬能搜尋。',
        en: 'Rich detail cards with core functions, opening hours, bilingual address, clickable tel: hotline, fax & official website, fully searchable via the Left Panel universal search bar.',
      },
      {
        type: 'fix',
        zh: '完善香港國際機場（赤鱲角）三跑道系統界線：更新 `hk-18-districts.geojson` 離島區機場海岸線多邊形，完整包覆北跑道（07L/25R）三跑填海區、一號客運大樓及港珠澳大橋香港口岸，與地政總署底圖精準吻合。',
        en: 'Completed HKIA Third Runway System (3RS) boundary in hk-18-districts.geojson so Islands District coastline accurately encompasses the North Runway (07L/25R) reclamation, Terminal 1 & HZMB HK Port.',
      },
    ],
  },
  {
    version: 'v3.7.0',
    date: '2026-12-06',
    latest: false,
    titleZh: '全港大型活動自動化引擎（演唱會／跑賽／越野／體育）· 場地同步顯示活動 · 路線搜尋版面一鍵縮細睇地圖',
    titleEn: 'Automated HK Major Events Hub (Concerts, Running, Trail & Sports), Venue Event Cards & Shrinkable Route Drawer',
    highlightsZh: '全新全港大型活動自動化系統每 30 分鐘同步康文署開放數據、國際體育賽事、Fitz、HOSIN 及 Timable，一次過收錄當刻至未來 470 項演唱會、跑步比賽、越野賽、其他體育及文化盛事，詳列日期、時間、地點、交通、封路（配對運輸署實時交通消息）及人流預測；點選任何舉行場地亦自動顯示該處近期及未來活動；同時新增路線／車程／活動抽屜一鍵「縮細睇路線」功能，手機上可清晰飽覽地圖真實走線。',
    highlightsEn: 'Automated 30-minute refresh pipeline aggregating 470 current-to-future HK concerts, road running races, trail ultras, sports competitions & cultural events with full date, time, venue, public transport, road closures (cross-matched with live TD traffic), and crowd advisories; upcoming events now appear directly at every hosted venue; added 1-tap Shrink/Peek mode on Route Search, Journey Planner & Events drawers for unobstructed map viewing.',
    items: [
      {
        type: 'feat',
        zh: '全港大型活動自動化時間表（當刻至未來 470 項）：自動抓取康文署開放數據 XML、康文署大型國際體育活動、Fitz 運動時間表、HOSIN 跑步／越野日曆及 Timable 熱門演唱會，分類涵蓋演唱會／音樂會、跑步比賽、越野比賽、其他運動比賽及文化盛事，並隨時間自動過濾已結束活動。',
        en: 'Automated HK Major Events aggregator (470 current-to-future events) refreshed every 30 mins across LCSD Open Data XML, LCSD International Sports, Fitz, HOSIN & Timable.',
      },
      {
        type: 'feat',
        zh: '完整活動詳情（交通 · 封路 · 人流）：每項活動均顯示日期、時間、舉行地點、最近港鐵站與散場特別巴士交通指引、場地封路安排（並即時比對運輸署特別交通消息與道路工程）以及人流預測等級。',
        en: 'Rich event cards with Date, Time, Venue, MTR/Bus dispersal guide, Road Closures (cross-matched with live TD traffic news) & Crowd Level advisory.',
      },
      {
        type: 'feat',
        zh: '舉行場地同步顯示活動資訊：地圖直接顯示全港大型活動地標（可按分類篩選並點擊看詳情），點擊任何運動場、場館、大廈、商場或公園亦會於詳情抽屜自動列出「此地點近期及未來大型活動」。',
        en: 'Venue-level event integration: map displays clickable event markers by venue AND clicking any stadium, arena, building, mall or park automatically displays upcoming events hosted there.',
      },
      {
        type: 'ui',
        zh: '路線搜尋與車程面板支援「🗺️ 縮細睇路線」：選取巴士／小巴／港鐵路線後自動收合冗長搜尋欄並預設精簡高度，一按「縮細睇路線」或點擊頂部手把即可縮細至單行頂欄，手機瀏覽地圖真實路線零遮擋。',
        en: 'Route Search, Journey Planner & Events drawers now feature 1-tap Shrink/Peek mode and auto-collapse redundant search controls when inspecting a selected route on mobile & desktop.',
      },
    ],
  },
  {
    version: 'v3.6.0',
    date: '2026-12-06',
    latest: false,
    titleZh: '當眼天氣及暑熱警告橫幅 · 6 大城建商食宗教社福全港資料庫（含業主立案法團）· 全港萬能地址搜尋',
    titleEn: 'Prominent Weather & Heat Stress Warnings, 6 New Classified HK City Place Layers (w/ OC Status) & Universal HK Gov ALS Search',
    highlightsZh: '於介面最當眼頂部新增天文台天氣警告與勞工處工作暑熱警告實時橫幅；接入地政總署、土地註冊處、民政事務總署及食環署官方數據，一次過加入全港 49,415 幢分類樓宇（標明業主立案法團編號）、1,371 幢商業大廈、841 間分類商場、9,115 間食環署持牌食肆、1,968 間教會教堂廟宇及 1,394 間社福社工設施；並將搜尋欄升級為全港萬能搜尋（整合全部圖層＋政府地址資料庫 ALS 即時檢索）。',
    highlightsEn: 'Added high-visibility top banner & drawer status card for active HKO Weather Warnings and Labour Dept Heat Stress at Work Warning; integrated 6 official HK Gov datasets (49,415 buildings w/ Land Registry OC status, 1,371 commercial towers, 841 malls, 9,115 FEHD licensed restaurants, 1,968 religious places, 1,394 social welfare facilities); and upgraded search to cover every layer plus live HK Gov Address Lookup Service (ALS).',
    items: [
      {
        type: 'feat',
        zh: '當眼天氣警告＋工作暑熱警告橫幅：接駁天文台 `warnsum`/`swt` 及勞工處 `hsww.php`（黃／紅／黑工作暑熱警告），生效時於頁面最頂部高對比醒目橫幅與 KPI 列同步顯示，點擊即開啟詳情。',
        en: 'Prominent top alert strip & KPI badge for active HKO Weather Warnings, Special Weather Tips, and Labour Dept Heat Stress at Work Warning (Amber/Red/Black).',
      },
      {
        type: 'feat',
        zh: '全港 49,415 幢樓宇大廈（細分 6 類＋業主立案法團標示）：細分公屋、居屋／資助出售、私人屋苑、單幢私樓／唐樓、工廈／貨倉、村屋／洋房，並交叉核對土地註冊處法團名冊及民政總署，標明是否有業主立案法團（含註冊編號）或業主委員會，支援一鍵按類型及法團狀態篩選。',
        en: '49,415 HK buildings sub-typed into PRH, HOS, Private Estate, Single-Block, Industrial, and Village with Land Registry Owners\' Corporation (OC) & HAD Owners\' Committee status and filters.',
      },
      {
        type: 'feat',
        zh: '全港 1,371 幢商業大廈（5 類）與 841 間商場（5 類）：商廈細分甲級寫字樓、商業大廈、商貿／科技工廈、商住兩用及政府辦公大樓（同附法團狀態）；商場細分大型區域商場、港鐵商場、屋邨／領展商場、社區商場及主題特色商場。',
        en: '1,371 classified commercial/office towers (Grade A, Office, Trade/Tech, Mixed, Gov) and 841 classified shopping malls (Mega, MTR, Estate/Link, Community, Specialty).',
      },
      {
        type: 'feat',
        zh: '全港 9,115 間食環署持牌食肆（6 大菜系分類）：整合食環署 `LP_Restaurants` 官方持牌名冊與熟食市場，分類為中菜／酒樓／火鍋、茶餐廳／冰室／粉麵、快餐／連鎖、西餐／咖啡／烘焙、日韓／東南亞菜及小食／酒吧／茶飲，並顯示官方牌照類別、編號與有效期。',
        en: '9,115 official FEHD licensed restaurants & cooked food markets classified into 6 dining categories with licence type, licence number, and expiry date.',
      },
      {
        type: 'feat',
        zh: '全港 1,968 間教會／教堂／宗教地方（5 類）＋ 1,394 間社福與社工設施（5 類）：宗教細分基督教教會、天主教教堂、佛寺／精舍、道觀／廟宇／祠堂及清真寺／其他宗教；社福細分綜合家庭／社工支援 (IFSC)、社區中心／會堂、青少年／兒童中心、長者中心／安老院及復康支援。',
        en: '1,968 classified religious places (Protestant, Catholic, Buddhist, Taoist/Temple, Mosque/Other) and 1,394 social welfare facilities (IFSC/Social Work, Community Halls, Youth, Elderly, Rehab).',
      },
      {
        type: 'feat',
        zh: '全港萬能搜尋（擴展至全部可能性）：搜尋欄即時檢索全部區域／分區／校網、港鐵／輕鐵／巴士／小巴站、學校／醫院／診所／運動設施／油站／充電站／口岸、6 大城建商食宗教社福資料，並同步接駁香港政府官方地址搜尋服務 (ALS) 支援搜尋全港任何街道門牌與大廈。',
        en: 'Universal search expanded across every local transit, civic, and city-place dataset plus live Hong Kong Government Address Lookup Service (ALS) for any HK building or street address.',
      },
      {
        type: 'ui',
        zh: '港鐵鐵路線篩選改為左側面板按需要展開：移除地圖上方常駐浮動港鐵列，保留純淨地圖視野；於左側面板「港鐵路網」下按「揀線 ▾」即可隨時展開選擇單條／多條／全部 10 條鐵路線。',
        en: 'Moved MTR line selector to an on-demand collapsible panel inside the Left Control Panel (removed the always-visible floating bar on the map for a cleaner canvas).',
      },
    ],
  },
  {
    version: 'v3.5.0',
    date: '2026-12-06',
    latest: false,
    titleZh: '海岸線 18 區精確邊界 · 全 10 線不中斷路軌＋自由篩選 · 全圖層可點擊 · 運動場實時天氣 · 跨裝置觸控全面優化',
    titleEn: 'Coastline-Clipped 18 Districts, Continuous & Filterable 10 MTR Lines, All-Layer Clickable Pins, Sports Ground Live Weather & Cross-Device UX',
    highlightsZh: '依政府統計處／地政總署海岸線裁切全港 18 區邊界、修復荃灣線／東涌線／機場快線斷軌並新增單選／複選鐵路線、加強 CSDI＋OSRM 巴士／小巴無斷裂走線、全面開放全圖層（含體育館、運動場、24/7 健身及儲物櫃）點擊詳情，於全部田徑運動場加入實時天文台天氣及 AQHI 跑場狀況，並針對手機／平板／桌面跨裝置觸控與響應式排版全面升級。',
    highlightsEn: 'Coastline-clipped official 18 district boundaries, continuous unbroken geometries & interactive multi-select filtering for all 10 MTR lines, stricter CSDI terminus+stop-fit & OSRM gap-stitched bus/GMB polylines, clickable all-layer POI badges (including sports facilities), live HKO/EPD weather on all sports grounds, and cross-device responsive/touch UX polish.',
    items: [
      {
        type: 'feat',
        zh: '全港 18 區邊界沿真實海岸線曲線繪製：採用統計處／地政總署海岸線裁切邊界重建 `hk-18-districts.geojson`，海面誤差歸零（保留海域海峽與山脊線原法定直線段）。',
        en: 'Rebuilt 18 district polygons using official C&SD/LandsD coastline-clipped boundaries for natural curved shorelines with zero harbour water spillover.',
      },
      {
        type: 'fix',
        zh: '修復荃灣線／東涌線／機場快線斷軌＋新增可揀選鐵路線：全部 10 條港鐵路線重建為單一連續完整走線，並可在左側中樞及地圖懸浮列單選、複選或一鍵全選顯示特定港鐵線及實時列車。',
        en: 'Rebuilt all 10 MTR lines into continuous unbroken track geometries (fixing TWL/TCL/AEL breaks) and added single/multi/all MTR line filter pills on both Left Control Panel and floating map HUD.',
      },
      {
        type: 'fix',
        zh: '修正巴士／小巴路線斷線與走線偏差：為 CSDI 查詢加入中英文起終點名稱及全站貼合評分，若官方分段存在間隙自動以 OSRM 實景道路縫合為單一連續曲線走線。',
        en: 'Enhanced CSDI geometry selection with normalized terminus matching & all-stop fitting plus automatic OSRM road stitching for unbroken bus/minibus polylines.',
      },
      {
        type: 'fix',
        zh: '全部地圖圖示與體育設施皆可按下看詳情：建立獨立 `poiBadgePane` 圖層（高於 Canvas 圖層並阻止事件穿透），讓運動場、康文署體育館、24/7 Fitness、儲物櫃、診所、飲水機、油站、充電站、CCTV、幹線盾牌等所有標誌點擊即可開啟詳情卡片與彈窗。',
        en: 'Added dedicated poiBadgePane above canvas poiPane and click event stopPropagation so every POI badge across all categories (including LCSD sports centres, sports grounds, 24/7 Fitness, lockers, clinics, water stations, and trunk shields) opens popups & detail drawers reliably.',
      },
      {
        type: 'feat',
        zh: '全部田徑運動場內嵌實時天氣與跑場評估：於 21 個運動場彈窗及詳情抽屜即時顯示最近天文台氣溫站、濕度／UV、最近環保署 AQHI 空氣健康風險、生效天氣警告、練跑適宜度評估及 8 公里內最近實時天氣鏡頭。',
        en: 'Added live nearest HKO temperature, RH/UV, nearest EPD AQHI risk, active weather warnings, track running suitability summary, and nearest weather cam (<=8 km) to every Sports Ground popup and detail drawer.',
      },
      {
        type: 'feat',
        zh: '手機／平板／桌面跨裝置全面適配：加入 34px 觸控安全點擊區、Canvas 觸控容差優化、`100dvh` 動態視窗適配、`ResizeObserver` 即時地圖尺寸同步，以及小螢幕橫向滑動鐵路／幹線選擇列與底部安全邊距。',
        en: 'Cross-device responsive & touch polish with 34px touch-friendly hit wrappers, touch canvas tolerance, 100dvh mobile viewport support, ResizeObserver map resizing, touchstart menu dismissal, and single-row swipeable mobile selector bars.',
      },
    ],
  },
  {
    version: 'v3.4.1',
    date: '2026-12-06',
    latest: false,
    titleZh: '全港巴士／小巴路線真正按官方路面中心線繪製',
    titleEn: 'Official Hong Kong Road-Aligned Polylines for All Bus & Minibus Routes',
    highlightsZh: '修正搜尋或於站內點擊巴士／小巴路線時只連線相鄰站點的直線問題，全面接入香港政府 CSDI 運輸署官方巴士及專線小巴路面中心線幾何，並為港鐵巴士及後備路線加上方向導引與繞路防護的 OSRM 真實道路貼合。',
    highlightsEn: 'Upgraded bus & minibus route overlays from straight stop-to-stop chords to official HK CSDI Transport Department road-centerline geometries (KMB/LWB/CTB/NLB/GMB), plus bearing-guided detour-guarded OSRM road snapping for MTR Bus and fallbacks.',
    items: [
      {
        type: 'feat',
        zh: '九巴／龍運／城巴／嶼巴及綠色專線小巴路線全面接入政府 CSDI 運輸署官方路面中心線 GeoJSON，按方向、首尾站與沿途分站順序自動配對並描繪真實街道彎曲走線（含 `MultiLineString` 分段圓滑接合）。',
        en: 'Integrated official HK CSDI Transport Department Bus & GMB FeatureServer road-centerline geometries with directional & ordered-stop scoring and smooth multi-segment rendering.',
      },
      {
        type: 'feat',
        zh: '全港 26 條港鐵巴士路線及後備路線加入羅盤方向導引（Bearings）與單段繞路偵測防護的 OSRM 真實街道貼合，避免雙程分隔行車道誤判掉頭。',
        en: 'Added compass-bearing-guided, per-leg detour-guarded OSRM road snapping for MTR Bus routes and fallback routes, preventing median U-turn detours.',
      },
    ],
  },
  {
    version: 'v3.4.0',
    date: '2026-12-06',
    latest: false,
    titleZh: '站內點擊路線繼續瀏覽 · 官方新鮮巴士座標重建 · 非圓點特色圖層標示 · 10 線港鐵精確走線',
    titleEn: 'Clickable Station Route Drill-Down, Fresh Official Bus Stops, Themed Layer Pins & Exact 10-Line Rail Tracks',
    highlightsZh: '全面升級地圖與互動體驗：全部 10 條港鐵（含港島線複線迴圈）與 11 條輕鐵完全貼合彎曲路軌並升級跨站交匯膠囊圖示；點擊任何巴士/小巴/輕鐵/港鐵站內的路線即開啟完整沿線分站與地圖走線；由四大官方 API/CSV 新鮮重建 5,041 個方向準確巴士站；地圖各圖層換上非圓點特色幾何與主題圖標。',
    highlightsEn: 'Complete UX & precision upgrade: exact curved track alignment for all 10 MTR & 11 LRT lines with cross-station capsule interchanges; click any route inside Bus, GMB, LRT, or MTR drawers to inspect full route stops; 5,041 freshly rebuilt directional bus stops from official KMB/CTB/MTRB/NLB feeds; distinctive themed badges & 60fps directional canvas shapes.',
    items: [
      {
        type: 'feat',
        zh: '巴士站／小巴站／輕鐵站／港鐵站路線無縫接續瀏覽：點擊任何站點內的巴士（九巴/城巴/港鐵巴士/嶼巴）、專線小巴、輕鐵或港鐵路線，即直接開啟完整路線沿線分站、地圖彎曲走線、高亮「📍 目前車站」、來回切換與「← 返回」原站；點擊沿途分站可即時續看該站詳情。',
        en: 'Seamless station-to-route drill-down across all 7 operators (KMB/CTB/MTRB/NLB/GMB/MTR/LRT) with curved track overlays, current-stop auto-scroll & highlight, return button, and stop-by-stop browsing.',
      },
      {
        type: 'fix',
        zh: '全港 5,041 個巴士站由四大官方 API/CSV 新鮮重建與方向合併：直接從九巴、城巴、港鐵巴士 CSV 及新大嶼山巴士重新擷取 11,438 個原始站位座標（0 舊座標回退），並以並查集（Union-Find）精準合併同方向鄰近站牌及同名總站／交匯處，嚴守異側不誤併。',
        en: 'Freshly rebuilt hk-bus-stops.json from live KMB, CTB (2,567 stops, 0 fallback), MTR Bus CSV (675 stops), and NLB (66 routes) feeds with strict Union-Find same-direction & PTI merging into 5,041 accurate stops.',
      },
      {
        type: 'feat',
        zh: '特色非圓點地圖圖層標示：新增 60fps Canvas 矢量圖形（巴士帶方向箭嘴站牌、小巴菱形、學校六角形、便利店屋形、銀行／公廁圓角方塊、回收點三角形），並為停車場（P 字方牌）、電車直立牌、渡輪、輕鐵、油站、充電站（六角閃電）、運動場跑道（橢圓）、24/7 健身（24 徽章）、診所／藥房（醫療十字）、道路工程（黃黑警告三角）及飲水／停水（水滴形）換上專屬主題標示。',
        en: 'Distinctive non-dot map markers: 60fps directional bus signplates, diamonds, hexagons, triangles & storefront Canvas markers alongside themed P-signs, warning triangles, water droplets, stadium ovals, 24 badges, and medical crosses.',
      },
      {
        type: 'fix',
        zh: '10 條港鐵路軌完全貼合走線 ＋ 跨站交匯膠囊圖示：克服港島線複線同段並行（新增跨軌橋接）及跨分段間隔，110/110 相鄰站區間 100% 沿真實彎曲路軌繪製，並於轉車站顯示港鐵圖式雙色／多色跨站膠囊。',
        en: 'Verified 110/110 adjacent hops across all 10 MTR lines (including 16/16 ISL double-track loop hops) follow curved GeoJSON geometry with MTR-style interlocking transfer capsules.',
      },
    ],
  },
  {
    version: 'v3.3.1',
    date: '2026-12-06',
    latest: false,
    titleZh: '10 條港鐵完全貼合路軌走線 · 港鐵式跨站交匯轉乘膠囊圖示',
    titleEn: 'Exact 10-Line MTR Track Layout Alignment & Cross-Station Capsule Interchange Icons',
    highlightsZh: '重構多分段路軌圖形配對引擎（克服 MultiLineString 分段與長直段間隔），確保全部 10 條港鐵路線與 11 條輕鐵路線 100% 貼合實際彎曲路軌走線；並在主地圖及車程規劃將所有轉乘站升級為「跨站交匯式雙色／多色膠囊圖示」。',
    highlightsEn: 'Upgraded multi-chain MTR & LRT track graph routing so all 10 MTR lines and 11 Light Rail routes adhere 100% to curved real track layouts, and replaced single dots at all interchange hubs with MTR-style interlocking capsule icons.',
    items: [
      {
        type: 'fix',
        zh: '全部 10 條港鐵真實走線修復：於 clipMtrTrackSegment 內建立每 100m 加密＋跨分段橋接的路軌最短路徑圖（解決東鐵綫 40 段、東涌／機鐵／荃灣線跨分段導致的直線跳線問題），載入路線後即時沿真實鐵路彎軌繪製。',
        en: 'Fixed multi-chain rail clipping via densified track graphs with automatic cross-chain bridging (fixing EAL/TCL/AEL/TWL/SIL straight-line cuts) and synchronous rail geometry attachment.',
      },
      {
        type: 'feat',
        zh: '港鐵圖式跨站交匯轉乘膠囊圖示：全港港鐵多線轉車站及屯門／兆康／天水圍／元朗輕鐵轉乘站，以及車程規劃內的「港鐵轉線 / 輕鐵／巴士／小巴／電車轉乘站」全面改用雙色／多色聯鎖膠囊圖示。',
        en: 'Added MTR-style interlocking multi-color capsule icons at all heavy rail & Light Rail interchange hubs on the main map and labeled transfer capsules on journey overlays.',
      },
    ],
  },
  {
    version: 'v3.3.0',
    date: '2026-12-06',
    latest: false,
    titleZh: '混合交通智能規劃 · 輕鐵/港鐵免費轉乘 · 巴士/小巴/電車接駁',
    titleEn: 'Multimodal Mixed-Transport Planner & Official Light Rail ↔ MTR Free Interchange',
    highlightsZh: '車程／步行時間／車資計算全面升級混合交通規劃：支援輕鐵＋港鐵（屯門／兆康／天水圍／元朗八達通免費轉乘優惠 $5.8）、港鐵巴士 K 線免費轉乘、巴士＋港鐵、小巴＋港鐵、電車＋港鐵及直達輕鐵／電車真實彎曲軌跡繪製。',
    highlightsEn: 'Upgraded Journey Planner with multimodal mixed transfers: Light Rail ↔ MTR free Octopus interchange ($5.8 rebate at Tuen Mun / Siu Hong / Tin Shui Wai / Yuen Long), MTR Bus K-route free transfer, Bus/GMB/Tram + MTR combos, and real curved LRT/Tram/MTR/OSRM track rendering.',
    items: [
      {
        type: 'feat',
        zh: '輕鐵 ↔ 港鐵官方免費轉乘計算：於屯門、兆康、天水圍及元朗四大轉車站自動計算輕鐵減免 $5.8 優惠（$5.4–$5.8 區間全免），支援「輕鐵→港鐵」、「港鐵→輕鐵」及「輕鐵→屯馬綫→輕鐵」，並沿 96 條真實彎曲輕鐵路軌繪製。',
        en: 'Official Light Rail ↔ MTR free Octopus interchange (up to $5.8 rebate at Tuen Mun, Siu Hong, Tin Shui Wai & Yuen Long hubs), tracing all 96 curved OSM Light Rail tracks.',
      },
      {
        type: 'feat',
        zh: '多模式混合接駁與港鐵巴士免費轉乘：自動配對「巴士＋港鐵」、「專線小巴＋港鐵」、「電車＋港鐵」首末程轉乘，港鐵巴士 K 線自動免收接駁費（省 $5.1），並在地圖標示紫框「🔄 轉乘站」與分類篩選標籤。',
        en: 'Added Bus+MTR, GMB+MTR, and Tram+MTR mixed routes with automatic HK$0 MTR Bus K-route transfer rebate, mode chain pills, category filter tabs, and labeled transfer markers on map.',
      },
    ],
  },
  {
    version: 'v3.2.1',
    date: '2026-12-06',
    latest: false,
    titleZh: '電車 12 條 OSM 真實路軌重建 · 鐵路/巴士站周邊轉乘及銀行公廁便利店',
    titleEn: 'HK Tramways 12-Direction OSM Track Rebuild & Station/Stop Nearby Transit + Amenities Hub',
    highlightsZh: '全面以 OpenStreetMap 真實路軌重建全港 12 條雙向電車路線（解決原東/西行交錯飛線）；同時為所有港鐵、輕鐵、巴士、小巴、電車及渡輪站詳情卡加入「附近其他交通 + 銀行 / 公廁 / 便利店 / 藥房 / 飲水機」一鍵導覽與地圖疊加。',
    highlightsEn: 'Rebuilt all 12 directional HK Tramways tracks from real OpenStreetMap geometry (fixing E/W zigzag polylines) and added a Nearby Other Transit & Amenities Hub (banks, toilets, convenience stores, pharmacies, water stations) directly inside every MTR, LRT, Bus, GMB, Tram & Ferry detail drawer.',
    items: [
      {
        type: 'fix',
        zh: '重建 12 條雙向港島真實電車路軌：改由官方 OSM relation 串接（0.0m 斷點、全部 115 個電車站貼合路軌 ≤ 8.5m），完整沿堅尼地城、石塘咀、中上環、灣仔、跑馬地迴圈、銅鑼灣、北角春秧街及筲箕灣真實行車；實時電車改為單向迴圈巡航。',
        en: 'Rebuilt all 12 directional HK Tramways tracks from OSM relations (0.0m gap, all 115 tram stops within 8.5m), cleanly tracing Happy Valley, North Point Chun Yeung St, Causeway Bay & Western Market loops with forward-only live tram simulation.',
      },
      {
        type: 'feat',
        zh: '鐵路站與巴士站周邊生活圈：點擊任何港鐵、輕鐵、巴士、專線小巴、電車或渡輪站，即直接列出 300m / 500m / 800m 內的其他交通轉乘站（含實時空位停車場）及附近銀行分行、公廁、便利店/補給站、藥房與飲水機，一鍵定位或在地圖顯示。',
        en: 'Station & Bus Stop Nearby Hub: clicking any MTR, LRT, bus, GMB, tram or ferry stop displays nearby connecting transport (300m/500m/800m) plus banks, public toilets, convenience stores, pharmacies & water stations.',
      },
    ],
  },
  {
    version: 'v3.2.0',
    date: '2026-12-06',
    latest: false,
    titleZh: '導覽列架構重塑 · 精準路網/海道/突發座標 · 巴士目的地分區 · 口岸統一優化',
    titleEn: 'Navbar Restructure, Exact Road/Sea/Incident Routing, Bus Area Filters & Border Hub Unification',
    highlightsZh: '重構 6 大導覽分頁及下拉選單、實時車輛按交通圖層連動且嚴格貼合路軌與海上航道、49 條渡輪零穿越陸地、所有巴士站支援目的地分區篩選與分組、4 級交通意外精準地理編碼及整合口岸接駁卡片。',
    highlightsEn: 'Restructured 6-item dropdown navigation, transit-layer-linked & path-locked live vehicles, zero-land-crossing ferries, destination-area grouping at all bus stops, 4-tier HK incident geocoding, and unified border transit cards.',
    items: [
      {
        type: 'feat',
        zh: '頂部導覽列架構重塑與 KPI 修復：簡化為 6 大導覽（互動地圖、交通出行 ▾、城市監察 ▾、多區對比、智能選區、排名數據），修復英文 Border Pax 顯示為 1.04M、顯示天文台當日高低氣溫範圍，並統一單行防裁切 KPI 膠囊。',
        en: 'Restructured 6-tab TopBar with Transit & City Live dropdown popovers, fixed Border Pax formatting (1.04M), live HKO min-max temperature range, and compact non-clipping KPI chips.',
      },
      {
        type: 'feat',
        zh: '附近實時安全與停水電預警：「實時定位 · 附近所有設施」新增「🚨 附近突發」分頁、4 格安全速覽（停水範圍/停電/交通意外/工程）及一鍵在地圖繪製影響範圍半徑光環。',
        en: 'Added Nearby Safety & Utility Alerts tab and 4-tile monitor (Water Suspensions, Power Outages, Traffic Accidents, Roadworks) with 1-click affected-zone radius halos.',
      },
      {
        type: 'fix',
        zh: '全港 49 條渡輪航線零穿越陸地 & 口岸巴士站修正：使用 hk-18-districts 精確海岸線多邊形 A* 重算海道（0/49 條穿過陸地）；修正深圳灣嶼巴 152 等飄浮座標並合併 7 大口岸巴士總站為精確交匯處座標。',
        en: 'Rebuilt all 49 ferry fairways via exact vector-coastline A* (0/49 land crossings) and merged misplaced border port bus stops onto exact PTI coordinates.',
      },
      {
        type: 'fix',
        zh: '實時推算車輛改用道路/路軌鎖定 + 跟隨已開交通圖層：僅推算地圖上目前開啟的圖層（港鐵/輕鐵/巴士/小巴/電車/渡輪），並嚴格沿彎曲鐵路及上游街道插值移動。',
        en: 'Live estimated vehicles now follow enabled transit layers (MTR/LRT/Bus/GMB/Tram/Ferry) and lock onto curved tracks, tramways, ferries, and street segments.',
      },
      {
        type: 'feat',
        zh: '真實行人路 / 行車路 / 鐵路車程規劃：「車程/步行/車資計算」接入 OSRM 真實步行路網、行車路/過海隧道及分線彎曲港鐵路軌，動態重算步行米數、路面公里數與的士錶費。',
        en: 'Journey Planner now resolves real footpaths (OSRM routed-foot), roads (routed-car), and per-line curved MTR tracks with recalculated distances, durations, and taxi fares.',
      },
      {
        type: 'feat',
        zh: '所有巴士站目的地分區功能 & 口岸接駁統一：點擊任何巴士站即可按「目的地分區」篩選/分組路線；修復 12 個出入境口岸接駁交通欄位並統一多模式交通卡片設計。',
        en: 'Every bus stop detail drawer now groups & filters routes by destination area; fixed and unified border control point connecting transport cards.',
      },
      {
        type: 'fix',
        zh: '交通意外 4 級精準定位：以首句地標＋政府地理資訊服務 (ALS)＋Nominatim 取代模糊區中心與大範圍隨機偏移，並區分綠色「✅ 已解封」路段。',
        en: '4-tier incident geocoder combining exact HK landmarks, HK Gov ALS, and Nominatim eliminates cross-district misplacements and marks cleared lanes distinctly.',
      },
    ],
  },
  {
    version: 'v3.1.0',
    date: '2026-12-06',
    latest: false,
    titleZh: '城市實時情報 · 專線小巴 · 路線搜尋 · 車程車資 · 全面升級',
    titleEn: 'City Intelligence, Live GMB, Route Search, Journey Planner & Major Upgrades',
    highlightsZh: '加入城市突發停水電/意外/工程監察、9天預報鏡頭、專線小巴、全港路線搜尋、車程車資計算、油站消委會油價、推算車輛位置、自動GPS追蹤及幾何修正。',
    highlightsEn: 'Major 14-point upgrade spanning live GMB, route search, journey calculator, fuel/EV prices, weather cams, traffic/utility alerts, animated vehicles, auto GPS, LRT curves, and marine ferry lanes.',
    items: [
      {
        type: 'feat',
        zh: '綠色專線小巴 (GMB) 實時到站：收錄全港 4,776 個小巴站及接駁 data.etagmb.gov.hk 實時到站分鐘。',
        en: 'Live Green Minibus (GMB) arrivals across 4,776 stops via data.etagmb.gov.hk.',
      },
      {
        type: 'feat',
        zh: '全港交通路線搜尋：整合 2,296 條路線（九巴/城巴/小巴/港鐵/輕鐵/港鐵巴士），支援雙向切換、沿途車站、實時班次及車資預覽。',
        en: 'All-HK Route Search across 2,296 routes with bidirectional stop lists, fares, and map plotting.',
      },
      {
        type: 'feat',
        zh: '智能車程 / 步行時間 / 車資計算：自動比較港鐵、巴士/小巴、的士與步行方案，地點卡一鍵計算「由目前位置出發」。',
        en: 'Multimodal Journey, Walking & Fare Planner supporting MTR, bus, minibus, taxi, and walking legs.',
      },
      {
        type: 'feat',
        zh: '9 天天氣預報與實景鏡頭：接入天文台 fnd 9天預報、本港預測、警告、特別提示、鰂魚涌潮汐及 13 個實時天氣鏡頭。',
        en: 'HKO 9-Day Forecast, Local Outlook, Warnings, Tides, and 13 live HKO weather webcams.',
      },
      {
        type: 'feat',
        zh: '油站與充電站價目卡：收錄 211 個全港油站/LPG 站及 60 個 EV 充電站，即時顯示消委會 5 大油公司牌價與 EV 收費表。',
        en: '211 Petrol/LPG stations with live Consumer Council pump prices & 60 EV chargers with tariff specs.',
      },
      {
        type: 'feat',
        zh: '突發交通意外、道路維修、停水停電監察：結合運輸署特別消息 XML、道路工程座標、136 項水務署停水通告及電力事故監察。',
        en: 'Live Traffic Incidents, TD Roadworks, WSD Water Suspensions (136+), and Power Outage monitor.',
      },
      {
        type: 'feat',
        zh: '推算全港交通工具實時位置：在地圖平滑動態模擬港鐵、輕鐵、巴士、小巴及渡輪即時行駛位置。',
        en: 'Animated estimated vehicle positions for MTR, Light Rail, Bus, GMB, and Ferries.',
      },
      {
        type: 'feat',
        zh: '附近巴士目的地香港分區分類：於「我的位置」自動識別並按元朗、油尖旺、中環等香港地區篩選巴士路線。',
        en: 'Destination area classification pills (Yuen Long, YTM, Central, etc.) for nearby bus routes.',
      },
      {
        type: 'feat',
        zh: '頂部城市實時跑馬燈、7 大快捷情境模式及網站內置版本歷程 / 使用說明書。',
        en: 'Live City & Traffic Ticker Strip, 7 Quick Scenario Presets, and in-app Version History & User Guide.',
      },
      {
        type: 'fix',
        zh: '實時裝置 GPS 自動追蹤（watchPosition）：已授權後載入即自動隨裝置移動，支援地圖自動跟隨及方向箭嘴。',
        en: 'Continuous automatic watchPosition GPS tracking with panOnly map follow and heading beacon.',
      },
      {
        type: 'fix',
        zh: '修復輕鐵彎曲幾何與渡輪海上航道：輕鐵重建為 96 條真實彎曲 OSM 路軌鏈（1,771 頂點）；49 條渡輪航線全面繞行海上航道，零穿陸。',
        en: 'Rebuilt Light Rail OSM curvature (96 chains, 1,771 vertices) and 49 strict open-water ferry sea lanes.',
      },
    ],
  },
  {
    version: 'v2.8.0',
    date: '2026-12-06',
    titleZh: '同方向貼近巴士站智慧合併 & 自訂域名部署',
    titleEn: 'Same-Direction Curb Bus Stop Merging & Custom Domain Deployment',
    items: [
      {
        type: 'improve',
        zh: '智慧合併極近同方向路邊巴士站：按方位角差異 <= 45°、沿路距離 <= 42m 與橫向間距 <= 12m 合併（7,012 -> 5,586 精準方向站），保留對面線雙向不誤併。',
        en: 'Same-direction curb bus stop consolidation (7,012 -> 5,586 stops) preserving opposite-direction separation.',
      },
      {
        type: 'feat',
        zh: '完成 Vercel 正式站與自訂域名 hongkonganalysis.kingaihome.org 部署，與 GitHub Pages 雙站同步運作。',
        en: 'Deployed production app & serverless proxy on Vercel custom domain hongkonganalysis.kingaihome.org.',
      },
    ],
  },
  {
    version: 'v2.6.0',
    date: '2026-12-06',
    titleZh: '全 5 類急症分流輪候 · 統一地點詳情卡 · 附近即時交通',
    titleEn: 'All 5 A&E Triage Categories, Unified PoiDetailDrawer & Nearby Live ETAs',
    items: [
      {
        type: 'feat',
        zh: '公立醫院急症室顯示醫管局全部第 1 至第 5 類分流輪候時間及危殆/危急處理狀態。',
        en: 'Displayed all 5 HA A&E triage waiting times (Cat 1-5) and active critical/emergency indicators.',
      },
      {
        type: 'feat',
        zh: '新增 PoiDetailDrawer 統一地點詳情抽屜：點擊任何地圖標記即可查看完整資訊、港鐵接駁、步行距離及 Google Maps 導航。',
        en: 'Unified PoiDetailDrawer detail card on clicking any map POI, stop, hospital, school, or sensor.',
      },
      {
        type: 'feat',
        zh: '「我的位置」直接載入最近港鐵、KMB/CTB/NLB/港鐵巴士、輕鐵、電車、渡輪全部實時班次與車費。',
        en: 'Inline multi-modal live ETAs and fare summaries directly inside My Location drawer.',
      },
    ],
  },
  {
    version: 'v2.4.0',
    date: '2026-12-05',
    titleZh: '1–10 號幹線實景幾何 · 機場航班 · 口岸實時人流',
    titleEn: 'Routes 1-10 OSM Geometry, HKIA Live Flights & ImmD Border Flow',
    items: [
      {
        type: 'feat',
        zh: '接駁入境處 12 個出入境口岸輪候狀態與人流統計，以及香港國際機場實時離港/抵港航班與 67 條機場巴士路線。',
        en: 'Added 12 ImmD border control points live flow and HKIA live flights + 67 airport buses.',
      },
      {
        type: 'fix',
        zh: '採用 3,884 段真實 OSM 高速公路重建 1–10 號策略性幹線，支援單選/組合顯示與運輸署實時車速色彩模式；港鐵全 10 線改用完整彎曲路軌。',
        en: 'Rebuilt Routes 1-10 from 3,884 OSM ways (with live speed mode) and full-curvature 10 MTR lines.',
      },
      {
        type: 'feat',
        zh: '加入全部 26 條港鐵巴士路線 (299 站) 及實時到站、轉乘免費提示。',
        en: 'Added all 26 MTR Bus routes (299 stops) with live ETAs and free interchange info.',
      },
    ],
  },
  {
    version: 'v2.0.0',
    date: '2026-12-05',
    titleZh: '五大民生分類中樞 · 診所實時開診 · 學校 · 跑步路線',
    titleEn: '5-Hub Control Panel, Live Clinic Hours, EDB Schools & Running/Hiking Trails',
    items: [
      {
        type: 'feat',
        zh: '全新五大中樞（交通、運動、學校、醫療、民生），加入「現正開診」香港時間實時診所篩選與 13 間私家醫院資料。',
        en: '5-Hub sidebar architecture with HKT open-now clinic status and 13 private hospitals.',
      },
      {
        type: 'feat',
        zh: '收錄 2,495 間教育局學校及校網、160 間 24/7 Fitness 分店、74 條跑步及行山路線、1,621 公廁、353 飲水機、1,051 銀行及 1,013 TD CCTV。',
        en: 'Added 2,495 EDB schools, 160 24/7 Fitness clubs, 74 run/hike trails, 1,621 toilets, 353 water stations, 1,051 banks, and 1,013 CCTV.',
      },
    ],
  },
  {
    version: 'v1.0.0',
    date: '2026-12-05',
    titleZh: 'HK InfoMap Pro 創始版本上線',
    titleEn: 'Initial Release of HK InfoMap Pro',
    items: [
      {
        type: 'feat',
        zh: '建立 3 大區域 / 18 區 / 54 分區地理分析架構、地政總署雙語底圖、天文台/環保署/醫管局實時 API、多區對比雷達圖、智能選區、數據排名與地圖測距工具。',
        en: 'Launched 3R/18D/54Sub GIS map with LandsD tiles, live HKO/EPD/HA APIs, Compare Radar, Smart Finder, Analytics, and Distance Ruler.',
      },
    ],
  },
];

export const QUICK_GUIDE_SECTIONS = [
  {
    emoji: '🗺️',
    titleZh: '1. 主介面與快捷情境預設',
    titleEn: '1. Main Workspace & Scenario Presets',
    stepsZh: [
      '左側「快捷情境模式」可一鍵切換：總覽、交通實時、天氣預報、意外/停水電、醫療急症、油站/充電、口岸機場，即時開關對應圖層。',
      '頂部藍色 KPI 列與「實時資訊跑馬燈」顯示全港人口、氣溫、AQHI、急症平均輪候、油價與最新突發交通消息，點擊即跳轉對應面板。',
      '地圖分層支援切換「三大區域 / 十八區 / 54 分區」，並提供地政總署地圖、地政航拍、Carto 淺色/深色及 OSM 底圖。',
    ],
    stepsEn: [
      'Use Quick Scenario Presets in the left sidebar to switch curated layer bundles with 1 click.',
      'Click any pill in the top KPI ribbon or Live City Ticker to open Weather, Alerts, Airport, Borders, or Route Search.',
      'Switch geographic granularity across 3 Regions, 18 Districts, and 54 Sub-Districts, plus 5 basemap styles.',
    ],
  },
  {
    emoji: '🛰️',
    titleZh: '2. 自動實時定位與附近巴士分區篩選',
    titleEn: '2. Live GPS Tracking & Nearby Bus Area Filter',
    stepsZh: [
      '點擊「我的位置」授權 GPS 後，系統會持續追蹤裝置移動並顯示移動速度與方向；拖曳地圖可暫停跟隨，點「跟隨地圖」即恢復置中。',
      '「我的位置」抽屜會自動同時載入最近港鐵、KMB/CTB/NLB/港鐵巴士、綠色專線小巴、輕鐵及渡輪的實時到站與收費。',
      '在最近巴士站上方點選「元朗/天水圍」、「油尖旺」、「中環/西環」等地區膠囊，即可按目的地方向篩選路線。',
    ],
    stepsEn: [
      'Tap My Location to start continuous watchPosition tracking; dragging the map pauses auto-follow until toggled back.',
      'The drawer shows nearby MTR, Bus, Green Minibus (GMB), Light Rail, Tram & Ferry ETAs and fares automatically.',
      'Filter nearby bus ETAs by HK destination area pills (e.g., Yuen Long, Yau Tsim Mong, Central).',
    ],
  },
  {
    emoji: '🚌',
    titleZh: '3. 全港路線搜尋與車程/步行/車資計算',
    titleEn: '3. All-HK Route Search & Journey/Fare Calculator',
    stepsZh: [
      '按「🔍 搜尋路線」輸入路線號或地名（如 968、A21、1 號小巴、屯馬線），可切換方向並於地圖畫出完整車站及路線軌跡。',
      '按「🧭 車程車資」選擇起點（支援一鍵「我的實時位置」）及終點，或於任何地點詳情卡按「🧭 計算車程/車資」，立即獲得港鐵、直達巴士/小巴、的士與步行的步程時間、總耗時及估算車資。',
      '開啟「🛰️ 推算車輛位置」可於地圖即時觀看各交通工具動態行駛位置。',
    ],
    stepsEn: [
      'Open Routes Search to query 2,296 KMB, CTB, GMB, MTR, Light Rail, and MTR Bus lines, flip direction, and inspect stops.',
      'Open Journey & Fare Calculator (or tap "Journey & Fare" inside any POI card) to compare MTR, Bus/GMB, Taxi, and Walking times and costs.',
      'Toggle Live Vehicles on the map HUD to watch animated estimated vehicle positions moving along routes.',
    ],
  },
  {
    emoji: '🚨',
    titleZh: '4. 突發意外、停水停電、油價與 9 天天氣',
    titleEn: '4. Traffic/Utility Alerts, Fuel Prices & 9-Day Weather',
    stepsZh: [
      '點「🌦️ 天氣預報」可查閱天文台 9 天溫度/濕度/降雨概率、生效警告、今日潮汐及 13 個實景天氣鏡頭。',
      '點「🚨 意外/停水電」檢視運輸署最新交通意外、爆水管、封路、道路維修工程座標、隧道即時車程，以及水務署停水名單與電力異常。',
      '開啓「油站 / EV 充電站」圖層後點擊地圖油站，可對照消委會五大油公司（Shell/Esso/Caltex/中石化/中石油）官方無鉛汽油與柴油最新牌價。',
    ],
    stepsEn: [
      'Forecast drawer provides HKO 9-Day Outlook, active warnings, Quarry Bay tides, and 13 live webcams.',
      'Alerts drawer aggregates TD accidents, roadworks, tunnel journey times, WSD water suspensions, and power status.',
      'Click any Petrol or EV pin to check Consumer Council pump prices across 5 brands or EV charger speeds and tariffs.',
    ],
  },
  {
    emoji: '📊',
    titleZh: '5. 多區對比、智能選區、數據排名與測距',
    titleEn: '5. Compare, Smart Finder, Analytics & Spatial Ruler',
    stepsZh: [
      '「多區對比」可並排比較最多 4 個區域/18區/分區的人口、收入、呎價、租金回報及民生配套，並匯出 CSV / JSON。',
      '「智能選區」輸入置業/租樓預算、重視交通或小學校網條件，系統即為您評分推薦最適合的香港社區。',
      '左側工具欄底部「地圖距離測量工具」可於地圖連續點選多點，即時計算距離（米 / 公里）。',
    ],
    stepsEn: [
      'Compare up to 4 Regions, Districts, or Sub-Districts via radar charts, bars, delta tables, and CSV/JSON export.',
      'Use Smart Finder with buy/rent budgets, transit proximity, or primary school nets to rank ideal HK neighborhoods.',
      'Activate the Distance Ruler at the bottom of the left panel to measure multi-point distances anywhere in HK.',
    ],
  },
];
