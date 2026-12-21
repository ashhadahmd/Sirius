import type { ClassSlot } from '../services/portal/types';

const pad = (n: number) => String(n).padStart(2, '0');

// Fixed English names: cheaper than toLocaleDateString in render paths, and the same on every Android build.
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const shortMonth = (date: Date) => MONTHS[date.getMonth()].slice(0, 3);
export const shortWeekday = (date: Date) => WEEKDAYS[date.getDay()].slice(0, 3);

/** "TUE · 01 DEC 2026" */
export function formatEyebrowDate(date: Date): string {
  return `${shortWeekday(date).toUpperCase()} · ${pad(date.getDate())} ${shortMonth(date).toUpperCase()} ${date.getFullYear()}`;
}

/** "2026-12-01" → "01 Dec 2026" */
export function formatShortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d || m < 1 || m > 12) return iso;
  return `${pad(d)} ${MONTHS[m - 1].slice(0, 3)} ${y}`;
}

/** "2026-12-02" → "02 Dec" this year, "02 Dec 2027" in any other year. */
export function formatDueDate(iso: string, now: Date = new Date()): string {
  const full = formatShortDate(iso);
  const suffix = ` ${now.getFullYear()}`;
  return full.endsWith(suffix) ? full.slice(0, -suffix.length) : full;
}

/** "2026-12-01" → "Tue, 01 Dec 2026" */
export function formatLectureDate(raw: string): string {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  const date = iso ? new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])) : new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  return `${shortWeekday(date)}, ${pad(date.getDate())} ${shortMonth(date)} ${date.getFullYear()}`;
}

/** "December 2026" */
export const formatMonthYear = (date: Date) => `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;

/** "Tuesday, 1 December" */
export const formatLongDay = (date: Date) => `${WEEKDAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]}`;

/** A Date → "10 Dec, 09:00" */
export function formatDayTime(date: Date): string {
  return `${pad(date.getDate())} ${shortMonth(date)}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** "08:50" → minutes since midnight. */
export function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** Minutes → "14m", "1h", "1h 20m". */
export function formatDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
}

/** Gaps between classes of at least this many minutes are marked as a break. */
export const BREAK_MIN = 20;

/** The next class is flagged "Up next" once the current one has this many minutes or fewer left. */
export const UP_NEXT_LEAD_MIN = 10;

export type DayProgress = {
  /** Today's classes in start order. */
  today: ClassSlot[];
  /** The class in progress right now. */
  current: ClassSlot | null;
  /** The first class that hasn't started yet. */
  following: ClassSlot | null;
  /** The class to badge "Up next": the following one between classes, or in the last minutes of the current one. */
  upNext: ClassSlot | null;
  /** Classes after the current one (or after now, between classes) still to come today. */
  left: number;
  /** Whether any of today's classes has started. */
  started: boolean;
};

export function dayProgress(slots: ClassSlot[], now: Date): DayProgress {
  const today = slots.filter((s) => s.day === now.getDay()).sort((a, b) => minutesOf(a.start) - minutesOf(b.start));
  const mins = now.getHours() * 60 + now.getMinutes();
  const current = today.find((s) => minutesOf(s.start) <= mins && mins < minutesOf(s.end)) ?? null;
  const following = today.find((s) => minutesOf(s.start) > mins) ?? null;
  const upNext = current ? (following && minutesOf(current.end) - mins <= UP_NEXT_LEAD_MIN ? following : null) : following;
  return {
    today,
    current,
    following,
    upNext,
    left: today.filter((s) => minutesOf(s.start) > mins).length,
    started: today.some((s) => minutesOf(s.start) <= mins),
  };
}
