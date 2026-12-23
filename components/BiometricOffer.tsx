import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Fingerprint, ScanFace } from 'lucide-react-native';
import { useSecurityStore } from '../store/useSecurityStore';
import { useWelcomePending, useWelcomeStore } from '../store/useWelcomeStore';
import { authenticate, getBiometricSupport } from '../utils/biometrics';
import { useTheme } from '../theme/useTheme';
import { PressableScale } from './ui/PressableScale';
import { BottomSheet } from './ui/BottomSheet';

const OFFER_DELAY_MS = 900;

export function BiometricOffer() {
  const { colors } = useTheme();
  const offered = useSecurityStore((s) => s.offered);
  // One sheet at a time: the welcome goes first.
  const welcomePending = useWelcomePending();
  const welcomeOpen = useWelcomeStore((s) => s.open);
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    if (offered || welcomePending || welcomeOpen) return;
    let alive = true;
    const timer = setTimeout(async () => {
      const support = await getBiometricSupport();
      if (alive && support.available && !useSecurityStore.getState().offered) setLabel(support.label);
    }, OFFER_DELAY_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [offered, welcomePending, welcomeOpen]);

  const decline = () => {
    useSecurityStore.getState().markOffered();
    setLabel(null);
  };
  const enable = async () => {
    const ok = (await authenticate(`Turn on ${label} for Sirius`)) === 'ok';
    if (ok) useSecurityStore.getState().setBiometricLock(true);
    else useSecurityStore.getState().markOffered();
    setLabel(null);
  };

  const shown = useRef<string | null>(null);
  if (label) shown.current = label;
  const text = shown.current ?? '';
  const Icon = /face/i.test(text) ? ScanFace : Fingerprint;

  return (
    <BottomSheet visible={!!label} onClose={decline} backdropLabel="Not now">
      <View className="items-center px-1 pt-3">
        <View className="w-16 h-16 rounded-2xl bg-surface-2 items-center justify-center" style={{ borderCurve: 'continuous' }}>
          <Icon size={30} color={colors.foreground} strokeWidth={1.75} />
        </View>
        <Text className="text-foreground text-xl font-bold mt-5 text-center">Unlock Sirius with {text}?</Text>
        <Text className="text-muted text-sm mt-2 text-center leading-5">
          Keep your attendance and fees private. Sirius will ask for {text} when you open it. You can change this anytime in Profile.
        </Text>

        <PressableScale onPress={enable} accessibilityLabel={`Turn on ${text}`} style={{ marginTop: 24, alignSelf: 'stretch' }}>
          <View className="h-14 items-center justify-center bg-cta" style={{ borderRadius: 16, borderCurve: 'continuous' }}>
            <Text className="text-cta-foreground text-[15px] font-semibold">Turn on {text}</Text>
          </View>
        </PressableScale>
        <Pressable onPress={decline} accessibilityRole="button" className="mt-2 px-4 py-3">
          <Text className="text-muted font-medium">Not now</Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}
