import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { UserProfile } from '../services/portal/types';

interface AuthState {
  isAuthenticated: boolean;
  email: string | null;
  profile: UserProfile | null;
  setSignedIn: (email: string) => void;
  setProfile: (profile: UserProfile | null) => void;
  markSignedOut: () => void;
  /** Explicit sign-out: forget everything. */
  reset: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      isAuthenticated: false,
      email: null,
      profile: null,
      setSignedIn: (email) => set({ isAuthenticated: true, email }),
      setProfile: (profile) => set({ profile }),
      markSignedOut: () => set({ isAuthenticated: false }),
      reset: () => set({ isAuthenticated: false, email: null, profile: null }),
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      migrate: () => ({ isAuthenticated: false, email: null, profile: null }),
      partialize: ({ isAuthenticated, email, profile }) => ({ isAuthenticated, email, profile }),
    },
  ),
);
