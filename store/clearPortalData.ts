import { useAdmitCardStore } from './useAdmitCardStore';
import { useAttendanceStore } from './useAttendanceStore';
import { useFeeStore } from './useFeeStore';
import { useSyncStore } from './useSyncStore';
import { useTimetableStore } from './useTimetableStore';

/** Forget every piece of synced portal data (explicit sign-out). */
export function clearPortalData(): void {
  useAttendanceStore.getState().clear();
  useTimetableStore.getState().clear();
  useFeeStore.getState().clear();
  useAdmitCardStore.getState().clear();
  useSyncStore.getState().clear();
}
