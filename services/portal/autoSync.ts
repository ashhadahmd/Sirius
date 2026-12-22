import { useEffect } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useNetworkStore } from '../../store/useNetworkStore';
import { useSyncStore } from '../../store/useSyncStore';
import { captureWebViewSession } from './cookies';
import { consumePendingOfflineSync, isSyncInFlight, syncPortal } from './sync';

/** Coming back to the app refreshes data older than this. */
export const STALE_AFTER_MS = 5 * 60_000;
/** While the app stays open, data is refreshed this often. */
export const REFRESH_EVERY_MS = 15 * 60_000;

const age = () => Date.now() - (useSyncStore.getState().lastSyncedAt ?? 0);

/** Syncs quietly if the data is at least `minAge` old and nothing is already syncing. */
function syncIfStale(minAge: number) {
  if (isSyncInFlight() || age() < minAge) return;
  syncPortal({ quiet: true });
}

/**
 * Keeps portal data fresh while the app is in front of the student, and never otherwise:
 * - on launch, a full sync (the session is renewed on the way if the portal dropped it);
 * - on returning to the app, a sync if the data is over 5 minutes old;
 * - while open, a sync every 15 minutes, timed from the last sync of any kind, so a pull-to-refresh
 *   pushes the next automatic one back;
 * - on the connection coming back, a sync if one was skipped while offline or the data is stale;
 * - on leaving the app, the live portal session is saved so the next launch starts signed in.
 * No timers run in the background.
 */
export function useAutoSync(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let active = AppState.currentState === 'active';

    const arm = () => {
      clearTimeout(timer);
      if (!active) return;
      timer = setTimeout(() => syncIfStale(REFRESH_EVERY_MS - 1000), Math.max(REFRESH_EVERY_MS - age(), 1000));
    };

    syncPortal({ quiet: useSyncStore.getState().lastSyncedAt !== null });
    arm();

    // Re-arm after every sync, whoever started it.
    const unsubscribe = useSyncStore.subscribe((s, prev) => {
      if (s.lastSyncedAt !== prev.lastSyncedAt) arm();
    });

    // Offline or no internet → online in front of the student: catch up on what was skipped or failed.
    const unsubscribeNetwork = useNetworkStore.subscribe((s, prev) => {
      if (s.status !== 'online' || (prev.status !== 'offline' && prev.status !== 'limited') || !active) return;
      const skipped = consumePendingOfflineSync();
      if (!isSyncInFlight() && (skipped || age() >= STALE_AFTER_MS)) syncPortal({ quiet: true });
    });

    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      const wasActive = active;
      active = state === 'active';
      if (active && !wasActive) {
        syncIfStale(STALE_AFTER_MS);
        arm();
      } else if (!active && wasActive) {
        clearTimeout(timer);
        if (state === 'background') captureWebViewSession().catch(() => {});
      }
    });

    return () => {
      clearTimeout(timer);
      unsubscribe();
      unsubscribeNetwork();
      sub.remove();
    };
  }, [enabled]);
}
