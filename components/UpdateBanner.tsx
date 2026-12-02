import React from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Download, X } from 'lucide-react-native';
import { CURRENT_VERSION, RELEASES_PAGE_URL } from '../services/updateService';
import { useUpdateStore } from '../store/useUpdateStore';
import { FADE_ENTER, FADE_EXIT, LAYOUT_TRANSITION } from '../theme/motion';
import { useTheme } from '../theme/useTheme';
import { PressableScale } from './ui/PressableScale';
import { SurfaceCard } from './ui/SurfaceCard';

export function UpdateBanner() {
  const { colors } = useTheme();
  const available = useUpdateStore((s) => s.available);
  const dismissed = useUpdateStore((s) => s.dismissed);
  if (!available || dismissed) return null;

  return (
    <Animated.View entering={FADE_ENTER} exiting={FADE_EXIT} layout={LAYOUT_TRANSITION}>
      <SurfaceCard className="flex-row items-center pl-4 pr-2 py-3">
        <View className="w-9 h-9 rounded-[10px] bg-surface-2 items-center justify-center mr-3" style={{ borderCurve: 'continuous' }}>
          <Download size={18} color={colors.foreground} />
        </View>
        <View className="flex-1 mr-2" accessible accessibilityLabel={`Update available: version ${available}`}>
          <Text className="text-foreground text-[15px] font-semibold">Update available</Text>
          <Text className="text-muted text-[13px] mt-0.5" style={{ fontVariant: ['tabular-nums'] }}>
            v{CURRENT_VERSION} → v{available}
          </Text>
        </View>
        <PressableScale onPress={() => Linking.openURL(RELEASES_PAGE_URL)} accessibilityLabel={`Download version ${available}`} hitSlop={10}>
          <View className="rounded-full bg-cta px-3.5 py-2">
            <Text className="text-cta-foreground text-xs font-semibold">Download</Text>
          </View>
        </PressableScale>
        <Pressable
          onPress={() => useUpdateStore.getState().dismiss()}
          accessibilityRole="button"
          accessibilityLabel="Hide until next launch"
          hitSlop={10}
          className="w-9 h-9 items-center justify-center ml-1"
        >
          <X size={16} color={colors.subtle} />
        </Pressable>
      </SurfaceCard>
    </Animated.View>
  );
}
