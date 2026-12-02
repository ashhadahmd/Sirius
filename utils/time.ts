import { useEffect, useState } from 'react';
import type { ClassSlot } from '../services/portal/types';

export function useNow(intervalMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "TUE · 01 DEC 2026" */
export function formatEyebrowDate(date: Date): string {
  const weekday = date.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
  const month = date.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
  return `${weekday} · ${pad(date.getDate())} ${month} ${date.getFullYear()}`;
}

export function formatShortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const month = new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short' });
  return `${pad(d)} ${month} ${y}`;
}

/** "08:50" → minutes since midnight. */
export function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export type TodayClasses = {
  today: ClassSlot[];
  /** The class in progress, else the next one today, else null. */
  next: ClassSlot | null;
  ongoing: boolean;
};

export function todayClasses(slots: ClassSlot[], now: Date): TodayClasses {
  const today = slots.filter((s) => s.day === now.getDay()).sort((a, b) => minutesOf(a.start) - minutesOf(b.start));
  const mins = now.getHours() * 60 + now.getMinutes();
  const next = today.find((s) => minutesOf(s.end) > mins) ?? null;
  return { today, next, ongoing: !!next && minutesOf(next.start) <= mins };
}
