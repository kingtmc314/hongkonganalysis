// Real-time Hong Kong Time (UTC+8) Clinic Open/Closed Evaluator

export function getHktNow() {
  const now = new Date();
  // Convert to UTC+8 (Hong Kong Time) reliably regardless of user's device timezone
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

export function getClinicLiveStatus(clinic, lang = 'zh') {
  const isZh = lang === 'zh';
  const { day, mins, timeStr } = getHktNow();
  const sched = clinic?.sched || 'private_std';

  let isOpen = false;
  if (sched === '24h') {
    isOpen = true;
  } else if (sched === 'gopc_eve') {
    if (day >= 1 && day <= 5) {
      isOpen =
        inRange(mins, 9, 0, 13, 0) ||
        inRange(mins, 14, 0, 17, 0) ||
        inRange(mins, 18, 0, 22, 0);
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
    // private_std
    if (day >= 1 && day <= 5) {
      isOpen = inRange(mins, 9, 0, 13, 0) || inRange(mins, 15, 0, 19, 30);
    } else if (day === 6) {
      isOpen = inRange(mins, 9, 0, 13, 30);
    }
  }

  return {
    isOpen,
    timeStr,
    badge: isOpen
      ? isZh
        ? '🟢 現正開診'
        : '🟢 Open Now'
      : isZh
      ? '🔴 現已休息'
      : '🔴 Closed',
    actionText: isOpen
      ? isZh
        ? '可以即時前往睇醫生'
        : 'Open for walk-in now'
      : isZh
      ? '非應診時段（急症請往公立醫院）'
      : 'Outside clinic hours',
    color: isOpen ? '#15803d' : '#be123c',
    bg: isOpen ? '#dcfce7' : '#ffe4e6',
    hours: isZh ? clinic?.h_zh || '一至五 09:00–19:30' : clinic?.h_en || 'Mon–Fri 09:00–19:30',
  };
}
