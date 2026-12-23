import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Fingerprint, ScanFace } from 'lucide-react-native';
import { useAuthStore } from '../store/useAuthStore';
import { useSecurityStore } from '../store/useSecurityStore';
import { useSignOutStore } from '../store/useSignOutStore';
import { waitForHydration } from '../store/hydration';
import * as ScreenCapture from 'expo-screen-capture';
import { authMessage, authenticate, getBiometricSupport, isAuthenticating } from '../utils/biometrics';
import { FADE_EXIT } from '../theme/motion';
import { useTheme } from '../theme/useTheme';
import { AmbientGlow } from './ui/AmbientGlow';
import { PressableScale } from './ui/PressableScale';
import { SiriusLogo } from './ui/SiriusLogo';

/** Coming back after being away at least this long asks again. */
const RELOCK_AFTER_MS = 60_000;

const lockWanted = () => useSecurityStore.getState().biometricLock && useAuthStore.getState().isAuthenticated;
const hydrated = () => useSecurityStore.persist.hasHydrated() && useAuthStore.persist.hasHydrated();

export function AppLockGate() {
  const { colors } = useTheme();
  // Locked from the first frame when the stores are already loaded, so data never shows before the lock.
  const [locked, setLocked] = useState(() => hydrated() && lockWanted());
  // Hides the screen while the app is in the background, so the app switcher doesn't show private data.
  const [covered, setCovered] = useState(false);
  const [label, setLabel] = useState('Face ID');
  const [busy, setBusy] = useState(false);
  /** Why the last try didn't unlock (too many tries, not recognised…); none after a plain cancel. */
  const [problem, setProblem] = useState<string | null>(null);
  const backgroundedAt = useRef<number | null>(null);

  const unlock = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    const support = await getBiometricSupport();
    setLabel(support.label);
    const result = await authenticate('Unlock Sirius');
    setBusy(false);
    if (result === 'ok') setLocked(false);
    else setProblem(authMessage(result, support.label));
  }, [busy]);

  useEffect(() => {
    let alive = true;
    Promise.all([waitForHydration(useSecurityStore), waitForHydration(useAuthStore)]).then(() => alive && setLocked(lockWanted()));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      // The biometric prompt itself makes the app inactive (and on some Android phones, background);
      // covering the screen then would flash the cover behind the prompt.
      if (state !== 'active' && !isAuthenticating()) setCovered(lockWanted());
      if (state === 'active') setCovered(false);
      if (state === 'background') backgroundedAt.current = Date.now();
      else if (state === 'active' && backgroundedAt.current !== null) {
        const away = Date.now() - backgroundedAt.current;
        backgroundedAt.current = null;
        if (away >= RELOCK_AFTER_MS && lockWanted()) setLocked(true);
      }
    });
    return () => sub.remove();
  }, []);

  const enabled = useSecurityStore((s) => s.biometricLock);
  const signedIn = useAuthStore((s) => s.isAuthenticated);
  useEffect(() => {
    if (!enabled || !signedIn) setLocked(false);
  }, [enabled, signedIn]);

  // With the lock on, Android keeps the app out of screenshots, screen recordings and the app
  // switcher's preview. The cover below comes too late for the preview on many phones, which take it
  // before the app hears it's leaving.
  const protect = enabled && signedIn;
  useEffect(() => {
    if (!protect) return;
    ScreenCapture.preventScreenCaptureAsync('app-lock').catch(() => {});
    return () => {
      ScreenCapture.allowScreenCaptureAsync('app-lock').catch(() => {});
    };
  }, [protect]);

  useEffect(() => {
    if (locked) unlock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked]);

  if (!locked) {
    if (!covered) return null;
    return (
      <View style={[StyleSheet.absoluteFill, { zIndex: 1000, elevation: 1000 }]} className="bg-canvas items-center justify-center">
        <SiriusLogo size={72} />
      </View>
    );
  }

  const Icon = /face/i.test(label) ? ScanFace : Fingerprint;
  // No fade in: the lock has to cover the screen at once. It fades out on unlock.
  return (
    <Animated.View exiting={FADE_EXIT} style={[StyleSheet.absoluteFill, { zIndex: 1000, elevation: 1000 }]} className="bg-canvas items-center justify-center px-10">
      <AmbientGlow center={{ x: 0.5, y: 0.4 }} radius={0.6} />
      <SiriusLogo size={72} />
      <Text className="text-foreground text-xl font-bold mt-8">Sirius is locked</Text>
      <Text className="text-muted text-sm mt-1.5 text-center">Unlock with {label} to see your data.</Text>
      {problem ? (
        <Text className="text-warn text-sm mt-3 text-center" accessibilityLiveRegion="polite">
          {problem}
        </Text>
      ) : null}

      <PressableScale onPress={unlock} disabled={busy} accessibilityLabel={`Unlock with ${label}`} style={{ marginTop: 28, alignSelf: 'stretch' }}>
        <View className="h-14 flex-row items-center justify-center bg-cta" style={{ borderRadius: 16, borderCurve: 'continuous', opacity: busy ? 0.6 : 1 }}>
          <Icon size={20} color={colors.ctaFg} strokeWidth={2} />
          <Text className="text-cta-foreground text-[15px] font-semibold ml-2">Unlock</Text>
        </View>
      </PressableScale>

      <Pressable
        onPress={() => useSignOutStore.getState().open()}
        accessibilityRole="button"
        className="mt-4 px-3 py-2"
      >
        <Text className="text-muted font-medium">Sign out</Text>
      </Pressable>
    </Animated.View>
  );
}
