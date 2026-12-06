// Universal Real-Time Hong Kong Time (UTC+8) Open/Closed & Maintenance Evaluator for ALL Facilities

export function getHktNow() {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const hkt = new Date(utcMs + 8 * 3600000);
  const day = hkt.getDay(); // 0=Sun, 1=Mon ... 6=Sat
  const date = hkt.getDate(); // 1-31
  const month = hkt.getMonth() + 1; // 1-12
  const mins = hkt.getHours() * 60 + hkt.getMinutes();
  const hh = String(hkt.getHours()).padStart(2, '0');
  const mm = String(hkt.getMinutes()).padStart(2, '0');
  return { day, date, month, mins, timeStr: `${hh}:${mm}` };
}

function inRange(mins, startH, startM, endH, endM) {
  return mins >= startH * 60 + startM && mins < endH * 60 + endM;
}

// Known HK facilities currently under renovation, redevelopment, or phased opening
const KNOWN_MAINTENANCE_OVERRIDES = [
  {
    pattern: /二號客運大樓|Terminal 2/i,
    status: 'maintenance',
    noteZh: '擴建工程進行中，客運離港設施分階段啟用',
    noteEn: 'Under expansion; departure facilities opening in phases',
  },
  {
    pattern: /11 SKIES|航天城/i,
    status: 'seasonal',
    noteZh: '商場及娛樂設施分階段啟用中，出發前請查閱官網',
    noteEn: 'Opening in phases; check official website before visiting',
  },
  {
    pattern: /香港大球場|Hong Kong Stadium/i,
    status: 'maintenance',
    noteZh: '場地改建/大型賽事管制，平日不對外開放',
    noteEn: 'Redevelopment / event-only venue; closed to general public',
  },
  {
    pattern: /九龍城街市|Kowloon City Market/i,
    status: 'seasonal',
    noteZh: '配合市建局重建計劃，部分檔位搬遷/調整中',
    noteEn: 'URA redevelopment area; some stalls relocated',
  },
];

// Official LCSD Sports Grounds Weekly Maintenance Days (verified from LCSD facility-sg.json)
const LCSD_TRACK_MAINT_DAYS = [
  { pattern: /灣仔運動場|Wan Chai Sports/i, day: 6, dayZh: '逢星期六', dayEn: 'Every Sat' },
  { pattern: /香港仔運動場|Aberdeen Sports/i, day: 3, dayZh: '逢星期三全日、星期五14:00起', dayEn: 'Every Wed & Fri from 2pm' },
  { pattern: /小西灣運動場|Siu Sai Wan Sports/i, day: 1, dayZh: '逢星期一 08:00–17:00', dayEn: 'Every Mon 8am–5pm' },
  { pattern: /九龍灣運動場|Kowloon Bay Sports/i, day: 3, dayZh: '逢星期三', dayEn: 'Every Wed' },
  { pattern: /斧山道運動場|Hammer Hill Road Sports/i, day: 1, dayZh: '逢星期一全日', dayEn: 'Every Mon' },
  { pattern: /深水埗運動場|Sham Shui Po Sports/i, day: 1, dayZh: '逢星期一 09:00–17:00', dayEn: 'Every Mon 9am–5pm' },
  { pattern: /九龍仔運動場|Kowloon Tsai Sports/i, day: 2, dayZh: '逢星期二', dayEn: 'Every Tue' },
  { pattern: /巴富街運動場|Perth Street Sports/i, day: 1, dayZh: '逢星期一', dayEn: 'Every Mon' },
  { pattern: /青衣運動場|Tsing Yi Sports/i, day: 3, dayZh: '逢星期三', dayEn: 'Every Wed' },
  { pattern: /葵涌運動場|Kwai Chung Sports/i, day: 2, dayZh: '逢星期二', dayEn: 'Every Tue' },
  { pattern: /和宜合道運動場|Wo Yi Hop Road Sports/i, day: 4, dayZh: '逢星期四', dayEn: 'Every Thu' },
  { pattern: /城門谷運動場|Shing Mun Valley Sports/i, day: 1, dayZh: '逢星期一', dayEn: 'Every Mon' },
  { pattern: /沙田運動場|Sha Tin Sports/i, day: 3, dayZh: '逢星期三', dayEn: 'Every Wed' },
  { pattern: /馬鞍山運動場|Ma On Shan Sports/i, day: 2, dayZh: '逢星期二', dayEn: 'Every Tue' },
  { pattern: /大埔運動場|Tai Po Sports/i, day: 1, dayZh: '逢星期一 12:00–15:00', dayEn: 'Every Mon 12pm–3pm' },
  { pattern: /北區運動場|North District Sports/i, day: 3, dayZh: '逢星期三', dayEn: 'Every Wed' },
  { pattern: /粉嶺遊樂場|Fanling Recreation/i, day: 4, dayZh: '逢星期四', dayEn: 'Every Thu' },
  { pattern: /西貢鄧肇堅運動場|Sai Kung Tang Shiu Kin/i, day: 4, dayZh: '逢星期四', dayEn: 'Every Thu' },
  { pattern: /將軍澳運動場|Tseung Kwan O Sports/i, day: 1, dayZh: '主場逢星期一、副場逢星期五', dayEn: 'Main: Mon / Secondary: Fri' },
  { pattern: /屯門鄧肇堅運動場|Tuen Mun Tang Shiu Kin/i, day: 1, dayZh: '逢星期一、每月第2及4個星期四', dayEn: 'Every Mon & 2nd/4th Thu' },
  { pattern: /兆麟運動場|Siu Lun Sports/i, day: 3, dayZh: '逢星期三', dayEn: 'Every Wed' },
];

function buildResult(isOpen, hoursZh, hoursEn, lang, openLabelZh = '現正營業', closedLabelZh = '現已休息', extra = {}) {
  const isZh = lang === 'zh';
  const { timeStr } = getHktNow();
  const statusType = extra.statusType || (isOpen ? 'open' : 'closed');

  let badge = isOpen
    ? (isZh ? `🟢 ${openLabelZh}` : '🟢 Open Now')
    : (isZh ? `🔴 ${closedLabelZh}` : '🔴 Closed');
  let color = isOpen ? '#15803d' : '#be123c';
  let bg = isOpen ? '#dcfce7' : '#ffe4e6';

  if (statusType === 'maintenance') {
    badge = isZh ? `🔧 ${extra.labelZh || '維修／保養中'}` : `🔧 ${extra.labelEn || 'Under Maintenance'}`;
    color = '#b45309';
    bg = '#fef3c7';
  } else if (statusType === 'seasonal') {
    badge = isZh ? `⚠️ ${extra.labelZh || '部分開放／請先查詢'}` : `⚠️ ${extra.labelEn || 'Partial / Check Official'}`;
    color = '#c2410c';
    bg = '#ffedd5';
  } else if (statusType === 'closed_perm') {
    badge = isZh ? `⛔ ${extra.labelZh || '暫停開放'}` : `⛔ ${extra.labelEn || 'Temporarily Closed'}`;
    color = '#991b1b';
    bg = '#fee2e2';
  }

  return {
    isOpen: statusType === 'open' ? true : (statusType === 'seasonal' ? isOpen : false),
    statusType,
    timeStr,
    badge,
    actionText: isOpen
      ? (isZh ? '現時開放，可即時前往' : 'Open now for visit')
      : (isZh ? '現時非開放時段或保養中' : 'Outside hours or under maintenance'),
    color,
    bg,
    hours: isZh ? hoursZh : hoursEn,
    notice: isZh ? (extra.noticeZh || '') : (extra.noticeEn || ''),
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
    clinic?.h_zh || '一至五 09:00–13:00, 15:00–19:30；六 09:00–13:30（公眾假期或有變動）',
    clinic?.h_en || 'Mon–Fri 09:00–13:00, 15:00–19:30; Sat 09:00–13:30',
    lang,
    '現正開診',
    '現已休息'
  );
}

/**
 * Universal real-time open/closed & maintenance evaluator for ALL Hong Kong facility layers.
 */
export function getFacilityOpenStatus(category, item = {}, lang = 'zh') {
  const { day, date, month, mins } = getHktNow();
  const name = `${item?.name_zh || item?.zh || ''} ${item?.name_en || item?.en || ''}`;

  // 1. Check explicit item-level status overrides (e.g. maintenance / closed / seasonal)
  if (item?.status === 'maintenance' || item?.status === 'closed') {
    return buildResult(
      false,
      item.hours_zh || item.hours || '暫停開放（維修/工程中）',
      item.hours_en || item.hours || 'Temporarily closed for works',
      lang,
      '',
      '',
      {
        statusType: item.status === 'closed' ? 'closed_perm' : 'maintenance',
        labelZh: item.status === 'closed' ? '暫停開放' : '維修／工程中',
        labelEn: item.status === 'closed' ? 'Temporarily Closed' : 'Under Works',
        noticeZh: item.statusNoteZh || '場地現正進行維修或工程，請出發前查閱官方最新公布',
        noticeEn: item.statusNoteEn || 'Under maintenance/works; please check official notices',
      }
    );
  }

  if (item?.status === 'seasonal') {
    return buildResult(
      true,
      item.hours_zh || item.hours || '部分開放',
      item.hours_en || item.hours || 'Partially open',
      lang,
      '部分開放',
      '暫停開放',
      {
        statusType: 'seasonal',
        labelZh: '部分設施維修／請留意',
        labelEn: 'Partial / Check Official',
        noticeZh: item.statusNoteZh || '部分設施分階段開放或受維修工程影響',
        noticeEn: item.statusNoteEn || 'Partial maintenance or seasonal schedule applies',
      }
    );
  }

  // 2. Check registry of known HK facilities under redevelopment/works
  for (const ov of KNOWN_MAINTENANCE_OVERRIDES) {
    if (ov.pattern.test(name)) {
      return buildResult(
        ov.status === 'seasonal',
        ov.noteZh,
        ov.noteEn,
        lang,
        '部分開放',
        '暫停開放',
        {
          statusType: ov.status,
          labelZh: ov.status === 'maintenance' ? '工程／暫停開放' : '改建／分階段開放',
          labelEn: ov.status === 'maintenance' ? 'Under Works' : 'Phased / Notice',
          noticeZh: ov.noteZh,
          noticeEn: ov.noteEn,
        }
      );
    }
  }

  switch (category) {
    case 'clinics':
      return getClinicLiveStatus(item, lang);

    case 'hospitals':
      return buildResult(true, '24 小時公立急症室服務', '24/7 Public Emergency A&E', lang, '24h 開放');

    case 'private_hospitals': {
      if (item?.has24h) {
        return buildResult(
          true,
          item?.hours || '24 小時私家醫院門診/急診',
          '24/7 Private Hospital Outpatient/Urgent Care',
          lang,
          '24h 開放'
        );
      }
      const isOpen = (day >= 1 && day <= 6 && inRange(mins, 8, 0, 22, 0)) || (day === 0 && inRange(mins, 8, 0, 18, 0));
      return buildResult(
        isOpen,
        item?.hours || '一至六 08:00–22:00；日 08:00–18:00',
        'Mon–Sat 08:00–22:00; Sun 08:00–18:00',
        lang,
        '現正開診',
        '門診休息'
      );
    }

    case 'fitness_247':
      return buildResult(true, '24 小時全年無休營業', 'Open 24/7 All Year', lang, '24h 營業');

    case 'sports_grounds': {
      const hoursZh = item.hours_zh || '每日 06:30–22:30';
      const hoursEn = item.hours_en || 'Daily 06:30–22:30';
      const maintZh = item.maint_zh || '';
      const maintEn = item.maint_en || '';
      const rule = item.maintRule;
      const nthOfMonth = Math.ceil(date / 7);

      let inMaintNow = false;
      if (rule) {
        if (Array.isArray(rule.weekdays) && rule.weekdays.includes(day)) {
          if (Array.isArray(rule.partialHours) && rule.partialHours.length === 2) {
            inMaintNow = mins >= rule.partialHours[0] && mins < rule.partialHours[1];
          } else {
            inMaintNow = true;
          }
        }
        if (!inMaintNow && Array.isArray(rule.nthRules)) {
          for (const nr of rule.nthRules) {
            if (nr.weekday === day && nr.nths.includes(nthOfMonth) && mins >= nr.startMin && mins < nr.endMin) {
              inMaintNow = true;
              break;
            }
          }
        }
      } else {
        const fallbackMaint = LCSD_TRACK_MAINT_DAYS.find(m => m.pattern.test(name));
        if (fallbackMaint && fallbackMaint.day === day) inMaintNow = true;
      }

      if (inMaintNow) {
        return buildResult(
          false,
          `${hoursZh}（保養日：${maintZh || '每週定期保養'}）`,
          `${hoursEn} (Maint: ${maintEn || 'Weekly maintenance'})`,
          lang,
          '',
          '',
          {
            statusType: 'maintenance',
            labelZh: '現正定期保養',
            labelEn: 'Scheduled Maintenance',
            noticeZh: `康文署官方定期保養時段（${maintZh}），跑道或場地暫停開放；出發前請查閱康文署緩跑開放時間表`,
            noticeEn: `Official LCSD maintenance (${maintEn}); check LCSD jogging schedule before visiting`,
          }
        );
      }

      const openMin = Number.isFinite(item.openMin) ? item.openMin : 390;
      let closeMin = Number.isFinite(item.closeMin) ? item.closeMin : 1350;
      if (item.seasonalHours) {
        closeMin = (month >= 5 && month <= 10) ? 1110 : 1080;
      }
      const isOpenNow = mins >= openMin && mins < closeMin;
      const maintTagZh = maintZh && maintZh !== '不適用' ? ` · 保養日：${maintZh}` : '';
      const maintTagEn = maintEn && maintEn !== 'Not applicable' ? ` · Maint: ${maintEn}` : '';
      return buildResult(
        isOpenNow,
        `${hoursZh}${maintTagZh}`,
        `${hoursEn}${maintTagEn}`,
        lang,
        '現正開放'
      );
    }

    case 'sports':
      return buildResult(
        inRange(mins, 7, 0, 23, 0),
        '每日 07:00–23:00（每月逢第1及第3個或第2及第4個星期一/二上午定期保養）',
        'Daily 07:00–23:00 (Bi-monthly morning maintenance applies)',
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
        '一至三、五六 09:00–20:00；四 12:00–20:00；日 09:00–17:00（小型館逢一或四休館）',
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

    case 'nature': {
      const isBeach = /泳灘|Beach|灣|Bay/i.test(name);
      const isWinter = month >= 11 || month <= 3;
      if (isBeach && isWinter) {
        return buildResult(
          true,
          '24 小時開放（冬季 11–3 月部分泳灘暫停救生員服務）',
          'Open 24/7 (Winter Nov–Mar: reduced lifeguard service)',
          lang,
          '開放（冬季）',
          '休息',
          {
            statusType: 'seasonal',
            labelZh: '冬季泳灘（救生服務減少）',
            labelEn: 'Winter Beach Season',
            noticeZh: '冬季期間（11月至3月）大部分康文署泳灘暫停救生員當值，下水請加倍小心',
            noticeEn: 'Most LCSD beaches have suspended lifeguard service in winter (Nov–Mar)',
          }
        );
      }
      return buildResult(true, '24 小時開放 (泳灘救生服務 09:00–18:00)', 'Open 24/7 (Lifeguards 09:00–18:00)', lang, '24h 開放');
    }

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

    case 'mtr': {
      const isOpen = mins >= 5 * 60 + 50 || mins <= 55;
      return buildResult(isOpen, '每日約 05:50–00:55 (視乎首尾班車)', 'Daily ~05:50–00:55', lang, '正常服務', '收車時段');
    }

    case 'light_rail': {
      const isOpen = mins >= 5 * 60 + 30 || mins <= 40;
      return buildResult(isOpen, '每日約 05:30–00:40', 'Daily ~05:30–00:40', lang, '正常服務', '收車時段');
    }

    case 'tram': {
      const isOpen = mins >= 6 * 60 || mins <= 10;
      return buildResult(isOpen, '每日約 06:00–00:00', 'Daily ~06:00–00:00', lang, '正常服務', '收車時段');
    }

    case 'ferry': {
      const isOpen = inRange(mins, 6, 30, 23, 30);
      return buildResult(isOpen, '每日約 06:30–23:30 (部分離島線設通宵班次)', 'Daily ~06:30–23:30', lang, '正常航行', '尾班已過');
    }

    case 'carparks':
      return buildResult(true, '24 小時實時泊車資訊', '24/7 Live Carpark Status', lang, '24h 開放');

    default:
      return buildResult(true, '24 小時開放', 'Open 24/7', lang, '現正開放');
  }
}

export function formatStatusPopupHtml(status) {
  const noticeHtml = status.notice
    ? `<div style="margin-top:4px;padding:4px 7px;border-radius:6px;background:#fffbeb;border:1px solid #fde68a;color:#92400e;font-size:10.5px;line-height:1.4">⚠️ ${status.notice}</div>`
    : '';
  return (
    `<div style="display:inline-flex;align-items:center;gap:4px;margin:4px 0 2px;padding:2px 8px;border-radius:999px;background:${status.bg};color:${status.color};font-weight:700;font-size:10.5px">${status.badge} · ${status.timeStr} HKT</div>` +
    `<div style="font-size:10.5px;color:#64748b;margin-top:2px">🕒 ${status.hours}</div>` +
    noticeHtml
  );
}
