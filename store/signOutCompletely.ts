import { signOut } from '../services/portal/auth';
import { cancelSync } from '../services/portal/sync';
import { usePullRefreshStore } from './usePullRefreshStore';
import { clearPortalData } from './clearPortalData';
import { clearCachedPdfs } from '../utils/pdfCache';
import { useAuthStore } from './useAuthStore';
import { useSecurityStore } from './useSecurityStore';

export async function signOutCompletely(): Promise<void> {
  // First, so a sync still finishing can't write the old account's data back after the stores clear.
  cancelSync();
  usePullRefreshStore.getState().reset();
  await signOut();
  useAuthStore.getState().reset();
  clearPortalData();
  clearCachedPdfs();
  useSecurityStore.getState().reset();
}
