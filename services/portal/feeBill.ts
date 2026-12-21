import { File } from 'expo-file-system';
import { cachedPdf, cacheFile, safeName, writePdf } from '../../utils/pdfCache';
import { portalRequest } from './client';
import { PORTAL_HOST, PORTAL_ORIGIN, PORTAL_PATHS } from './config';
import { PortalError } from './errors';
import { parseFeeBillForm } from './parsers';
import { parseUrl } from './url';

const POLL_MS = 3000;
/** Give up after this long. */
const MAX_WAIT_MS = 5 * 60_000;

export type FeeBillStep = 'requesting' | 'preparing' | 'downloading';

type Options = {
  /** Which voucher to download when the bill is split into installments. */
  feeBillId?: string;
  /** Names the saved copy; see feeBillKey. */
  billKey?: string;
  signal?: AbortSignal;
  onStep?: (step: FeeBillStep) => void;
};

const JSON_HEADERS = { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' };

function abortError(): Error {
  const error = new Error('Aborted');
  error.name = 'AbortError';
  return error;
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function readJson<T>(text: string, fallback: string): T {
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new PortalError(fallback);
  }
}

const formEncode = (fields: Record<string, string>) =>
  Object.entries(fields)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

/** Absolute URL for a link the portal returned, which may be relative. */
const absolute = (url: string) => (/^https?:\/\//i.test(url) ? url : `${PORTAL_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`);

const isPdf = (base64: string) => base64.startsWith('JVBER'); // "%PDF"

/** What identifies one voucher: the installment's id, else the bill number. */
export const feeBillKey = (billNumber?: string, feeBillId?: string) => safeName(feeBillId ? `i${feeBillId}` : billNumber || 'current');

/** One saved PDF per voucher and bank, so picking another bank never overwrites the first. */
const feeBillName = (billKey: string, bankId: string) => `Fee bill ${billKey} ${safeName(bankId)}`;

/** The voucher for this bank if it was downloaded before. */
export const cachedFeeBill = (billKey: string, bankId: string) => cachedPdf(feeBillName(billKey, bankId));

export async function downloadFeeBill(bankId: string, { feeBillId, billKey, signal, onStep }: Options = {}): Promise<File> {
  onStep?.('requesting');
  const page = await portalRequest(PORTAL_PATHS.fees, { signal });
  const form = parseFeeBillForm(page.html, feeBillId);
  if (!form) throw new PortalError('There is no fee bill to download right now.');
  if (!form.banks.some((b) => b.id === bankId)) throw new PortalError('That bank is no longer available for your bill. Please pick another.');

  const started = await portalRequest(form.action, {
    method: 'POST',
    body: formEncode({ ...form.fields, bankId }),
    headers: { ...JSON_HEADERS, 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
    signal,
  });
  const job = readJson<{ statusUrl?: string }>(started.html, 'The portal could not start your fee bill. Please try again.');
  if (!job.statusUrl) throw new PortalError('The portal could not start your fee bill. Please try again.');

  onStep?.('preparing');
  let downloadUrl: string | undefined;
  for (const deadline = Date.now() + MAX_WAIT_MS; !downloadUrl; ) {
    if (Date.now() > deadline) throw new PortalError('Your fee bill is taking longer than expected. Please try again shortly.');
    await wait(POLL_MS, signal);
    const res = await portalRequest(job.statusUrl, { headers: JSON_HEADERS, signal });
    const status = readJson<{ status?: string; downloadUrl?: string }>(res.html, 'Could not check on your fee bill. Please try again.');
    const state = (status.status ?? '').toLowerCase();
    if (state === 'failed') throw new PortalError('The portal could not generate your fee bill. Please try again later.');
    if (state === 'completed') {
      if (!status.downloadUrl) throw new PortalError('The portal finished your fee bill but sent no file.');
      downloadUrl = status.downloadUrl;
    }
  }

  onStep?.('downloading');
  const url = absolute(downloadUrl);
  const name = feeBillName(billKey ?? feeBillKey(form.fields.feeBillNo, feeBillId), bankId);

  if (parseUrl(url)?.host === PORTAL_HOST) {
    const res = await portalRequest(url, { binary: true, signal });
    if (!isPdf(res.html)) throw new PortalError('The portal sent something other than a PDF. Please try again.');
    return writePdf(name, res.html);
  }
  const file = cacheFile(name);
  if (file.exists) file.delete();
  await File.downloadFileAsync(url, file, { idempotent: true });
  return file;
}
