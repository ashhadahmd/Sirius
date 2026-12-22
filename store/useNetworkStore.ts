import { create } from 'zustand';
import { AppState } from 'react-native';
import * as Network from 'expo-network';

/**
 * - offline: no network at all. Portal work is skipped and fails fast.
 * - limited: connected (often campus Wi-Fi) but the phone says there's no internet. We still try the
 *   portal, since that check can be wrong, but tell the student why things may not load.
 */
export type NetworkStatus = 'unknown' | 'online' | 'limited' | 'offline';

/** Connectivity as the phone reports it; not saved. `isOffline` is shorthand for status === 'offline'. */
interface NetworkStoreState {
  status: NetworkStatus;
  isOffline: boolean;
}

export const useNetworkStore = create<NetworkStoreState>()(() => ({ status: 'unknown', isOffline: false }));

export function toStatus(state: Pick<Network.NetworkState, 'isConnected' | 'isInternetReachable'>): NetworkStatus {
  if (state.isConnected === false) return 'offline';
  if (state.isConnected === true) return state.isInternetReachable === false ? 'limited' : 'online';
  return 'unknown';
}

/** A drop must last this long before it counts, so a Wi-Fi ↔ 4G handoff between buildings doesn't flicker. */
const OFFLINE_DEBOUNCE_MS = 1500;
let offlineTimer: ReturnType<typeof setTimeout> | null = null;
let pendingDrop: NetworkStatus = 'offline';

/**
 * After a portal request succeeds, a "no internet" reading is wrong for this network: ignore it for a
 * while, so the pill doesn't flip back to "No internet" every time the app returns to the front.
 */
const PROVEN_ONLINE_MS = 2 * 60_000;
let provenOnlineAt = 0;

function cancelOfflineTimer() {
  if (offlineTimer) {
    clearTimeout(offlineTimer);
    offlineTimer = null;
  }
}

function commit(status: NetworkStatus) {
  if (useNetworkStore.getState().status !== status) useNetworkStore.setState({ status, isOffline: status === 'offline' });
}

/**
 * Getting better applies at once; dropping from online (to limited or offline) waits out the debounce.
 * `immediate` skips it, for a check the student asked for. 'unknown' changes nothing.
 */
function apply(reading: NetworkStatus, immediate = false) {
  const next = reading === 'limited' && Date.now() - provenOnlineAt < PROVEN_ONLINE_MS ? 'online' : reading;
  if (next === 'unknown') return;
  if (next === 'online') {
    cancelOfflineTimer();
    commit('online');
    return;
  }
  if (immediate || useNetworkStore.getState().status !== 'online') {
    cancelOfflineTimer();
    commit(next);
    return;
  }
  // The timer commits the latest reading, so limited → offline during the wait lands on offline.
  pendingDrop = next;
  offlineTimer ??= setTimeout(() => {
    offlineTimer = null;
    commit(pendingDrop);
  }, OFFLINE_DEBOUNCE_MS);
}

async function poll(immediate: boolean): Promise<NetworkStatus> {
  try {
    const next = toStatus(await Network.getNetworkStateAsync());
    apply(next, immediate);
    return next;
  } catch {
    return 'unknown';
  }
}

/** A fresh check for actions the student started (pull to refresh, sign in, downloads), so a stale flag never blocks them. */
export const refreshNetworkState = (): Promise<NetworkStatus> => poll(true);

/** A portal request just succeeded: we're online, whatever the phone last said. */
export function confirmOnline(): void {
  provenOnlineAt = Date.now();
  apply('online');
}

/** Why a portal request may have failed, when the network is the likely reason; else null. */
export function connectionHint(): string | null {
  const { status } = useNetworkStore.getState();
  if (status === 'offline') return "You're offline. Connect to the internet and try again.";
  if (status === 'limited') return "Your network is connected but has no internet. On campus Wi-Fi, you may need to sign in to it first.";
  return null;
}

/**
 * Starts following connectivity: an initial check, the system listener, and a re-check whenever the
 * app returns to the front (Android can leave a stale "unreachable" after a background freeze).
 * Mounted once in the root layout; returns the cleanup.
 */
export function startNetworkMonitor(): () => void {
  poll(false);
  const listener = Network.addNetworkStateListener((state) => {
    // A different network (Wi-Fi ↔ 4G, another access point) has to prove itself again.
    provenOnlineAt = 0;
    apply(toStatus(state));
  });
  const appState = AppState.addEventListener('change', (state) => {
    if (state === 'active') poll(false);
  });
  return () => {
    listener.remove();
    appState.remove();
    cancelOfflineTimer();
  };
}
