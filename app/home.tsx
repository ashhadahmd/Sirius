import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { Redirect, usePathname } from 'expo-router';
import PagerView, { type PagerViewProps } from 'react-native-pager-view';
import Animated, { useEvent, useSharedValue } from 'react-native-reanimated';
import { TabBar } from '../components/TabBar';
import { BiometricOffer } from '../components/BiometricOffer';
import { syncPortal } from '../services/portal/sync';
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

const DEFER_OTHER_TABS_MS = 150;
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
  const [othersMounted, setOthersMounted] = useState(false);

  useEffect(() => {
    if (isAuthenticated) syncPortal();
  }, [isAuthenticated]);

  useEffect(() => {
    const timer = setTimeout(() => setOthersMounted(true), DEFER_OTHER_TABS_MS);
    const updateTimer = setTimeout(() => useUpdateStore.getState().check(), UPDATE_CHECK_DELAY_MS);
    return () => {
      clearTimeout(timer);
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
    setOthersMounted(true);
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

  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;

  return (
    <TabsContext.Provider value={api}>
      <View className="flex-1 bg-canvas">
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
          }}
          onPageScrollStateChanged={(e) => setPagerBusy(e.nativeEvent.pageScrollState === 'dragging')}
        >
          {PAGES.map((Page, i) => (
            <View key={TABS[i].key} collapsable={false} className="flex-1 bg-canvas">
              {i === 0 || othersMounted ? <Page /> : null}
            </View>
          ))}
        </AnimatedPagerView>
        <TabBar index={index} position={position} onSelect={(i) => goTo(TABS[i].key)} />
      </View>
      <BiometricOffer />
    </TabsContext.Provider>
  );
}
