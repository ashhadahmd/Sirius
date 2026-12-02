import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Redirect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthStore } from '../store/useAuthStore';
import { waitForAllStores } from '../store/hydration';
import * as SplashScreen from 'expo-splash-screen';
import { restoreSavedSession } from '../services/portal/auth';
import Animated from 'react-native-reanimated';
import { FADE_ENTER } from '../theme/motion';
import { AmbientGlow } from '../components/ui/AmbientGlow';
import { SiriusLoader } from '../components/ui/SiriusLoader';

// Keys left behind by the edusmartz-era login.
const LEGACY_KEYS = ['ssuet_cookie_jar', 'remember_me'];

type Destination = 'tabs' | 'login';

async function bootstrap(): Promise<Destination> {
  AsyncStorage.multiRemove(LEGACY_KEYS).catch(() => {});
  await waitForAllStores();
  if (!useAuthStore.getState().isAuthenticated) return 'login';
  await restoreSavedSession();
  return 'tabs';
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

  return (
    <View className="flex-1 bg-canvas items-center justify-center overflow-hidden px-10">
      <AmbientGlow center={{ x: 0.5, y: 0.42 }} radius={0.6} />
      <Animated.View entering={FADE_ENTER} className="items-center" accessible accessibilityLabel="Sirius, loading">
        <SiriusLoader size={88} />
      </Animated.View>
      <View className="h-20 items-center justify-end">
        {showStatus && (
          <Animated.Text entering={FADE_ENTER} className="text-muted text-sm">
            Restoring your session
          </Animated.Text>
        )}
      </View>
    </View>
  );
}
