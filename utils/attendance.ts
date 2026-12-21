import type { Subject } from '../services/portal/types';

/** SSUET's minimum attendance requirement, in percent. */
export const ATTENDANCE_THRESHOLD = 75;
const RATIO = ATTENDANCE_THRESHOLD / 100;

export type AttendanceStatus = 'short' | 'atRisk' | 'safe' | 'none';

export function attendanceStatus(present: number, total: number): AttendanceStatus {
  if (total <= 0) return 'none';
  if (present / total < RATIO) return 'short';
  if (present / (total + 1) < RATIO) return 'atRisk';
  return 'safe';
}

export function classesNeeded(present: number, total: number): number {
  return Math.max(0, Math.ceil((RATIO * total - present) / (1 - RATIO) - 1e-9));
}

/** Classes that can be missed in a row while staying at or above the threshold. */
export function classesCanMiss(present: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.floor(present / RATIO - total + 1e-9));
}

export function percentOf(present: number, total: number): number {
  return total > 0 ? (present / total) * 100 : 0;
}

export type AttendanceSummary = {
  present: number;
  total: number;
  percentage: number;
  short: Subject[];
  atRisk: Subject[];
};

export function summariseAttendance(subjects: Subject[]): AttendanceSummary {
  const present = subjects.reduce((sum, s) => sum + s.present, 0);
  const total = subjects.reduce((sum, s) => sum + s.totalClasses, 0);
  const short = subjects
    .filter((s) => attendanceStatus(s.present, s.totalClasses) === 'short')
    .sort((a, b) => classesNeeded(b.present, b.totalClasses) - classesNeeded(a.present, a.totalClasses));
  const atRisk = subjects.filter((s) => attendanceStatus(s.present, s.totalClasses) === 'atRisk');
  return { present, total, percentage: percentOf(present, total), short, atRisk };
}

export type StatusTone = 'success' | 'warn' | 'danger' | 'neutral';

export const STATUS_META: Record<AttendanceStatus, { label: string; tone: StatusTone }> = {
  safe: { label: 'On Track', tone: 'success' },
  atRisk: { label: 'At Risk', tone: 'warn' },
  short: { label: 'Short', tone: 'danger' },
  none: { label: 'Not Marked', tone: 'neutral' },
};

/** Longer recovery wording for the course detail banner. */
export function recoveryBanner(present: number, total: number): string | null {
  const status = attendanceStatus(present, total);
  if (status === 'short') {
    const n = classesNeeded(present, total);
    return `Take ${n === 1 ? '1 more class' : `${n} more consecutive classes`} to reach ${ATTENDANCE_THRESHOLD}%.`;
  }
  if (status === 'atRisk') return `Missing the next class drops you below ${ATTENDANCE_THRESHOLD}%.`;
  return null;
}

export function recoveryInsight(present: number, total: number): string | null {
  const status = attendanceStatus(present, total);
  if (status === 'short') {
    const n = classesNeeded(present, total);
    return `Attend the next ${n === 1 ? 'class' : `${n} classes`} to reach ${ATTENDANCE_THRESHOLD}%`;
  }
  if (status === 'atRisk') return `Missing the next class drops you below ${ATTENDANCE_THRESHOLD}%`;
  return safeMiss(present, total);
}

/** "Can miss 2 classes" for a course comfortably above the threshold. */
export function safeMiss(present: number, total: number): string | null {
  if (attendanceStatus(present, total) !== 'safe') return null;
  const n = classesCanMiss(present, total);
  return n >= 1 ? `Can miss ${n === 1 ? '1 class' : `${n} classes`}` : null;
}
