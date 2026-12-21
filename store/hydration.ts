import { useAdmitCardStore } from './useAdmitCardStore';
import { usePromptStore } from './usePromptStore';
import { useAttendanceStore } from './useAttendanceStore';
import { useAuthStore } from './useAuthStore';
import { useFeeStore } from './useFeeStore';
import { useSecurityStore } from './useSecurityStore';
import { useSyncStore } from './useSyncStore';
import { useThemeStore } from './useThemeStore';
import { useTimetableStore } from './useTimetableStore';

type Persisted = { persist: { hasHydrated: () => boolean; onFinishHydration: (fn: () => void) => () => void } };

export function waitForHydration(store: Persisted): Promise<void> {
  if (store.persist.hasHydrated()) return Promise.resolve();
  return new Promise((resolve) => {
    const unsubscribe = store.persist.onFinishHydration(() => {
      unsubscribe();
      resolve();
    });
  });
}

export function waitForAllStores(): Promise<void> {
  return Promise.all(
    [useAuthStore, useAttendanceStore, useTimetableStore, useFeeStore, useAdmitCardStore, useSyncStore, useThemeStore, useSecurityStore, usePromptStore].map(waitForHydration),
  ).then(() => undefined);
}
