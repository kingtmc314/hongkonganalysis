/**
 * Official HK CEDD (Civil Engineering and Development Department) 1:100,000 Geological Map
 * metadata dictionary covering all 51 official Geol_Type rock codes, 7 rock categories,
 * fault types, and 5 historic major mines.
 */

export const GEOLOGY_GROUPS = [
  {
    id: 'volcanic_k',
    zh: '早白堊世火山岩（世界地質公園岩柱）',
    en: 'Early Cretaceous Volcanics (Geopark Columns)',
    color: '#f97316',
    eraZh: '約 1.40–1.43 億年前',
  },
  {
    id: 'volcanic_j',
    zh: '侏羅紀火山岩（大帽山／大嶼山群）',
    en: 'Jurassic Volcanics (Tai Mo Shan / Lantau)',
    color: '#9333ea',
    eraZh: '約 1.46–1.65 億年前',
  },
  {
    id: 'granite',
    zh: '花崗岩及侵入岩（維港／獅子山／長洲）',
    en: 'Granite & Plutonic Intrusions',
    color: '#f43f5e',
    eraZh: '約 1.40–1.64 億年前',
  },
  {
    id: 'sedimentary_old',
    zh: '古生代古沉積岩（4億年泥盆紀／石炭紀／二疊紀）',
    en: 'Palaeozoic Sediments (400–250 Ma)',
    color: '#0d9488',
    eraZh: '約 2.5–4.0 億年前',
  },
  {
    id: 'sedimentary_young',
    zh: '白堊紀紅層及古近紀頁岩（赤洲／八仙嶺／東平洲）',
    en: 'Cretaceous Red Beds & Paleogene Shale',
    color: '#dc2626',
    eraZh: '約 5,500 萬–1 億年前',
  },
  {
    id: 'quaternary',
    zh: '第四紀沖積平原及表層沉積物',
    en: 'Quaternary Alluvium & Superficial Deposits',
    color: '#eab308',
    eraZh: '近 260 萬年至今',
  },
  {
    id: 'reclamation',
    zh: '現代填海造地（人工填土）',
    en: 'Artificial Fill / Reclamation',
    color: '#64748b',
    eraZh: '19 世紀至今',
  },
];

export const GEOLOGY_GROUP_BY_ID = Object.fromEntries(GEOLOGY_GROUPS.map((g) => [g.id, g]));

const UNIT_OVERRIDES = {
  // Artificial Fill & Quaternary
  R: {
    group: 'reclamation',
    nameZh: '填海土地（人工填土）',
    nameEn: 'Reclamation / Artificial Fill',
    eraZh: '現代（1841–2000 年）',
    eraEn: 'Modern (1841–2000)',
    rockZh: '海砂、花崗岩碎石及工程填土',
    rockEn: 'Marine sand, crushed rock & engineered fill',
    descZh: '香港百多年來沿維港兩岸、西九龍、啟德、赤鱲角機場、將軍澳及沙田填海開拓的土地，承載全港主要商貿核心及基建。',
  },
  R_POST2000: {
    group: 'reclamation',
    color: '#475569',
    nameZh: '2000 年後新填海造地（人工填土）',
    nameEn: 'Post-2000 Modern Reclamation Fill',
    eraZh: '現代（2000–2024 年）',
    eraEn: 'Modern (2000–2024)',
    rockZh: '深層水泥拌合／非浚挖式海砂與工程填土',
    rockEn: 'DCM non-dredged marine sand & engineered fill',
    descZh: '因 CEDD 1:100,000 官方地質圖於 2000 年測繪出版，此補全圖層涵蓋 2000 年後完成的大型填海土地（竹篙灣迪士尼、機場三跑、港珠澳大橋口岸島、東涌東、中環灣仔繞道及屯赤連接路人工島）。',
  },
  Q: {
    group: 'quaternary',
    nameZh: '第四紀表層沉積物（沖積平原／海相泥沙）',
    nameEn: 'Quaternary Superficial Deposits',
    eraZh: '第四紀（近 260 萬年）',
    eraEn: 'Quaternary (<2.6 Ma)',
    rockZh: '沖積黏土、粉砂、河砂、礫石及海灘沙',
    rockEn: 'Alluvial clay, silt, sand, gravel & beach deposits',
    descZh: '分布於元朗、天水圍、粉嶺、上水及各山谷河流低地，為香港最肥沃的農耕與濕地平原（如米埔、南生圍）。',
  },

  // Paleogene (Youngest bedrock in HK)
  Ep: {
    group: 'sedimentary_young',
    color: '#0284c7',
    nameZh: '平洲組（香港最年輕基岩）',
    nameEn: 'Ping Chau Formation',
    eraZh: '古近紀始新世（約 5,500 萬年前）',
    eraEn: 'Paleogene Eocene (~55 Ma)',
    rockZh: '薄層鈣質粉砂岩、白雲質粉砂岩及頁岩',
    rockEn: 'Thinly bedded calcareous siltstone & shale',
    descZh: '僅出露於東平洲，由古代鹹水湖逐層沉積而成，呈千層頁狀奇觀（「更樓石」、「龍落水」），並曾出土古植物與昆蟲化石。',
  },

  // Cretaceous Red Beds
  Kp: {
    group: 'sedimentary_young',
    nameZh: '赤洲組／八仙嶺組（白堊紀紅層丹霞）',
    nameEn: 'Port Island / Pat Sin Leng Formation',
    eraZh: '白堊紀（約 1 億年前）',
    eraEn: 'Cretaceous (~100 Ma)',
    rockZh: '赤紅色礫岩、含礫砂岩及粉砂岩',
    rockEn: 'Reddish-brown conglomerate, sandstone & siltstone',
    descZh: '在炎熱乾旱古氣候下經氧化鐵染色而成赤紅色，構成八仙嶺山脊及赤洲「海上丹霞」；赤洲更發現香港首塊白堊紀恐龍骨骼化石！',
  },
  Ki: {
    group: 'sedimentary_young',
    nameZh: '赤洲組紅層沉積岩',
    nameEn: 'Port Island Red Bed Strata',
    eraZh: '白堊紀（約 1 億年前）',
    eraEn: 'Cretaceous (~100 Ma)',
    rockZh: '赤紅色砂岩與礫岩',
    rockEn: 'Red sandstone & conglomerate',
    descZh: '出露於大鵬灣及印洲塘東緣的赤紅沉積岩，記錄華南白堊紀盆地河流沖積環境。',
  },

  // Early Cretaceous Supervolcano Columns (UNESCO Global Geopark!)
  Kkh: {
    group: 'volcanic_k',
    nameZh: '糧船灣組（世界地質公園六角形火山岩柱）',
    nameEn: 'High Island Formation (Hexagonal Columns)',
    eraZh: '早白堊世（約 1.40 億年前）',
    eraEn: 'Early Cretaceous (~140 Ma)',
    rockZh: '細粒流紋質晶屑凝灰岩（六角柱狀節理）',
    rockEn: 'Fine-ash vitric rhyolitic tuff (hexagonal columns)',
    descZh: '糧船灣超級火山最後一次大噴發冷卻收縮形成全球罕見的酸性流紋質六角形火山岩柱，涵蓋萬宜水庫東壩、破邊洲及果洲群島。',
  },
  Kkw: {
    group: 'volcanic_k',
    nameZh: '滘西洲火山岩群（西貢／清水灣凝灰岩）',
    nameEn: 'Kau Sai Chau Volcanic Group',
    eraZh: '早白堊世（約 1.41 億年前）',
    eraEn: 'Early Cretaceous (~141 Ma)',
    rockZh: '流紋質凝灰岩、流紋岩熔岩及火山角礫岩',
    rockEn: 'Rhyolitic tuff, lava & volcanic breccia',
    descZh: '覆蓋西貢半島、橋咀洲、滘西洲及清水灣一帶，質地堅硬抗侵蝕，塑造出西貢壯麗的半島、海蝕洞與連島沙洲地貌。',
  },
  Kku: {
    group: 'volcanic_k',
    nameZh: '早白堊世上部火山岩組',
    nameEn: 'Upper Early Cretaceous Volcanics',
    eraZh: '早白堊世（約 1.41 億年前）',
    eraEn: 'Early Cretaceous (~141 Ma)',
    rockZh: '流紋質凝灰岩與角礫凝灰岩',
    rockEn: 'Rhyolitic tuff & tuff-breccia',
    descZh: '出露於港島南及東南部的高抗侵蝕火山岩，形成海岸峭壁與海蝕拱。',
  },
  Kk: {
    group: 'volcanic_k',
    nameZh: '早白堊世火山沉積岩',
    nameEn: 'Early Cretaceous Volcaniclastic Rocks',
    eraZh: '早白堊世（約 1.40 億年前）',
    eraEn: 'Early Cretaceous (~140 Ma)',
    rockZh: '凝灰質砂岩與流紋質凝灰岩',
    rockEn: 'Tuffaceous sandstone & rhyolitic tuff',
    descZh: '見於新界東北邊境，記錄火山噴發間歇期的湖泊與河流沉積。',
  },

  // Repulse Bay Volcanic Group
  Krd: {
    group: 'volcanic_k',
    nameZh: '淺水灣火山岩群（港島／太平山凝灰岩）',
    nameEn: 'Repulse Bay Volcanic Group (Mount Davis Fm)',
    eraZh: '早白堊世（約 1.43 億年前）',
    eraEn: 'Early Cretaceous (~143 Ma)',
    rockZh: '粗粒至細粒凝灰岩與流紋岩',
    rockEn: 'Coarse to fine ash tuff & rhyolite',
    descZh: '構成太平山、摩星嶺及港島西南部主要山脊，質地極堅硬，是港島背山面海陡峭地形的骨架。',
  },
  Krm: {
    group: 'volcanic_k',
    nameZh: '淺水灣火山岩群（馬鞍山／西貢組）',
    nameEn: 'Repulse Bay Volcanic Group (Mang Kung Uk / Ma On Shan)',
    eraZh: '早白堊世（約 1.43 億年前）',
    eraEn: 'Early Cretaceous (~143 Ma)',
    rockZh: '凝灰岩、凝灰質粉砂岩及火山角礫岩',
    rockEn: 'Tuff, tuffaceous siltstone & breccia',
    descZh: '分布於西貢、將軍澳北及馬鞍山南麓，多見壯觀流紋構造與山脊岩壁。',
  },
  Krl: {
    group: 'volcanic_k',
    nameZh: '淺水灣火山岩群（糧船灣西／大灘海組）',
    nameEn: 'Repulse Bay Volcanic Group (Long Harbour Fm)',
    eraZh: '早白堊世（約 1.43 億年前）',
    eraEn: 'Early Cretaceous (~143 Ma)',
    rockZh: '粗粒晶屑凝灰岩',
    rockEn: 'Coarse ash crystal tuff',
    descZh: '廣布於西貢北、赤徑、蚺蛇尖及大灘海一帶，形成全港最陡峻的尖峰（蚺蛇尖 468m）。',
  },
  Kra: {
    group: 'volcanic_k',
    nameZh: '淺水灣火山岩群（香港仔／南區組）',
    nameEn: 'Repulse Bay Volcanic Group (Ap Lei Chau Fm)',
    eraZh: '早白堊世（約 1.43 億年前）',
    eraEn: 'Early Cretaceous (~143 Ma)',
    rockZh: '細粒條帶狀流紋質凝灰岩',
    rockEn: 'Fine ash vitric tuff with flow banding',
    descZh: '分布於香港仔、鴨脷洲、淺水灣、赤柱與鶴咀，海岸線常見海蝕洞（如鶴咀蟹洞）。',
  },
  Krc: {
    group: 'volcanic_k',
    nameZh: '淺水灣火山岩群（清水灣／將軍澳組）',
    nameEn: 'Repulse Bay Volcanic Group (Clear Water Bay Fm)',
    eraZh: '早白堊世（約 1.43 億年前）',
    eraEn: 'Early Cretaceous (~143 Ma)',
    rockZh: '流紋岩熔岩、凝灰岩及角礫岩',
    rockEn: 'Rhyolite lava, tuff & breccia',
    descZh: '構成釣魚翁、清水灣半島及將軍澳東側山巒，熔岩流紋極具層次感。',
  },

  // Lion Rock Suite Granite (Victoria Harbour & Kowloon Basin!)
  Klk: {
    group: 'granite',
    nameZh: '九龍花崗岩（獅子山岩套）',
    nameEn: 'Kowloon Granite (Lion Rock Suite)',
    eraZh: '早白堊世（約 1.40 億年前）',
    eraEn: 'Early Cretaceous (~140 Ma)',
    rockZh: '中粒黑雲母花崗岩',
    rockEn: 'Medium-grained biotite granite',
    descZh: '支撐整個九龍半島、維多利亞港海床及中環至北角北岸！因花崗岩較周邊火山岩容易風化，經千萬年侵蝕凹陷成深水維多利亞港與平坦市區。',
  },
  Klt: {
    group: 'granite',
    nameZh: '獅子山岩套花崗岩（九龍東／沙田花崗岩）',
    nameEn: 'Lion Rock Suite Granite (Sha Tin / Kowloon East)',
    eraZh: '早白堊世（約 1.40 億年前）',
    eraEn: 'Early Cretaceous (~140 Ma)',
    rockZh: '中至細粒花崗岩',
    rockEn: 'Medium- to fine-grained granite',
    descZh: '分布於獅子山、觀塘、鯉魚門、茶果嶺與沙田一帶，歷史上曾是香港優質建築花崗岩採石場核心。',
  },
  Klp: {
    group: 'granite',
    nameZh: '蒲台花崗岩（獅子山岩套）',
    nameEn: 'Po Toi Granite',
    eraZh: '早白堊世（約 1.40 億年前）',
    eraEn: 'Early Cretaceous (~140 Ma)',
    rockZh: '粗粒斑狀黑雲母花崗岩',
    rockEn: 'Coarse-grained megacrystic granite',
    descZh: '見於蒲台島及香港最南端島嶼，風化雕琢出「佛手岩」、「靈龜上山」及「僧人石」等奇岩怪石。',
  },

  // Palaeozoic Oldest Rocks
  Db: {
    group: 'sedimentary_old',
    color: '#7c3aed',
    nameZh: '黃竹角咀組（香港最古老地層）',
    nameEn: 'Bluff Head Formation (Oldest Rocks in HK)',
    eraZh: '泥盆紀（約 4 億年前）',
    eraEn: 'Devonian (~400 Ma)',
    rockZh: '石英砂岩、礫岩及粉砂岩',
    rockEn: 'Quartz sandstone, conglomerate & siltstone',
    descZh: '香港已知最古老岩石！出露於吐露海峽北岸黃竹角咀，曾發現 4 億年前古盾皮魚化石，並經地殼構造擠壓形成著名「鬼手岩」。',
  },
  Csl: {
    group: 'sedimentary_old',
    nameZh: '新田群／落馬洲組（含元朗大理岩）',
    nameEn: 'San Tin Group / Lok Ma Chau Formation',
    eraZh: '石炭紀（約 3.5–3.0 億年前）',
    eraEn: 'Carboniferous (~350–300 Ma)',
    rockZh: '變質粉砂岩、石英岩、石墨片岩及大理岩',
    rockEn: 'Metasiltstone, quartzite & Yuen Long Marble',
    descZh: '分布於元朗、天水圍、落馬洲及屯門西北，地底深處蘊藏著名的「元朗大理岩」溶洞岩層，是新界西北樓宇樁基工程的關鍵地質課題。',
  },
  Pt: {
    group: 'sedimentary_old',
    nameZh: '吐露港組（馬屎洲二疊紀沉積岩）',
    nameEn: 'Tolo Harbour Formation',
    eraZh: '二疊紀（約 2.8 億年前）',
    eraEn: 'Permian (~280 Ma)',
    rockZh: '粉砂岩、泥岩、砂岩及石英脈',
    rockEn: 'Siltstone, mudstone & quartz veins',
    descZh: '主要見於吐露港馬屎洲及丫洲，富含二疊紀腕足類、雙殼類及珊瑚等古海洋化石，並展現教科書級褶皺與斷層構造。',
  },

  // Jurassic Volcanics & Intrusives
  Jtm: {
    group: 'volcanic_j',
    nameZh: '大帽山組（荃灣火山岩群）',
    nameEn: 'Tai Mo Shan Formation',
    eraZh: '晚侏羅世（約 1.64 億年前）',
    eraEn: 'Late Jurassic (~164 Ma)',
    rockZh: '粗粒晶屑凝灰岩',
    rockEn: 'Coarse ash crystal tuff',
    descZh: '構成香港最高峰大帽山（957 米）及大刀屻、八仙嶺西側山脈，為古死火山遺蹟，極其堅硬耐磨。',
  },
  Jts: {
    group: 'volcanic_j',
    nameZh: '城門組（荃灣火山岩群）',
    nameEn: 'Shing Mun Formation',
    eraZh: '晚侏羅世（約 1.64 億年前）',
    eraEn: 'Late Jurassic (~164 Ma)',
    rockZh: '凝灰岩、凝灰質砂岩與火山礫岩',
    rockEn: 'Tuff, tuffaceous sandstone & breccia',
    descZh: '分布於城門水塘、荃灣北及大帽山南麓，記錄古代火山噴發與湖盆沉積交錯的時期。',
  },
  Jty: {
    group: 'volcanic_j',
    nameZh: '大嶼山／屯門組火山岩',
    nameEn: 'Tuen Mun / Yim Tin Tsai Formation',
    eraZh: '中至晚侏羅世（約 1.64 億年前）',
    eraEn: 'Mid–Late Jurassic (~164 Ma)',
    rockZh: '安山岩、凝灰岩及火山角礫岩',
    rockEn: 'Andesite, crystal tuff & breccia',
    descZh: '分布於屯門、青山及大嶼山周邊，為香港較早期的中生代火山岩活動產物。',
  },
  Jml: {
    group: 'volcanic_j',
    nameZh: '大嶼山火山岩群（鳳凰山／大東山）',
    nameEn: 'Lantau Volcanic Group',
    eraZh: '晚侏羅世（約 1.46 億年前）',
    eraEn: 'Late Jurassic (~146 Ma)',
    rockZh: '流紋質凝灰岩、熔岩及斑岩岩脈',
    rockEn: 'Rhyolitic tuff, lava & porphyry dykes',
    descZh: '構成全港第二高峰鳳凰山（934m）及第三高峰大東山（869m），屬大嶼山古火山口遺蹟。',
  },
  Jmt: {
    group: 'granite',
    nameZh: '大埔花崗閃長岩（大帽山／新界中）',
    nameEn: 'Tai Po Granodiorite',
    eraZh: '晚侏羅世（約 1.64 億年前）',
    eraEn: 'Late Jurassic (~164 Ma)',
    rockZh: '中粒花崗閃長岩',
    rockEn: 'Medium-grained granodiorite',
    descZh: '香港最古老的大型深成侵入岩之一，見於大埔、荃灣及城門一帶，呈灰白色、含豐富黑雲母與角閃石。',
  },
  Jko: {
    group: 'granite',
    nameZh: '侏羅紀花崗岩（葵涌／南丫岩套）',
    nameEn: 'Lamma / Kwai Chung Suite Granite',
    eraZh: '晚侏羅世（約 1.60 億年前）',
    eraEn: 'Late Jurassic (~160 Ma)',
    rockZh: '中至粗粒黑雲母花崗岩',
    rockEn: 'Medium- to coarse-grained biotite granite',
    descZh: '廣布於青山、深井、汀九、青衣、大嶼山東及南丫島，青山一帶經強烈風化形成「菠蘿山香港大峽谷」。',
  },
  Jkd: {
    group: 'granite',
    nameZh: '晚侏羅世斑狀花崗岩及石英二長岩',
    nameEn: 'Late Jurassic Porphyritic Granite & Monzonite',
    eraZh: '晚侏羅世（約 1.55–1.60 億年前）',
    eraEn: 'Late Jurassic (~155–160 Ma)',
    rockZh: '細粒至中粒花崗岩／二長岩',
    rockEn: 'Fine- to medium-grained granite / monzonite',
    descZh: '廣泛侵入於新界西及離島花崗岩體內，常見大型長石斑晶與球狀風化巨石。',
  },
};

/**
 * Resolve ANY of the 51 official CEDD 1:100,000 Geol_Type codes into rich bilingual metadata.
 */
export function resolveGeologyUnit(code = '') {
  const c = String(code || '').trim();
  if (UNIT_OVERRIDES[c]) {
    const u = UNIT_OVERRIDES[c];
    const grp = GEOLOGY_GROUP_BY_ID[u.group] || GEOLOGY_GROUPS[0];
    return { code: c, color: u.color || grp.color, ...u };
  }

  // Fallback smart classification by official CEDD prefix convention
  if (c.startsWith('Kr')) {
    return {
      code: c,
      group: 'volcanic_k',
      color: GEOLOGY_GROUP_BY_ID.volcanic_k.color,
      nameZh: `淺水灣火山岩群（${c} 單元）`,
      nameEn: `Repulse Bay Volcanic Group (${c})`,
      eraZh: '早白堊世（約 1.43 億年前）',
      eraEn: 'Early Cretaceous (~143 Ma)',
      rockZh: '流紋質凝灰岩及熔岩',
      rockEn: 'Rhyolitic tuff & lava',
      descZh: '早白堊世大規模火山噴發形成的酸性凝灰岩與流紋岩，質地堅硬，構成香港多座沿海山嶺。',
    };
  }
  if (c.startsWith('Kl') || c.startsWith('Kc')) {
    return {
      code: c,
      group: 'granite',
      color: GEOLOGY_GROUP_BY_ID.granite.color,
      nameZh: c.startsWith('Kl') ? `獅子山岩套花崗岩（${c}）` : `長洲岩套花崗岩／岩脈（${c}）`,
      nameEn: c.startsWith('Kl') ? `Lion Rock Suite Granite (${c})` : `Cheung Chau Suite Granite (${c})`,
      eraZh: '早白堊世（約 1.40 億年前）',
      eraEn: 'Early Cretaceous (~140 Ma)',
      rockZh: '黑雲母花崗岩／斑狀花崗岩',
      rockEn: 'Biotite granite / porphyritic granite',
      descZh: '早白堊世地下岩漿緩慢冷卻結晶形成的深成花崗岩，風化後形成香港標誌性的圓石海灣與低地盆地。',
    };
  }
  if (c.startsWith('Jk')) {
    return {
      code: c,
      group: 'granite',
      color: GEOLOGY_GROUP_BY_ID.granite.color,
      nameZh: `南丫／葵涌岩套花崗岩（${c}）`,
      nameEn: `Lamma / Kwai Chung Suite Granite (${c})`,
      eraZh: '晚侏羅世（約 1.60 億年前）',
      eraEn: 'Late Jurassic (~160 Ma)',
      rockZh: '花崗岩與石英二長岩',
      rockEn: 'Granite & quartz monzonite',
      descZh: '晚侏羅世侵入岩體，廣泛分布於新界西南及離島，海岸常見球狀風化巨石奇觀。',
    };
  }
  if (c.startsWith('J')) {
    return {
      code: c,
      group: 'volcanic_j',
      color: GEOLOGY_GROUP_BY_ID.volcanic_j.color,
      nameZh: `侏羅紀火山岩／沉積岩（${c} 單元）`,
      nameEn: `Jurassic Volcanic / Sedimentary Unit (${c})`,
      eraZh: '侏羅紀（約 1.46–1.95 億年前）',
      eraEn: 'Jurassic (~146–195 Ma)',
      rockZh: '火山凝灰岩、流紋岩及古湖相沉積岩',
      rockEn: 'Volcanic tuff, rhyolite & sedimentary beds',
      descZh: '記錄香港中生代侏羅紀劇烈火山活動與間歇湖泊沉積的地層（如荔枝莊、大帽山及大嶼山群）。',
    };
  }

  return {
    code: c || 'UNK',
    group: 'volcanic_j',
    color: '#6366f1',
    nameZh: `香港官方地質單元（${c}）`,
    nameEn: `HK Geological Unit (${c})`,
    eraZh: '中生代',
    eraEn: 'Mesozoic',
    rockZh: '基岩地層',
    rockEn: 'Bedrock formation',
    descZh: '香港土木工程拓展署（CEDD）1:100,000 官方地質圖岩層單元。',
  };
}

export const MINE_NAMES_ZH = {
  C: { zh: '大磨刀石墨礦場（歷史礦場）', en: 'West Brother Island Graphite Mine', noteZh: '1950–70 年代曾開採高品質天然石墨，位處石炭紀變質岩層。' },
  W: { zh: '針山鎢礦場（歷史礦場）', en: 'Needle Hill Wolframite (Tungsten) Mine', noteZh: '昔日香港最大鎢礦場，位於花崗岩體頂部的含鎢石英脈帶。' },
  Fe: { zh: '馬鞍山鐵礦場（歷史礦場）', en: 'Ma On Shan Iron (Haematite/Magnetite) Mine', noteZh: '1906–1976 年營運的著名鐵礦，由花崗岩侵入接觸變質形成磁鐵礦體，現存礦村遺蹟。' },
  Pb: { zh: '蓮麻坑鉛礦場（歷史礦場）', en: 'Lin Ma Hang Lead (Galena) Mine', noteZh: '紅花嶺郊野公園內的百年鉛礦洞遺蹟，現為重要蝙蝠棲息地及法定生態保育點。' },
  KFQ: { zh: '茶果嶺高嶺土／長石／石英礦場', en: 'Cha Kwo Ling Kaolin, Feldspar & Quartz Mine', noteZh: '因九龍花崗岩深度化學風化形成優質高嶺土（瓷土），曾供應本地及外銷陶瓷業。' },
};
