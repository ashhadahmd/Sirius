import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FeeSummary } from '../services/portal/types';

interface FeeState {
  /** null until the first successful sync. */
  fees: FeeSummary | null;
  /** The bank the student last downloaded a bill for; offered first next time. */
  lastBankId: string | null;
  setFees: (fees: FeeSummary | null) => void;
  setLastBankId: (bankId: string) => void;
  clear: () => void;
}

export const useFeeStore = create<FeeState>()(
  persist(
    (set) => ({
      fees: null,
      lastBankId: null,
      setFees: (fees) => set({ fees }),
      setLastBankId: (lastBankId) => set({ lastBankId }),
      clear: () => set({ fees: null, lastBankId: null }),
    }),
    {
      name: 'fee-storage',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ fees, lastBankId }) => ({ fees, lastBankId }),
    },
  ),
);
