import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

/** The portal pages a sync reads, each saved (or not) on its own. */
export type SyncSection = 'profile' | 'courses' | 'attendance' | 'timetable' | 'fees' | 'admitCards';

export const SECTION_LABELS: Record<SyncSection, string> = {
  profile: 'Profile',
  courses: 'Course details',
  attendance: 'Attendance',
  timetable: 'Timetable',
  fees: 'Fees',
  admitCards: 'Admit cards',
};

interface SyncState {
  /** The last sync in which anything updated (what "Updated 4 min ago" and the auto sync go by). */
  lastSyncedAt: number | null;
  /** When each section last updated, so one page the portal broke doesn't pass for fresh. */
  sectionSyncedAt: Partial<Record<SyncSection, number>>;
  /** Sections the last sync couldn't update: they're showing older data. */
  failedSections: SyncSection[];
  markSynced: (updated: SyncSection[], failed: SyncSection[]) => void;
  clear: () => void;
}

export const useSyncStore = create<SyncState>()(
  persist(
    (set) => ({
      lastSyncedAt: null,
      sectionSyncedAt: {},
      failedSections: [],
      markSynced: (updated, failed) =>
        set((s) => {
          const now = Date.now();
          const sectionSyncedAt = { ...s.sectionSyncedAt };
          for (const section of updated) sectionSyncedAt[section] = now;
          return { lastSyncedAt: now, sectionSyncedAt, failedSections: failed };
        }),
      clear: () => set({ lastSyncedAt: null, sectionSyncedAt: {}, failedSections: [] }),
    }),
    {
      name: 'sync-storage',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ lastSyncedAt, sectionSyncedAt, failedSections }) => ({ lastSyncedAt, sectionSyncedAt, failedSections }),
    },
  ),
);

/** True once real portal data has been synced at least once. */
export const useHasSynced = () => useSyncStore((s) => s.lastSyncedAt !== null);

/** "Fees didn't update", "2 sections didn't update", or null when everything did. */
export function staleSummary(failed: SyncSection[]): string | null {
  if (!failed.length) return null;
  return failed.length === 1 ? `${SECTION_LABELS[failed[0]]} didn't update` : `${failed.length} sections didn't update`;
}
