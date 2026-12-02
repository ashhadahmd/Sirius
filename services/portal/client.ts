import { useAuthStore } from '../../store/useAuthStore';
import { classifySignInUrl } from './auth';
import { BridgeRequest, BridgeResponse, bridgeFetch, isCloudflareChallenge, reloadBridge } from './bridge';
import { PortalError, SessionExpiredError } from './errors';
import { requestSilentSignIn } from './reauth';

export type PortalPage = BridgeResponse;

async function request(path: string, options: BridgeRequest): Promise<PortalPage> {
  let page = await bridgeFetch(path, options);
  if (isCloudflareChallenge(page)) {
    reloadBridge();
    page = await bridgeFetch(path, options);
  }
  if (isCloudflareChallenge(page)) {
    throw new PortalError('The portal is running a security check. Please try again shortly.');
  }
  if (classifySignInUrl(page.url).kind !== 'signed-in') throw new SessionExpiredError();
  if (page.status >= 400) throw new PortalError(`The portal returned an error (${page.status}).`);
  return page;
}

export async function portalRequest(path: string, options: BridgeRequest = {}): Promise<PortalPage> {
  try {
    return await request(path, options);
  } catch (error) {
    if (!(error instanceof SessionExpiredError)) throw error;
    if (await requestSilentSignIn()) return request(path, options);
    useAuthStore.getState().markSignedOut();
    throw error;
  }
}
