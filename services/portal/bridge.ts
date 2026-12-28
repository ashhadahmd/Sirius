import { MICROSOFT_LOGIN_HOST, PORTAL_HOST, PORTAL_ORIGIN, PORTAL_PATHS } from './config';
import { BridgeInterruptedError, PortalError, RequestFailedError } from './errors';
import { useNetworkStore } from '../../store/useNetworkStore';

export type BridgeResponse = {
  /** Final URL after redirects. */
  url: string;
  status: number;
  html: string;
  contentType?: string;
};

export type BridgeRequest = {
  method?: 'GET' | 'POST';
  body?: string;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  /** Read the body as a file (e.g. a PDF) and return it base64-encoded. */
  binary?: boolean;
};

type Pending = {
  resolve: (res: BridgeResponse) => void;
  reject: (error: Error) => void;
};

const DEFAULT_TIMEOUT_MS = 30_000;
const SIGNED_OUT_URL = `https://${MICROSOFT_LOGIN_HOST}/`;
/**
 * Where the bridge lives. Requests only need some page on the portal's site to be sent from, so it sits
 * on the portal's 3 KB icon ('light') instead of a real page, whose styles and scripts are over 1 MB.
 * The login page ('full') is the fallback: Cloudflare's check needs a real page to run in. A reload goes
 * back to one of these, so a bridge stranded on another host recovers.
 */
type BridgePage = 'light' | 'full';
const BRIDGE_URLS: Record<BridgePage, string> = {
  light: `${PORTAL_ORIGIN}${PORTAL_PATHS.bridge}`,
  full: `${PORTAL_ORIGIN}${PORTAL_PATHS.login}`,
};
let bridgePage: BridgePage = 'light';
/** The light page didn't work, so this run of the app stays on the full one. */
let lightBroken = false;

/** The address a newly mounted bridge opens. */
export function bridgeStartUrl(): string {
  bridgePage = lightBroken ? 'full' : 'light';
  return BRIDGE_URLS[bridgePage];
}

let inject: ((js: string) => void) | null = null;
let ready = false;
type ReadyWaiter = { wake: () => void; fail: (error: Error) => void };
let readyWaiters: ReadyWaiter[] = [];
const pending = new Map<string, Pending>();
let seq = 0;
/** Throttles the immediate return from another host, so a portal that bounces us away can't loop tightly. */
const OFF_HOST_RETURN_GAP_MS = 5_000;
let lastOffHostReturn = 0;

export const BRIDGE_READY_PROBE = `(function(){var t=document.title||'';window.ReactNativeWebView.postMessage(JSON.stringify({type:'ready',host:location.host,title:t.slice(0,60),challenge:/just a moment/i.test(t)||!!document.getElementById('challenge-form')}));})();true;`;

export function attachBridge(injectJavaScript: (js: string) => void): () => void {
  inject = injectJavaScript;
  return () => {
    if (inject === injectJavaScript) {
      inject = null;
      setReady(false);
      // The bridge is gone (sign-out): nothing will ever answer, so release everyone now.
      if (nudge) {
        clearTimeout(nudge);
        nudge = null;
      }
      rejectStranded();
      const waiters = readyWaiters;
      readyWaiters = [];
      waiters.forEach((w) => w.fail(new BridgeInterruptedError()));
    }
  };
}

function setReady(value: boolean) {
  ready = value;
  if (value) {
    errored = false;
    if (nudge) {
      clearTimeout(nudge);
      nudge = null;
    }
    const waiters = readyWaiters;
    readyWaiters = [];
    waiters.forEach((w) => w.wake());
  }
}

/** Called when the bridge WebView starts loading a page. */
export function markBridgeLoading() {
  setReady(false);
  // Requests sent to the old page will never answer; fail them now so callers can retry.
  rejectStranded();
}

function rejectStranded(error: () => Error = () => new BridgeInterruptedError()) {
  const stranded = [...pending.values()];
  pending.clear();
  stranded.forEach((request) => request.reject(error()));
}

const unreachable = () => new PortalError('Could not reach the portal. Check your connection and try again.');
/** The last load failed; the next request reloads straight away instead of waiting for the nudge. */
let errored = false;
const offlineError = () => new PortalError("You're offline. Connect to the internet and try again.");

export const isBridgeReady = () => ready && !!inject;

/**
 * The bridge page failed to load (no connection, DNS, dead campus Wi-Fi): fail everything waiting on
 * it now instead of letting each request run out its 30 s timeout. Not retried, unlike an interruption.
 */
export function markBridgeError() {
  setReady(false);
  errored = true;
  failEveryone(unreachable);
}

function failEveryone(error: () => Error) {
  if (nudge) {
    clearTimeout(nudge);
    nudge = null;
  }
  rejectStranded(error);
  const waiters = readyWaiters;
  readyWaiters = [];
  waiters.forEach((w) => w.fail(error()));
}

// Going offline releases requests already waiting (e.g. a launch sync that started before the first
// connectivity check came back) instead of leaving them to time out.
useNetworkStore.subscribe((s, prev) => {
  if (s.status === 'offline' && prev.status !== 'offline') failEveryone(offlineError);
});

/** `full` after a Cloudflare check (it needs a real page); otherwise the light page, unless it's failed before. */
export function reloadBridge(page: BridgePage = 'full') {
  bridgePage = lightBroken ? 'full' : page;
  // A reload is the recovery: later requests mustn't trigger another one for the same failure.
  errored = false;
  setReady(false);
  inject?.(`location.replace(${JSON.stringify(BRIDGE_URLS[bridgePage])});true;`);
}

/**
 * `sender` is the host of the page that posted the message, as the WebView reports it. Only the portal
 * itself can answer requests; any other page (Microsoft, after the portal sent the hidden page there)
 * can only say where it is, so the bridge heads back.
 */
export function handleBridgeMessage(raw: string, sender: string | null) {
  let msg: { type?: string; id?: string; host?: string; title?: string; challenge?: boolean; url?: string; status?: number; html?: string; contentType?: string };
  try {
    msg = JSON.parse(raw);
  } catch {
    return;
  }
  // Trust the WebView's word for where the page is over the page's own.
  const host = sender ?? msg.host;
  if (msg.type === 'ready') {
    const ok = host === PORTAL_HOST && !msg.challenge;
    if (!ok && bridgePage === 'light') {
      // Cloudflare's check, or a redirect elsewhere: the real page can deal with either.
      lightBroken = true;
      reloadBridge('full');
      return;
    }
    setReady(ok);
    // Landed somewhere else (Microsoft, an error page): head straight back rather than waiting for the nudge.
    if (host && host !== PORTAL_HOST && !msg.challenge && Date.now() - lastOffHostReturn > OFF_HOST_RETURN_GAP_MS) {
      lastOffHostReturn = Date.now();
      reloadBridge('light');
    }
    return;
  }
  if (host !== PORTAL_HOST) return;
  const request = msg.id ? pending.get(msg.id) : undefined;
  if (!request) return;
  if (msg.type === 'response') {
    request.resolve({ url: msg.url ?? '', status: msg.status ?? 0, html: msg.html ?? '', contentType: msg.contentType });
  } else if (msg.type === 'error') {
    request.reject(new RequestFailedError());
  }
}

export function isCloudflareChallenge(res: BridgeResponse): boolean {
  return res.status === 403 && /just a moment|challenge-platform|cf-chl/i.test(res.html);
}

/** One reload nudge shared by every request waiting on the bridge, so parallel requests don't each reload it. */
let nudge: ReturnType<typeof setTimeout> | null = null;

function waitUntilReady(timeoutMs: number, signal?: AbortSignal): Promise<void> {
  if (ready && inject) return Promise.resolve();
  // Offline the bridge isn't even mounted; say so now rather than after the timeout.
  if (useNetworkStore.getState().status === 'offline') return Promise.reject(offlineError());
  if (errored) {
    errored = false;
    reloadBridge(bridgePage);
  }
  if (!nudge) {
    nudge = setTimeout(() => {
      nudge = null;
      if (ready) return;
      // The light page never answered: fall back to the real one for the rest of this run.
      if (bridgePage === 'light') lightBroken = true;
      reloadBridge('full');
    }, timeoutMs / 2);
  }
  return new Promise((resolve, reject) => {
    const finish = (error?: Error) => {
      clearTimeout(timer);
      readyWaiters = readyWaiters.filter((w) => w !== waiter);
      signal?.removeEventListener('abort', onAbort);
      // Nobody left waiting (all timed out or cancelled): drop the pending reload too.
      if (!readyWaiters.length && nudge) {
        clearTimeout(nudge);
        nudge = null;
      }
      if (error) reject(error);
      else resolve();
    };
    const waiter: ReadyWaiter = { wake: () => finish(), fail: (error) => finish(error) };
    const onAbort = () => finish(abortError());
    const timer = setTimeout(
      () => finish(new PortalError('The portal is not responding. Check your connection and try again.')),
      timeoutMs,
    );
    signal?.addEventListener('abort', onAbort);
    readyWaiters.push(waiter);
  });
}

function abortError(): Error {
  const error = new Error('Aborted');
  error.name = 'AbortError';
  return error;
}

export async function bridgeFetch(path: string, req: BridgeRequest = {}, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<BridgeResponse> {
  if (req.signal?.aborted) throw abortError();
  await waitUntilReady(timeoutMs, req.signal);
  if (req.signal?.aborted) throw abortError();

  const id = String(++seq);
  const init = { method: req.method ?? 'GET', body: req.body, headers: req.headers, credentials: 'include' };
  const js =
    `(function(){var id=${JSON.stringify(id)};` +
    `var post=function(m){window.ReactNativeWebView.postMessage(JSON.stringify(m));};` +
    `fetch(${JSON.stringify(path)},${JSON.stringify(init)})` +
    `.then(function(r){var ct=r.headers.get('content-type')||'';var done=function(t){post({type:'response',id:id,url:r.url,status:r.status,contentType:ct,html:t});};` +
    (req.binary
      ?
        `return r.blob().then(function(b){return new Promise(function(ok,fail){var f=new FileReader();f.onload=function(){var u=String(f.result);done(u.slice(u.indexOf(',')+1));ok();};f.onerror=fail;f.readAsDataURL(b);});});})`
      : `return r.text().then(done);})`) +
    `.catch(function(e){var fail=function(){post({type:'error',id:id,message:String(e&&e.message||e)});};` +
    // A redirect off the portal (an expired session sent to Microsoft) fails as a CORS error; re-check
    // without following redirects and report it as a sign-in page so the session gets renewed.
    (init.method === 'GET'
      ? `fetch(${JSON.stringify(path)},{credentials:'include',redirect:'manual'}).then(function(r){if(r.type==='opaqueredirect'){post({type:'response',id:id,url:${JSON.stringify(SIGNED_OUT_URL)},status:0,contentType:'',html:''});}else{fail();}},fail);`
      : `fail();`) +
    `});})();true;`;

  return new Promise<BridgeResponse>((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      pending.delete(id);
      req.signal?.removeEventListener('abort', onAbort);
    };
    const onAbort = () => {
      cleanup();
      reject(abortError());
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new PortalError('The portal took too long to respond. Please try again.'));
    }, timeoutMs);

    req.signal?.addEventListener('abort', onAbort);
    pending.set(id, {
      resolve: (res) => {
        cleanup();
        resolve(res);
      },
      reject: (error) => {
        cleanup();
        reject(error);
      },
    });

    if (!inject) {
      cleanup();
      reject(new PortalError('The portal connection is not ready. Please try again.'));
      return;
    }
    inject(js);
  });
}
