import { create } from 'zustand';
import * as Haptics from 'expo-haptics';
import { syncPortal } from '../services/portal/sync';
import { useAttendanceStore } from './useAttendanceStore';
import { connectionHint, refreshNetworkState, useNetworkStore } from './useNetworkStore';
import { useToastStore } from './useToastStore';

/** How long the galaxy rests open after a pull; the sync carries on (in the header's pill) after it folds. */
const OPEN_MS = 900;
/** Easter-egg pulls stay open for the whole egg: it starts 450 ms in and lasts 3.5 s. */
const EGG_OPEN_MS = 4000;
/** Every this-many-th pull in a session opens the galaxy with its Easter egg (taps open it any time). */
export const EGG_EVERY_PULLS = 3;
export const isEggPull = (pullCount: number) => pullCount > 0 && pullCount % EGG_EVERY_PULLS === 0;

const OFFLINE_NOTE = "You're offline · Showing saved data";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Bumped by reset() (sign-out): a pull still finishing then stays silent and changes nothing. */
let generation = 0;

/** Runs the sync behind a pull and reports problems once it ends. The galaxy doesn't wait for it. */
async function syncAndReport(live: () => boolean) {
  try {
    const result = await syncPortal();
    if (!live()) return;
    if (result.offline) {
      useToastStore.getState().show(OFFLINE_NOTE, 'offline');
      return;
    }
    const error = useAttendanceStore.getState().error;
    if (error) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      // On a network without internet, say that rather than a generic "couldn't reach the portal".
      const hint = connectionHint();
      const network = useNetworkStore.getState().status;
      useToastStore.getState().show(hint ?? error, network === 'limited' ? 'limited' : network === 'offline' ? 'offline' : 'warn');
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => {});
  } catch {
    // syncPortal records its own errors; nothing more to say here.
  }
}

/**
 * The galaxy pull-to-refresh, shared by every scrollable screen; not saved. `scope` names the screen
 * whose galaxy is open, so the other mounted tabs don't animate a hidden one. `active` is the galaxy
 * being open, not the sync: that runs on (sharing any sync already in flight) and shows in the pill.
 */
interface PullRefreshState {
  active: boolean;
  scope: string | null;
  pullCount: number;
  /** Resolves when the galaxy should fold back. */
  start: (scope: string) => Promise<void>;
  reset: () => void;
}

const IDLE = { active: false, scope: null };

export const usePullRefreshStore = create<PullRefreshState>()((set, get) => ({
  active: false,
  scope: null,
  pullCount: 0,
  start: async (scope) => {
    if (get().active) return;
    const gen = generation;
    const live = () => gen === generation;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    if ((await refreshNetworkState()) === 'offline') {
      if (live()) useToastStore.getState().show(OFFLINE_NOTE, 'offline');
      return;
    }
    if (!live() || get().active) return;

    const pullCount = get().pullCount + 1;
    set({ active: true, scope, pullCount });
    void syncAndReport(live);
    // Whatever happens, the galaxy closes: a stuck `active` would silently block every later pull.
    try {
      await wait(isEggPull(pullCount) ? EGG_OPEN_MS : OPEN_MS);
    } finally {
      if (live()) set(IDLE);
    }
  },
  reset: () => {
    generation += 1;
    set({ ...IDLE, pullCount: 0 });
  },
}));
