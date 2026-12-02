import { PORTAL_HOST } from './config';
import { PortalError } from './errors';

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

let inject: ((js: string) => void) | null = null;
let ready = false;
let readyWaiters: Array<() => void> = [];
const pending = new Map<string, Pending>();
let seq = 0;

export const BRIDGE_READY_PROBE = `(function(){var t=document.title||'';window.ReactNativeWebView.postMessage(JSON.stringify({type:'ready',host:location.host,title:t.slice(0,60),challenge:/just a moment/i.test(t)||!!document.getElementById('challenge-form')}));})();true;`;

export function attachBridge(injectJavaScript: (js: string) => void): () => void {
  inject = injectJavaScript;
  return () => {
    if (inject === injectJavaScript) {
      inject = null;
      setReady(false);
    }
  };
}

function setReady(value: boolean) {
  ready = value;
  if (value) {
    const waiters = readyWaiters;
    readyWaiters = [];
    waiters.forEach((wake) => wake());
  }
}

/** Called when the bridge WebView starts loading a page. */
export function markBridgeLoading() {
  setReady(false);
}

export function reloadBridge() {
  setReady(false);
  inject?.('location.reload();true;');
}

export function handleBridgeMessage(raw: string) {
  let msg: { type?: string; id?: string; host?: string; title?: string; challenge?: boolean; url?: string; status?: number; html?: string; contentType?: string };
  try {
    msg = JSON.parse(raw);
  } catch {
    return;
  }
  if (msg.type === 'ready') {
    const ok = msg.host === PORTAL_HOST && !msg.challenge;
    setReady(ok);
    return;
  }
  const request = msg.id ? pending.get(msg.id) : undefined;
  if (!request) return;
  if (msg.type === 'response') {
    request.resolve({ url: msg.url ?? '', status: msg.status ?? 0, html: msg.html ?? '', contentType: msg.contentType });
  } else if (msg.type === 'error') {
    request.reject(new PortalError('Could not reach the portal. Check your connection and try again.'));
  }
}

export function isCloudflareChallenge(res: BridgeResponse): boolean {
  return res.status === 403 && /just a moment|challenge-platform|cf-chl/i.test(res.html);
}

function waitUntilReady(timeoutMs: number): Promise<void> {
  if (ready && inject) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const wake = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      readyWaiters = readyWaiters.filter((w) => w !== wake);
      clearTimeout(nudge);
      reject(new PortalError('The portal is not responding. Check your connection and try again.'));
    }, timeoutMs);
    const nudge = setTimeout(() => {
      reloadBridge();
    }, timeoutMs / 2);
    readyWaiters.push(() => clearTimeout(nudge));
    readyWaiters.push(wake);
  });
}

function abortError(): Error {
  const error = new Error('Aborted');
  error.name = 'AbortError';
  return error;
}

export async function bridgeFetch(path: string, req: BridgeRequest = {}, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<BridgeResponse> {
  if (req.signal?.aborted) throw abortError();
  await waitUntilReady(timeoutMs);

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
    `.catch(function(e){post({type:'error',id:id,message:String(e&&e.message||e)});});})();true;`;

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
