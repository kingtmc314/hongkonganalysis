// Live City Intelligence Service:
// - HKO 9-Day Weather Forecast, Local Forecast, Weather Warnings, Special Weather Tips, Tides
// - TD Special Traffic News (Accidents / Closures / Water Main Bursts + Exact 4-Tier HK Geocoder), TD Roadworks JSON, TD Tunnel Journey Times v2
// - Live WSD Water Suspensions, Power Outages, Consumer Council Fuel Prices, Verified HKO Live Webcams (via /api/city-live -> fallback ./data/hk-city-live.json)
import { MTR_STATION_LIST } from '../data/mtrData';

const HK_BOUNDS = { minLat: 22.14, maxLat: 22.57, minLng: 113.82, maxLng: 114.44 };

function isValidHkLatLng(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= HK_BOUNDS.minLat &&
    lat <= HK_BOUNDS.maxLat &&
    lng >= HK_BOUNDS.minLng &&
    lng <= HK_BOUNDS.maxLng
  );
}

function normZh(s = '') {
  return String(s)
    .replace(/\s+/g, '')
    .replace(/咀/g, '嘴')
    .replace(/邨/g, '村')
    .replace(/臺/g, '台')
    .replace(/滙/g, '匯')
    .replace(/線/g, '线')
    .toLowerCase();
}

// Verified exact GPS anchors for HK highways, tunnels, bridges, interchanges, ports, and major landmarks
const EXACT_HK_LANDMARKS = [
  ['中九龍繞道', 'Central Kowloon Bypass', 22.3133, 114.1818, '中九龍繞道'],
  ['香港西九龍站', '高鐵西九龍站', '廣深港高鐵', '中國內地鐵路', '虎門站', '深圳北', '福田站', '廣州南', 'Hong Kong West Kowloon Station', 'Chinese Mainland Railway', 'Humen Station', 22.3036, 114.1649, '香港西九龍站（高鐵）'],
  ['荃青交匯處', 'Tsuen Tsing Interchange', 22.3627, 114.1157, '荃青交匯處'],
  ['青荃路', '青荃橋', 'Tsing Tsuen Road', 'Tsing Tsuen Bridge', 22.3612, 114.1112, '青荃路'],
  ['北區運動場', 'North District Sports Ground', 22.5015, 114.1322, '北區運動場'],
  ['大埔運動場', 'Tai Po Sports Ground', 22.4539, 114.1627, '大埔運動場'],
  ['荃灣路', 'Tsuen Wan Road', 22.3652, 114.1145, '荃灣路'],
  ['青馬大橋', 'Tsing Ma Bridge', 22.3514, 114.0736, '青馬大橋'],
  ['汲水門大橋', 'Kap Shui Mun Bridge', 22.3446, 114.0566, '汲水門大橋'],
  ['青嶼幹線', 'Lantau Link', 22.348, 114.065, '青嶼幹線'],
  ['汀九橋', 'Ting Kau Bridge', 22.3646, 114.0793, '汀九橋'],
  ['昂船洲大橋', 'Stonecutters Bridge', 22.3264, 114.1312, '昂船洲大橋'],
  ['青沙公路', 'Tsing Sha Highway', 22.341, 114.142, '青沙公路'],
  ['紅磡海底隧道', '紅隧', 'Cross-Harbour Tunnel', 22.3016, 114.181, '紅磡海底隧道'],
  ['東區海底隧道', '東隧', 'Eastern Harbour Crossing', 22.2994, 114.2286, '東區海底隧道'],
  ['西區海底隧道', '西隧', 'Western Harbour Crossing', 22.3005, 114.1558, '西區海底隧道'],
  ['獅子山隧道', '獅隧', 'Lion Rock Tunnel', 22.3592, 114.1755, '獅子山隧道'],
  ['大老山隧道', '大老山公路', "Tate's Cairn Tunnel", 22.3585, 114.2123, '大老山隧道'],
  ['大欖隧道', '青朗公路', 'Tai Lam Tunnel', 22.4167, 114.0604, '大欖隧道'],
  ['城門隧道', 'Shing Mun Tunnels', 22.3788, 114.1501, '城門隧道'],
  ['尖山隧道', "Eagle's Nest Tunnel", 22.3484, 114.1525, '尖山隧道'],
  ['沙田嶺隧道', 'Sha Tin Heights Tunnel', 22.3611, 114.162, '沙田嶺隧道'],
  ['將軍澳隧道', 'Tseung Kwan O Tunnel', 22.3198, 114.2469, '將軍澳隧道'],
  ['將藍隧道', '將軍澳－藍田隧道', '將軍澳跨灣連接路', 'Tseung Kwan O - Lam Tin Tunnel', 22.2983, 114.2504, '將藍隧道'],
  ['香港仔隧道', 'Aberdeen Tunnel', 22.2591, 114.1782, '香港仔隧道'],
  ['中環灣仔繞道', '中環及灣仔繞道', 'Central-Wan Chai Bypass', 22.2849, 114.1731, '中環灣仔繞道'],
  ['啟德隧道', 'Kai Tak Tunnel', 22.3238, 114.1945, '啟德隧道'],
  ['東區走廊', 'Island Eastern Corridor', 22.2899, 114.213, '東區走廊'],
  ['西九龍公路', 'West Kowloon Highway', 22.3132, 114.1573, '西九龍公路'],
  ['吐露港公路', 'Tolo Highway', 22.4267, 114.2055, '吐露港公路'],
  ['屯門公路', 'Tuen Mun Road', 22.3728, 114.041, '屯門公路'],
  ['屯門赤鱲角隧道', '屯赤隧道', 'Tuen Mun-Chek Lap Kok', 22.3442, 113.9475, '屯赤隧道'],
  ['粉嶺公路', 'Fanling Highway', 22.4963, 114.1322, '粉嶺公路'],
  ['元朗公路', 'Yuen Long Highway', 22.4352, 114.018, '元朗公路'],
  ['新田公路', 'San Tin Highway', 22.4878, 114.068, '新田公路'],
  ['北大嶼山公路', 'North Lantau Highway', 22.301, 113.972, '北大嶼山公路'],
  ['香園圍公路', '蓮塘口岸', 'Heung Yuen Wai', 22.5481, 114.1563, '香園圍公路'],
  ['龍山隧道', 'Lung Shan Tunnel', 22.507, 114.165, '龍山隧道'],
  ['南灣隧道', 'Nam Wan Tunnel', 22.3418, 114.0938, '南灣隧道'],
  ['長青隧道', '長青公路', 'Cheung Ching Tunnel', 22.3472, 114.1016, '長青隧道'],
  ['龍翔道', 'Lung Cheung Road', 22.3422, 114.1852, '龍翔道'],
  ['呈祥道', 'Ching Cheung Road', 22.341, 114.1492, '呈祥道'],
  ['觀塘繞道', 'Kwun Tong Bypass', 22.3137, 114.2156, '觀塘繞道'],
  ['加士居道天橋', '加士居道', 'Gascoigne Road', 22.3075, 114.1738, '加士居道'],
  ['康莊道', 'Hong Chong Road', 22.3037, 114.1811, '康莊道'],
  ['大埔公路', 'Tai Po Road', 22.3914, 114.1912, '大埔公路'],
  ['港珠澳大橋香港口岸', '港珠澳大橋', 'HZMB Hong Kong Port', 22.3164, 113.9502, '港珠澳大橋香港口岸'],
  ['落馬洲支線', '皇崗口岸', '落馬洲', 'Lok Ma Chau', 22.5145, 114.0655, '落馬洲'],
  ['深圳灣大橋', '深圳灣口岸', 'Shenzhen Bay', 22.4905, 113.9498, '深圳灣大橋'],
  ['香港國際機場', '機場客運大樓', 'International Airport', 22.308, 113.9185, '香港國際機場'],
  ['觀塘道', 'Kwun Tong Road', 22.315, 114.2225, '觀塘道'],
  ['太子道東', 'Prince Edward Road East', 22.3338, 114.1986, '太子道東'],
  // Castle Peak Road (青山公路) specific sections & major coastal estates (NEVER generic mountain point!)
  ['碧堤半島', 'Bellagio', 22.3665, 114.0604, '碧堤半島（深井）'],
  ['豪景花園', 'Hong Kong Garden', 22.3619, 114.0491, '豪景花園（青龍頭）'],
  ['浪翠園', 'Sea Crest Villa', 22.3652, 114.0558, '浪翠園（青龍頭）'],
  ['麗城花園', 'Belvedere Garden', 22.3712, 114.1014, '麗城花園（荃灣西）'],
  ['海韻花園', 'Rhine Garden', 22.3669, 114.0631, '海韻花園（深井）'],
  ['黃金海岸', 'Gold Coast', 22.3724, 113.9936, '香港黃金海岸'],
  ['青山公路－深井段', '青山公路深井段', '深井段', 'Castle Peak Road - Sham Tseng', 22.3668, 114.0616, '青山公路－深井段'],
  ['青山公路－汀九段', '青山公路汀九段', '汀九段', 'Castle Peak Road - Ting Kau', 22.3688, 114.0785, '青山公路－汀九段'],
  ['青山公路－青龍頭段', '青山公路青龍頭段', '青龍頭段', 'Castle Peak Road - Tsing Lung Tau', 22.3619, 114.0468, '青山公路－青龍頭段'],
  ['青山公路－荃灣段', '青山公路荃灣段', '荃灣段', 'Castle Peak Road - Tsuen Wan', 22.3728, 114.1132, '青山公路－荃灣段'],
  ['青山公路－葵涌段', '青山公路葵涌段', '葵涌段', 'Castle Peak Road - Kwai Chung', 22.3662, 114.1342, '青山公路－葵涌段'],
  ['青山公路－大欖段', '青山公路大欖段', '大欖段', 'Castle Peak Road - Tai Lam', 22.3638, 114.0205, '青山公路－大欖段'],
  ['青山公路－掃管笏段', '青山公路掃管笏段', '掃管笏段', 'Castle Peak Road - So Kwun Wat', 22.3705, 113.9968, '青山公路－掃管笏段'],
  ['青山公路－青山灣段', '青山公路青山灣段', '青山灣段', 'Castle Peak Road - Castle Peak Bay', 22.3822, 113.9806, '青山公路－青山灣段'],
  ['青山公路－新墟段', '青山公路新墟段', '新墟段', 'Castle Peak Road - San Hui', 22.3982, 113.9776, '青山公路－新墟段'],
  ['青山公路－嶺南段', '青山公路嶺南段', '嶺南段', 'Castle Peak Road - Lingnan', 22.4106, 113.9822, '青山公路－嶺南段'],
  ['青山公路－藍地段', '青山公路藍地段', '藍地段', 'Castle Peak Road - Lam Tei', 22.4215, 113.9838, '青山公路－藍地段'],
  ['青山公路－洪水橋段', '青山公路洪水橋段', '洪水橋段', 'Castle Peak Road - Hung Shui Kiu', 22.4342, 113.9942, '青山公路－洪水橋段'],
  ['青山公路－屏山段', '青山公路屏山段', '屏山段', 'Castle Peak Road - Ping Shan', 22.4446, 114.0112, '青山公路－屏山段'],
  ['青山公路－元朗段', '青山公路元朗段', '元朗大馬路', 'Castle Peak Road - Yuen Long', 22.4445, 114.0278, '青山公路－元朗段'],
  ['青山公路－潭尾段', '青山公路潭尾段', '潭尾段', 'Castle Peak Road - Tam Mi', 22.4662, 114.0545, '青山公路－潭尾段'],
  ['青山公路－新田段', '青山公路新田段', '新田段', 'Castle Peak Road - San Tin', 22.4955, 114.0752, '青山公路－新田段'],
  ['青山公路－古洞段', '青山公路古洞段', '古洞段', 'Castle Peak Road - Kwu Tung', 22.5095, 114.1045, '青山公路－古洞段'],
  // Tai Po Road (大埔公路) specific sections
  ['大埔公路－沙田段', '大埔公路沙田段', 'Tai Po Road - Sha Tin', 22.3865, 114.1872, '大埔公路－沙田段'],
  ['大埔公路－大圍段', '大埔公路大圍段', 'Tai Po Road - Tai Wai', 22.3712, 114.1782, '大埔公路－大圍段'],
  ['大埔公路－沙田嶺段', '大埔公路沙田嶺段', 'Tai Po Road - Sha Tin Heights', 22.3602, 114.1672, '大埔公路－沙田嶺段'],
  ['大埔公路－琵琶山段', '大埔公路琵琶山段', 'Tai Po Road - Piper\'s Hill', 22.3455, 114.1558, '大埔公路－琵琶山段'],
  ['大埔公路－馬料水段', '大埔公路馬料水段', 'Tai Po Road - Ma Liu Shui', 22.4152, 114.2058, '大埔公路－馬料水段'],
  ['大埔公路－大埔滘段', '大埔公路大埔滘段', 'Tai Po Road - Tai Po Kau', 22.4335, 114.1852, '大埔公路－大埔滘段'],
  ['大埔公路－元洲仔段', '大埔公路元洲仔段', 'Tai Po Road - Yuen Chau Tsai', 22.4472, 114.1745, '大埔公路－元洲仔段'],
  // Major Bus Interchanges & Toll Plazas
  ['屯門公路轉車站', '屯門公路巴士轉乘站', 'Tuen Mun Road Bus-Bus Interchange', 22.3622, 114.0155, '屯門公路轉車站'],
  ['大欖隧道轉車站', '大欖隧道收費廣場', 'Tai Lam Tunnel Toll Plaza', 22.4212, 114.0638, '大欖隧道轉車站'],
  ['青嶼幹線轉車站', '青嶼幹線收費廣場', 'Lantau Link Toll Plaza', 22.3484, 114.0796, '青嶼幹線轉車站'],
  ['城門隧道轉車站', '城門隧道收費廣場', 'Shing Mun Tunnels Bus Interchange', 22.3812, 114.1382, '城門隧道轉車站'],
  ['大老山隧道收費廣場', '大老山隧道轉車站', "Tate's Cairn Tunnel Toll Plaza", 22.3774, 114.2122, '大老山隧道收費廣場'],
  ['獅子山隧道收費廣場', 'Lion Rock Tunnel Toll Plaza', 22.3645, 114.1758, '獅子山隧道收費廣場'],
  ['將軍澳隧道轉車站', '將軍澳隧道收費廣場', 'Tseung Kwan O Tunnel Bus Interchange', 22.3162, 114.2528, '將軍澳隧道轉車站'],
  // Major residential estates & hubs frequently cited in TD traffic news
  ['海怡半島', 'South Horizons', 22.2426, 114.1482, '海怡半島'],
  ['藍灣半島', 'Island Resort', 22.2662, 114.2504, '藍灣半島'],
  ['日出康城', 'LOHAS Park', 22.2952, 114.2708, '日出康城'],
  ['沙田第一城', 'City One Shatin', 22.3865, 114.2038, '沙田第一城'],
  ['嘉湖山莊', 'Kingswood Villas', 22.4585, 114.0038, '嘉湖山莊'],
  ['太古城', 'Taikoo Shing', 22.2864, 114.2165, '太古城'],
  ['黃埔花園', 'Whampoa Garden', 22.3046, 114.1896, '黃埔花園'],
  ['美孚新邨', 'Mei Foo Sun Chuen', 22.3372, 114.1394, '美孚新邨'],
  ['杏花邨', 'Heng Fa Chuen', 22.2768, 114.2398, '杏花邨'],
  ['青山公路', 'Castle Peak Road', 22.3672, 114.0616, '青山公路'],
  ['西貢公路', 'Sai Kung Highway', 22.3574, 114.2602, '西貢公路'],
  ['清水灣道', 'Clear Water Bay Road', 22.3337, 114.236, '清水灣道'],
  ['薄扶林道', 'Pok Fu Lam Road', 22.2704, 114.1338, '薄扶林道'],
  ['香港仔海傍道', 'Aberdeen Praya Road', 22.2484, 114.1538, '香港仔海傍道'],
  ['干諾道中', "Connaught Road Central", 22.2845, 114.156, '干諾道中'],
  ['夏愨道', 'Harcourt Road', 22.2799, 114.1652, '夏愨道'],
  ['告士打道', 'Gloucester Road', 22.2804, 114.1775, '告士打道'],
  ['軒尼詩道', 'Hennessy Road', 22.2784, 114.1768, '軒尼詩道'],
  ['英皇道', "King's Road", 22.2907, 114.2008, '英皇道'],
  ['彌敦道', 'Nathan Road', 22.3127, 114.1704, '彌敦道'],
  ['長沙灣道', 'Cheung Sha Wan Road', 22.3358, 114.1558, '長沙灣道'],
  ['荔枝角道', 'Lai Chi Kok Road', 22.3304, 114.1551, '荔枝角道'],
];

const MTR_STATION_ANCHORS = (MTR_STATION_LIST || []).map((s) => ({
  zh: `${s.name_zh}站`,
  bareZh: s.name_zh,
  en: s.name_en,
  lat: s.lat,
  lng: s.lng,
}));

// Specific HK neighborhood fallback anchors (fine-grained sub-areas BEFORE broad 18-district centers)
const GEO_ANCHORS = [
  [['北角', '炮台山', 'North Point', 'Fortress Hill'], 22.2909, 114.2007],
  [['鰂魚涌', '太古', 'Quarry Bay', 'Tai Koo'], 22.2864, 114.2127],
  [['西灣河', '筲箕灣', 'Sai Wan Ho', 'Shau Kei Wan'], 22.2792, 114.2265],
  [['柴灣', '小西灣', '杏花邨', 'Chai Wan', 'Siu Sai Wan'], 22.2648, 114.2372],
  [['銅鑼灣', '天后', '跑馬地', '大坑', 'Causeway Bay', 'Tin Hau', 'Happy Valley'], 22.2785, 114.185],
  [['灣仔', 'Wan Chai'], 22.2776, 114.1745],
  [['中環', '金鐘', '半山', 'Central', 'Admiralty', 'Mid-Levels'], 22.281, 114.159],
  [['上環', '西營盤', '堅尼地城', 'Sheung Wan', 'Sai Ying Pun', 'Kennedy Town'], 22.2845, 114.141],
  [['香港仔', '鴨脷洲', '田灣', '華富', 'Aberdeen', 'Ap Lei Chau'], 22.2478, 114.1552],
  [['黃竹坑', '壽臣山', 'Wong Chuk Hang'], 22.2485, 114.1682],
  [['淺水灣', '深水灣', 'Repulse Bay'], 22.2368, 114.1972],
  [['赤柱', '石澳', 'Stanley', 'Shek O'], 22.2188, 114.2128],
  [['尖沙咀', '佐敦', 'Tsim Sha Tsui', 'Jordan'], 22.3005, 114.172],
  [['油麻地', '旺角', '太子', '大角咀', 'Yau Ma Tei', 'Mong Kok', 'Tai Kok Tsui'], 22.317, 114.169],
  [['深水埗', '石硤尾', 'Sham Shui Po', 'Shek Kip Mei'], 22.3308, 114.1622],
  [['長沙灣', '荔枝角', '美孚', 'Cheung Sha Wan', 'Lai Chi Kok', 'Mei Foo'], 22.3368, 114.1482],
  [['紅磡', '土瓜灣', 'Hung Hom', 'To Kwa Wan'], 22.3118, 114.1882],
  [['何文田', '九龍塘', 'Ho Man Tin', 'Kowloon Tong'], 22.3278, 114.1788],
  [['啟德', '九龍城', 'Kai Tak', 'Kowloon City'], 22.3282, 114.1945],
  [['黃大仙', '新蒲崗', '慈雲山', '鑽石山', '樂富', '彩虹', 'Wong Tai Sin', 'Diamond Hill'], 22.3405, 114.198],
  [['九龍灣', '牛頭角', 'Kowloon Bay', 'Ngau Tau Kok'], 22.3208, 114.2135],
  [['觀塘', '秀茂坪', 'Kwun Tong', 'Sau Mau Ping'], 22.3135, 114.2255],
  [['藍田', '油塘', '鯉魚門', 'Lam Tin', 'Yau Tong'], 22.3018, 114.2362],
  [['深井', 'Sham Tseng'], 22.3668, 114.0616],
  [['汀九', '油柑頭', 'Ting Kau'], 22.3688, 114.0785],
  [['青龍頭', 'Tsing Lung Tau'], 22.3619, 114.0468],
  [['馬灣', 'Ma Wan'], 22.3502, 114.0615],
  [['荃灣', '梨木樹', 'Tsuen Wan'], 22.3715, 114.114],
  [['青衣', 'Tsing Yi'], 22.3532, 114.1045],
  [['葵涌', '葵芳', '葵興', '石籬', 'Kwai Chung', 'Kwai Fong'], 22.3608, 114.1292],
  [['掃管笏', '黃金海岸', '小欖', '大欖', 'So Kwun Wat', 'Tai Lam'], 22.3705, 113.9985],
  [['屯門', '藍地', '兆康', '三聖', 'Tuen Mun', 'Lam Tei'], 22.392, 113.974],
  [['天水圍', '流浮山', 'Tin Shui Wai'], 22.4592, 114.0025],
  [['洪水橋', '屏山', 'Hung Shui Kiu'], 22.4345, 113.9955],
  [['元朗', '錦田', '八鄉', '新田', 'Yuen Long', 'Kam Tin'], 22.445, 114.027],
  [['上水', '古洞', 'Sheung Shui'], 22.5012, 114.1278],
  [['粉嶺', '沙頭角', '打鼓嶺', 'Fanling'], 22.4922, 114.1422],
  [['大埔', '太和', '大美督', 'Tai Po'], 22.45, 114.165],
  [['馬鞍山', '烏溪沙', 'Ma On Shan'], 22.4242, 114.2315],
  [['沙田', '大圍', '火炭', '小瀝源', 'Sha Tin', 'Tai Wai', 'Fo Tan'], 22.3822, 114.1885],
  [['將軍澳', '坑口', '調景嶺', '寶琳', '康城', 'Tseung Kwan O', 'Hang Hau', 'Tiu Keng Leng'], 22.3152, 114.2625],
  [['西貢', '白沙灣', 'Sai Kung'], 22.3818, 114.2735],
  [['東涌', 'Tung Chung'], 22.2892, 113.9412],
  [['愉景灣', 'Discovery Bay'], 22.2952, 114.0155],
  [['長洲', 'Cheung Chau'], 22.2088, 114.0292],
  [['南丫島', 'Lamma'], 22.2262, 114.1112],
  [['梅窩', '大澳', '大嶼山', 'Mui Wo', 'Lantau'], 22.2648, 113.9992],
  [['中西區', 'Central & Western'], 22.282, 114.151],
  [['東區', 'Eastern'], 22.284, 114.218],
  [['南區', 'Southern'], 22.248, 114.162],
  [['油尖旺', 'Yau Tsim Mong'], 22.313, 114.1695],
  [['九龍城', 'Kowloon City'], 22.323, 114.188],
  [['北區', 'North District'], 22.495, 114.138],
  [['離島', 'Islands'], 22.275, 113.95],
];

// Find the earliest-occurring (tie-break: longest) matching landmark or anchor inside first sentence
function findEarliestAnchor(text = '') {
  const low = String(text).toLowerCase();
  let best = null;

  for (const row of EXACT_HK_LANDMARKS) {
    const lat = row[row.length - 3];
    const lng = row[row.length - 2];
    const label = row[row.length - 1];
    for (let i = 0; i < row.length - 3; i++) {
      const k = String(row[i]);
      const idx = low.indexOf(k.toLowerCase());
      if (idx !== -1) {
        if (!best || idx < best.idx || (idx === best.idx && k.length > best.len)) {
          best = { idx, len: k.length, lat, lng, label, isExactLandmark: true };
        }
      }
    }
  }
  if (best) return best;

  for (const st of MTR_STATION_ANCHORS) {
    const idx = low.indexOf(st.zh.toLowerCase());
    if (idx !== -1) {
      if (!best || idx < best.idx || (idx === best.idx && st.zh.length > best.len)) {
        best = { idx, len: st.zh.length, lat: st.lat, lng: st.lng, label: st.zh, isExactLandmark: true };
      }
    }
  }
  if (best) return best;

  for (const [kws, alat, alng] of GEO_ANCHORS) {
    for (const k of kws) {
      const idx = low.indexOf(k.toLowerCase());
      if (idx !== -1) {
        if (!best || idx < best.idx || (idx === best.idx && k.length > best.len)) {
          best = { idx, len: k.length, lat: alat, lng: alng, label: k, isExactLandmark: false };
        }
      }
    }
  }
  return best;
}

export function geocodeHkText(text = '', seed = '') {
  const firstSent = String(text).split(/[。！？\n]/)[0] || String(text);
  const hit = findEarliestAnchor(firstSent) || findEarliestAnchor(text);
  const lat = hit ? hit.lat : 22.3193;
  const lng = hit ? hit.lng : 114.1694;
  // Tiny +-25m deterministic de-overlap offset (never +-650m scatter)
  const s = seed || text || 'hk';
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h + s.charCodeAt(i) * (i + 1)) % 100;
  return [
    Number((lat + ((h % 10) - 4.5) * 0.00005).toFixed(5)),
    Number((lng + ((Math.floor(h / 10) % 10) - 4.5) * 0.00006).toFixed(5)),
  ];
}

export function extractTrafficLocationQueries(zhText = '', enText = '') {
  const zhFirstRaw = String(zhText).split(/[。！？\n]/)[0] || String(zhText);
  // Strip parenthetical bound clauses e.g. "(來回方向)" or "（往大河道方向）" so junction pairs stay adjacent
  const zhClean = zhFirstRaw
    .replace(/[（(][^）)]*(?:方向|來回|往|線|時|月|日|星期)[^）)]*[）)]/g, '')
    .replace(/\s+/g, '');
  const zhBody = zhClean
    .replace(/^(?:較早前|早前)?(?:因|由於)[^，,。]{1,20}?(?:的|，|,)/, '')
    .replace(/^配合(?:連接)?/, '');

  const enFirstRaw = String(enText).split(/[.!?\n]/)[0] || String(enText);
  const enClean = enFirstRaw.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  const enBody = enClean
    .replace(/^.*?(?:part of the lanes|all lanes|the (?:fast|middle|slow) lane|some lanes|carriageway|section)\s+of\s+/i, '')
    .replace(/^the\s+junction\s+of\s+/i, '');

  // Junction pair: supports dashed road sections ("青山公路－深井段近碧堤半島") & broad estate/landmark suffixes
  const cjkRoadChar = '(?:(?![的因為而於由封閉受影響意外爆裂壞配合連接早前現已解近與和及])[\\u4e00-\\u9fff])';
  const roadRe = `(${cjkRoadChar}{2,10}(?:道|街|路|里|坊|巷|徑|走廊|公路|繞道|幹線|橋|隧道|交匯處|迴旋處|廣場)(?:[－\\-—–]${cjkRoadChar}{2,6}段)?)`;
  const loc2Re = `(${cjkRoadChar}{2,12}(?:轉車站|巴士總站|收費廣場|運動場|交匯處|迴旋處|隧道|大橋|半島|山莊|廣場|花園|公園|醫院|街市|學校|商場|中心|大廈|碼頭|泳灘|天橋|道|街|路|里|坊|巷|徑|場|站|邨|苑|園|城|灣|村|橋))`;
  const juncMatch = zhBody.match(new RegExp(`${roadRe}(?:近|與|和|及)${loc2Re}`));

  let road1 = juncMatch ? juncMatch[1] : '';
  let landmark2 = juncMatch ? juncMatch[2] : '';

  if (!road1) {
    const single = zhBody.match(new RegExp(roadRe));
    if (single) road1 = single[1];
  }
  if (!landmark2) {
    const nearOnly = zhBody.match(new RegExp(`近${loc2Re}`));
    if (nearOnly) landmark2 = nearOnly[1];
  }

  if (road1 && /(?:路|道|公路|幹線).*(?:上行|下行)?引道$/.test(road1)) {
    road1 = road1.replace(/(?:上行|下行)?引道$/, '');
  }
  if (/(?:鐵路|馬路|道路)$/.test(road1)) {
    road1 = '';
    landmark2 = '';
  }

  // English street/junction phrase fallback for Nominatim
  let enQuery = '';
  const enJunc = enBody.match(/(?:^|\b(?:of|at|on|along|between)\s+)([A-Za-z0-9' -]+?(?:Road|Street|Avenue|Lane|Highway|Tunnel|Bridge|Bypass|Corridor|Interchange|Station)\b(?:\s+(?:near|and|at|between|junction of)\s+[A-Za-z0-9' -]+?(?:Road|Street|Avenue|Lane|Highway|Tunnel|Bridge|Ground|Station|Market|Garden|Estate|Bay|Plaza|Centre|Center)\b)?)/i);
  if (enJunc) enQuery = enJunc[1].replace(/\s+/g, ' ').trim();

  const queries = [];
  if (road1 && landmark2) {
    queries.push(`${road1}近${landmark2}`);
    queries.push(landmark2);
  }
  if (road1) queries.push(road1);
  else if (landmark2) queries.push(landmark2);

  return { zhFirst: zhFirstRaw, zhClean, zhBody, enFirst: enClean, road1, landmark2, enQuery, queries };
}

const INCIDENT_GEO_CACHE = new Map();

function matchExactLandmarkToken(token = '') {
  if (!token) return null;
  const n = normZh(token);
  let best = null;
  for (const row of EXACT_HK_LANDMARKS) {
    const lat = row[row.length - 3];
    const lng = row[row.length - 2];
    const label = row[row.length - 1];
    for (let i = 0; i < row.length - 3; i++) {
      const k = normZh(row[i]);
      if (k === n || (k.length >= 4 && n.includes(k))) {
        if (!best || k.length > best.len) {
          best = { lat, lng, label, len: k.length };
        }
      }
    }
  }
  if (best) return { lat: best.lat, lng: best.lng, label: best.label };
  for (const st of MTR_STATION_ANCHORS) {
    if (normZh(st.zh) === n || (token.endsWith('站') && normZh(st.bareZh) === n.replace(/站$/, ''))) {
      return { lat: st.lat, lng: st.lng, label: st.zh };
    }
  }
  return null;
}

export async function resolveIncidentLocation(zhText = '', enText = '', seed = '') {
  const parsed = extractTrafficLocationQueries(zhText, enText);
  const cacheKey = `${parsed.road1}|${parsed.landmark2}|${parsed.zhClean.slice(0, 48)}`;
  if (INCIDENT_GEO_CACHE.has(cacheKey)) {
    return INCIDENT_GEO_CACHE.get(cacheKey);
  }

  let resolved = null;

  // Tier 1a: Exact landmark/interchange/estate match on secondary point (e.g. 碧堤半島, 北區運動場, 荃青交匯處)
  const exactL2 = matchExactLandmarkToken(parsed.landmark2);
  if (exactL2) {
    resolved = {
      lat: exactL2.lat,
      lng: exactL2.lng,
      matchedLocation: parsed.road1 ? `${parsed.road1}近${exactL2.label}` : exactL2.label,
      precision: 'exact',
    };
  }

  // Tier 1b: Exact highway/section/tunnel/bridge/MTR match in first sentence (ONLY when no secondary landmark2 exists)
  if (!resolved && !parsed.landmark2) {
    const exact1 = matchExactLandmarkToken(parsed.road1) || findEarliestAnchor(parsed.zhFirst);
    if (exact1 && exact1.isExactLandmark !== false) {
      resolved = {
        lat: exact1.lat,
        lng: exact1.lng,
        matchedLocation: exact1.label,
        precision: 'exact',
      };
    }
  }

  // Tier 2: Official HK Gov Address Lookup Service (ALS) with strict token validation (score >= 66)
  if (!resolved && parsed.queries.length) {
    const nR1 = normZh(parsed.road1);
    const nL2 = normZh(parsed.landmark2);
    for (const q of parsed.queries.slice(0, 2)) {
      if (q.length < 3) continue;
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 3800);
        const res = await fetch(
          `https://www.als.gov.hk/lookup?q=${encodeURIComponent(q)}&n=3`,
          { headers: { Accept: 'application/json' }, signal: ctrl.signal }
        );
        clearTimeout(timer);
        if (!res.ok) continue;
        const data = await res.json();
        const sugs = data?.SuggestedAddress || [];
        for (const s of sugs) {
          const score = Number(s?.ValidationInformation?.Score || 0);
          if (score < 66) continue;
          const pa = s?.Address?.PremisesAddress;
          const geoRaw = pa?.GeospatialInformation;
          const geo = Array.isArray(geoRaw) ? geoRaw[0] : geoRaw;
          const lat = Number(geo?.Latitude);
          const lng = Number(geo?.Longitude);
          if (!isValidHkLatLng(lat, lng)) continue;

          const chi = pa?.ChiPremisesAddress || {};
          const stZh = chi?.ChiStreet?.StreetName || '';
          const bldZh = chi?.BuildingName || '';
          const distZh = chi?.ChiDistrict?.DcDistrict || '';
          const combined = normZh(`${stZh}${bldZh}`);

          const matchesR1 = nR1.length >= 2 && combined.includes(nR1);
          const matchesL2 = nL2.length >= 2 && combined.includes(nL2);
          if (matchesR1 || matchesL2) {
            resolved = {
              lat,
              lng,
              matchedLocation: parsed.landmark2
                ? `${parsed.road1}近${parsed.landmark2}`
                : `${distZh ? `${distZh} ` : ''}${stZh || bldZh || parsed.road1}`.trim(),
              precision: 'exact',
            };
            break;
          }
        }
        if (resolved) break;
      } catch {
        // Ignore ALS timeout / network failure, continue to Tier 3
      }
    }
  }

  // Tier 3: OSM Nominatim Hong Kong street lookup (handles roads missing from premises addresses)
  if (!resolved && (parsed.enQuery || parsed.road1)) {
    const nomQuery = parsed.enQuery ? `${parsed.enQuery}, Hong Kong` : `${parsed.road1}, 香港`;
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 3800);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&countrycodes=hk&limit=2&q=${encodeURIComponent(nomQuery)}`,
        { signal: ctrl.signal }
      );
      clearTimeout(timer);
      if (res.ok) {
        const rows = await res.json();
        const best = Array.isArray(rows) ? rows[0] : null;
        const lat = Number(best?.lat);
        const lng = Number(best?.lon);
        if (isValidHkLatLng(lat, lng)) {
          resolved = {
            lat,
            lng,
            matchedLocation: parsed.landmark2 ? `${parsed.road1}近${parsed.landmark2}` : (parsed.road1 || parsed.enQuery),
            precision: 'exact',
          };
        }
      }
    } catch {
      // Fall back to Tier 4
    }
  }

  // Tier 4: Smart first-sentence HK anchor fallback (no large random scatter)
  if (!resolved) {
    const hit = findEarliestAnchor(parsed.zhFirst);
    const [lat, lng] = geocodeHkText(parsed.zhFirst, seed);
    resolved = {
      lat,
      lng,
      matchedLocation: parsed.road1 || hit?.label || '香港',
      precision: hit?.isExactLandmark ? 'exact' : 'district',
    };
  }

  INCIDENT_GEO_CACHE.set(cacheKey, resolved);
  return resolved;
}

export async function fetchWeatherForecastSuite(lang = 'zh') {
  const hkoLang = lang === 'zh' ? 'tc' : 'en';
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const d = now.getDate();

  const [fndRes, flwRes, warnRes, swtRes, tideRes, hswwRes] = await Promise.allSettled([
    fetch(`https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=fnd&lang=${hkoLang}`).then((r) => r.json()),
    fetch(`https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=flw&lang=${hkoLang}`).then((r) => r.json()),
    fetch(`https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=warnsum&lang=${hkoLang}`).then((r) => r.json()),
    fetch(`https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=swt&lang=${hkoLang}`).then((r) => r.json()),
    fetch(`https://data.weather.gov.hk/weatherAPI/opendata/opendata.php?dataType=HLT&station=QUB&year=${y}&month=${m}&day=${d}&rformat=json`).then((r) => r.json()),
    fetch(`https://data.weather.gov.hk/weatherAPI/opendata/hsww.php?lang=${hkoLang}`).then((r) => r.json()),
  ]);

  const fnd = fndRes.status === 'fulfilled' ? fndRes.value : null;
  const flw = flwRes.status === 'fulfilled' ? flwRes.value : null;
  const warnRaw = warnRes.status === 'fulfilled' ? warnRes.value : null;
  const swtRaw = swtRes.status === 'fulfilled' ? swtRes.value : null;
  const tideRaw = tideRes.status === 'fulfilled' ? tideRes.value : null;
  const hswwRaw = hswwRes.status === 'fulfilled' ? hswwRes.value : null;

  const warnings = warnRaw && typeof warnRaw === 'object' ? Object.values(warnRaw).filter((w) => w && (w.name || w.code)) : [];
  const swt = swtRaw?.swt || [];

  // Parse Labour Department / HKO Heat Stress at Work Warning (工作暑熱警告)
  let heatStress = null;
  const hsObj = hswwRaw?.hsww;
  if (hsObj && hsObj.warningLevel && hsObj.actionCode !== 'CANCEL') {
    const lvl = String(hsObj.warningLevel).toUpperCase();
    const metaMap = {
      AMBER: { zh: '黃色工作暑熱警告', en: 'Amber Heat Stress at Work Warning', bg: '#fef3c7', color: '#92400e', border: '#f59e0b' },
      RED: { zh: '紅色工作暑熱警告', en: 'Red Heat Stress at Work Warning', bg: '#fee2e2', color: '#991b1b', border: '#ef4444' },
      BLACK: { zh: '黑色工作暑熱警告', en: 'Black Heat Stress at Work Warning', bg: '#1e293b', color: '#ffffff', border: '#0f172a' },
    };
    const meta = metaMap[lvl] || metaMap.AMBER;
    heatStress = {
      level: lvl,
      code: hsObj.code || 'HSWW',
      desc: hsObj.desc || (lang === 'zh' ? meta.zh : meta.en),
      issueTime: hsObj.issueTime || '',
      effectiveTime: hsObj.effectiveTime || '',
      labelZh: meta.zh,
      labelEn: meta.en,
      bg: meta.bg,
      color: meta.color,
      border: meta.border,
    };
  }

  // Parse today's high/low tides from HLT data matrix
  const tides = [];
  if (tideRaw?.data?.length) {
    const row = tideRaw.data[0];
    // HLT columns: [MM, DD, HHMM, Height, HHMM, Height, ...]
    for (let i = 2; i + 1 < row.length; i += 2) {
      const tStr = String(row[i] || '').trim();
      const hStr = String(row[i + 1] || '').trim();
      if (tStr && hStr && tStr !== '--') {
        tides.push({ time: tStr.length === 4 ? `${tStr.slice(0, 2)}:${tStr.slice(2)}` : tStr, height: Number(hStr) });
      }
    }
  }

  return {
    generalSituation: fnd?.generalSituation || flw?.generalSituation || '',
    localForecast: flw,
    nineDay: fnd?.weatherForecast || [],
    seaTemp: fnd?.seaTemp || null,
    soilTemp: fnd?.soilTemp || [],
    warnings,
    heatStress,
    specialTips: swt,
    tides,
    updateTime: fnd?.updateTime || flw?.updateTime || '',
  };
}

/**
 * Live Hong Kong Government Address Lookup Service (ALS, CORS-enabled)
 * Resolves any HK building, street, estate, village, pier, or address to WGS84 coordinates.
 */
export async function searchHkGovAddress(query, limit = 8) {
  const q = String(query || '').trim();
  if (q.length < 2) return [];
  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(
      `https://www.als.gov.hk/lookup?q=${encodeURIComponent(q)}&n=${limit}`,
      { headers: { Accept: 'application/json' }, signal: ctrl.signal }
    );
    clearTimeout(tid);
    if (!res.ok) return [];
    const data = await res.json();
    const list = data?.SuggestedAddress || [];
    const out = [];
    const seen = new Set();
    for (let i = 0; i < list.length; i++) {
      const pa = list[i]?.Address?.PremisesAddress;
      const geo = pa?.GeospatialInformation;
      const lat = Number(geo?.Latitude);
      const lng = Number(geo?.Longitude);
      if (!isValidHkLatLng(lat, lng)) continue;
      const chi = pa?.ChiPremisesAddress || {};
      const eng = pa?.EngPremisesAddress || {};
      const chiBldg = chi.BuildingName || chi.ChiEstate?.EstateName || '';
      const chiStreet = chi.ChiStreet ? `${chi.ChiStreet.StreetName || ''}${chi.ChiStreet.BuildingNoFrom ? `${chi.ChiStreet.BuildingNoFrom}號` : ''}` : '';
      const chiDist = chi.ChiDistrict?.DcDistrict || '';
      const engBldg = eng.BuildingName || eng.EngEstate?.EstateName || '';
      const engStreet = eng.EngStreet ? `${eng.EngStreet.BuildingNoFrom ? `${eng.EngStreet.BuildingNoFrom} ` : ''}${eng.EngStreet.StreetName || ''}` : '';
      const engDist = eng.EngDistrict?.DcDistrict || '';
      const zh = chiBldg || chiStreet || engBldg || engStreet || q;
      const en = engBldg || engStreet || zh;
      const addrZh = [chiDist, chiStreet, chiBldg].filter(Boolean).join(' ');
      const addrEn = [engBldg, engStreet, engDist].filter(Boolean).join(', ');
      const dedupKey = `${zh}|${lat.toFixed(4)}|${lng.toFixed(4)}`;
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);
      out.push({
        id: `als_${pa?.GeoAddress || i}`,
        zh,
        en,
        addr: addrZh || addrEn,
        addrZh,
        addrEn,
        district: chiDist || engDist,
        lat,
        lng,
        score: list[i]?.ValidationInformation?.Score ?? 0,
        overlayKey: 'als_place',
      });
    }
    return out;
  } catch {
    return [];
  }
}

const TUNNEL_JOURNEY_LABELS = {
  H1: { zh: '香港仔 / 薄扶林 (經紅隧)', en: 'Cross-Harbour Tunnel (H1)' },
  H2: { zh: '港島東 / 東區走廊 (經東隧)', en: 'Eastern Harbour Crossing (H2)' },
  H3: { zh: '薄扶林 / 中半山 (經西隧)', en: 'Western Harbour Crossing (H3)' },
  H11: { zh: '東區走廊 (太古往紅隧)', en: 'Island Eastern Corr → CHT' },
  K01: { zh: '大角咀 / 油麻地 (經獅隧/尖山)', en: 'West Kln → Sha Tin (Lion Rock)' },
  K02: { zh: '九龍塘 / 窩打老道 (經獅隧)', en: 'Waterloo Rd → Sha Tin (LRT)' },
  K03: { zh: '彩虹 / 觀塘繞道 (經大老山)', en: 'Choi Hung → Sha Tin (Tate\'s)' },
  K04: { zh: '觀塘 / 九龍灣 (經東隧)', en: 'Kwun Tong → HK Island (EHC)' },
  K05: { zh: '尖沙咀 / 康莊道 (經紅隧)', en: 'Hung Hom → HK Island (CHT)' },
  K06: { zh: '西九龍公路 (經西隧)', en: 'West Kln Hwy → HK Island (WHC)' },
  SJ1: { zh: '沙田 / 大老山 → 九龍東', en: 'Sha Tin → East Kln (Tate\'s)' },
  SJ2: { zh: '沙田 / 獅隧 → 九龍中', en: 'Sha Tin → Central Kln (LRT)' },
  SJ3: { zh: '沙田 / 尖山隧道 → 西九龍', en: 'Sha Tin → West Kln (Eagle\'s Nest)' },
  SJ4: { zh: '屯門公路 → 荃灣/九龍', en: 'Tuen Mun Rd → Tsuen Wan' },
  SJ5: { zh: '大欖隧道 → 青衣/九龍', en: 'Tai Lam Tunnel → Tsing Yi' },
  TS1: { zh: '青馬大橋 / 北大嶼山 → 機場', en: 'Lantau Link → Airport' },
  TK1: { zh: '將軍澳 → 觀塘/九龍東', en: 'Tseung Kwan O → Kwun Tong' },
};

const DEST_LABELS = {
  CH: { zh: '紅隧', en: 'CHT' },
  EH: { zh: '東隧', en: 'EHC' },
  WH: { zh: '西隧', en: 'WHC' },
  LRT: { zh: '獅隧', en: 'Lion Rock' },
  THT: { zh: '大老山', en: 'Tate\'s Cairn' },
  SMT: { zh: '城門隧道', en: 'Shing Mun' },
  EMT: { zh: '尖山/青沙', en: 'Tsing Sha' },
  TW: { zh: '荃灣', en: 'Tsuen Wan' },
  KLN: { zh: '九龍', en: 'Kowloon' },
  HKI: { zh: '港島', en: 'HK Island' },
};

export async function fetchTrafficAndRoadworks(lang = 'zh') {
  const isZh = lang === 'zh';
  const tdLang = isZh ? 'tc' : 'en';

  const [newsRes, rwRes, jtRes] = await Promise.allSettled([
    fetch(`https://resource.data.one.gov.hk/td/${tdLang}/specialtrafficnews.xml`).then((r) => r.text()),
    fetch('https://resource.data.one.gov.hk/td/roadworks-location/get_all_the_roadworks.json').then((r) => r.json()),
    fetch('https://resource.data.one.gov.hk/td/jss/Journeytimev2.xml').then((r) => r.text()),
  ]);

  // 1. TD Special Traffic News -> Incidents + Closures + Accidents + Water Burst Traffic Impact
  let incidents = [];
  if (newsRes.status === 'fulfilled' && newsRes.value) {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(newsRes.value, 'text/xml');
      const msgs = Array.from(doc.getElementsByTagName('message'));
      const rawItems = [];
      msgs.forEach((m, idx) => {
        const getVal = (tag) => m.getElementsByTagName(tag)[0]?.textContent?.trim() || '';
        const zhFull = getVal('ChinText') || getVal('ChinShort');
        const enFull = getVal('EngText') || getVal('EngShort');
        const zhShort = getVal('ChinShort') || zhFull.slice(0, 68);
        const enShort = getVal('EngShort') || enFull.slice(0, 80);
        const text = (isZh ? zhFull : enFull) || zhFull || enFull;
        const shortTxt = (isZh ? zhShort : enShort) || text.slice(0, 68);
        const refDate = getVal('ReferenceDate');
        const statusCode = getVal('CurrentStatus');
        const msgId = getVal('msgID') || `td-${idx}`;
        if (!text) return;

        const combined = `${zhFull} ${enFull}`;
        const isCleared =
          statusCode === '2' ||
          /現已解封|已重開|恢復通車|已清理|re-?opened/i.test(combined);
        let kind = 'notice';
        if (isCleared) kind = 'cleared';
        else if (/交通意外|意外|車禍|collision|accident|vehicle.*breakdown/i.test(combined)) kind = 'accident';
        else if (/水管|爆裂|water.*main|burst/i.test(combined)) kind = 'water_burst';
        else if (/封閉|改道|維修|closed|closure|roadworks|repair/i.test(combined)) kind = 'closure';
        else if (/渡輪|鐵路|巴士|列車|mtr|ferry|bus/i.test(combined)) kind = 'transit';

        rawItems.push({
          id: msgId,
          kind,
          statusCode,
          zhFull,
          enFull,
          zh: zhShort || shortTxt,
          en: enShort || shortTxt,
          desc: text,
          refDate,
        });
      });

      incidents = await Promise.all(
        rawItems.map(async (item) => {
          const geo = await resolveIncidentLocation(item.zhFull, item.enFull, item.id);
          return {
            id: item.id,
            kind: item.kind,
            statusCode: item.statusCode,
            zh: item.zh,
            en: item.en,
            desc: item.desc,
            refDate: item.refDate,
            lat: geo.lat,
            lng: geo.lng,
            matchedLocation: geo.matchedLocation,
            geoPrecision: geo.precision,
          };
        })
      );

      // Tiny 25m spiral de-overlap ONLY when multiple incidents share nearly identical coordinates
      for (let i = 0; i < incidents.length; i++) {
        let overlapIdx = 0;
        for (let j = 0; j < i; j++) {
          if (
            Math.abs(incidents[i].lat - incidents[j].lat) < 0.0002 &&
            Math.abs(incidents[i].lng - incidents[j].lng) < 0.0002
          ) {
            overlapIdx += 1;
          }
        }
        if (overlapIdx > 0) {
          const angle = overlapIdx * 1.1;
          const rDeg = 0.00023 * Math.ceil(overlapIdx / 4);
          incidents[i] = {
            ...incidents[i],
            lat: Number((incidents[i].lat + Math.sin(angle) * rDeg).toFixed(5)),
            lng: Number((incidents[i].lng + Math.cos(angle) * rDeg).toFixed(5)),
          };
        }
      }
    } catch {
      // ignore XML error
    }
  }

  // 2. TD Roadworks Official Locations (Exact GPS coordinates!)
  const roadworks = [];
  if (rwRes.status === 'fulfilled' && Array.isArray(rwRes.value)) {
    rwRes.value.forEach((rw) => {
      const lat = Number(rw.latitude);
      const lng = Number(rw.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      roadworks.push({
        id: rw.roadworks_id || `${lat}-${lng}`,
        roadZh: rw.roadname_tc || rw.roadname || '',
        roadEn: rw.roadname || rw.roadname_tc || '',
        zh: `${rw.roadname_tc || rw.roadname} (${rw.workstype_tc || '道路工程'})`,
        en: `${rw.roadname || rw.roadname_tc} (${rw.workstype || 'Roadworks'})`,
        districtZh: rw.district_tc || rw.district || '',
        districtEn: rw.district || rw.district_tc || '',
        worksTypeZh: rw.workstype_tc || rw.workstype || '',
        worksTypeEn: rw.workstype || rw.workstype_tc || '',
        start: rw.starttime || '',
        end: rw.endtime || '',
        locDetailZh: rw.location_tc || rw.location || '',
        locDetailEn: rw.location || rw.location_tc || '',
        statusZh: rw.worksstatus_tc || rw.worksstatus || '',
        sourceZh: rw.datasource_tc || rw.datasource || '',
        lat,
        lng,
      });
    });
  }

  // 3. TD Tunnel Journey Time Indicators
  const journeyTimes = [];
  if (jtRes.status === 'fulfilled' && jtRes.value) {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(jtRes.value, 'text/xml');
      const items = Array.from(doc.getElementsByTagName('jtis_journey_time'));
      items.forEach((it) => {
        const getVal = (tag) => it.getElementsByTagName(tag)[0]?.textContent?.trim() || '';
        const locId = getVal('LOCATION_ID');
        const destId = getVal('DESTINATION_ID');
        const mins = Number(getVal('JOURNEY_DATA'));
        const colorIdx = Number(getVal('COLOUR_ID')); // 1=Red congested, 2=Amber moderate, 3=Green smooth
        if (!locId || !Number.isFinite(mins)) return;
        const locMeta = TUNNEL_JOURNEY_LABELS[locId];
        const destMeta = DEST_LABELS[destId];
        journeyTimes.push({
          id: `${locId}-${destId}`,
          locId,
          destId,
          labelZh: locMeta ? locMeta.zh : `${locId} → ${destMeta?.zh || destId}`,
          labelEn: locMeta ? locMeta.en : `${locId} → ${destMeta?.en || destId}`,
          mins,
          colorId: colorIdx,
          captureDate: getVal('CAPTURE_DATE'),
        });
      });
    } catch {
      // ignore XML error
    }
  }

  return { incidents, roadworks, journeyTimes };
}

const RESTORED_RE = /供水已恢復|恢復供水|電力已恢復|供電已恢復|恢復供電|已恢復正常|已取消|已完結|已結束|supply\s*resumed|power\s*restored|restored|resumed|cancelled|canceled|resolved|completed/i;

function filterActiveWater(list) {
  return (list || []).filter((w) => {
    const text = `${w?.statusZh || ''} ${w?.statusEn || ''}`;
    return !RESTORED_RE.test(text);
  });
}

function filterActivePower(list) {
  return (list || []).filter((p) => {
    const text = `${p?.statusZh || ''} ${p?.statusEn || ''} ${p?.titleZh || ''} ${p?.titleEn || ''} ${p?.descZh || ''} ${p?.descEn || ''}`;
    return !RESTORED_RE.test(text);
  });
}

export async function fetchCityLiveSnapshot() {
  // Prefer Vercel dynamic serverless endpoint (/api/city-live), gracefully fall back to build-time static feed on GitHub Pages
  let staticSnap = { waterSuspensions: [], powerOutages: [], fuelPrices: null, weatherCams: [], liveNews: [] };
  try {
    staticSnap = await fetch('./data/hk-city-live.json?v=3').then((r) => r.json());
  } catch {
    // ignore missing static bundle
  }

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    const res = await fetch('./api/city-live', { signal: ctrl.signal });
    clearTimeout(timer);
    if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
      const d = await res.json();
      if (d && (d.waterSuspensions || d.fuelPrices || d.liveNews)) {
        return {
          ...staticSnap,
          ...d,
          waterSuspensions: filterActiveWater(d.waterSuspensions?.length ? d.waterSuspensions : (staticSnap.waterSuspensions || [])),
          powerOutages: filterActivePower(d.powerOutages?.length ? d.powerOutages : (staticSnap.powerOutages || [])),
          fuelPrices: d.fuelPrices || staticSnap.fuelPrices || null,
          weatherCams: staticSnap.weatherCams || [],
          liveNews: d.liveNews?.length ? d.liveNews : (staticSnap.liveNews || []),
        };
      }
    }
  } catch {
    // Fallback cleanly to staticSnap
  }

  return {
    ...staticSnap,
    waterSuspensions: filterActiveWater(staticSnap.waterSuspensions || []),
    powerOutages: filterActivePower(staticSnap.powerOutages || []),
    liveNews: staticSnap.liveNews || [],
  };
}

/**
 * Load automated Hong Kong Major Events (LCSD, Fitz, HOSIN, Timable)
 * and dynamically filter to current-to-future events based on current HKT date.
 */
export async function fetchHkEventsSnapshot() {
  const now = new Date();
  const hktMs = now.getTime() + (now.getTimezoneOffset() + 480) * 60000;
  const d = new Date(hktMs);
  const todayIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  try {
    const res = await fetch(`./data/hk-events.json?t=${Math.floor(Date.now() / 600000)}`);
    if (!res.ok) return { updatedAt: null, todayHkt: todayIso, total: 0, counts: {}, sources: [], events: [] };
    const data = await res.json();
    const active = (data.events || []).filter((ev) => (ev.endDate || ev.startDate || '') >= todayIso);
    const counts = {};
    active.forEach((ev) => {
      counts[ev.cat] = (counts[ev.cat] || 0) + 1;
    });
    return {
      ...data,
      todayHkt: todayIso,
      total: active.length,
      counts,
      events: active,
    };
  } catch {
    return { updatedAt: null, todayHkt: todayIso, total: 0, counts: {}, sources: [], events: [] };
  }
}

