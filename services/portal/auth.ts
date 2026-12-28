import { MICROSOFT_LOGIN_HOST, PORTAL_HOST, PORTAL_PATHS, UNIVERSITY_EMAIL_DOMAIN } from './config';
import { reloadBridge } from './bridge';
import { captureWebViewSession, clearAllCookies, restoreSession } from './cookies';
import { SignInError } from './errors';
import { getQueryParam, parseUrl, pathStartsWith } from './url';

const EMAIL_PATTERN = new RegExp(`^[^\\s@]+@${UNIVERSITY_EMAIL_DOMAIN.replace(/\./g, '\\.')}$`);

export function normalizeEmail(input: string): string | null {
  let email = input.trim().toLowerCase();
  if (!email) return null;
  if (!email.includes('@')) email = `${email}@${UNIVERSITY_EMAIL_DOMAIN}`;
  return EMAIL_PATTERN.test(email) ? email : null;
}

export type SignInStep =
  | { kind: 'portal-login' }
  | { kind: 'microsoft' }
  | { kind: 'callback' }
  | { kind: 'signed-in' }
  | { kind: 'failed'; message: string };

export function classifySignInUrl(url: string): SignInStep {
  const parsed = parseUrl(url);
  if (!parsed || parsed.host !== PORTAL_HOST) return { kind: 'microsoft' };

  if (pathStartsWith(parsed.path, PORTAL_PATHS.login)) {
    const error = getQueryParam(parsed.query, 'error');
    return error ? { kind: 'failed', message: error } : { kind: 'portal-login' };
  }
  if (pathStartsWith(parsed.path, '/MicrosoftAccount/')) return { kind: 'callback' };
  return { kind: 'signed-in' };
}

/** True for Microsoft's authorize endpoint, where the sign-in UI starts. */
export function isMicrosoftAuthorizeUrl(url: string): boolean {
  const parsed = parseUrl(url);
  return parsed?.host === MICROSOFT_LOGIN_HOST && parsed.path.includes('/oauth2/v2.0/authorize');
}

export async function finishSignIn(): Promise<void> {
  try {
    await captureWebViewSession();
  } catch {
    throw new SignInError('Signed in, but the session could not be saved on this device. Please try again.');
  }
  reloadBridge('light');
}

export async function restoreSavedSession(): Promise<boolean> {
  try {
    return await restoreSession();
  } catch {
    return false;
  }
}

export async function signOut(): Promise<void> {
  await clearAllCookies();
}
