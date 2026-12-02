import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface SyncState {
  lastSyncedAt: number | null;
  markSynced: () => void;
  clear: () => void;
}

export const useSyncStore = create<SyncState>()(
  persist(
    (set) => ({
      lastSyncedAt: null,
      markSynced: () => set({ lastSyncedAt: Date.now() }),
      clear: () => set({ lastSyncedAt: null }),
    }),
    {
      name: 'sync-storage',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ lastSyncedAt }) => ({ lastSyncedAt }),
    },
  ),
);

/** True once real portal data has been synced at least once. */
export const useHasSynced = () => useSyncStore((s) => s.lastSyncedAt !== null);
