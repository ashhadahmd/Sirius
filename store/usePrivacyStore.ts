import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setUsageSharing } from '../services/analytics';

interface PrivacyState {
  /** Send anonymous usage counts and crash reports (see services/analytics.ts). App-wide: kept through sign-out. */
  shareUsage: boolean;
  setShareUsage: (enabled: boolean) => void;
}

export const usePrivacyStore = create<PrivacyState>()(
  persist(
    (set) => ({
      shareUsage: true,
      setShareUsage: (shareUsage) => {
        set({ shareUsage });
        setUsageSharing(shareUsage);
      },
    }),
    {
      name: 'privacy-settings',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ shareUsage }) => ({ shareUsage }),
      // Firebase remembers the choice itself too; applying it on every launch keeps the two in step.
      onRehydrateStorage: () => (state) => setUsageSharing(state?.shareUsage ?? true),
    },
  ),
);
