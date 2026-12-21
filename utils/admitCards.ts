import type { AdmitCard } from '../services/portal/types';
import { formatDayTime } from './time';

/** "2026-12-10T09:00" (portal local time) → Date. */
function localDate(iso?: string): Date | null {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : null;
}

export type AdmitWindow = 'open' | 'upcoming' | 'closed';

/** Whether the card can be downloaded now, judged by its download period. */
export function admitWindow(card: AdmitCard, now = new Date()): AdmitWindow {
  const from = localDate(card.availableFrom);
  const until = localDate(card.availableUntil);
  if (from && now < from) return 'upcoming';
  if (until && now > until) return 'closed';
  return 'open';
}

/** "2026-12-10T09:00" → "10 Dec, 09:00" */
export function formatWindowTime(iso?: string): string {
  const d = localDate(iso);
  return d ? formatDayTime(d) : '';
}

/** Cards the student can download right now. */
export function openAdmitCards(cards: AdmitCard[] | null, now = new Date()): AdmitCard[] {
  return (cards ?? []).filter((c) => admitWindow(c, now) === 'open');
}
