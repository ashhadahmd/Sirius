import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface SecurityState {
  /** Ask for fingerprint / Face ID when Sirius opens. */
  biometricLock: boolean;
  offered: boolean;
  setBiometricLock: (enabled: boolean) => void;
  markOffered: () => void;
  reset: () => void;
}

export const useSecurityStore = create<SecurityState>()(
  persist(
    (set) => ({
      biometricLock: false,
      offered: false,
      setBiometricLock: (biometricLock) => set({ biometricLock, offered: true }),
      markOffered: () => set({ offered: true }),
      reset: () => set({ biometricLock: false, offered: false }),
    }),
    {
      name: 'security-settings',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ biometricLock, offered }) => ({ biometricLock, offered }),
    },
  ),
);
