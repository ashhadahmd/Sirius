import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import * as Battery from 'expo-battery';
import * as Device from 'expo-device';
import { useReducedMotion } from 'react-native-reanimated';

/**
 * Phones with less memory than this get the calm look. "3 GB" phones report a little under 3 GB
 * (some is reserved), so this catches 2 and 3 GB phones and leaves 4 GB and up alone.
 */
const LOW_MEMORY_BYTES = 3_000_000_000;
/**
 * Known once at startup and never changes. Memory only: Device.deviceYearClass can't be used, its
 * Android tables stop at 2016, so every modern phone reports 2016 (a Pixel 8 Pro included).
 */
const lowEndPhone = Device.totalMemory !== null && Device.totalMemory < LOW_MEMORY_BYTES;

// Battery Saver: read at startup, then followed while the app is open. Re-read on returning to the
// app too, in case the event was missed while it was in the background.
let powerSaver = false;
const listeners = new Set<() => void>();
const setPowerSaver = (on: boolean) => {
  if (on === powerSaver) return;
  powerSaver = on;
  listeners.forEach((l) => l());
};
const refresh = () => {
  Battery.isLowPowerModeEnabledAsync()
    .then(setPowerSaver)
    .catch(() => {});
};
let started = false;
function start() {
  if (started) return;
  started = true;
  refresh();
  try {
    Battery.addLowPowerModeListener(({ lowPowerMode }) => setPowerSaver(lowPowerMode));
  } catch {}
  AppState.addEventListener('change', (state) => {
    if (state === 'active') refresh();
  });
}

const subscribe = (listener: () => void) => {
  start();
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const getPowerSaver = () => powerSaver;

/**
 * True when decorative motion should rest: Reduce Motion is on, Battery Saver is on, or the phone is
 * low-end (under 3 GB of memory). In lite mode the galaxy's stars stop twinkling, shooting
 * stars and orbits stop, and Wrapped doesn't advance on its own; everything still shows, just still.
 * Loading indicators and the pull itself keep moving: they're feedback, not decoration.
 */
export function useLiteMotion(): boolean {
  const reduceMotion = useReducedMotion();
  const saver = useSyncExternalStore(subscribe, getPowerSaver, getPowerSaver);
  return reduceMotion || saver || lowEndPhone;
}
