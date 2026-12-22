import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { Redirect, usePathname } from 'expo-router';
import PagerView, { type PagerViewProps } from 'react-native-pager-view';
import Animated, { useEvent, useSharedValue } from 'react-native-reanimated';
import { TabBar } from '../components/TabBar';
import { useTopInset } from '../components/ui/Screen';
import { BiometricOffer } from '../components/BiometricOffer';
import { useWelcomeAutoOpen } from '../components/WelcomeSheet';
import { useAutoSync } from '../services/portal/autoSync';
import { useAuthStore } from '../store/useAuthStore';
import { useUpdateStore } from '../store/useUpdateStore';
import { setPagerBusy } from '../utils/navigation';
import { TABS, TabsContext, type CoursesParams, type TabKey, type TabsApi } from '../screens/tabs';
import HomeScreen from '../screens/HomeScreen';
import TimetableScreen from '../screens/TimetableScreen';
import CoursesScreen from '../screens/CoursesScreen';
import ProfileScreen from '../screens/ProfileScreen';

const AnimatedPagerView = Animated.createAnimatedComponent(PagerView);

const PAGES = [HomeScreen, TimetableScreen, CoursesScreen, ProfileScreen];

/** The other tabs mount one at a time once Home's entrance has played, so they never cost it a frame. */
const FIRST_TAB_DELAY_MS = 400;
const NEXT_TAB_DELAY_MS = 150;
const UPDATE_CHECK_DELAY_MS = 2000;

type PageScrollEvent = { position: number; offset: number };

export default function HomeTabs() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const pager = useRef<PagerView>(null);
  const position = useSharedValue(0);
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
    const timers = PAGES.slice(1).map((_, i) =>
      setTimeout(() => setMounted((n) => Math.max(n, i + 2)), FIRST_TAB_DELAY_MS + i * NEXT_TAB_DELAY_MS),
    );
    const updateTimer = setTimeout(() => useUpdateStore.getState().check(), UPDATE_CHECK_DELAY_MS);
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(updateTimer);
    };
  }, []);

  const onPageScroll = useEvent<PageScrollEvent>(
    (e) => {
      'worklet';
      position.value = e.position + e.offset;
    },
    ['onPageScroll'],
  );

  const goTo = useCallback((tab: TabKey, params?: CoursesParams) => {
    const target = TABS.findIndex((t) => t.key === tab);
    if (target < 0) return;
    if (params) setCoursesParams(params);
    setMounted(PAGES.length);
    pager.current?.setPage(target);
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (pathnameRef.current !== '/home' || indexRef.current === 0) return false;
      pager.current?.setPage(0);
      return true;
    });
    return () => sub.remove();
  }, []);

  const api = useMemo<TabsApi>(() => ({ index, position, goTo, coursesParams }), [index, position, goTo, coursesParams]);

  useWelcomeAutoOpen();
  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;

  return (
    <TabsContext.Provider value={api}>
      {/* The status bar inset is applied once here: a SafeAreaView inside each page would get it late on Android and jump. */}
      <View className="flex-1 bg-canvas" style={{ paddingTop: topInset }}>
        <AnimatedPagerView
          ref={pager}
          style={{ flex: 1 }}
          initialPage={0}
          offscreenPageLimit={TABS.length - 1}
          keyboardDismissMode="on-drag"
          onPageScroll={onPageScroll as unknown as PagerViewProps['onPageScroll']}
          onPageSelected={(e) => {
            indexRef.current = e.nativeEvent.position;
            setIndex(e.nativeEvent.position);
            setMounted(PAGES.length);
          }}
          onPageScrollStateChanged={(e) => setPagerBusy(e.nativeEvent.pageScrollState === 'dragging')}
        >
          {PAGES.map((Page, i) => (
            <View key={TABS[i].key} collapsable={false} className="flex-1 bg-canvas">
              {i < mounted ? <Page /> : null}
            </View>
          ))}
        </AnimatedPagerView>
        <TabBar index={index} position={position} onSelect={(i) => goTo(TABS[i].key)} />
      </View>
      <BiometricOffer />
    </TabsContext.Provider>
  );
}
