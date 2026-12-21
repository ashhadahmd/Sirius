import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { LogOut } from 'lucide-react-native';
import { signOutCompletely } from '../store/signOutCompletely';
import { useSignOutStore } from '../store/useSignOutStore';
import { useTheme } from '../theme/useTheme';
import { BottomSheet } from './ui/BottomSheet';
import { PressableScale } from './ui/PressableScale';

/**
 * Confirms sign-out, from Profile or the lock screen. Mounted once at the root so it sits above
 * the tab bar and the lock screen, and doesn't move with the tab pager.
 */
export function SignOutSheet() {
  const { colors } = useTheme();
  const visible = useSignOutStore((s) => s.visible);
  const close = useSignOutStore((s) => s.close);
  const [busy, setBusy] = useState(false);

  const cancel = () => {
    if (!busy) close();
  };
  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await signOutCompletely();
      router.replace('/(auth)/login');
    } finally {
      close();
      setBusy(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={cancel} backdropLabel="Cancel" zIndex={1100}>
      <View className="items-center px-1 pt-3">
        <View className="w-16 h-16 rounded-2xl bg-danger/10 items-center justify-center" style={{ borderCurve: 'continuous' }}>
          <LogOut size={28} color={colors.danger} strokeWidth={1.75} />
        </View>
        <Text className="text-foreground text-xl font-bold mt-5 text-center">Sign out of Sirius?</Text>
        <Text className="text-muted text-sm mt-2 text-center leading-5">
          Your saved portal data and PDFs will be removed from this phone. You'll sign in with Microsoft again next time.
        </Text>

        <PressableScale
          onPress={confirm}
          disabled={busy}
          accessibilityLabel="Sign out"
          accessibilityState={{ disabled: busy, busy }}
          style={{ marginTop: 24, alignSelf: 'stretch' }}
        >
          <View className="h-14 items-center justify-center bg-danger" style={{ borderRadius: 16, borderCurve: 'continuous' }}>
            {busy ? <ActivityIndicator color={colors.ctaFg} /> : <Text className="text-cta-foreground text-[15px] font-semibold">Sign out</Text>}
          </View>
        </PressableScale>
        <Pressable onPress={cancel} disabled={busy} accessibilityRole="button" className="mt-2 px-4 py-3">
          <Text className="text-muted font-medium">Cancel</Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}
