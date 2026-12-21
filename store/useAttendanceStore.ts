import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AttendanceData, SubjectDetail } from '../services/portal/types';

interface AttendanceState {
  data: AttendanceData | null;
  subjectDetails: Record<string, SubjectDetail>;
  syncing: boolean;
  syncProgress: { current: number; total: number } | null;
  error: string | null;
  replaceAll: (data: AttendanceData, subjectDetails: Record<string, SubjectDetail>) => void;
  setSyncing: (syncing: boolean) => void;
  setSyncProgress: (progress: { current: number; total: number } | null) => void;
  setError: (error: string | null) => void;
  clear: () => void;
}

export const useAttendanceStore = create<AttendanceState>()(
  persist(
    (set) => ({
      data: null,
      subjectDetails: {},
      syncing: false,
      syncProgress: null,
      error: null,
      replaceAll: (data, subjectDetails) => set({ data, subjectDetails }),
      setSyncing: (syncing) => set({ syncing }),
      setSyncProgress: (syncProgress) => set({ syncProgress }),
      setError: (error) => set({ error }),
      clear: () => set({ data: null, subjectDetails: {}, error: null, syncing: false, syncProgress: null }),
    }),
    {
      name: 'attendance-storage',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      migrate: () => ({ data: null, subjectDetails: {} }),
      partialize: ({ data, subjectDetails }) => ({ data, subjectDetails }),
    },
  ),
);
