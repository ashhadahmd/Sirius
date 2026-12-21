import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AdmitCard } from '../services/portal/types';

interface AdmitCardState {
  /** null until the first successful sync; [] when no exam has a download period set. */
  cards: AdmitCard[] | null;
  setCards: (cards: AdmitCard[]) => void;
  clear: () => void;
}

export const useAdmitCardStore = create<AdmitCardState>()(
  persist(
    (set) => ({
      cards: null,
      setCards: (cards) => set({ cards }),
      clear: () => set({ cards: null }),
    }),
    {
      name: 'admit-card-storage',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ cards }) => ({ cards }),
    },
  ),
);
