import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Animated from 'react-native-reanimated';
import { Fingerprint, ScanFace } from 'lucide-react-native';
import { useAuthStore } from '../store/useAuthStore';
import { useSecurityStore } from '../store/useSecurityStore';
import { signOutCompletely } from '../store/signOutCompletely';
import { waitForHydration } from '../store/hydration';
import { authenticate, getBiometricSupport } from '../utils/biometrics';
import { FADE_ENTER, FADE_EXIT } from '../theme/motion';
import { useTheme } from '../theme/useTheme';
import { AmbientGlow } from './ui/AmbientGlow';
import { PressableScale } from './ui/PressableScale';
import { SiriusLogo } from './ui/SiriusLogo';

/** Coming back after being away at least this long asks again. */
const RELOCK_AFTER_MS = 60_000;

const lockWanted = () => useSecurityStore.getState().biometricLock && useAuthStore.getState().isAuthenticated;

export function AppLockGate() {
  const { colors } = useTheme();
  const [locked, setLocked] = useState(false);
  const [label, setLabel] = useState('Face ID');
  const [busy, setBusy] = useState(false);
  const backgroundedAt = useRef<number | null>(null);

  const unlock = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    const support = await getBiometricSupport();
    setLabel(support.label);
    const ok = await authenticate('Unlock Sirius');
    setBusy(false);
    if (ok) setLocked(false);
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

  useEffect(() => {
    if (locked) unlock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked]);

  if (!locked) return null;

  const Icon = /face/i.test(label) ? ScanFace : Fingerprint;
  return (
    <Animated.View entering={FADE_ENTER} exiting={FADE_EXIT} style={[StyleSheet.absoluteFill, { zIndex: 1000, elevation: 1000 }]} className="bg-canvas items-center justify-center px-10">
      <AmbientGlow center={{ x: 0.5, y: 0.4 }} radius={0.6} />
      <SiriusLogo size={72} />
      <Text className="text-foreground text-xl font-bold mt-8">Sirius is locked</Text>
      <Text className="text-muted text-sm mt-1.5 text-center">Unlock with {label} to see your data.</Text>

      <PressableScale onPress={unlock} disabled={busy} accessibilityLabel={`Unlock with ${label}`} style={{ marginTop: 28, alignSelf: 'stretch' }}>
        <View className="h-14 flex-row items-center justify-center bg-cta" style={{ borderRadius: 16, borderCurve: 'continuous', opacity: busy ? 0.6 : 1 }}>
          <Icon size={20} color={colors.ctaFg} strokeWidth={2} />
          <Text className="text-cta-foreground text-[15px] font-semibold ml-2">Unlock</Text>
        </View>
      </PressableScale>

      <Pressable
        onPress={async () => {
          await signOutCompletely();
          setLocked(false);
          router.replace('/(auth)/login');
        }}
        accessibilityRole="button"
        className="mt-4 px-3 py-2"
      >
        <Text className="text-muted font-medium">Sign out</Text>
      </Pressable>
    </Animated.View>
  );
}
