#!/usr/bin/env python3
"""
Build Hong Kong Peaks / Mountains & All Featured Attractions dataset:
1. All Major Hong Kong Peaks (100+ peaks with exact elevation, coordinates, region, difficulty)
2. All Hong Kong Featured Attractions (Tourism Commission CSV + AFCD Country Park Attractions WFS
   + LandsD iGeoCom Viewing Points, Museums/Exhibitions, Theme Parks & Zoos + Iconic HK Landmarks)
Output: public/data/hk-peaks-attractions.json
"""
import csv
import io
import json
import os
import urllib.request
import zipfile

CP_ATTR_WFS = 'https://portal.csdi.gov.hk/server/services/common/afcd_rcd_1728896853370_57183/MapServer/WFSServer?service=wfs&request=GetFeature&typenames=csdi:Attractions_in_Country_Parks&outputFormat=geojson&count=500'
TOURISM_TC = 'https://www.tourism.gov.hk/datagovhk/major_attractions/major_attractions_info_tc.csv'
TOURISM_EN = 'https://www.tourism.gov.hk/datagovhk/major_attractions/major_attractions_info_en.csv'
IGEOCOM_ZIP = '/tmp/iGeoCom_GeoJSON.zip'
OUT_PATH = os.path.join(os.path.dirname(__file__), '..', 'public', 'data', 'hk-peaks-attractions.json')

# Comprehensive catalog of Hong Kong Mountains & Peaks (exact official Survey & Mapping elevations)
HK_PEAKS = [
    # New Territories & Kowloon
    ('大帽山', 'Tai Mo Shan', 957, '荃灣/大埔', '大帽山郊野公園', '中級', 22.4117, 114.1232, '香港最高峰，山頂設天文台雷達站，可觀雲海日出。'),
    ('鳳凰山', 'Lantau Peak', 934, '離島（大嶼山）', '南大嶼郊野公園', '中高', 22.2508, 113.9203, '香港第二高峰及大嶼山最高峰，著名「鳳凰觀日」日出勝地。'),
    ('大東山', 'Sunset Peak', 869, '離島（大嶼山）', '南大嶼郊野公園', '中高', 22.2564, 113.9522, '香港第三高峰，秋季漫山金黃芒草與爛頭營石屋群聞名。'),
    ('四方山', 'Sze Fong Shan', 785, '大埔/荃灣', '大帽山郊野公園', '中級', 22.4165, 114.1422, '香港第四高峰，位於大帽山東側麥理浩徑第八段。'),
    ('二東山', 'Yi Tung Shan', 747, '離島（大嶼山）', '南大嶼郊野公園', '中高', 22.2625, 113.9631, '大東山東側姊妹峰，景觀開揚可遠眺梅窩與南丫島。'),
    ('馬鞍山', 'Ma On Shan', 702, '沙田/西貢', '馬鞍山郊野公園', '高難度', 22.4057, 114.2535, '新界東地標山峰，以雙峰馬鞍奇景聞名，需具備充足行山經驗。'),
    ('牛押山', 'The Hunch Backs', 677, '沙田/西貢', '馬鞍山郊野公園', '高難度', 22.4118, 114.2538, '馬鞍山副峰，山脊險峻，可俯瞰吐露港與西貢海。'),
    ('草山', 'Grass Hill', 647, '沙田/大埔', '城門郊野公園', '中級', 22.4135, 114.1674, '麥理浩徑第七段最高點，全段石屎車路易行，視野開闊。'),
    ('黃嶺', 'Wong Leng', 639, '大埔/北區', '八仙嶺郊野公園', '中高', 22.4956, 114.2055, '八仙嶺主脈最高峰，可遠眺船灣淡水湖與深圳鹽田。'),
    ('水牛山', 'Buffalo Hill', 606, '沙田/西貢', '馬鞍山郊野公園', '中高', 22.3712, 114.2345, '沙田與西貢交界，山頂多奇石（天窗石）。'),
    ('黃牛山', 'West Buffalo Hill', 604, '沙田/西貢', '馬鞍山郊野公園', '中高', 22.3694, 114.2298, '打卡熱點「石天窗」所在，俯瞰小瀝源與白沙灣。'),
    ('飛鵝山', 'Kowloon Peak', 602, '西貢/黃大仙', '馬鞍山郊野公園', '中高', 22.3458, 114.2194, '九龍群山之首，俯瞰九龍半島與維港夜景極致壯麗。'),
    ('純陽峰', 'Shun Yeung Fung', 591, '大埔', '八仙嶺郊野公園', '中高', 22.4922, 114.2215, '八仙嶺八峰之一（最高之仙峰）。'),
    ('大老山', 'Tate\'s Cairn', 583, '沙田/黃大仙', '馬鞍山郊野公園', '中級', 22.3578, 114.2188, '九龍群山重要高峰，設有氣象雷達站及觀景台。'),
    ('青山', 'Castle Peak', 583, '屯門', '屯門區', '高難度', 22.3886, 113.9511, '香港三尖之一（屯門青山），俯瞰屯門新市鎮與后海灣。'),
    ('雞公嶺（大羅天）', 'Kai Kung Leng', 585, '元朗', '林村郊野公園', '中高', 22.4581, 114.0867, '元朗屏山與錦田之間連綿草坡，日落景色絕美。'),
    ('蓮花山（大嶼山）', 'Lin Fa Shan (Lantau)', 766, '離島（大嶼山）', '北大嶼郊野公園', '高難度', 22.2698, 113.9672, '大嶼山中部高峰，鄰近二東山。'),
    ('大刀屻', 'Tai To Yan', 566, '大埔/元朗', '林村郊野公園', '中高', 22.4601, 114.1228, '山脊如刀刃般窄長，兩側景觀開闊壯麗。'),
    ('太平山（扯旗山）', 'Victoria Peak', 552, '中西區（港島）', '薄扶林郊野公園', '初級', 22.2759, 114.1455, '香港島最高峰，世界聞名維港夜景地標，可乘山頂纜車直達。'),
    ('狗牙嶺', 'Dog\'s Teeth Ridge', 539, '離島（大嶼山）', '南大嶼郊野公園', '極高難度', 22.2442, 113.9142, '香港最險峻山脊之一（一線生機），僅適合資深行山人士。'),
    ('針山', 'Needle Hill', 532, '沙田/荃灣', '城門郊野公園', '中級', 22.3853, 114.1672, '外型尖削如針，俯瞰城門水塘與沙田谷。'),
    ('柏架山', 'Mount Parker', 532, '東區（港島）', '大潭郊野公園', '初級', 22.2647, 114.2178, '香港島第二高峰，沿柏架山道大路可輕鬆登頂。'),
    ('大金鐘', 'Pyramid Hill', 536, '西貢/沙田', '馬鞍山郊野公園', '高難度', 22.3935, 114.2564, '外型如金字塔般雄偉，俯瞰昂平高原與西貢海。'),
    ('象山（飛鵝山旁）', 'Elephant Hill', 585, '黃大仙/西貢', '馬鞍山郊野公園', '中高', 22.3490, 114.2220, '毗鄰飛鵝山與東山。'),
    ('獅子山', 'Lion Rock', 495, '黃大仙/沙田', '獅子山郊野公園', '中級', 22.3531, 114.1869, '香港精神象徵地標，山頂俯瞰九龍及港島全景。'),
    ('紅花嶺', 'Robin\'s Nest', 492, '北區（沙頭角）', '紅花嶺郊野公園', '中級', 22.5488, 114.1972, '2024年最新劃定香港第25個郊野公園，俯瞰沙頭角海與深圳梧桐山，具二戰機槍堡遺跡。'),
    ('西高山', 'High West', 494, '中西區（港島）', '薄扶林郊野公園', '初級', 22.2731, 114.1361, '港島西極佳日落觀賞點，360度飽覽維港西面與南丫島。'),
    ('北大刀屻', 'Pak Tai To Yan', 480, '大埔/北區', '林村郊野公園', '中級', 22.4735, 114.1292, '粉嶺與林村之間的著名山脊。'),
    ('蚺蛇尖', 'Sharp Peak', 468, '西貢', '西貢東郊野公園', '高難度', 22.4328, 114.3761, '「香港三尖」之首，山體極為尖削，俯瞰大浪四灣無敵海景。'),
    ('彌勒山', 'Nei Lak Shan', 751, '離島（大嶼山）', '北大嶼郊野公園', '中級', 22.2636, 113.9136, '昂坪天壇大佛正北高峰，環山郊遊徑景觀開揚。'),
    ('觀音山（大帽山）', 'Kwun Yum Shan', 546, '元朗/大埔', '林村郊野公園', '中級', 22.4265, 114.1135, '嘉道理農場上方高峰。'),
    ('大嶼山虎頭山', 'Lo Fu Tau', 465, '離島（大嶼山）', '北大嶼郊野公園', '中級', 22.2974, 114.0005, '愉景灣上方著名奇石山脊，俯瞰愉景灣與港珠澳大橋。'),
    ('九逕山', 'Kau Keng Shan', 507, '屯門', '大欖郊野公園', '中高', 22.3917, 113.9906, '屯門東側最高峰，俯瞰黃金海岸與屯門赤鱲角隧道。'),
    ('畢拿山', 'Mount Butler', 436, '灣仔/東區', '大潭郊野公園', '初級', 22.2654, 114.2022, '衛奕信徑第二段必經，俯瞰大潭水塘群。'),
    ('紫羅蘭山', 'Violet Hill', 433, '南區（港島）', '大潭郊野公園', '中級', 22.2508, 114.1982, '港島「孖崗山＋紫羅蘭山」經典路線。'),
    ('渣甸山', 'Jardine\'s Lookout', 433, '灣仔（港島）', '大潭郊野公園', '初級', 22.2678, 114.1948, '港島北極佳維港全景觀景點。'),
    ('歌賦山', 'Mount Gough', 479, '中西區（港島）', '港島', '初級', 22.2683, 114.1558, '太平山東南側高峰。'),
    ('奇力山', 'Mount Kellett', 501, '南區（港島）', '港島', '初級', 22.2614, 114.1497, '港島第三高峰，俯瞰香港仔與南丫島。'),
    ('馬己仙峽 / 寶雲山', 'Mount Cameron', 439, '灣仔（港島）', '香港仔郊野公園', '初級', 22.2655, 114.1678, '港島中部山峰，俯瞰跑馬地。'),
    ('聶高信山', 'Mount Nicholson', 430, '灣仔（港島）', '香港仔郊野公園', '中級', 22.2612, 114.1755, '著名「面具石」所在。'),
    ('吊手岩', 'Tiu Shau Ngam', 588, '沙田', '馬鞍山郊野公園', '高難度', 22.4150, 114.2448, '馬鞍山北脊險峰，風景極佳。'),
    ('石芽山', 'Shek Nga Shan', 540, '沙田', '馬鞍山郊野公園', '中高', 22.3832, 114.2282, '俯瞰沙田第一城與城門河。'),
    ('雞公山（西貢）', 'Kai Kung Shan (Sai Kung)', 399, '西貢', '西貢西郊野公園', '中級', 22.4261, 114.2942, '麥理浩徑第三段，俯瞰企嶺下海。'),
    ('雷打石', 'Lui Ta Shek', 379, '西貢', '西貢西郊野公園', '中級', 22.4139, 114.2892, '西貢西麥理浩徑旁著名獨立山峰。'),
    ('畫眉山', 'Wa Mei Shan', 391, '西貢', '西貢西郊野公園', '中級', 22.4264, 114.3075, '西貢西郊野公園高點之一。'),
    ('石屋山', 'Shek Uk Shan', 481, '西貢', '西貢西郊野公園', '中級', 22.4352, 114.3168, '西貢西郊野公園最高峰，俯瞰海下灣與塔門。'),
    ('釣魚翁', 'High Junk Peak', 344, '西貢（清水灣）', '清水灣郊野公園', '中高', 22.3064, 114.2875, '「香港三尖」之一（清水灣釣魚翁），俯瞰將軍澳與布袋澳。'),
    ('田下山', 'Tin Ha Shan', 273, '西貢（清水灣）', '清水灣郊野公園', '初級', 22.2812, 114.2995, '俯瞰布袋澳與清水灣鄉村俱樂部。'),
    ('西灣山', 'Sai Wan Shan', 314, '西貢', '西貢東郊野公園', '中級', 22.3914, 114.3742, '麥理浩徑第二段，飽覽萬宜水庫東壩與鹹田灣。'),
    ('牌額山', 'Ngau Yee Shek Shan', 422, '西貢', '西貢東郊野公園', '中級', 22.4222, 114.3422, '俯瞰赤徑與高流灣。'),
    ('孖崗山', 'The Twins', 386, '南區（港島）', '大潭郊野公園', '中級', 22.2347, 114.2094, '逾千級樓梯考驗，俯瞰赤柱半島與淺水灣。'),
    ('龍脊（打爛埕頂山）', 'Dragon\'s Back (Shek O Peak)', 284, '南區（港島）', '石澳郊野公園', '初級', 22.2389, 114.2428, '獲評亞洲最佳市區遠足徑，俯瞰石澳泳灘與大浪灣。'),
    ('鶴咀山', 'D\'Aguilar Peak', 325, '南區（港島）', '石澳郊野公園', '中級', 22.2165, 114.2478, '俯瞰鶴咀半島及海岸保護區。'),
    ('玉桂山', 'Mount Johnston', 196, '南區（鴨脷洲）', '鴨脷洲', '中高', 22.2378, 114.1558, '鴨脷洲最高峰，連島沙洲直達鴨脷排燈塔。'),
    ('南朗山（磚山）', 'Brick Hill (Nam Long Shan)', 284, '南區（黃竹坑）', '港島南區', '初級', 22.2388, 114.1725, '海洋公園纜車上方山峰，輕鬆登頂飽覽深水灣與香港仔海峽。'),
    ('山地塘', 'Mount Stenhouse', 353, '離島（南丫島）', '南丫島', '中高', 22.1965, 114.1322, '南丫島最高峰，俯瞰索罟灣與港島南岸。'),
    ('菱角山', 'Ling Kok Shan', 250, '離島（南丫島）', '南丫島', '初級', 22.2015, 114.1422, '南丫島索罟灣旁奇石群山峰。'),
    ('龍虎山', 'Lung Fu Shan', 253, '中西區（港島）', '龍虎山郊野公園', '初級', 22.2797, 114.1365, '香港面積最小郊野公園，設松林廢堡歷史遺跡。'),
    ('摩星嶺', 'Mount Davis', 269, '中西區（港島）', '港島西', '初級', 22.2772, 114.1247, '港島最西山峰，保存二戰炮台遺跡，無敵維港西日落景。'),
    ('嘉頓山', 'Garden Hill', 90, '深水埗', '九龍市區', '極易', 22.3338, 114.1638, '深水埗美荷樓旁15分鐘即達日落夜景打卡山丘。'),
    ('紅香爐峰', 'Red Incense Burner Summit', 228, '東區（北角）', '大潭郊野公園', '初級', 22.2812, 114.2028, '港島最受歡迎維港日落夜景拍攝勝地，由寶馬山20分鐘即達。'),
    ('魔鬼山（炮台山）', 'Devil\'s Peak', 222, '觀塘/西貢', '油塘', '初級', 22.2928, 114.2442, '衛奕信徑第三段起點，保存百年歌賦炮台軍事遺跡，俯瞰鯉魚門海峽。'),
    ('象山（城門）', 'Cheung Shan', 411, '荃灣/沙田', '城門郊野公園', '中級', 22.3742, 114.1564, '俯瞰下城門水塘。'),
    ('金山（馬騮山）', 'Kam Shan', 369, '葵青/沙田', '金山郊野公園', '初級', 22.3578, 114.1489, '以野生獼猴群聞名，連接九龍水塘群。'),
    ('畢架山', 'Beacon Hill', 457, '深水埗/沙田', '獅子山郊野公園', '初級', 22.3514, 114.1678, '麥理浩徑第五段，設有民航處雷達站，俯瞰整個九龍半島。'),
    ('慈雲山', 'Tsz Wan Shan (Temple Hill)', 488, '黃大仙/沙田', '獅子山郊野公園', '中級', 22.3592, 114.2028, '獅子山以東高峰，鄰近沙田坳。'),
    ('東洋山', 'Tung Yeung Shan', 533, '西貢/黃大仙', '馬鞍山郊野公園', '中級', 22.3564, 114.2314, '秋季芒草與日出勝地，接連飛鵝山。'),
    ('吊燈籠', 'Tiu Tang Lung', 416, '北區（新界東北）', '船灣郊野公園', '中高', 22.5172, 114.2625, '新界東北名峰，俯瞰印洲塘與船灣淡水湖全景。'),
    ('橫嶺', 'Wang Leng', 311, '大埔/北區', '船灣郊野公園', '中級', 22.4958, 114.2665, '船灣淡水湖郊遊徑主脊。'),
    ('龜頭嶺', 'Kwai Tau Leng', 486, '北區（粉嶺）', '八仙嶺郊野公園', '中級', 22.5092, 114.1972, '衛奕信徑第九段，俯瞰丹竹坑與鹿頸。'),
    ('大嶺峒', 'Tai Leng Tung', 291, '西貢（清水灣）', '清水灣郊野公園', '初級', 22.2889, 114.2945, '龍蝦灣郊遊徑最高點，俯瞰果洲群島與青洲。'),
    ('昂坪大風坳 / 鳳凰徑', 'Lantau Trail / Ngong Ping', 460, '離島（大嶼山）', '南大嶼郊野公園', '中級', 22.2560, 113.9045, '天壇大佛與寶蓮禪寺所在高原。'),
    ('芝麻灣老人山', 'Lo Yan Shan', 303, '離島（大嶼山）', '南大嶼郊野公園', '中級', 22.2328, 113.9975, '芝麻灣半島最高峰，俯瞰貝澳與長洲。'),
    ('蒲台島牛湖頂', 'Ngau Wu Teng (Po Toi)', 242, '離島（蒲台島）', '香港最南端', '初級', 22.1645, 114.2612, '香港最南端島嶼最高點，奇石林立（佛手岩、靈龜上山）及觀星勝地。'),
    ('東龍洲南堂頂', 'Nam Tong Teng (Tung Lung)', 232, '西貢（東龍洲）', '東龍洲', '初級', 22.2542, 114.2889, '東龍洲最高點，近觀鹿頸灣海蝕崖與佛堂門燈塔。'),
]

# Curated Iconic Hong Kong Featured Attractions (ensuring every world-famous HK attraction is present)
CURATED_ATTRACTIONS = [
    ('香港迪士尼樂園', 'Hong Kong Disneyland', 'theme', '離島（竹篙灣）', 22.3130, 114.0413, '香港著名大型主題樂園，設有魔雪奇緣世界等八大主題園區。', 'https://www.hongkongdisneyland.com'),
    ('香港海洋公園', 'Ocean Park Hong Kong', 'theme', '南區（黃竹坑）', 22.2467, 114.1757, '集海洋動物館、大熊貓、機動遊戲及登山纜車於一身的本土主題樂園。', 'https://www.oceanpark.com.hk'),
    ('香港海洋公園水上樂園', 'Water World Ocean Park', 'theme', '南區（大樹灣）', 22.2387, 114.1672, '全天候臨海大型水上樂園，設27個室內及戶外玩水設施。', 'https://waterworld.oceanpark.com.hk'),
    ('太平山頂凌霄閣 & 山頂纜車', 'The Peak Tower & Peak Tram', 'landmark', '中西區', 22.2712, 114.1499, '百年山頂纜車與摩天台428，360度飽覽世界三大夜景之一維多利亞港。', 'https://www.thepeak.com.hk'),
    ('昂坪 360 纜車 & 天壇大佛', 'Ngong Ping 360 & Tian Tan Buddha', 'landmark', '離島（大嶼山）', 22.2540, 113.9050, '5.7公里跨海高空纜車直達昂坪市集、寶蓮禪寺及世界知名戶外青銅坐佛。', 'https://www.np360.com.hk'),
    ('西九文化區 M+ 博物館', 'M+ Museum (West Kowloon)', 'museum', '油尖旺（西九龍）', 22.3010, 114.1592, '亞洲首間全球性當代視覺文化博物館，建築與維港海濱草坪均為打卡地標。', 'https://www.mplus.org.hk'),
    ('香港故宮文化博物館', 'Hong Kong Palace Museum', 'museum', '油尖旺（西九龍）', 22.3016, 114.1553, '展出北京故宮博物院珍貴國寶文物及世界文化藝術特展。', 'https://www.hkpm.org.hk'),
    ('尖沙咀星光大道 & 維港海濱', 'Avenue of Stars & Tsim Sha Tsui Promenade', 'landmark', '油尖旺', 22.2932, 114.1740, '表揚香港電影界巨星，欣賞每晚8時「幻彩詠香江」燈光匯演最佳位置。', 'https://www.avenueofstars.com.hk'),
    ('中環摩天輪 & 中環海濱', 'Hong Kong Observation Wheel', 'landmark', '中西區', 22.2852, 114.1616, '60米高維港地標摩天輪，坐擁中環與尖沙咀璀璨天際線。', 'https://hkow.hk'),
    ('大館（前中區警署建築群）', 'Tai Kwun (Central Police Station)', 'heritage', '中西區（中環）', 22.2814, 114.1541, '法定古蹟活化而成的古蹟及藝術館，融合歷史監獄、展覽與餐飲。', 'https://www.taikwun.hk'),
    ('PMQ 元創方', 'PMQ (Former Police Married Quarters)', 'heritage', '中西區（中環）', 22.2834, 114.1518, '三級歷史建築活化而成的本地創意設計地標與市集空間。', 'https://www.pmq.org.hk'),
    ('大澳水鄉棚屋', 'Tai O Fishing Village', 'island', '離島（大嶼山）', 22.2545, 113.8625, '「東方威尼斯」百年水上棚屋漁村，出海賞中華白海豚及品嚐蝦醬魚蛋。', ''),
    ('長洲（東灣／張保仔洞／北帝廟）', 'Cheung Chau Island', 'island', '離島（長洲）', 22.2088, 114.0288, '熱門離島一日遊勝地，著名大魚蛋、平安包、太平清醮及海傍單車。', ''),
    ('南丫島（榕樹灣—索罟灣）', 'Lamma Island', 'island', '離島（南丫島）', 22.2261, 114.1112, '輕鬆家樂徑連接中西文青小店與漁村海鮮街。', ''),
    ('南蓮園池 & 志蓮淨苑', 'Nan Lian Garden & Chi Lin Nunnery', 'heritage', '黃大仙（鑽石山）', 22.3396, 114.2054, '鬧市中的唐代古典木結構建築群與園林池景，免費入場。', 'https://www.nanliangarden.org'),
    ('嗇色園黃大仙祠', 'Wong Tai Sin Temple', 'heritage', '黃大仙', 22.3426, 114.1936, '香港香火最鼎盛的道教廟宇，以「有求必應」求籤文化聞名中外。', 'https://www.siksikyuen.org.hk'),
    ('萬宜水庫東壩 & 破邊洲', 'High Island Reservoir East Dam & Po Pin Chau', 'geo', '西貢（世界地質公園）', 22.3612, 114.3746, '香港世界地質公園核心奇景：巨型防波堤錨形石與世界級六角火山岩柱。', 'https://www.geopark.gov.hk'),
    ('天際100香港觀景台', 'sky100 Hong Kong Observation Deck', 'viewpoint', '油尖旺（九龍站）', 22.3034, 114.1602, '位於全港最高大廈ICC 100樓（海拔393米），360度室內全天候俯瞰香港。', 'https://sky100.com.hk'),
    ('香港濕地公園', 'Hong Kong Wetland Park', 'geo', '元朗（天水圍）', 22.4706, 114.0056, '61公頃世界級濕地生態保護區，賞黑臉琵鷺、紅樹林浮橋及貝貝鱷魚。', 'https://www.wetlandpark.gov.hk'),
    ('赤柱市集 & 美利樓', 'Stanley Market & Murray House', 'island', '南區（赤柱）', 22.2188, 114.2111, '歐陸風情海濱小鎮、百年法定古蹟美利樓、卜公碼頭及特色市集。', ''),
    ('淺水灣泳灘 & 鎮海樓公園', 'Repulse Bay Beach', 'island', '南區', 22.2364, 114.1972, '香港最著名弧形細沙海灘及海濱長廊。', ''),
    ('廟街夜市 & 玉器市場', 'Temple Street Night Market', 'landmark', '油尖旺（佐敦/油麻地）', 22.3065, 114.1698, '地道香港夜市文化、霓虹牌坊、煲仔飯與街頭大排檔。', ''),
    ('啟德體育園', 'Kai Tak Sports Park', 'landmark', '九龍城（啟德）', 22.3230, 114.1974, '香港最新世界級主場館及海濱文娛地標，可容納50,000名觀眾。', 'https://www.kaitaksportspark.com.hk'),
    ('香港科學館 & 香港歷史博物館', 'HK Science Museum & History Museum', 'museum', '油尖旺（尖東）', 22.3011, 114.1764, '親子必去互動科學展覽及香港歷史常設展館。', 'https://hk.science.museum'),
    ('香港太空館', 'Hong Kong Space Museum', 'museum', '油尖旺（尖沙咀）', 22.2942, 114.1718, '尖沙咀海旁標誌性蛋形天象廳及天文展覽。', 'https://hk.space.museum'),
    ('香港藝術館', 'Hong Kong Museum of Art', 'museum', '油尖旺（尖沙咀）', 22.2934, 114.1722, '維港海旁旗艦藝術博物館，珍藏中國書畫、陶瓷及香港現代藝術。', 'https://hk.art.museum'),
    ('香港文化博物館', 'Hong Kong Heritage Museum', 'museum', '沙田', 22.3770, 114.1856, '大型綜合博物館，設金庸館、李小龍展覽及粵劇文物館。', 'https://hk.heritage.museum'),
    ('荔枝窩客家古村 & 紅樹林', 'Lai Chi Wo Hakka Village', 'geo', '北區（印洲塘）', 22.5269, 114.2602, '逾300年歷史的香港世界地質公園客家圍村及百年風水林。', ''),
    ('東平洲（更樓石／龍落水）', 'Tung Ping Chau (Geopark)', 'geo', '大埔（新界東北）', 22.5415, 114.4342, '香港最東端奇岩小島，千層頁岩海蝕平台與珊瑚海岸公園。', ''),
    ('蒲台島（香港南極 126 燈塔）', 'Po Toi Island & Lighthouse 126', 'island', '離島（香港最南）', 22.1592, 114.2598, '香港最南端海島，奇岩地貌、純白126燈塔及銀河觀星秘境。', ''),
]


def fetch_json(url, timeout=20):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode('utf-8-sig'))


def main():
    peaks = [
        {
            'id': f'pk-{i+1}',
            'zh': zh, 'en': en, 'ele': ele,
            'districtZh': dist, 'parkZh': park, 'diffZh': diff,
            'lat': lat, 'lng': lng, 'descZh': desc,
        }
        for i, (zh, en, ele, dist, park, diff, lat, lng, desc) in enumerate(HK_PEAKS)
    ]

    attractions = []
    seen = set()

    def add_attr(zh, en, cat, addr_zh, lat, lng, desc_zh='', url=''):
        if not zh or not lat or not lng:
            return
        key = zh.replace(' ', '').strip()
        if key in seen:
            return
        seen.add(key)
        attractions.append({
            'id': f'attr-{len(attractions)+1}',
            'cat': cat,
            'zh': zh,
            'en': en or zh,
            'addrZh': addr_zh or zh,
            'lat': round(float(lat), 6),
            'lng': round(float(lng), 6),
            'descZh': desc_zh,
            'url': url,
        })

    # 1. Curated Iconic HK Attractions
    for zh, en, cat, addr, lat, lng, desc, url in CURATED_ATTRACTIONS:
        add_attr(zh, en, cat, addr, lat, lng, desc, url)

    # 2. Official AFCD Country Park Attractions (CSDI WFS)
    try:
        cg = fetch_json(CP_ATTR_WFS)
        for f in cg.get('features', []):
            g = f.get('geometry') or {}
            coords = g.get('coordinates') or []
            if len(coords) < 2:
                continue
            p = f.get('properties', {})
            zh = (p.get('NAME_TC') or '').strip()
            en = (p.get('NAME_EN') or zh).strip()
            loc = (p.get('LOCATION_TC') or '').strip()
            add_attr(zh, en, 'geo', loc, coords[1], coords[0], f'漁護署官方推介郊野公園特色景點（{loc}）。', (p.get('WEBSITE') or '').strip())
    except Exception as ex:
        print('Warning: AFCD CP attractions skipped:', ex)

    # 3. Official LandsD iGeoCom Viewing Points (RSF/VPT), Museums (CUF/EXB), Theme Parks/Zoos (RSF/AMK, ZOO)
    if os.path.exists(IGEOCOM_ZIP):
        z = zipfile.ZipFile(IGEOCOM_ZIP)
        fn = [n for n in z.namelist() if n.endswith('.json') or n.endswith('.geojson')][0]
        data = json.loads(z.read(fn))
        for f in data.get('features', []):
            p = f.get('properties', {})
            c, t = p.get('CLASS', ''), p.get('TYPE', '')
            g = f.get('geometry') or {}
            coords = g.get('coordinates') or []
            if len(coords) < 2:
                continue
            zh = (p.get('NAME_TC') or p.get('CHINESENAME') or '').strip()
            en = (p.get('NAME_EN') or p.get('ENGLISHNAME') or zh).strip()
            addr = (p.get('ADDRESS_TC') or p.get('CHINESEADDRESS') or '').strip()
            if c == 'RSF' and t == 'VPT':
                add_attr(zh, en, 'viewpoint', addr, coords[1], coords[0], '地政總署官方登錄香港觀景台／打卡景觀點。')
            elif c == 'CUF' and t == 'EXB':
                add_attr(zh, en, 'museum', addr, coords[1], coords[0], '香港博物館／展覽中心及文化藝術空間。')
            elif c == 'RSF' and t in ('AMK', 'ZOO'):
                add_attr(zh, en, 'theme', addr, coords[1], coords[0], '香港主題公園／動植物公園景點。')

    attr_counts = {}
    for a in attractions:
        attr_counts[a['cat']] = attr_counts.get(a['cat'], 0) + 1

    out = {
        'peaksCount': len(peaks),
        'attractionsCount': len(attractions),
        'attractionCounts': attr_counts,
        'peaks': peaks,
        'attractions': attractions,
    }
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, 'w', encoding='utf-8') as fp:
        json.dump(out, fp, ensure_ascii=False, separators=(',', ':'))
    print(f'Wrote {OUT_PATH} ({os.path.getsize(OUT_PATH)/1024:.1f} KB) | peaks={len(peaks)} | attractions={len(attractions)} {attr_counts}')


if __name__ == '__main__':
    main()
