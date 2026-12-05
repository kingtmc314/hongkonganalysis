// Universal Real-Time Hong Kong Time (UTC+8) Open/Closed Evaluator for ALL Facilities

export function getHktNow() {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const hkt = new Date(utcMs + 8 * 3600000);
  const day = hkt.getDay(); // 0=Sun, 1=Mon ... 6=Sat
  const mins = hkt.getHours() * 60 + hkt.getMinutes();
  const hh = String(hkt.getHours()).padStart(2, '0');
  const mm = String(hkt.getMinutes()).padStart(2, '0');
  return { day, mins, timeStr: `${hh}:${mm}` };
}

function inRange(mins, startH, startM, endH, endM) {
  return mins >= startH * 60 + startM && mins < endH * 60 + endM;
}

function buildResult(isOpen, hoursZh, hoursEn, lang, openLabelZh = '現正營業', closedLabelZh = '現已休息') {
  const isZh = lang === 'zh';
  const { timeStr } = getHktNow();
  return {
    isOpen,
    timeStr,
    badge: isOpen
      ? isZh ? `🟢 ${openLabelZh}` : '🟢 Open Now'
      : isZh ? `🔴 ${closedLabelZh}` : '🔴 Closed',
    actionText: isOpen
      ? isZh ? '現時開放，可即時前往' : 'Open now for visit'
      : isZh ? '現時非開放時段' : 'Currently outside opening hours',
    color: isOpen ? '#15803d' : '#be123c',
    bg: isOpen ? '#dcfce7' : '#ffe4e6',
    hours: isZh ? hoursZh : hoursEn,
  };
}

export function getClinicLiveStatus(clinic, lang = 'zh') {
  const { day, mins } = getHktNow();
  const sched = clinic?.sched || 'private_std';
  let isOpen = false;

  if (sched === '24h') {
    isOpen = true;
  } else if (sched === 'gopc_eve') {
    if (day >= 1 && day <= 5) {
      isOpen = inRange(mins, 9, 0, 13, 0) || inRange(mins, 14, 0, 17, 0) || inRange(mins, 18, 0, 22, 0);
    } else if (day === 6) {
      isOpen = inRange(mins, 9, 0, 13, 0);
    }
  } else if (sched === 'gopc_day') {
    if (day >= 1 && day <= 5) {
      isOpen = inRange(mins, 9, 0, 13, 0) || inRange(mins, 14, 0, 17, 0);
    } else if (day === 6) {
      isOpen = inRange(mins, 9, 0, 13, 0);
    }
  } else if (sched === 'private_long') {
    if (day >= 1 && day <= 6) {
      isOpen = inRange(mins, 9, 0, 13, 30) || inRange(mins, 15, 0, 21, 0);
    } else if (day === 0) {
      isOpen = inRange(mins, 9, 30, 13, 30);
    }
  } else {
    if (day >= 1 && day <= 5) {
      isOpen = inRange(mins, 9, 0, 13, 0) || inRange(mins, 15, 0, 19, 30);
    } else if (day === 6) {
      isOpen = inRange(mins, 9, 0, 13, 30);
    }
  }

  return buildResult(
    isOpen,
    clinic?.h_zh || '一至五 09:00–13:00, 15:00–19:30；六 09:00–13:30',
    clinic?.h_en || 'Mon–Fri 09:00–13:00, 15:00–19:30; Sat 09:00–13:30',
    lang,
    '現正開診',
    '現已休息'
  );
}

/**
 * Universal real-time open/closed evaluator for ALL Hong Kong facility layers.
 */
export function getFacilityOpenStatus(category, item = {}, lang = 'zh') {
  const { day, mins } = getHktNow();
  const name = `${item?.name_zh || item?.zh || ''} ${item?.name_en || item?.en || ''}`;

  switch (category) {
    case 'clinics':
      return getClinicLiveStatus(item, lang);

    case 'hospitals':
      return buildResult(true, '24 小時急症服務', '24/7 Emergency A&E', lang, '24h 開放');

    case 'fitness_247':
      return buildResult(true, '24 小時全年無休營業', 'Open 24/7 All Year', lang, '24h 營業');

    case 'sports_grounds':
      return buildResult(
        inRange(mins, 6, 30, 22, 30),
        '每日 06:30–22:30 (康文署運動場)',
        'Daily 06:30–22:30 (LCSD Track)',
        lang,
        '現正開放'
      );

    case 'sports':
      return buildResult(
        inRange(mins, 7, 0, 23, 0),
        '每日 07:00–23:00 (康文署體育館)',
        'Daily 07:00–23:00 (LCSD Sports Centre)',
        lang,
        '現正開放'
      );

    case 'sports_lockers': {
      const is24 = /智能|自助|碼頭|藝術公園|科學園/.test(name);
      if (is24) return buildResult(true, '24 小時自助儲物櫃', '24/7 Self-Service Lockers', lang, '24h 開放');
      return buildResult(inRange(mins, 7, 0, 23, 0), '每日 07:00–23:00 (場地開放時段)', 'Daily 07:00–23:00', lang, '現正開放');
    }

    case 'water_free':
    case 'water_paid': {
      const isIndoor = /體育館|商場|廣場|中心|MALL|MUSEA|Cityplaza|Citygate|Harbour City/.test(name);
      if (isIndoor) {
        return buildResult(inRange(mins, 7, 0, 22, 30), '每日 07:00–22:30 (場館/商場時段)', 'Daily 07:00–22:30', lang, '現正開放');
      }
      return buildResult(true, '24 小時戶外飲水機/加水站', '24/7 Outdoor Water Station', lang, '24h 開放');
    }

    case 'toilets': {
      const isParkIndoor = /體育館|商場|運動場/.test(name);
      if (isParkIndoor) {
        return buildResult(inRange(mins, 6, 30, 23, 0), '每日 06:30–23:00', 'Daily 06:30–23:00', lang, '現正開放');
      }
      return buildResult(true, '24 小時開放 (公眾洗手間)', 'Open 24/7 (Public Restroom)', lang, '24h 開放');
    }

    case 'supply_stations': {
      const is24 = item?.brand === '7-Eleven' || item?.brand === 'Circle K' || /7-Eleven|7-11|Circle K|OK/.test(name);
      if (is24) return buildResult(true, '24 小時營業 (便利店)', 'Open 24/7 (Convenience Store)', lang, '24h 營業');
      return buildResult(inRange(mins, 7, 0, 23, 0), '每日 07:00–23:00', 'Daily 07:00–23:00', lang, '現正營業');
    }

    case 'banks': {
      const isOpen = (day >= 1 && day <= 5 && inRange(mins, 9, 0, 17, 0)) || (day === 6 && inRange(mins, 9, 0, 13, 0));
      const hZh = item?.hours ? item.hours.slice(0, 48) : '一至五 09:00–17:00；六 09:00–13:00；日休息';
      const hEn = item?.hours ? item.hours.slice(0, 48) : 'Mon–Fri 09:00–17:00; Sat 09:00–13:00; Sun Closed';
      return buildResult(isOpen, hZh, hEn, lang, '現正營業');
    }

    case 'green_stations':
      return buildResult(
        inRange(mins, 9, 0, 19, 0),
        '每日 09:00–19:00 (綠在區區)',
        'Daily 09:00–19:00 (GREEN@COMMUNITY)',
        lang,
        '現正開放'
      );

    case 'recycling':
      return buildResult(true, '24 小時社區回收點', '24/7 Community Recycling Point', lang, '24h 開放');

    case 'libraries': {
      let isOpen = false;
      if (day === 4) isOpen = inRange(mins, 12, 0, 20, 0);
      else if (day === 0) isOpen = inRange(mins, 9, 0, 17, 0);
      else isOpen = inRange(mins, 9, 0, 20, 0);
      return buildResult(
        isOpen,
        '一至三、五六 09:00–20:00；四 12:00–20:00；日 09:00–17:00',
        'Mon–Wed, Fri–Sat 09:00–20:00; Thu 12:00–20:00; Sun 09:00–17:00',
        lang,
        '現正開放'
      );
    }

    case 'markets':
      return buildResult(
        inRange(mins, 6, 0, 20, 0),
        '每日 06:00–20:00 (食環署街市)',
        'Daily 06:00–20:00 (FEHD Market)',
        lang,
        '現正營業'
      );

    case 'post_offices': {
      const isOpen = (day >= 1 && day <= 5 && inRange(mins, 9, 30, 17, 0)) || (day === 6 && inRange(mins, 9, 30, 13, 0));
      return buildResult(
        isOpen,
        '一至五 09:30–17:00；六 09:30–13:00；日休息',
        'Mon–Fri 09:30–17:00; Sat 09:30–13:00; Sun Closed',
        lang,
        '現正營業'
      );
    }

    case 'pharmacies': {
      if (item?.is24) return buildResult(true, '24 小時營業藥房', 'Open 24/7 Pharmacy', lang, '24h 營業');
      return buildResult(inRange(mins, 9, 0, 21, 0), '每日 09:00–21:00', 'Daily 09:00–21:00', lang, '現正營業');
    }

    case 'aed':
      return buildResult(true, '24 小時急救可用 (視乎場地開放)', '24/7 Emergency AED Access', lang, '可用');

    case 'ev_chargers':
      return buildResult(true, '24 小時開放充電', 'Open 24/7 EV Charging', lang, '24h 開放');

    case 'nature':
      return buildResult(true, '24 小時開放 (泳灘救生服務 09:00–18:00)', 'Open 24/7 (Lifeguards 09:00–18:00)', lang, '24h 開放');

    case 'schools': {
      const isUni = item?.lvl === 'uni';
      const isOpen = isUni
        ? inRange(mins, 7, 0, 23, 0)
        : day >= 1 && day <= 5 && inRange(mins, 8, 0, 17, 0);
      return buildResult(
        isOpen,
        isUni ? '每日 07:00–23:00 (院校校園)' : '一至五 08:00–17:00 (上課日)',
        isUni ? 'Daily 07:00–23:00 (Campus)' : 'Mon–Fri 08:00–17:00 (School Days)',
        lang,
        '現正開放'
      );
    }

    case 'carparks':
      return buildResult(true, '24 小時實時泊車資訊', '24/7 Live Carpark Status', lang, '24h 開放');

    default:
      return buildResult(true, '24 小時開放', 'Open 24/7', lang, '現正開放');
  }
}

export function formatStatusPopupHtml(status) {
  return (
    `<div style="display:inline-block;margin:4px 0 2px;padding:2px 7px;border-radius:999px;background:${status.bg};color:${status.color};font-weight:700;font-size:10.5px">${status.badge} · ${status.timeStr} HKT</div>` +
    `<div style="font-size:10.5px;color:#64748b">${status.hours}</div>`
  );
}
