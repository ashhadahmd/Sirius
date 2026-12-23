import React, { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { usePathname } from 'expo-router';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CircleAlert, GlobeOff, WifiOff } from 'lucide-react-native';
import { useToastStore } from '../store/useToastStore';
import { FADE_ENTER, FADE_EXIT } from '../theme/motion';
import { useTheme } from '../theme/useTheme';

const SHOW_MS = 4000;
/** The floating tab bar on /home: its height plus its gap above the bottom inset (see TabBar). */
const TAB_BAR_HEIGHT = 64;

/** Explains a failed pull-to-refresh on any screen; tap to dismiss, gone by itself after 4 s. */
export function SyncErrorToast() {
  const message = useToastStore((s) => s.message);
  const kind = useToastStore((s) => s.kind);
  const id = useToastStore((s) => s.id);
  const hide = useToastStore((s) => s.hide);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const onTabs = usePathname() === '/home';

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(hide, SHOW_MS);
    return () => clearTimeout(timer);
  }, [id, message]);

  if (!message) return null;
  const bottom = onTabs ? Math.max(insets.bottom, 16) + 4 + TAB_BAR_HEIGHT + 12 : insets.bottom + 16;

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 20, right: 20, bottom, zIndex: 900, elevation: 900 }}>
      <Animated.View key={id} entering={FADE_ENTER} exiting={FADE_EXIT}>
        <Pressable
          onPress={hide}
          accessibilityRole="alert"
          accessibilityLabel={`${message}. Tap to dismiss.`}
          accessibilityLiveRegion="assertive"
          className="flex-row items-center bg-surface border border-border px-4 py-3"
          style={{
            borderRadius: 18,
            borderCurve: 'continuous',
            shadowColor: '#000',
            shadowOpacity: 0.12,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 6 },
            elevation: 8,
          }}
        >
          {kind === 'offline' ? (
            <WifiOff size={18} color={colors.muted} strokeWidth={2.25} />
          ) : kind === 'limited' ? (
            <GlobeOff size={18} color={colors.muted} strokeWidth={2.25} />
          ) : (
            <CircleAlert size={18} color={colors.warn} strokeWidth={2.25} />
          )}
          <Text className="flex-1 ml-3 text-foreground text-[13px] font-medium leading-[18px]" numberOfLines={3}>
            {message}
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}
