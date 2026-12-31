import React, { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { ErrorBoundaryProps } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/useTheme';
import { useCopy } from '../utils/clipboard';
import { diagnostics } from '../utils/feedback';
import { reportCaughtCrash } from '../services/analytics';

/**
 * Shown instead of the app when a screen crashes while drawing (say, a portal page in a shape Sirius
 * didn't expect), so the student can try again instead of the app closing. It stands alone: the root
 * layout's providers aren't around it, so it uses only plain React Native views.
 */
export function CrashScreen({ error, retry }: ErrorBoundaryProps) {
  const { colors } = useTheme();
  const { copied, copy } = useCopy();
  // The error's name and message say where it broke; no stack, and nothing personal (see diagnostics()).
  const details = `${diagnostics()}\nCrash: ${error.name}: ${error.message}`.slice(0, 1500);
  // Sent once per crash (if the student shares usage), so it's seen without anyone having to copy it.
  useEffect(() => reportCaughtCrash(error), [error]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 32 }}>
        <Text style={{ color: colors.foreground, fontSize: 22, fontWeight: '600', marginBottom: 8 }}>Something went wrong</Text>
        <Text style={{ color: colors.muted, fontSize: 15, lineHeight: 22, marginBottom: 28 }}>
          This screen ran into a problem. Your saved data is safe. Try again, and if it keeps happening, copy the details into a bug report.
        </Text>
        <Pressable
          onPress={retry}
          accessibilityRole="button"
          style={({ pressed }) => ({ backgroundColor: colors.ctaBg, borderRadius: 14, paddingVertical: 14, alignItems: 'center', opacity: pressed ? 0.85 : 1 })}
        >
          <Text style={{ color: colors.ctaFg, fontSize: 16, fontWeight: '600' }}>Try again</Text>
        </Pressable>
        <Pressable
          onPress={() => copy(details, 'crash')}
          accessibilityRole="button"
          style={({ pressed }) => ({ paddingVertical: 14, alignItems: 'center', opacity: pressed ? 0.6 : 1 })}
        >
          <Text style={{ color: colors.primary, fontSize: 15, fontWeight: '500' }}>{copied === 'crash' ? 'Copied' : 'Copy diagnostic info'}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
