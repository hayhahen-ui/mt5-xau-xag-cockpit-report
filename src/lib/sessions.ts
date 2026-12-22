import { COCKPIT_RULES } from '@/config/reportConfig';

export interface TradingSessionDef {
  id: 'sydney' | 'tokyo' | 'london' | 'newyork';
  label: string;
  tz: string;
  openHour: number;
  closeHour: number;
}

export interface TradingSessionState extends TradingSessionDef {
  localTime: string;
  hoursVn: string;
  isOpen: boolean;
  minsToNext: number;
  nextActionLabel: 'mở sau' | 'đóng sau';
}

export interface SessionClockSnapshot {
  vnTimeStr: string;
  vnDateStr: string;
  utcTimeStr: string;
  isMarketClosed: boolean;
  activeSessionLabel: string;
  liquidityLabel: string;
  sessions: TradingSessionState[];
  m15RemainingSec: number;
  m15Formatted: string;
  m15ProgressPct: number;
  nextM15BoundaryVn: string;
  nextM15BoundaryUtc: string;
}

const NY_TZ = 'America/New_York';
const VN_TZ = COCKPIT_RULES.VN_TIMEZONE;
const WEEKEND_HOUR = 17;

export const TRADING_SESSIONS: TradingSessionDef[] = [
  { id: 'sydney', label: 'Sydney', tz: 'Australia/Sydney', openHour: 9, closeHour: 17 },
  { id: 'tokyo', label: 'Tokyo', tz: 'Asia/Tokyo', openHour: 9, closeHour: 18 },
  { id: 'london', label: 'London', tz: 'Europe/London', openHour: 8, closeHour: 17 },
  { id: 'newyork', label: 'New York', tz: NY_TZ, openHour: 8, closeHour: WEEKEND_HOUR },
];

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getCalendarFormatter(tz: string): Intl.DateTimeFormat {
  let fmt = formatterCache.get(tz);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-GB', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
      timeZone: tz,
    });
    formatterCache.set(tz, fmt);
  }
  return fmt;
}

function localCalendar(tz: string, at: Date): Date {
  const parts = getCalendarFormatter(tz).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return new Date(
    Date.UTC(
      get('year'),
      get('month') - 1,
      get('day'),
      get('hour'),
      get('minute'),
      get('second')
    )
  );
}

function atLocalHour(tz: string, day: Date, hour: number): Date {
  const target = Date.UTC(
    day.getUTCFullYear(),
    day.getUTCMonth(),
    day.getUTCDate(),
    hour,
    0,
    0
  );
  let ms = target;
  for (let i = 0; i < 2; i++) {
    const delta = target - localCalendar(tz, new Date(ms)).getTime();
    if (!delta) break;
    ms += delta;
  }
  return new Date(ms);
}

function isClosedInNy(nyCal: Date): boolean {
  const day = nyCal.getUTCDay();
  const hour = nyCal.getUTCHours();
  return (day === 5 && hour >= WEEKEND_HOUR) || day === 6 || (day === 0 && hour < WEEKEND_HOUR);
}

function nextMarketOpen(now: Date): Date | null {
  const ny = localCalendar(NY_TZ, now);
  if (!isClosedInNy(ny)) return null;
  ny.setUTCDate(ny.getUTCDate() + ((7 - ny.getUTCDay()) % 7));
  return atLocalHour(NY_TZ, ny, WEEKEND_HOUR);
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

const vnHmFormatter = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: VN_TZ,
});

const utcHmFormatter = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
});

const vnDateFormatter = new Intl.DateTimeFormat('vi-VN', {
  weekday: 'short',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: VN_TZ,
});

const vnFullTimestampFormatter = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: VN_TZ,
});

export function formatVnTimestamp(isoUtc: string): string {
  const d = new Date(isoUtc);
  if (Number.isNaN(d.getTime())) return '—';
  return vnFullTimestampFormatter.format(d);
}

export function formatDurationShort(mins: number): string {
  const clamped = Math.max(0, Math.round(mins));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return h > 0 ? `${h}g${pad2(m)}p` : `${m}p`;
}

export function getSessionClockSnapshot(now: Date = new Date()): SessionClockSnapshot {
  const vnCal = localCalendar(VN_TZ, now);
  const utcCal = localCalendar('UTC', now);

  const vnTimeStr = `${pad2(vnCal.getUTCHours())}:${pad2(vnCal.getUTCMinutes())}:${pad2(vnCal.getUTCSeconds())}`;
  const utcTimeStr = `${pad2(utcCal.getUTCHours())}:${pad2(utcCal.getUTCMinutes())}:${pad2(utcCal.getUTCSeconds())}`;
  const vnDateStr = vnDateFormatter.format(now);

  const reopen = nextMarketOpen(now);
  const isMarketClosed = reopen !== null;

  const sessions: TradingSessionState[] = TRADING_SESSIONS.map((def) => {
    const local = localCalendar(def.tz, now);
    const day = reopen ? localCalendar(def.tz, reopen) : new Date(local);
    if (day.getUTCHours() >= def.closeHour) {
      day.setUTCDate(day.getUTCDate() + 1);
    }
    while (day.getUTCDay() === 6 || day.getUTCDay() === 0) {
      day.setUTCDate(day.getUTCDate() + 1);
    }
    const start = atLocalHour(def.tz, day, def.openHour);
    const end = atLocalHour(def.tz, day, def.closeHour);
    const isOpen = !reopen && now >= start && now < end;
    const target = isOpen ? end : start;
    const fromVn = vnHmFormatter.format(start);
    const toVn = vnHmFormatter.format(end);

    return {
      ...def,
      localTime: `${pad2(local.getUTCHours())}:${pad2(local.getUTCMinutes())}`,
      hoursVn: `${fromVn}–${toVn}${toVn < fromVn ? ' (+1)' : ''}`,
      isOpen,
      minsToNext: Math.max(0, (target.getTime() - now.getTime()) / 60_000),
      nextActionLabel: isOpen ? 'đóng sau' : 'mở sau',
    };
  });

  const openLabels = sessions.filter((s) => s.isOpen).map((s) => s.label);
  let activeSessionLabel = 'Nghỉ phiên';
  let liquidityLabel = 'Thanh khoản thấp (2/5đ)';

  if (isMarketClosed) {
    activeSessionLabel = 'Thị trường đóng cửa';
    liquidityLabel = 'Cuối tuần — 0/5đ phiên';
  } else if (openLabels.length > 0) {
    activeSessionLabel = openLabels.join(' + ');
    if (openLabels.includes('London') || openLabels.includes('New York')) {
      liquidityLabel =
        openLabels.includes('London') && openLabels.includes('New York')
          ? 'Giao thoa cao điểm (5/5đ)'
          : 'Thanh khoản cao (5/5đ)';
    } else {
      liquidityLabel = 'Thanh khoản trung bình (3/5đ)';
    }
  }

  // M15 countdown strictly aligned to UTC 15-minute boundaries (:00, :15, :30, :45)
  const intervalMs = 15 * 60 * 1000;
  const nowMs = now.getTime();
  const nextBoundaryMs = Math.floor(nowMs / intervalMs) * intervalMs + intervalMs;
  const remainingMs = Math.max(0, nextBoundaryMs - nowMs);
  const m15RemainingSec = Math.ceil(remainingMs / 1000);
  const remMin = Math.floor(m15RemainingSec / 60);
  const remSec = m15RemainingSec % 60;
  const elapsedMs = intervalMs - remainingMs;
  const m15ProgressPct = Math.min(100, Math.max(0, (elapsedMs / intervalMs) * 100));

  const nextBoundaryDate = new Date(nextBoundaryMs);

  return {
    vnTimeStr,
    vnDateStr,
    utcTimeStr,
    isMarketClosed,
    activeSessionLabel,
    liquidityLabel,
    sessions,
    m15RemainingSec,
    m15Formatted: `${pad2(remMin)}:${pad2(remSec)}`,
    m15ProgressPct,
    nextM15BoundaryVn: vnHmFormatter.format(nextBoundaryDate),
    nextM15BoundaryUtc: utcHmFormatter.format(nextBoundaryDate),
  };
}
