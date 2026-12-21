import CookieManager, { Cookie } from '@preeternal/react-native-cookie-manager';
import * as SecureStore from 'expo-secure-store';
import { LOGIN_STATE_COOKIE, PORTAL_ORIGIN } from './config';

const WEBVIEW_STORE = { iosCookieStore: 'webKit' } as const; // Android ignores this: one shared store.
const SESSION_KEY = 'portal_session';
const CHUNK_SIZE = 1800;

async function getPortalCookies(): Promise<Cookie[]> {
  return [...(await CookieManager.getAsArray(PORTAL_ORIGIN, WEBVIEW_STORE))];
}

async function setPortalCookies(cookies: Cookie[]): Promise<void> {
  for (const cookie of cookies) {
    await CookieManager.set(
      PORTAL_ORIGIN,
      {
        name: cookie.name,
        value: cookie.value,
        path: cookie.path || '/',
        domain: cookie.domain,
        expires: cookie.expires,
        // Android's cookie store doesn't report these flags; the portal's cookies are secure and HTTP-only.
        secure: cookie.secure ?? true,
        httpOnly: cookie.httpOnly ?? true,
        sameSite: cookie.sameSite ?? 'none',
      },
      WEBVIEW_STORE,
    ).catch(() => false);
  }
}

export async function captureWebViewSession(): Promise<void> {
  const cookies = (await getPortalCookies()).filter((c) => c.name !== LOGIN_STATE_COOKIE);
  if (cookies.length > 0) await saveSession(cookies);
}

/** Fills in saved cookies the WebView has lost, without rolling back ones the portal has refreshed since. */
export async function restoreSession(): Promise<boolean> {
  const cookies = await loadSession();
  if (!cookies?.length) return false;
  const live = new Set((await getPortalCookies()).map((c) => c.name));
  await setPortalCookies(cookies.filter((c) => !live.has(c.name)));
  return true;
}

/**
 * Runs a fresh portal sign-in. Only the portal's cookies are dropped, so Microsoft still
 * signs the student in without a password. If the sign-in fails, the old cookies are put back.
 */
export async function renewPortalSession(signIn: () => Promise<boolean>): Promise<boolean> {
  const previous = await getPortalCookies();
  const past = new Date(0).toISOString();
  for (const cookie of previous) {
    await CookieManager.set(
      PORTAL_ORIGIN,
      { name: cookie.name, value: '', path: cookie.path || '/', domain: cookie.domain, expires: past, secure: cookie.secure ?? true, httpOnly: cookie.httpOnly ?? true },
      WEBVIEW_STORE,
    ).catch(() => false);
  }
  const ok = await signIn().catch(() => false);
  if (!ok) await setPortalCookies(previous);
  return ok;
}

export async function clearAllCookies(): Promise<void> {
  await CookieManager.clearAllStores().catch(() => {});
  await deleteSession();
}

async function saveSession(cookies: Cookie[]): Promise<void> {
  await deleteSession();
  const json = JSON.stringify(cookies);
  const chunks = Math.ceil(json.length / CHUNK_SIZE);
  for (let i = 0; i < chunks; i++) {
    await SecureStore.setItemAsync(`${SESSION_KEY}_${i}`, json.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE));
  }
  await SecureStore.setItemAsync(`${SESSION_KEY}_count`, String(chunks));
}

async function loadSession(): Promise<Cookie[] | null> {
  const count = parseInt((await SecureStore.getItemAsync(`${SESSION_KEY}_count`)) ?? '', 10);
  if (!count) return null;
  let json = '';
  for (let i = 0; i < count; i++) {
    const chunk = await SecureStore.getItemAsync(`${SESSION_KEY}_${i}`);
    if (chunk == null) return null;
    json += chunk;
  }
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

async function deleteSession(): Promise<void> {
  const count = parseInt((await SecureStore.getItemAsync(`${SESSION_KEY}_count`)) ?? '', 10) || 0;
  for (let i = 0; i < count; i++) {
    await SecureStore.deleteItemAsync(`${SESSION_KEY}_${i}`);
  }
  await SecureStore.deleteItemAsync(`${SESSION_KEY}_count`);
}
