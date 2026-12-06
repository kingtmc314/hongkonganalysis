// Metadata, timing helpers, venue matching & live TD road-closure cross-referencing for HK Major Events

export const EVENT_CATS = {
  concert: {
    zh: '演唱會／音樂',
    en: 'Concerts & Music',
    icon: '🎤',
    color: '#db2777',
    bg: '#fdf2f8',
    border: '#fbcfe8',
  },
  running: {
    zh: '跑步比賽',
    en: 'Road Running',
    icon: '🏃',
    color: '#0284c7',
    bg: '#f0f9ff',
    border: '#bae6fd',
  },
  trail: {
    zh: '越野比賽',
    en: 'Trail Running',
    icon: '⛰️',
    color: '#15803d',
    bg: '#f0fdf4',
    border: '#bbf7d0',
  },
  sports: {
    zh: '其他運動比賽',
    en: 'Sports Events',
    icon: '🏆',
    color: '#ea580c',
    bg: '#fff7ed',
    border: '#fed7aa',
  },
  culture: {
    zh: '文化演出／盛事',
    en: 'Culture & Mega',
    icon: '🎭',
    color: '#7c3aed',
    bg: '#f5f3ff',
    border: '#ddd6fe',
  },
};

export const CROWD_LEVEL_META = {
  extreme: {
    zh: '極高人流',
    en: 'Extreme Crowd',
    icon: '🔴',
    color: '#991b1b',
    bg: '#fee2e2',
    border: '#fca5a5',
  },
  high: {
    zh: '高人流',
    en: 'High Crowd',
    icon: '🟠',
    color: '#9a3412',
    bg: '#ffedd5',
    border: '#fdba74',
  },
  medium: {
    zh: '中等人流',
    en: 'Moderate Crowd',
    icon: '🟡',
    color: '#854d0e',
    bg: '#fef9c3',
    border: '#fde047',
  },
  low: {
    zh: '一般人流',
    en: 'Light Crowd',
    icon: '🟢',
    color: '#166534',
    bg: '#dcfce7',
    border: '#86efac',
  },
};

export function getTodayHktIso() {
  const now = new Date();
  const hktMs = now.getTime() + (now.getTimezoneOffset() + 480) * 60000;
  const d = new Date(hktMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function diffDaysIso(fromIso, toIso) {
  if (!fromIso || !toIso) return 999;
  const a = new Date(`${fromIso}T00:00:00Z`).getTime();
  const b = new Date(`${toIso}T00:00:00Z`).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 999;
  return Math.round((b - a) / 86400000);
}

export function getEventTimingStatus(ev, todayIso = getTodayHktIso()) {
  if (!ev?.startDate) return { key: 'upcoming', zh: '即將舉行', en: 'Upcoming', color: '#1d4ed8', bg: '#eff6ff', daysAway: 999 };
  const start = ev.startDate;
  const end = ev.endDate || start;
  if (end < todayIso) {
    return { key: 'past', zh: '已結束', en: 'Ended', color: '#64748b', bg: '#f1f5f9', daysAway: -1 };
  }
  if (start <= todayIso && end >= todayIso) {
    if (start === todayIso && end === todayIso) {
      return { key: 'today', zh: '🔥 今日舉行', en: '🔥 TODAY', color: '#b91c1c', bg: '#fee2e2', daysAway: 0 };
    }
    return { key: 'live', zh: '🔴 進行中', en: '🔴 ONGOING', color: '#b91c1c', bg: '#fee2e2', daysAway: 0 };
  }
  const daysAway = diffDaysIso(todayIso, start);
  if (daysAway <= 7) {
    return {
      key: 'soon',
      zh: daysAway === 1 ? '⚡ 明日舉行' : `⚡ ${daysAway}日後`,
      en: daysAway === 1 ? '⚡ Tomorrow' : `⚡ In ${daysAway}d`,
      color: '#c2410c',
      bg: '#ffedd5',
      daysAway,
    };
  }
  return {
    key: 'upcoming',
    zh: `📅 ${daysAway}日後`,
    en: `📅 In ${daysAway}d`,
    color: '#1d4ed8',
    bg: '#eff6ff',
    daysAway,
  };
}

export function formatEventDateRange(ev, lang = 'zh') {
  if (!ev?.startDate) return '';
  if (!ev.endDate || ev.endDate === ev.startDate) return ev.startDate;
  return lang === 'zh' ? `${ev.startDate} 至 ${ev.endDate}` : `${ev.startDate} – ${ev.endDate}`;
}

function haversineKmSimple(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function normVenue(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[\s()（）【】\[\]·•\-_,，.。/]+/g, '')
    .replace(/表演場|音樂廳|劇院|演藝廳|演奏廳|主場館|arena|hall|theatre/g, '');
}

/**
 * Find all current-to-future events hosted at or right next to a given map place/venue.
 */
export function findEventsForPlace(place, eventsList = [], maxDistKm = 0.35) {
  if (!place || !Array.isArray(eventsList) || eventsList.length === 0) return [];
  const todayIso = getTodayHktIso();
  const pLat = Number(place.lat);
  const pLng = Number(place.lng);
  const hasCoord = Number.isFinite(pLat) && Number.isFinite(pLng);
  const pNames = [place.name_zh, place.zh, place.name_en, place.en, place.venueZh, place.venueEn]
    .filter(Boolean)
    .map(normVenue)
    .filter((s) => s.length >= 3);

  const matched = [];
  for (let i = 0; i < eventsList.length; i++) {
    const ev = eventsList[i];
    if ((ev.endDate || ev.startDate) < todayIso) continue;
    if (place.id && ev.id === place.id) continue;

    let isMatch = false;
    if (hasCoord && Number.isFinite(ev.lat) && Number.isFinite(ev.lng)) {
      if (haversineKmSimple(pLat, pLng, ev.lat, ev.lng) <= maxDistKm) {
        isMatch = true;
      }
    }
    if (!isMatch && pNames.length) {
      const evNames = [ev.venueZh, ev.venueEn].filter(Boolean).map(normVenue).filter((s) => s.length >= 3);
      for (const pn of pNames) {
        if (evNames.some((en) => en.includes(pn) || pn.includes(en))) {
          isMatch = true;
          break;
        }
      }
    }
    if (isMatch) matched.push(ev);
  }
  return matched;
}

/**
 * Cross-reference an event against live Transport Department incidents & roadworks
 * to surface any active official road closures near the event venue.
 */
export function matchEventLiveTraffic(ev, trafficData) {
  if (!ev || !trafficData) return [];
  const hits = [];
  const venueTokens = [ev.venueZh, ev.districtZh, ev.titleZh]
    .filter(Boolean)
    .join(' ')
    .replace(/區|市|公園|場館|體育館/g, '');

  const checkItem = (item, kind) => {
    const lat = Number(item.lat);
    const lng = Number(item.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng) && Number.isFinite(ev.lat) && Number.isFinite(ev.lng)) {
      const d = haversineKmSimple(ev.lat, ev.lng, lat, lng);
      if (d <= 1.2) {
        hits.push({
          kind,
          distKm: d,
          textZh: item.msgZh || item.locDetailZh || item.worksTypeZh || '',
          textEn: item.msgEn || item.locDetailEn || item.worksTypeEn || '',
        });
        return;
      }
    }
    const hay = `${item.msgZh || ''} ${item.locDetailZh || ''}`;
    if (hay && ev.venueZh && ev.venueZh.length >= 3 && hay.includes(ev.venueZh.slice(0, 4))) {
      hits.push({
        kind,
        distKm: null,
        textZh: item.msgZh || item.locDetailZh || '',
        textEn: item.msgEn || item.locDetailEn || '',
      });
    } else if (hay && venueTokens.includes('啟德') && hay.includes('啟德')) {
      hits.push({ kind, distKm: null, textZh: item.msgZh || item.locDetailZh || '', textEn: item.msgEn || '' });
    }
  };

  (trafficData.incidents || []).forEach((it) => checkItem(it, 'incident'));
  (trafficData.roadworks || []).slice(0, 80).forEach((rw) => checkItem(rw, 'roadwork'));
  return hits.slice(0, 4);
}
