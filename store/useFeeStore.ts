import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FeeSummary } from '../services/portal/types';

interface FeeState {
  /** null until the first successful sync. */
  fees: FeeSummary | null;
  setFees: (fees: FeeSummary | null) => void;
  clear: () => void;
}

export const useFeeStore = create<FeeState>()(
  persist(
    (set) => ({
      fees: null,
      setFees: (fees) => set({ fees }),
      clear: () => set({ fees: null }),
    }),
    {
      name: 'fee-storage',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ fees }) => ({ fees }),
    },
  ),
);
