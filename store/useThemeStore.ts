import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colorScheme } from 'nativewind';

export type ThemePreference = 'system' | 'light' | 'dark';

interface ThemeState {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
}

function applyPreference(preference: ThemePreference) {
  try {
    colorScheme.set(preference);
  } catch {}
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      preference: 'system',
      setPreference: (preference) => {
        if (preference === get().preference) return;
        set({ preference });
        applyPreference(preference);
      },
    }),
    {
      name: 'theme-preference',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ preference: state.preference }),
      onRehydrateStorage: () => (state) => applyPreference(state?.preference ?? 'system'),
    },
  ),
);
