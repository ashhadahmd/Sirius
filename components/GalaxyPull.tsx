import React, { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { GestureDetector, GestureStateManager, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import * as Haptics from 'expo-haptics';
import { useAttendanceStore } from '../store/useAttendanceStore';
import { isEggPull, usePullRefreshStore } from '../store/usePullRefreshStore';
import { SPRING } from '../theme/motion';
import { GalaxyLoader, SPACE } from './ui/GalaxyLoader';
import { TabsContext } from '../screens/tabs';

/** Pull this far (after the rubber band) to sync on release. */
const THRESHOLD = 88;
/** Where the content rests open after a pull, and also the furthest it can be pulled: a hard stop, approached smoothly, so releasing never springs it back up. */
const HOLD = 128;
const MAX_PULL = HOLD;
/** Exactly as tall as the furthest pull, so the galaxy is laid out for the space it can ever show. */
const BAND = MAX_PULL;
/** Finger travel before the drag is judged: down and mostly vertical is a pull, anything else isn't. */
const SLOP = 8;
/**
 * A downward drag at the top becomes a pull after this much travel: half Android's 8 dp touch slop,
 * so the pull claims the touch before the tab pager can start a sideways drag on a slightly
 * diagonal swipe (once the pull is active, the pager gets cancelled for the rest of that touch).
 */
const PULL_SLOP = 4;
/** Snapping open to HOLD and closing again: quick and without overshoot, so it feels locked in place. */
const SNAP = { duration: 180, dampingRatio: 1, reduceMotion: SPRING.gentle.reduceMotion };
/** Downward travel at which the galaxy starts mounting, a moment before the pull is confirmed. */
const PREWARM = 2;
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
 * being lifted off the night sky. Release past the threshold and the content rests open while the
 * portal syncs, then settles back.
 *
 * The drag is a pan that only takes over at the very top of the list, when the first few points of
 * travel are downward and more vertical than sideways; otherwise it fails and the list scrolls (or the
 * pager swipes) as usual. Once it has taken over, nothing short of lifting the finger ends it, so a
 * thumb that arcs sideways mid-pull keeps pulling. It runs alongside the list's own scroll gesture,
 * which can't move past the top on Android anyway.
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
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const armed = useSharedValue(false);
  const decided = useSharedValue(false);
  const warmed = useSharedValue(false);
  /** Content is resting open for a sync: no new pull until it settles. */
  const holding = useSharedValue(false);
  /** A sync is already running (from a pull, the app opening, or the timer): no pull until it ends. */
  const busy = useSharedValue(useAttendanceStore.getState().syncing);
  /**
   * Home's tab pager position, read on the UI thread with no delay (screens outside the tabs have no
   * pager: it stays 0). A pull only starts with the pager resting exactly on a tab, and gives way if
   * the pager starts moving. The pager itself is never switched off: switching it off mid-swipe
   * froze it between two tabs.
   */
  const noPager = useSharedValue(0);
  const pagerPosition = useContext(TabsContext)?.position ?? noPager;
  /** The tabs started sliding during this pull: fold back without syncing. */
  const yielded = useSharedValue(false);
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

  const pan = usePanGesture({
    manualActivation: true,
    onTouchesDown: (e) => {
      'worklet';
      const touch = e.allTouches[0];
      if (!touch || holding.value || busy.value) {
        GestureStateManager.fail(e.handlerTag);
        return;
      }
      const page = pagerPosition.value;
      if (Math.abs(page - Math.round(page)) > 0.002) {
        GestureStateManager.fail(e.handlerTag);
        return;
      }
      yielded.value = false;
      startX.value = touch.absoluteX;
      startY.value = touch.absoluteY;
      decided.value = false;
      warmed.value = false;
    },
    onTouchesMove: (e) => {
      'worklet';
      if (decided.value) return;
      const touch = e.allTouches[0];
      if (!touch) return;
      const dx = touch.absoluteX - startX.value;
      const dy = touch.absoluteY - startY.value;
      // Read the scroll position as late as possible: right after a fling it can lag a frame or two.
      if (scrollY.value > 1) {
        decided.value = true;
        GestureStateManager.fail(e.handlerTag);
        return;
      }
      if (!warmed.value && dy > PREWARM && dy > Math.abs(dx)) {
        warmed.value = true;
        scheduleOnRN(show, true);
      }
      // Mostly downward: claim it early, before the tab pager can grab a sideways drift.
      const downward = dy >= PULL_SLOP && dy > Math.abs(dx);
      if (!downward && Math.abs(dx) < SLOP && dy > -PULL_SLOP) return;
      decided.value = true;
      const page = pagerPosition.value;
      if (downward && Math.abs(page - Math.round(page)) <= 0.002) {
        // Measure the pull from here, so the content doesn't jump by the slop.
        startY.value = touch.absoluteY;
        GestureStateManager.activate(e.handlerTag);
      } else {
        GestureStateManager.fail(e.handlerTag);
      }
    },
    onUpdate: (e) => {
      'worklet';
      const page = pagerPosition.value;
      if (yielded.value || Math.abs(page - Math.round(page)) > 0.002) {
        // The tabs are sliding: let them have it, and fold the pull away.
        yielded.value = true;
        armed.value = false;
        pull.value = withSpring(0, SNAP);
        return;
      }
      const travel = Math.max(0, e.absoluteY - startY.value);
      // Follows the finger 1:1 at first, then gets heavier and stops at MAX_PULL (about 105 points of
      // finger travel reach the threshold).
      const next = MAX_PULL * Math.tanh(travel / MAX_PULL);
      pull.value = next;
      const nowArmed = next >= THRESHOLD;
      if (nowArmed !== armed.value) {
        armed.value = nowArmed;
        if (nowArmed) scheduleOnRN(tick);
      }
    },
    onDeactivate: (e) => {
      'worklet';
      // Interrupted (another gesture took over, the app lost focus): fold back, don't sync.
      if (armed.value && !e.canceled && !yielded.value) {
        holding.value = true;
        pull.value = withSpring(HOLD, SNAP);
        scheduleOnRN(sync);
      } else {
        pull.value = withSpring(0, SNAP);
      }
      armed.value = false;
    },
    onFinalize: () => {
      'worklet';
      // A touch that warmed the galaxy but never became a pull: let it unmount again.
      if (warmed.value && pull.value <= 0.5) scheduleOnRN(show, false);
      warmed.value = false;
    },
  });

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.value = e.nativeEvent.contentOffset.y;
  }, []);

  const contentStyle = useAnimatedStyle(() => ({ transform: [{ translateY: pull.value }] }));

  return (
    <GestureDetector gesture={pan}>
      <View style={styles.clip}>
        {visible ? <GalaxyBand scope={scope} pull={pull} /> : null}
        <Animated.View className="flex-1 bg-canvas" style={contentStyle}>
          {header}
          {children({ onScroll, scrollEventThrottle: 16, overScrollMode: 'never', simultaneousWith: pan })}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

/** Just the star (and, every 3rd pull, the Easter egg): the sync's progress shows in the header's pill. */
function GalaxyBand({ scope, pull }: { scope: string; pull: SharedValue<number> }) {
  const open = usePullRefreshStore((s) => s.active && s.scope === scope);
  // Every 3rd pull brings the Easter egg, so it stays a surprise. pullCount counts the pull that's open.
  const egg = usePullRefreshStore((s) => s.active && s.scope === scope && isEggPull(s.pullCount));
  const reveal = useSharedValue(0);

  useAnimatedReaction(
    () => pull.value,
    (value) => {
      reveal.value = value / THRESHOLD;
    },
  );

  return (
    // Fixed behind the content, already laid out: the pull only uncovers it. The star sits in the
    // middle of the slice the content rests open at.
    <View pointerEvents={open ? 'auto' : 'none'} style={styles.band}>
      <GalaxyLoader variant="band" autoEgg={egg} reveal={reveal} bandFocus={HOLD} />
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { flex: 1, overflow: 'hidden' },
  band: { position: 'absolute', top: 0, left: 0, right: 0, height: BAND, backgroundColor: SPACE },
});
