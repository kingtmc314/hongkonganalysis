// Metadata & official EPD clean-recycling tips for GREEN@COMMUNITY (綠在區區),
// Pure Community Recycling Points, and FEHD Refuse Collection Points (垃圾收集站)

export const GREEN_CATS = {
  station: {
    zh: '回收環保站',
    en: 'Recycling Station',
    emoji: '🌿',
    color: '#15803d',
    bg: '#dcfce7',
    border: '#86efac',
    descZh: '大型分區環保站，接收最少 8 種回收物（含小型電器、四電一腦及充電池），設環保教育設施及綠綠賞積分機。',
    descEn: 'Regional station accepting 8+ recyclable types including small appliances & REE, with GREEN$ points.',
  },
  store: {
    zh: '回收便利點',
    en: 'Recycling Store',
    emoji: '🏪',
    color: '#059669',
    bg: '#d1fae5',
    border: '#6ee7b7',
    descZh: '貼近社區的綠在區區回收門店，接收常見 8 大回收物，支援「綠綠賞」電子積分卡／App 儲分換禮品。',
    descEn: 'Neighbourhood GREEN@COMMUNITY store accepting 8+ recyclables with GREEN$ rewards.',
  },
  spot: {
    zh: '回收流動點 / 街站',
    en: 'Weekly Street Booth',
    emoji: '⛺',
    color: '#0d9488',
    bg: '#ccfbf1',
    border: '#5eead4',
    descZh: '由區內綠在區區營運的每週定時定點街站，方便居民落樓即場乾淨回收並賺取「綠綠賞」積分。',
    descEn: 'Weekly fixed-schedule street recycling booth operated by local GREEN@COMMUNITY station/store.',
  },
  smart_bin: {
    zh: '智能回收箱 / 機',
    en: 'Smart Recycling Bin',
    emoji: '🤖',
    color: '#0284c7',
    bg: '#e0f2fe',
    border: '#7dd3fc',
    descZh: '自助智能回收設施（部分 24 小時開放），掃描「綠綠賞」App 或積分卡即可自助秤重及儲分。',
    descEn: 'Self-service smart recycling bin/machine supporting GREEN$ card/app scanning.',
  },
};

const ITEM_TIP_RULES = [
  {
    match: ['塑膠', '膠樽'],
    zh: '🧴 塑膠／膠樽：先清空液體並簡單沖洗，移除樽蓋及招紙可加快處理（1–7號塑膠均收，發泡膠及膠袋亦可）。',
    en: '🧴 Plastics/Bottles: Empty & rinse cleanly; remove caps/labels if possible (types 1–7 accepted).',
  },
  {
    match: ['紙包飲品盒'],
    zh: '🧃 紙包飲品盒：飲完後剪開盒角、倒清殘液、沖淨並壓平，連同鋁箔紙包盒一併回收。',
    en: '🧃 Beverage Cartons: Cut open, rinse cleanly and flatten before recycling.',
  },
  {
    match: ['廢紙'],
    zh: '📦 廢紙：紙皮箱請拆開壓平，保持乾爽；切勿混入沾油紙盒、過膠紙或熱感收據紙。',
    en: '📦 Paper: Flatten cardboard and keep dry; exclude greasy boxes, laminated paper or thermal receipts.',
  },
  {
    match: ['金屬'],
    zh: '🥫 金屬：鋁罐、鐵罐及月餅盒請先清空沖淨；尖銳罐蓋請摺入罐內避免割傷工作人員。',
    en: '🥫 Metals: Empty & rinse cans/tins; tuck sharp lids inside safely.',
  },
  {
    match: ['玻璃樽'],
    zh: '🍾 玻璃樽：清倒殘液並沖淨，去除樽蓋；切勿投入強化玻璃、鏡子、陶瓷或燈膽。',
    en: '🍾 Glass Bottles: Empty, rinse & remove caps; no tempered glass, ceramics or mirrors.',
  },
  {
    match: ['小型電器', '四電一腦'],
    zh: '🔌 電器／四電一腦：先清除個人資料並移除電池；電線可綑好一併交收。',
    en: '🔌 Appliances/REE: Wipe personal data and remove loose batteries before drop-off.',
  },
  {
    match: ['充電池', '慳電膽及光管'],
    zh: '🔋 充電池／慳電膽：充電池正負極建議貼上膠紙防短路；光管／慳電膽請原盒包好防碎裂。',
    en: '🔋 Batteries/Lamps: Tape battery terminals to prevent short-circuits; wrap lamps carefully.',
  },
];

export function getRecyclingTipsForItems(itemsZh = [], lang = 'zh') {
  const isZh = lang === 'zh';
  const set = new Set(itemsZh || []);
  const tips = [];
  for (const r of ITEM_TIP_RULES) {
    if (r.match.some((k) => set.has(k))) {
      tips.push(isZh ? r.zh : r.en);
    }
  }
  if (!tips.length) {
    tips.push(
      isZh
        ? '✨ 乾淨回收原則：先清空內容物、簡單沖洗並瀝乾，避免廚餘或液體污染同箱回收物。'
        : '✨ Clean Recycling: Empty, rinse lightly and drain before drop-off to avoid contamination.'
    );
  }
  return tips.slice(0, 5);
}

const DOW_ZH = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
const DOW_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function fmtMin(m) {
  if (m == null) return '';
  if (m >= 1440) return '24:00';
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Compute live HKT open status, open-today status, and next available recycling window.
 */
export function getGreenNextRecyclingStatus(item, now = new Date()) {
  if (!item) return null;
  const hktMs = now.getTime() + (now.getTimezoneOffset() + 480) * 60000;
  const d = new Date(hktMs);
  const curDow = d.getDay();
  const curMin = d.getHours() * 60 + d.getMinutes();

  const days = Array.isArray(item.days) && item.days.length ? item.days : null;
  const startMin = typeof item.startMin === 'number' ? item.startMin : null;
  const endMin = typeof item.endMin === 'number' ? item.endMin : null;
  const timeRange = startMin != null && endMin != null
    ? (startMin === 0 && endMin === 1440 ? '24小時' : `${fmtMin(startMin)}–${fmtMin(endMin)}`)
    : '';

  if (!days) {
    return {
      isOpenNow: false,
      isToday: false,
      badgeZh: '📅 詳見時間表',
      badgeEn: '📅 See Schedule',
      nextZh: item.hoursZh || '請參考營運綠在區區公布時間',
      nextEn: item.hoursEn || 'See operator schedule',
      color: '#475569',
      bg: '#f1f5f9',
    };
  }

  const isTodayScheduled = days.includes(curDow);
  if (isTodayScheduled && startMin != null && endMin != null) {
    if (curMin >= startMin && curMin < endMin) {
      return {
        isOpenNow: true,
        isToday: true,
        badgeZh: '🟢 現正開放回收',
        badgeEn: '🟢 Open Now',
        nextZh: timeRange === '24小時' ? '24小時自助開放' : `今日開放至 ${fmtMin(endMin)}`,
        nextEn: timeRange === '24小時' ? 'Open 24 Hours' : `Open today until ${fmtMin(endMin)}`,
        color: '#15803d',
        bg: '#dcfce7',
      };
    }
    if (curMin < startMin) {
      return {
        isOpenNow: false,
        isToday: true,
        badgeZh: '🔥 今日稍後開放',
        badgeEn: '🔥 Opens Today',
        nextZh: `今日 ${timeRange} 可以回收`,
        nextEn: `Today ${timeRange}`,
        color: '#c2410c',
        bg: '#ffedd5',
      };
    }
  } else if (isTodayScheduled) {
    return {
      isOpenNow: false,
      isToday: true,
      badgeZh: '🔥 今日有街站',
      badgeEn: '🔥 Open Today',
      nextZh: `今日（${DOW_ZH[curDow]}）開放：${item.hoursZh || ''}`,
      nextEn: `Today (${DOW_EN[curDow]})`,
      color: '#c2410c',
      bg: '#ffedd5',
    };
  }

  // Find nearest upcoming day (1..7 days ahead)
  for (let offset = 1; offset <= 7; offset++) {
    const targetDow = (curDow + offset) % 7;
    if (days.includes(targetDow)) {
      const dayPrefixZh = offset === 1 ? '明日' : offset === 2 ? '後日' : `${offset}日後`;
      const dayPrefixEn = offset === 1 ? 'Tomorrow' : `In ${offset}d`;
      return {
        isOpenNow: false,
        isToday: false,
        badgeZh: offset === 1 ? '⏰ 明日可回收' : `⏰ ${DOW_ZH[targetDow]}可回收`,
        badgeEn: offset === 1 ? '⏰ Tomorrow' : `⏰ ${DOW_EN[targetDow]}`,
        nextZh: `最近可回收：${dayPrefixZh}（${DOW_ZH[targetDow]}）${timeRange ? ` ${timeRange}` : ''}`,
        nextEn: `Next: ${dayPrefixEn} (${DOW_EN[targetDow]})${timeRange ? ` ${timeRange}` : ''}`,
        color: '#0369a1',
        bg: '#e0f2fe',
      };
    }
  }

  return {
    isOpenNow: false,
    isToday: false,
    badgeZh: '📅 詳見時間表',
    badgeEn: '📅 See Schedule',
    nextZh: item.hoursZh || '',
    nextEn: item.hoursEn || '',
    color: '#475569',
    bg: '#f1f5f9',
  };
}

