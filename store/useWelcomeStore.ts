import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CURRENT_VERSION } from '../services/updateService';

export type WelcomeTab = 'welcome' | 'new';

/**
 * The welcome sheet: shown once on the first open (greeting first), and once after each update
 * (opening on "What's new"). Survives sign-out on purpose. About can open it again at any time.
 */
interface WelcomeState {
  /** The app version the sheet was last seen on; null before the first open. */
  seenVersion: string | null;
  hydrated: boolean;
  open: boolean;
  tab: WelcomeTab;
  show: (tab?: WelcomeTab) => void;
  close: () => void;
  setTab: (tab: WelcomeTab) => void;
}

export const useWelcomeStore = create<WelcomeState>()(
  persist(
    (set, get) => ({
      seenVersion: null,
      hydrated: false,
      open: false,
      tab: 'welcome',
      show: (tab) => set({ open: true, tab: tab ?? (get().seenVersion ? 'new' : 'welcome') }),
      close: () => set({ open: false, seenVersion: CURRENT_VERSION }),
      setTab: (tab) => set({ tab }),
    }),
    {
      name: 'welcome-storage',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ seenVersion }) => ({ seenVersion }),
      onRehydrateStorage: () => () => useWelcomeStore.setState({ hydrated: true }),
    },
  ),
);

/** True until the sheet has been seen on this version (and while the saved state is still loading). */
export const useWelcomePending = () => useWelcomeStore((s) => !s.hydrated || s.seenVersion !== CURRENT_VERSION);
