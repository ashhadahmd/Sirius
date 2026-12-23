import { router, type Href } from 'expo-router';

/** Clears the push lock if the stack never reports the end of the transition (it normally does). */
const PUSH_LOCK_FALLBACK_MS = 450;

let pushing = false;
let fallback: ReturnType<typeof setTimeout> | null = null;
let pagerBusy = false;
const listeners = new Set<(pushing: boolean) => void>();

function setPushing(next: boolean) {
  if (fallback) {
    clearTimeout(fallback);
    fallback = null;
  }
  if (next) fallback = setTimeout(() => setPushing(false), PUSH_LOCK_FALLBACK_MS);
  if (next === pushing) return;
  pushing = next;
  listeners.forEach((l) => l(next));
}

/** True from the moment a screen is pushed until its transition ends: input behind it is ignored. */
export const isNavigationLocked = () => pushing;

/** Told when a push starts and when its transition ends. Returns the unsubscribe. */
export function subscribeNavigationLock(listener: (pushing: boolean) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Home's tab pager is moving: from the start of a swipe or tab tap until its slide has fully settled.
 * Nothing is pushed meanwhile, so a screen never opens over a tab that's still on its way somewhere.
 */
export function setPagerBusy(busy: boolean): void {
  pagerBusy = busy;
}

/** Called when a screen transition ends (and before going back), so the next push isn't blocked. */
export function releaseNavigationLock(): void {
  setPushing(false);
}

const singular = (name: string, params: object) => `${name}:${JSON.stringify(params ?? {})}`;

export function pushOnce(href: Href): void {
  if (pagerBusy || pushing) return;
  setPushing(true);
  router.push(href, { dangerouslySingular: singular });
}
