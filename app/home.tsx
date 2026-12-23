import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { Redirect, useIsFocused, usePathname } from 'expo-router';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { ReduceMotion, cancelAnimation, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, type WithSpringConfig } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { TabBar } from '../components/TabBar';
import { useTopInset } from '../components/ui/Screen';
import { BiometricOffer } from '../components/BiometricOffer';
import { BehindSheets } from '../components/ui/BottomSheet';
import { useWelcomeAutoOpen } from '../components/WelcomeSheet';
import { useAutoSync } from '../services/portal/autoSync';
import { useAuthStore } from '../store/useAuthStore';
import { useUpdateStore } from '../store/useUpdateStore';
import { isNavigationLocked, setPagerBusy, subscribeNavigationLock } from '../utils/navigation';
import { TABS, TabActionsContext, TabStateContext, type CoursesParams, type TabActions, type TabKey, type TabState } from '../screens/tabs';
import HomeScreen from '../screens/HomeScreen';
import TimetableScreen from '../screens/TimetableScreen';
import CoursesScreen from '../screens/CoursesScreen';
import ProfileScreen from '../screens/ProfileScreen';

const PAGES = [HomeScreen, TimetableScreen, CoursesScreen, ProfileScreen];
const LAST_PAGE = PAGES.length - 1;

/** The other tabs mount one at a time once Home's entrance has played, so they never cost it a frame. */
const FIRST_TAB_DELAY_MS = 400;
const NEXT_TAB_DELAY_MS = 150;
const UPDATE_CHECK_DELAY_MS = 2000;

/** Sideways travel before a drag becomes a tab swipe; vertical travel past FAIL_Y first makes it a scroll. */
const SWIPE_START_X = 12;
const SWIPE_FAIL_Y = 8;
/** A flick at least this fast (pt/s) turns the page even on a short drag. */
const FLING_VELOCITY = 350;
/** Resistance when dragging past the first or last tab. */
const EDGE_RESISTANCE = 0.22;

/** Critically damped: settles crisply with no overshoot. */
const PAGER_SPRING: WithSpringConfig = {
  stiffness: 320,
  damping: 36,
  mass: 1,
  overshootClamping: true,
  reduceMotion: ReduceMotion.System,
};

/**
 * Home's four tabs side by side on one track, moved by a Gesture Handler pan on the UI thread. It
 * shares one gesture arena with each tab's pull-to-refresh and scroll views, so exactly one of them
 * wins every touch, and it always finishes on a tab (even when interrupted).
 */
export default function HomeTabs() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const { width: windowWidth } = useWindowDimensions();
  const [layoutWidth, setLayoutWidth] = useState(windowWidth);
  const pageWidth = useSharedValue(windowWidth);

  /** Continuous page position, 0 to 3, on the UI thread (the tab bar and pull read it too). */
  const position = useSharedValue(0);
  const dragStart = useSharedValue(0);

  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const [coursesParams, setCoursesParams] = useState<CoursesParams>({});
  const [mounted, setMounted] = useState(1);

  useAutoSync(isAuthenticated);
  const topInset = useTopInset();

  useEffect(() => {
    if (windowWidth > 0) {
      pageWidth.value = windowWidth;
      setLayoutWidth(windowWidth);
    }
  }, [windowWidth]);

  useEffect(() => {
    const timers = PAGES.slice(1).map((_, i) =>
      setTimeout(() => setMounted((n) => Math.max(n, i + 2)), FIRST_TAB_DELAY_MS + i * NEXT_TAB_DELAY_MS),
    );
    const updateTimer = setTimeout(() => useUpdateStore.getState().check(), UPDATE_CHECK_DELAY_MS);
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(updateTimer);
    };
  }, []);

  const onContainerLayout = useCallback((e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - pageWidth.value) > 0.5) {
      pageWidth.value = w;
      setLayoutWidth(w);
    }
  }, []);

  const mountAll = useCallback(() => setMounted(PAGES.length), []);

  const commitPage = useCallback((target: number) => {
    indexRef.current = target;
    setIndex(target);
    setMounted(PAGES.length);
  }, []);

  /**
   * Home only takes input while it's the screen in front and nothing is being pushed over it: a swipe
   * or tab tap that lands while a course is opening would otherwise switch tabs behind it, and Back
   * would return to the wrong tab.
   */
  const focused = useIsFocused();
  const homeFocused = useSharedValue(focused);
  const navLocked = useSharedValue(isNavigationLocked());
  useEffect(() => {
    homeFocused.value = focused;
  }, [focused]);
  useEffect(
    () =>
      subscribeNavigationLock((pushing) => {
        navLocked.value = pushing;
      }),
    [],
  );
  const swipeEnabled = useDerivedValue(() => homeFocused.value && !navLocked.value);

  /** Slides to a tab, marking the pager busy until it has fully settled (an interrupted slide doesn't clear it). */
  const slideTo = useCallback((target: number, velocity = 0) => {
    'worklet';
    position.value = withSpring(target, { ...PAGER_SPRING, velocity }, (finished) => {
      if (finished) scheduleOnRN(setPagerBusy, false);
    });
  }, []);

  const goTo = useCallback(
    (tab: TabKey, params?: CoursesParams) => {
      const target = TABS.findIndex((t) => t.key === tab);
      if (target < 0 || isNavigationLocked()) return;
      if (params) setCoursesParams(params);
      cancelAnimation(position);
      commitPage(target);
      setPagerBusy(true);
      slideTo(target);
    },
    [commitPage, slideTo],
  );

  const pagerPan = usePanGesture({
    enabled: swipeEnabled,
    maxPointers: 1,
    activeOffsetX: [-SWIPE_START_X, SWIPE_START_X],
    failOffsetY: [-SWIPE_FAIL_Y, SWIPE_FAIL_Y],
    onActivate: () => {
      'worklet';
      cancelAnimation(position);
      dragStart.value = position.value;
      scheduleOnRN(mountAll);
      scheduleOnRN(setPagerBusy, true);
    },
    onUpdate: (e) => {
      'worklet';
      if (pageWidth.value <= 0) return;
      const raw = dragStart.value - e.translationX / pageWidth.value;
      if (raw < 0) position.value = raw * EDGE_RESISTANCE;
      else if (raw > LAST_PAGE) position.value = LAST_PAGE + (raw - LAST_PAGE) * EDGE_RESISTANCE;
      else position.value = raw;
    },
    // Only fires for a swipe that actually started (never for taps or scrolls), on release or when
    // interrupted, with the platform's own measure of the finger's speed at lift-off.
    onDeactivate: (e) => {
      'worklet';
      const width = pageWidth.value || 1;
      const current = position.value;
      let target: number;
      if (e.canceled) {
        // Interrupted (a screen opening, another gesture taking over): back to the tab the swipe
        // started from. Only a real release ever switches tabs.
        target = Math.round(dragStart.value);
      } else {
        // A quick flick turns the page even after a short drag; otherwise settle on the nearest tab.
        const v = e.velocityX;
        target = Math.abs(v) > FLING_VELOCITY ? (v < 0 ? Math.floor(current) + 1 : Math.ceil(current) - 1) : Math.round(current);
      }
      target = Math.max(0, Math.min(LAST_PAGE, target));
      slideTo(target, e.canceled ? 0 : -e.velocityX / width);
      scheduleOnRN(commitPage, target);
    },
  });

  const trackStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -position.value * pageWidth.value }],
  }));

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (pathnameRef.current !== '/home' || indexRef.current === 0) return false;
      goTo(TABS[0].key);
      return true;
    });
    return () => sub.remove();
  }, [goTo]);

  // The gesture object is rebuilt on every render, but a pull only needs its handler tag, which stays
  // the same: keeping the first one holds the actions steady, so a tab switch doesn't re-render them.
  const pagerGesture = useRef(pagerPan).current;
  const actions = useMemo<TabActions>(() => ({ position, pagerGesture, goTo }), [position, pagerGesture, goTo]);
  const state = useMemo<TabState>(() => ({ index, coursesParams }), [index, coursesParams]);

  useWelcomeAutoOpen();
  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;

  return (
    <TabActionsContext.Provider value={actions}>
    <TabStateContext.Provider value={state}>
      {/* The status bar inset is applied once here: a SafeAreaView inside each page would get it late on Android and jump. */}
      {/* No touches reach the tabs (swipes, pulls, the tab bar) while another screen covers Home. */}
      <View className="flex-1 bg-canvas" style={{ paddingTop: topInset }} pointerEvents={focused ? 'auto' : 'none'}>
        {/* Hidden from screen readers while the biometric offer (or any sheet) is open over it. */}
        <BehindSheets layer="screen">
        <GestureDetector gesture={pagerPan}>
          <View className="flex-1 overflow-hidden" onLayout={onContainerLayout}>
            <Animated.View style={[{ flex: 1, flexDirection: 'row', width: layoutWidth * PAGES.length }, trackStyle]}>
              {PAGES.map((Page, i) => (
                <View key={TABS[i].key} collapsable={false} className="bg-canvas" style={{ width: layoutWidth }}>
                  {i < mounted ? <Page /> : null}
                </View>
              ))}
            </Animated.View>
          </View>
        </GestureDetector>
        <TabBar index={index} position={position} onSelect={(i) => goTo(TABS[i].key)} />
        </BehindSheets>
      </View>
      <BiometricOffer />
    </TabStateContext.Provider>
    </TabActionsContext.Provider>
  );
}
