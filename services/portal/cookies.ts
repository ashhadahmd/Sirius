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

// The session is saved in one of two slots (A/B), with a pointer naming the live one. A save fills
// the spare slot, then flips the pointer in a single write, then clears the old slot. If Android kills
// the app at any point, the pointer still names a complete session, so the student stays signed in.
// Sessions saved before 2.3 sit under the bare key ("legacy") and are still read, then cleared.
type Slot = 'a' | 'b';
const ACTIVE_KEY = `${SESSION_KEY}_active`;
const slotKey = (slot: Slot | null) => (slot ? `${SESSION_KEY}_${slot}` : SESSION_KEY);

async function activeSlot(): Promise<Slot | null> {
  const slot = await SecureStore.getItemAsync(ACTIVE_KEY);
  return slot === 'a' || slot === 'b' ? slot : null;
}

async function saveSession(cookies: Cookie[]): Promise<void> {
  const live = await activeSlot();
  const next: Slot = live === 'a' ? 'b' : 'a';
  // The spare slot may hold a half-written save from a crash: clear it before reusing it.
  await deleteSlot(next);
  const json = JSON.stringify(cookies);
  const chunks = Math.ceil(json.length / CHUNK_SIZE);
  const base = slotKey(next);
  for (let i = 0; i < chunks; i++) {
    await SecureStore.setItemAsync(`${base}_${i}`, json.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE));
  }
  await SecureStore.setItemAsync(`${base}_count`, String(chunks));
  // The commit point: from here on, the new session is the one that loads.
  await SecureStore.setItemAsync(ACTIVE_KEY, next);
  await deleteSlot(live);
  if (live) await deleteSlot(null);
}

async function loadSession(): Promise<Cookie[] | null> {
  return (await loadSlot(await activeSlot())) ?? (await loadSlot(null));
}

async function loadSlot(slot: Slot | null): Promise<Cookie[] | null> {
  const base = slotKey(slot);
  const count = parseInt((await SecureStore.getItemAsync(`${base}_count`)) ?? '', 10);
  if (!count) return null;
  let json = '';
  for (let i = 0; i < count; i++) {
    const chunk = await SecureStore.getItemAsync(`${base}_${i}`);
    if (chunk == null) return null;
    json += chunk;
  }
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

async function deleteSlot(slot: Slot | null): Promise<void> {
  const base = slotKey(slot);
  const count = parseInt((await SecureStore.getItemAsync(`${base}_count`)) ?? '', 10) || 0;
  // Count first, so a slot is never left looking complete with chunks missing.
  await SecureStore.deleteItemAsync(`${base}_count`);
  for (let i = 0; i < count; i++) {
    await SecureStore.deleteItemAsync(`${base}_${i}`);
  }
}

/** Signing out: every slot, the pointer and any pre-2.3 session. */
async function deleteSession(): Promise<void> {
  await SecureStore.deleteItemAsync(ACTIVE_KEY);
  await Promise.all([deleteSlot('a'), deleteSlot('b'), deleteSlot(null)]);
}
