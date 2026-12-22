import type { ClassSlot, Subject } from '../services/portal/types';
import { BREAK_MIN, formatDuration, minutesOf, WEEKDAYS } from './time';

/** A gap between two of today's classes (or the free afternoon after the last one). */
export type FreeGap = { start: string; end: string | null; minutes: number };

export type FreeTime = {
  /** Gaps of BREAK_MIN or more between today's classes that haven't ended yet, in order. */
  gaps: FreeGap[];
  /** The gap the student is in right now, if any. */
  now: FreeGap | null;
  /** When today's last class ends ("14:15"); null on a day without classes. */
  doneAt: string | null;
  /** Whether today's last class has already ended. */
  done: boolean;
};

const byStart = (a: ClassSlot, b: ClassSlot) => minutesOf(a.start) - minutesOf(b.start);

/** Today's free time between classes, from the timetable alone. */
export function freeTimeToday(slots: ClassSlot[], now: Date): FreeTime {
  const today = slots.filter((s) => s.day === now.getDay()).sort(byStart);
  if (!today.length) return { gaps: [], now: null, doneAt: null, done: false };
  const mins = now.getHours() * 60 + now.getMinutes();

  const gaps: FreeGap[] = [];
  // Overlapping or back-to-back slots: track the latest end so far, not just the previous slot's.
  let busyUntil = minutesOf(today[0].end);
  let busyUntilText = today[0].end;
  for (const slot of today.slice(1)) {
    const start = minutesOf(slot.start);
    if (start - busyUntil >= BREAK_MIN) gaps.push({ start: busyUntilText, end: slot.start, minutes: start - busyUntil });
    if (minutesOf(slot.end) > busyUntil) {
      busyUntil = minutesOf(slot.end);
      busyUntilText = slot.end;
    }
  }
  const upcoming = gaps.filter((g) => g.end !== null && minutesOf(g.end) > mins);
  const current = upcoming.find((g) => minutesOf(g.start) <= mins) ?? null;
  return { gaps: upcoming, now: current, doneAt: busyUntilText, done: mins >= busyUntil };
}

/**
 * The little graphic beside a fact. The bright star is always the student: their week as a
 * constellation, a day's classes as moons around them, rising for the first class, and so on.
 */
export type WrapVisual =
  | { kind: 'constellation'; count: number }
  | { kind: 'moons'; count: number }
  | { kind: 'rise' }
  | { kind: 'set' }
  | { kind: 'binary' }
  | { kind: 'home' }
  | { kind: 'break' }
  | { kind: 'trail' };

/** One slide of the weekly Wrapped card. */
export type WrapSlide = { key: string; eyebrow: string; headline: string; detail: string; visual: WrapVisual };

const durationOf = (s: ClassSlot) => Math.max(0, minutesOf(s.end) - minutesOf(s.start));
const hours = (minutes: number) => formatDuration(minutes).replace('h', ' h').replace('m', ' min');
const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

/**
 * A playful look at the student's week, Spotify Wrapped style: busiest day, earliest start, the room
 * they practically live in. All from the timetable (and attendance counts, never percentages), so it
 * needs no extra portal requests. Slides that don't apply (no repeated room, a single-day week) are
 * left out.
 */
export function weekWrapped(slots: ClassSlot[], subjects: Subject[] = []): WrapSlide[] {
  if (!slots.length) return [];
  const days = [0, 1, 2, 3, 4, 5, 6]
    .map((day) => {
      const list = slots.filter((s) => s.day === day).sort(byStart);
      return { day, list, minutes: list.reduce((sum, s) => sum + durationOf(s), 0) };
    })
    .filter((d) => d.list.length);
  const total = days.reduce((sum, d) => sum + d.minutes, 0);
  const slides: WrapSlide[] = [];

  slides.push({
    key: 'intro',
    eyebrow: 'Your week, wrapped',
    headline: `${plural(slots.length, 'class', 'classes')}, ${hours(total)}`,
    detail: `Spread over ${plural(days.length, 'day')}. Tap to see how it stacks up.`,
    visual: { kind: 'constellation', count: slots.length },
  });

  if (days.length > 1) {
    const busiest = [...days].sort((a, b) => b.minutes - a.minutes || b.list.length - a.list.length)[0];
    slides.push({
      key: 'busiest',
      eyebrow: 'Marathon day',
      headline: `${WEEKDAYS[busiest.day]}s`,
      detail: `${plural(busiest.list.length, 'class', 'classes')} and ${hours(busiest.minutes)} of lectures. Pack snacks.`,
      visual: { kind: 'moons', count: busiest.list.length },
    });
    const lightest = [...days].sort((a, b) => a.minutes - b.minutes || a.list.length - b.list.length)[0];
    if (lightest.day !== busiest.day) {
      slides.push({
        key: 'lightest',
        eyebrow: 'Breather day',
        headline: `${WEEKDAYS[lightest.day]}s`,
        detail: `Just ${plural(lightest.list.length, 'class', 'classes')}, ${hours(lightest.minutes)} in all. Practically a holiday.`,
        visual: { kind: 'moons', count: lightest.list.length },
      });
    }
  }

  const earliest = [...days].sort((a, b) => minutesOf(a.list[0].start) - minutesOf(b.list[0].start))[0];
  slides.push({
    key: 'earliest',
    eyebrow: 'Earliest alarm',
    headline: earliest.list[0].start,
    detail: `${WEEKDAYS[earliest.day]}, ${earliest.list[0].courseName}. Set two alarms.`,
    visual: { kind: 'rise' },
  });

  const lastOf = (d: (typeof days)[number]) => Math.max(...d.list.map((s) => minutesOf(s.end)));
  const latest = [...days].sort((a, b) => lastOf(b) - lastOf(a))[0];
  const latestSlot = latest.list.reduce((a, b) => (minutesOf(b.end) > minutesOf(a.end) ? b : a));
  slides.push({
    key: 'latest',
    eyebrow: 'Last one out',
    headline: latestSlot.end,
    detail: `${WEEKDAYS[latest.day]}, after ${latestSlot.courseName}.`,
    visual: { kind: 'set' },
  });

  // The course the student spends the most time in each week.
  const perCourse = new Map<string, { name: string; minutes: number }>();
  for (const s of slots) {
    const key = s.courseCode || s.courseName;
    const entry = perCourse.get(key) ?? { name: s.courseName, minutes: 0 };
    entry.minutes += durationOf(s);
    perCourse.set(key, entry);
  }
  const top = [...perCourse.values()].sort((a, b) => b.minutes - a.minutes)[0];
  if (top && perCourse.size > 1) {
    slides.push({ key: 'top', eyebrow: 'Most time together', headline: top.name, detail: `${hours(top.minutes)} every week. That's commitment.`, visual: { kind: 'binary' } });
  }

  const rooms = new Map<string, number>();
  for (const s of slots) if (s.room) rooms.set(s.room, (rooms.get(s.room) ?? 0) + 1);
  const [room, visits] = [...rooms.entries()].sort((a, b) => b[1] - a[1])[0] ?? [];
  if (room && visits && visits > 1) {
    slides.push({ key: 'room', eyebrow: 'Your second home', headline: room, detail: `${plural(visits, 'class', 'classes')} a week in here. Claim a seat.`, visual: { kind: 'home' } });
  }

  // The longest break between two classes on the same day.
  let longest: { day: number; gap: FreeGap } | null = null;
  for (const d of days) {
    for (let i = 1; i < d.list.length; i += 1) {
      const end = Math.max(...d.list.slice(0, i).map((s) => minutesOf(s.end)));
      const minutes = minutesOf(d.list[i].start) - end;
      if (minutes >= BREAK_MIN && (!longest || minutes > longest.gap.minutes)) {
        const startText = d.list.slice(0, i).find((s) => minutesOf(s.end) === end)!.end;
        longest = { day: d.day, gap: { start: startText, end: d.list[i].start, minutes } };
      }
    }
  }
  if (longest) {
    slides.push({
      key: 'break',
      eyebrow: 'Longest break',
      headline: hours(longest.gap.minutes),
      detail: `${WEEKDAYS[longest.day]}, ${longest.gap.start} to ${longest.gap.end}. Chai time.`,
      visual: { kind: 'break' },
    });
  }

  const attended = subjects.reduce((sum, s) => sum + (s.present || 0), 0);
  if (attended > 0) {
    slides.push({ key: 'showed-up', eyebrow: 'You showed up', headline: `${attended} times`, detail: 'Classes attended this semester. Every one counts.', visual: { kind: 'trail' } });
  }

  return slides;
}
