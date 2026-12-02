import {
  Easing,
  FadeIn,
  FadeOut,
  Keyframe,
  LinearTransition,
  ReduceMotion,
  SlideInDown,
  SlideOutDown,
  type WithSpringConfig,
  type WithTimingConfig,
} from 'react-native-reanimated';

const SYSTEM = ReduceMotion.System;

/** Durations in ms. */
export const TIMING = {
  /** Press-in compression on tappable surfaces. */
  press: 90,
  /** Quick completions (a progress bar finishing). */
  fast: 160,
  /** Fades in, crossfades, list-item settle. */
  fade: 180,
  fadeOut: 140,
  /** Colour changes (e.g. a banner turning to warn). */
  color: 220,
  snappy: 260,
  /** Springs for larger surfaces settling. */
  gentle: 360,
  /** Data visualisation sweeps (progress rings, bars). */
  data: 500,
  /** One half-cycle of the skeleton breathe. */
  breathe: 900,
} as const;

/** Bezier curves (Material 3 standard set). */
export const EASING = {
  standard: Easing.bezier(0.2, 0, 0, 1),
  decelerate: Easing.bezier(0, 0, 0, 1), // entering
  accelerate: Easing.bezier(0.3, 0, 1, 1), // exiting
  sine: Easing.inOut(Easing.sin),
  /** Data sweeps: fast start, gentle settle, no overshoot. */
  data: Easing.out(Easing.cubic),
} as const;

export const TIMING_CONFIG = {
  color: { duration: TIMING.color, easing: EASING.standard, reduceMotion: SYSTEM },
  data: { duration: TIMING.data, easing: EASING.data, reduceMotion: SYSTEM },
  breathe: { duration: TIMING.breathe, easing: EASING.sine, reduceMotion: SYSTEM },
  fast: { duration: TIMING.fast, easing: EASING.standard, reduceMotion: SYSTEM },
  fade: { duration: TIMING.fade, easing: EASING.accelerate, reduceMotion: SYSTEM },
} satisfies Record<string, WithTimingConfig>;

export const SPRING = {
  /** Press feedback. */
  press: { duration: TIMING.press, dampingRatio: 1, reduceMotion: SYSTEM },
  /** Small UI movement: toggles, pills, tab indicator. */
  snappy: { duration: TIMING.snappy, dampingRatio: 1, reduceMotion: SYSTEM },
  /** Cards and sheets settling into place. */
  gentle: { duration: TIMING.gentle, dampingRatio: 1, reduceMotion: SYSTEM },
} satisfies Record<string, WithSpringConfig>;

/** Scale applied to pressables while held. */
export const PRESS_SCALE = 0.975;

/** Layout animations for mounting/unmounting and resizing views. */
export const FADE_ENTER = FadeIn.duration(TIMING.fade).easing(EASING.decelerate).reduceMotion(SYSTEM);
export const FADE_EXIT = FadeOut.duration(TIMING.fadeOut).easing(EASING.accelerate).reduceMotion(SYSTEM);
export const SHEET_ENTER = SlideInDown.duration(TIMING.snappy).easing(EASING.decelerate).reduceMotion(SYSTEM);
export const SHEET_EXIT = SlideOutDown.duration(TIMING.fadeOut + 60).easing(EASING.accelerate).reduceMotion(SYSTEM);
export const LAYOUT_TRANSITION = LinearTransition.springify().duration(TIMING.snappy).dampingRatio(1).reduceMotion(SYSTEM);

/** Delay between items in a staggered entrance. */
export const STAGGER_MS = 35;
export const STAGGER_CAP = 5;
/** Vertical settle distance for list items entering. */
const SETTLE_PX = 6;

const makeEnter = (delay: number) =>
  new Keyframe({
    0: { opacity: 0, transform: [{ translateY: SETTLE_PX }] },
    100: { opacity: 1, transform: [{ translateY: 0 }], easing: EASING.decelerate },
  })
    .duration(TIMING.fade)
    .delay(delay)
    .reduceMotion(SYSTEM);

const STAGGERED = Array.from({ length: STAGGER_CAP + 1 }, (_, i) => makeEnter(i * STAGGER_MS));

export function staggeredEnter(index: number) {
  return STAGGERED[Math.max(0, Math.min(index, STAGGER_CAP))];
}

/** Native stack transition used across the app. */
export const SCREEN_ANIMATION = 'ios_from_right' as const;
