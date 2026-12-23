import { useAuthStore } from '../../store/useAuthStore';
import { classifySignInUrl } from './auth';
import { BridgeRequest, BridgeResponse, bridgeFetch, isCloudflareChallenge, reloadBridge } from './bridge';
import { renewPortalSession } from './cookies';
import { BridgeInterruptedError, PortalError, RequestFailedError, SessionExpiredError } from './errors';
import { requestSilentSignIn } from './reauth';
import { confirmOnline } from '../../store/useNetworkStore';

export type PortalPage = BridgeResponse;

/** Gateway errors the portal's servers give while briefly overloaded or restarting. */
const TRANSIENT_STATUS = new Set([502, 503, 504]);
/** Waits before each retry of a brief failure; a random extra up to RETRY_JITTER_MS spreads them out. */
const RETRY_DELAYS_MS = [500, 1500];
const RETRY_JITTER_MS = 400;

const isGet = (options: BridgeRequest) => (options.method ?? 'GET') === 'GET';

function pause(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener('abort', done);
  });
}

/**
 * Sends a request, once more if the portal page reloaded under it (another request's Cloudflare check
 * or sign-in renewal). The retry waits for the reloaded page. Only GETs are re-sent: a POST may
 * already have reached the portal.
 */
async function sendOnce(path: string, options: BridgeRequest): Promise<PortalPage> {
  try {
    return await bridgeFetch(path, options);
  } catch (error) {
    if (!(error instanceof BridgeInterruptedError) || !isGet(options)) throw error;
    return bridgeFetch(path, options);
  }
}

/**
 * Up to two more tries, after a short jittered wait, when a GET hits a brief network drop or a portal
 * gateway error, so a blip on campus Wi-Fi doesn't become an error message. Not for timeouts (each
 * already waited 30 s), being offline or the portal page failing to load: those wouldn't pass in a
 * second or two.
 */
async function send(path: string, options: BridgeRequest): Promise<PortalPage> {
  for (let attempt = 0; ; attempt++) {
    const retryable = isGet(options) && attempt < RETRY_DELAYS_MS.length;
    try {
      const page = await sendOnce(path, options);
      if (!retryable || !TRANSIENT_STATUS.has(page.status)) return page;
    } catch (error) {
      if (!retryable || !(error instanceof RequestFailedError)) throw error;
    }
    await pause(RETRY_DELAYS_MS[attempt] + Math.random() * RETRY_JITTER_MS, options.signal);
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
