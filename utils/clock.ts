import { useMemo, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

const TICK_MS = 30_000;

/**
 * One clock for every screen: it ticks on the half-minute while the app is open, stops in the
 * background, and catches up the moment the app comes back.
 */
const clock = (() => {
  let now = new Date();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let appState: { remove: () => void } | null = null;
  const listeners = new Set<() => void>();

  const emit = () => {
    now = new Date();
    listeners.forEach((l) => l());
  };
  const stop = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  const schedule = () => {
    stop();
    timer = setTimeout(() => {
      emit();
      schedule();
    }, TICK_MS - (Date.now() % TICK_MS) + 50);
  };

  return {
    get: () => {
      // With no subscribers nothing ticks, so a screen mounting later would read an old time. Catch up
      // here, once per half-minute, so React still gets the same value on repeated reads.
      if (listeners.size === 0 && Math.floor(Date.now() / TICK_MS) !== Math.floor(now.getTime() / TICK_MS)) now = new Date();
      return now;
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      if (listeners.size === 1) {
        // No new value here: React re-checks the snapshot after subscribing, and a fresh Date would
        // re-render every screen once more on mount. get() has already caught the time up.
        schedule();
        appState = AppState.addEventListener('change', (state) => {
          if (state === 'active') {
            emit();
            schedule();
          } else stop();
        });
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          stop();
          appState?.remove();
          appState = null;
        }
      };
    },
  };
})();

export function useNow(): Date {
  return useSyncExternalStore(clock.subscribe, clock.get);
}

const minuteOf = () => Math.floor(clock.get().getTime() / 60_000);

/**
 * The current time, changing once a minute instead of on every half-minute tick: for screens that
 * only show minutes, so they render half as often.
 */
export function useNowByMinute(): Date {
  const minute = useSyncExternalStore(clock.subscribe, minuteOf);
  return useMemo(() => new Date(minute * 60_000), [minute]);
}
