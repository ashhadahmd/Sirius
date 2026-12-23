import React, { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import * as Haptics from 'expo-haptics';
import { useAttendanceStore } from '../store/useAttendanceStore';
import { isEggPull, usePullRefreshStore } from '../store/usePullRefreshStore';
import { SPRING } from '../theme/motion';
import { GalaxyLoader, SPACE } from './ui/GalaxyLoader';
import { TabActionsContext } from '../screens/tabs';

/**
 * Where the content rests open during a sync, and the furthest it can be pulled. A pull only syncs
 * once it has come all the way down here: let go anywhere short of it and it folds back, no sync.
 */
const HOLD = 128;
/** Exactly as tall as the furthest pull, so the galaxy is laid out for the space it can ever show. */
const BAND = HOLD;
/**
 * Downward travel that makes it a pull: less than the tab pager's 12 pt sideways start, so a slightly
 * diagonal pull wins. It fails at this much upward travel (the list scrolls instead) or at
 * PULL_FAIL_X sideways (a tab swipe). Judged by Gesture Handler natively, in one arena with the pager.
 */
const PULL_START = 6;
const PULL_FAIL_X = 10;
/** Snapping open to HOLD and closing again: quick and without overshoot, so it feels locked in place. */
const SNAP = { duration: 180, dampingRatio: 1, reduceMotion: SPRING.gentle.reduceMotion };
/** The galaxy unmounts this long after the content has settled back. */
const UNMOUNT_AFTER_MS = 250;

/** Spread onto the screen's ScrollView or FlatList, which must come from react-native-gesture-handler. */
export type GalaxyPullScrollProps = {
  onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  scrollEventThrottle: number;
  overScrollMode: 'never';
  simultaneousWith: ReturnType<typeof usePanGesture>;
};

/**
 * Pull-to-refresh that pulls the whole screen (header included) down to uncover the galaxy behind it, like a sheet
 * being lifted off the night sky. Pull all the way to the stop and release, and the content rests open while the
 * portal syncs, then settles back.
 *
 * The drag is a pan that is only enabled at the very top of the list, with Home's tab pager resting
 * on a tab. It starts after a few points of downward travel and fails on upward or sideways travel,
 * so the list scrolls (or the tabs swipe) as usual. While it's in play, the pager waits for it to fail
 * (`block`), and once it has taken over, nothing short of lifting the finger ends it, so a thumb that
 * arcs sideways mid-pull keeps pulling. It runs alongside the list's own scroll gesture, which can't
 * move past the top on Android anyway.
 *
 * Distances come from the finger's screen position, never from the gesture's own translation: that
 * is measured inside the view the gesture is attached to, and measuring inside a view that is itself
 * moving makes each frame fight the last. The detector also sits on the still outer view.
 * Everything moves on the UI thread; the galaxy is mounted only while uncovered.
 */
export function GalaxyPull({
  scope,
  header,
  children,
}: {
  scope: string;
  /** The screen's fixed header (title, filters): it slides down with the content, but doesn't scroll. */
  header?: ReactNode;
  children: (scroll: GalaxyPullScrollProps) => ReactNode;
}) {
  const pull = useSharedValue(0);
  const scrollY = useSharedValue(0);
  const startY = useSharedValue(0);
  const armed = useSharedValue(false);
  /** This pull is active: it stays enabled until the finger lifts, whatever else changes. */
  const pulling = useSharedValue(false);
  /** Content is resting open for a sync: no new pull until it settles. */
  const holding = useSharedValue(false);
  /** A sync is already running (from a pull, the app opening, or the timer): no pull until it ends. */
  const busy = useSharedValue(useAttendanceStore.getState().syncing);
  /**
   * Home's tab pager, when inside the tabs (other screens have none: its position stays 0). A pull
   * only starts with the pager resting exactly on a tab, and the pager waits for the pull to fail.
   */
  const tabs = useContext(TabActionsContext);
  const noPager = useSharedValue(0);
  const pagerPosition = tabs?.position ?? noPager;
  const pagerGesture = tabs?.pagerGesture;
  useEffect(
    () =>
      useAttendanceStore.subscribe((s) => {
        if (s.syncing !== busy.value) busy.value = s.syncing;
      }),
    [],
  );

  const [visible, setVisible] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const tick = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
  }, []);

  const sync = useCallback(async () => {
    try {
      await usePullRefreshStore.getState().start(scope);
    } finally {
      holding.value = false;
      pull.value = withSpring(0, SNAP);
    }
  }, [scope]);

  // Mount the galaxy as soon as the content starts to move, and drop it once it has settled back.
  const show = useCallback((on: boolean) => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = null;
    if (on) setVisible(true);
    else hideTimer.current = setTimeout(() => setVisible(false), UNMOUNT_AFTER_MS);
  }, []);
  useEffect(() => () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
  }, []);

  useAnimatedReaction(
    () => pull.value > 0.5,
    (now, before) => {
      if (now === before) return;
      scheduleOnRN(show, now);
    },
  );

  const canPull = useDerivedValue(() => {
    if (pulling.value) return true;
    const page = pagerPosition.value;
    return !holding.value && !busy.value && scrollY.value <= 1 && Math.abs(page - Math.round(page)) <= 0.002;
  });

  const pan = usePanGesture({
    enabled: canPull,
    maxPointers: 1,
    activeOffsetY: PULL_START,
    failOffsetY: -PULL_START,
    failOffsetX: [-PULL_FAIL_X, PULL_FAIL_X],
    // Outside Home's tabs there's no pager: undefined blocks nothing.
    block: pagerGesture,
    onActivate: (e) => {
      'worklet';
      pulling.value = true;
      // Measure the pull from here, so the content doesn't jump by the slop.
      startY.value = e.absoluteY;
      armed.value = false;
      scheduleOnRN(show, true);
    },
    onUpdate: (e) => {
      'worklet';
      const travel = Math.max(0, e.absoluteY - startY.value);
      // Follows the finger 1:1, with no added weight, and stops at HOLD; that stop (with a tick) is
      // the only place a release syncs.
      pull.value = Math.min(travel, HOLD);
      const nowArmed = travel >= HOLD;
      if (nowArmed !== armed.value) {
        armed.value = nowArmed;
        if (nowArmed) scheduleOnRN(tick);
      }
    },
    onDeactivate: (e) => {
      'worklet';
      pulling.value = false;
      // Interrupted (another gesture took over, the app lost focus): fold back, don't sync.
      if (armed.value && !e.canceled) {
        // Already resting at HOLD: nothing moves, the sync just starts.
        holding.value = true;
        pull.value = HOLD;
        scheduleOnRN(sync);
      } else {
        pull.value = withSpring(0, SNAP);
      }
      armed.value = false;
    },
    onFinalize: () => {
      'worklet';
      pulling.value = false;
      if (pull.value <= 0.5) scheduleOnRN(show, false);
    },
  });

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.value = e.nativeEvent.contentOffset.y;
  }, []);

  const contentStyle = useAnimatedStyle(() => ({ transform: [{ translateY: pull.value }] }));

  return (
    <GestureDetector gesture={pan}>
      <View style={styles.clip}>
        {visible ? <GalaxyBand scope={scope} pull={pull} holding={holding} /> : null}
        <Animated.View className="flex-1 bg-canvas" style={contentStyle}>
          {header}
          {children({ onScroll, scrollEventThrottle: 16, overScrollMode: 'never', simultaneousWith: pan })}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

/** Just the star (and, every 3rd pull, the Easter egg): the sync's progress shows in the header's pill. */
function GalaxyBand({ scope, pull, holding }: { scope: string; pull: SharedValue<number>; holding: SharedValue<boolean> }) {
  const open = usePullRefreshStore((s) => s.active && s.scope === scope);
  // Every 3rd pull brings the Easter egg, so it stays a surprise. pullCount counts the pull that's open.
  const egg = usePullRefreshStore((s) => s.active && s.scope === scope && isEggPull(s.pullCount));
  const reveal = useSharedValue(0);
  /** The star's animation follows the finger (one full turn over a full pull) until the sync starts. */
  const starProgress = useSharedValue(0);
  const [syncing, setSyncing] = useState(false);

  useAnimatedReaction(
    () => pull.value,
    (value) => {
      reveal.value = value / HOLD;
      starProgress.value = Math.min(Math.max(value / HOLD, 0), 1);
    },
  );
  // Released at the stop: the star plays on its own while the sync runs, and keeps playing as the
  // content folds away (rewinding it to follow the fold would jump mid-turn).
  useAnimatedReaction(
    () => holding.value,
    (now, before) => {
      if (now && !before) scheduleOnRN(setSyncing, true);
    },
  );
  useEffect(() => {
    if (!open) setSyncing(false);
  }, [open]);

  return (
    // Fixed behind the content, already laid out: the pull only uncovers it. The star sits in the
    // middle of the slice the content rests open at.
    <View pointerEvents={open ? 'auto' : 'none'} style={styles.band}>
      <GalaxyLoader variant="band" autoEgg={egg} reveal={reveal} bandFocus={HOLD} starProgress={syncing ? undefined : starProgress} />
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { flex: 1, overflow: 'hidden' },
  band: { position: 'absolute', top: 0, left: 0, right: 0, height: BAND, backgroundColor: SPACE },
});
