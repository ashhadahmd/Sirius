import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ClassSlot } from '../services/portal/types';

interface TimetableState {
  /** null until the first successful sync. */
  entries: ClassSlot[] | null;
  setEntries: (entries: ClassSlot[]) => void;
  clear: () => void;
}

export const useTimetableStore = create<TimetableState>()(
  persist(
    (set) => ({
      entries: null,
      setEntries: (entries) => set({ entries }),
      clear: () => set({ entries: null }),
    }),
    {
      name: 'timetable-storage',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ entries }) => ({ entries }),
    },
  ),
);
