import { signOut } from '../services/portal/auth';
import { clearPortalData } from './clearPortalData';
import { useAuthStore } from './useAuthStore';
import { useSecurityStore } from './useSecurityStore';

export async function signOutCompletely(): Promise<void> {
  await signOut();
  useAuthStore.getState().reset();
  clearPortalData();
  useSecurityStore.getState().reset();
}
