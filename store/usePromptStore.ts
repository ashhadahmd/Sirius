import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

/** One-off Home prompts the student has dealt with. Survives sign-out on purpose. */
interface PromptState {
  shareDone: boolean;
  /** Admit card ids whose "ready" banner was dismissed. */
  admitSeen: string[];
  finishShare: () => void;
  dismissAdmit: (id: string) => void;
}

export const usePromptStore = create<PromptState>()(
  persist(
    (set) => ({
      shareDone: false,
      admitSeen: [],
      finishShare: () => set({ shareDone: true }),
      dismissAdmit: (id) => set((s) => ({ admitSeen: [...s.admitSeen.filter((x) => x !== id), id].slice(-20) })),
    }),
    { name: 'prompt-storage', version: 1, storage: createJSONStorage(() => AsyncStorage) },
  ),
);
