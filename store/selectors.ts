import { useMemo } from 'react';
import type { AttendanceData, ClassSlot, FeeSummary, SubjectDetail, UserProfile } from '../services/portal/types';
import { useAttendanceStore } from './useAttendanceStore';
import { useAuthStore } from './useAuthStore';
import { useFeeStore } from './useFeeStore';
import { useHasSynced } from './useSyncStore';
import { useTimetableStore } from './useTimetableStore';

// Behind __DEV__ so release builds fold this away and never bundle the sample data.
const sample: typeof import('../services/sampleData') | null = __DEV__ ? require('../services/sampleData') : null;

/** Sample data only in dev builds, and only until the first real sync. */
function useSampleFallback(): boolean {
  const hasSynced = useHasSynced();
  return !!sample && !hasSynced;
}

export function useProfile(): UserProfile | null {
  const profile = useAuthStore((s) => s.profile);
  const showSample = useSampleFallback();
  return profile ?? (showSample ? sample!.SAMPLE_PROFILE : null);
}

export function useAttendance(): AttendanceData | null {
  const data = useAttendanceStore((s) => s.data);
  const showSample = useSampleFallback();
  return showSample && !data?.subjects.length ? sample!.SAMPLE_ATTENDANCE : data;
}

export function useSubjectDetails(): Record<string, SubjectDetail> {
  const details = useAttendanceStore((s) => s.subjectDetails);
  const showSample = useSampleFallback();
  return showSample && !Object.keys(details).length ? sample!.SAMPLE_SUBJECT_DETAILS : details;
}

export function useTimetable(): ClassSlot[] | null {
  const entries = useTimetableStore((s) => s.entries);
  const showSample = useSampleFallback();
  const fallback = useMemo(() => (showSample ? sample!.sampleTimetable() : null), [showSample]);
  return entries ?? fallback;
}

export function useFeeSummary(): FeeSummary | null {
  const fees = useFeeStore((s) => s.fees);
  const showSample = useSampleFallback();
  return fees ?? (showSample ? sample!.SAMPLE_FEES : null);
}
