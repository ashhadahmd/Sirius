import { router, type Href } from 'expo-router';

const PUSH_LOCK_FALLBACK_MS = 1000;

let lockedUntil = 0;
let pagerDragging = false;

export function setPagerBusy(dragging: boolean): void {
  pagerDragging = dragging;
}

export function releaseNavigationLock(): void {
  lockedUntil = 0;
}

const singular = (name: string, params: object) => `${name}:${JSON.stringify(params ?? {})}`;

export function pushOnce(href: Href): void {
  const now = Date.now();
  if (pagerDragging || now < lockedUntil) return;
  lockedUntil = now + PUSH_LOCK_FALLBACK_MS;
  router.push(href, { dangerouslySingular: singular });
}
