import { useMemo } from 'react';
import type { AttendanceData, ClassSlot, FeeSummary, SubjectDetail, UserProfile } from '../services/portal/types';
import { SAMPLE_ATTENDANCE, SAMPLE_FEES, SAMPLE_PROFILE, SAMPLE_SUBJECT_DETAILS, sampleTimetable, USE_SAMPLE_DATA } from '../services/sampleData';
import { useAttendanceStore } from './useAttendanceStore';
import { useAuthStore } from './useAuthStore';
import { useFeeStore } from './useFeeStore';
import { useHasSynced } from './useSyncStore';
import { useTimetableStore } from './useTimetableStore';

/** Sample data only in dev builds, and only until the first real sync. */
function useSampleFallback(): boolean {
  const hasSynced = useHasSynced();
  return USE_SAMPLE_DATA && !hasSynced;
}

export function useProfile(): UserProfile | null {
  const profile = useAuthStore((s) => s.profile);
  const sample = useSampleFallback();
  return profile ?? (sample ? SAMPLE_PROFILE : null);
}

export function useAttendance(): AttendanceData | null {
  const data = useAttendanceStore((s) => s.data);
  const sample = useSampleFallback();
  return sample && !data?.subjects.length ? SAMPLE_ATTENDANCE : data;
}

export function useSubjectDetails(): Record<string, SubjectDetail> {
  const details = useAttendanceStore((s) => s.subjectDetails);
  const sample = useSampleFallback();
  return sample && !Object.keys(details).length ? SAMPLE_SUBJECT_DETAILS : details;
}

export function useTimetable(): ClassSlot[] | null {
  const entries = useTimetableStore((s) => s.entries);
  const sample = useSampleFallback();
  const fallback = useMemo(() => (sample ? sampleTimetable() : null), [sample]);
  return entries ?? fallback;
}

export function useFeeSummary(): FeeSummary | null {
  const fees = useFeeStore((s) => s.fees);
  const sample = useSampleFallback();
  return fees ?? (sample ? SAMPLE_FEES : null);
}
