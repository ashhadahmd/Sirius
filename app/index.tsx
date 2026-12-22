import React, { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthStore } from '../store/useAuthStore';
import { waitForAllStores } from '../store/hydration';
import * as SplashScreen from 'expo-splash-screen';
import Animated from 'react-native-reanimated';
import { FADE_ENTER } from '../theme/motion';
import { GalaxyLoader } from '../components/ui/GalaxyLoader';

// Keys left behind by the edusmartz-era login.
const LEGACY_KEYS = ['ssuet_cookie_jar', 'remember_me'];

type Destination = 'tabs' | 'login';

async function bootstrap(): Promise<Destination> {
  AsyncStorage.multiRemove(LEGACY_KEYS).catch(() => {});
  await waitForAllStores();
  // Cookies are restored by PortalBridgeHost before the portal page loads, so Home opens at once on cached data.
  return useAuthStore.getState().isAuthenticated ? 'tabs' : 'login';
}

const SPLASH_FAILSAFE_MS = 4000;
const hideSplash = () => SplashScreen.hideAsync().catch(() => {});

const STATUS_DELAY_MS = 500;

export default function Index() {
  const [destination, setDestination] = useState<Destination | null>(null);
  const [showStatus, setShowStatus] = useState(false);

  useEffect(() => {
    bootstrap().then(setDestination);
    const timer = setTimeout(() => setShowStatus(true), STATUS_DELAY_MS);
    const failsafe = setTimeout(hideSplash, SPLASH_FAILSAFE_MS);
    return () => {
      clearTimeout(timer);
      clearTimeout(failsafe);
    };
  }, []);

  useEffect(() => {
    if (destination) requestAnimationFrame(() => hideSplash());
  }, [destination]);

  if (destination === 'tabs') return <Redirect href="/home" />;
  if (destination === 'login') return <Redirect href="/(auth)/login" />;

  // Usually hidden behind the splash screen; seen only when hydration is slow.
  return (
    <Animated.View entering={FADE_ENTER} style={{ flex: 1 }}>
      <GalaxyLoader variant="fullscreen" title={showStatus ? 'Opening Sirius' : undefined} />
    </Animated.View>
  );
}
