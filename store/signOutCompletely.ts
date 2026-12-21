import { signOut } from '../services/portal/auth';
import { clearPortalData } from './clearPortalData';
import { clearCachedPdfs } from '../utils/pdfCache';
import { useAuthStore } from './useAuthStore';
import { useSecurityStore } from './useSecurityStore';

export async function signOutCompletely(): Promise<void> {
  await signOut();
  useAuthStore.getState().reset();
  clearPortalData();
  clearCachedPdfs();
  useSecurityStore.getState().reset();
}
