import { useAuthStore } from '../../store/useAuthStore';
import { classifySignInUrl } from './auth';
import { BridgeRequest, BridgeResponse, bridgeFetch, isCloudflareChallenge, reloadBridge } from './bridge';
import { renewPortalSession } from './cookies';
import { BridgeInterruptedError, PortalError, SessionExpiredError } from './errors';
import { requestSilentSignIn } from './reauth';
import { confirmOnline } from '../../store/useNetworkStore';

export type PortalPage = BridgeResponse;

/**
 * Sends a request, once more if the portal page reloaded under it (another request's Cloudflare check
 * or sign-in renewal). The retry waits for the reloaded page. Only GETs are re-sent: a POST may
 * already have reached the portal.
 */
async function send(path: string, options: BridgeRequest): Promise<PortalPage> {
  try {
    return await bridgeFetch(path, options);
  } catch (error) {
    if (!(error instanceof BridgeInterruptedError) || (options.method ?? 'GET') !== 'GET') throw error;
    return bridgeFetch(path, options);
  }
}

async function request(path: string, options: BridgeRequest): Promise<PortalPage> {
  let page = await send(path, options);
  if (isCloudflareChallenge(page)) {
    reloadBridge();
    page = await send(path, options);
  }
  if (isCloudflareChallenge(page)) {
    throw new PortalError('The portal is running a security check. Please try again shortly.');
  }
  if (classifySignInUrl(page.url).kind !== 'signed-in') throw new SessionExpiredError();
  if (page.status >= 400) throw new PortalError(`The portal returned an error (${page.status}).`);
  return page;
}

async function signedInRequest(path: string, options: BridgeRequest): Promise<PortalPage> {
  try {
    const page = await request(path, options);
    confirmOnline();
    return page;
  } catch (error) {
    if (!(error instanceof SessionExpiredError)) throw error;
    if (await requestSilentSignIn()) {
      const page = await request(path, options);
      confirmOnline();
      return page;
    }
    useAuthStore.getState().markSignedOut();
    throw error;
  }
}

/**
 * The portal keeps the student's record in a server session that can expire while the sign-in
 * cookie stays valid. Its pages then load without the record and show a "could not be loaded" notice.
 */
const isMissingRecord = (html: string) => /class="[^"]*\bnotice\b[^"]*"[^>]*>[^<]*could not be loaded/i.test(html);

/** A failed renewal isn't retried for this long, so a broken portal doesn't trigger a sign-in on every request. */
const RENEWAL_COOLDOWN_MS = 60_000;

let renewal: Promise<boolean> | null = null;
let lastRenewalAt = 0;

/** One fresh portal sign-in shared by every request that hit the expired session at the same time. */
function renewSession(): Promise<boolean> {
  if (renewal) return renewal;
  if (Date.now() - lastRenewalAt < RENEWAL_COOLDOWN_MS) return Promise.resolve(false);
  lastRenewalAt = Date.now();
  renewal = renewPortalSession(requestSilentSignIn).finally(() => {
    renewal = null;
  });
  return renewal;
}

export async function portalRequest(path: string, options: BridgeRequest = {}): Promise<PortalPage> {
  let page = await signedInRequest(path, options);
  if (options.binary || !isMissingRecord(page.html)) return page;
  if (await renewSession()) page = await signedInRequest(path, options);
  if (isMissingRecord(page.html)) throw new PortalError("The portal couldn't load your student record right now. Please try again shortly.");
  return page;
}
