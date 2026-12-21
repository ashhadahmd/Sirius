import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { X, type LucideIcon } from 'lucide-react-native';
import { FADE_ENTER, FADE_EXIT, LAYOUT_TRANSITION } from '../../theme/motion';
import { MIN_TAP, RADIUS, concentric, tapSlop, TABULAR } from '../../theme/tokens';
import { useTheme } from '../../theme/useTheme';
import { PressableScale } from './PressableScale';
import { SurfaceCard } from './SurfaceCard';

const INSET = 12;
const ICON = 36;
/** Pill height: 8pt vertical padding around 16pt text; 2:1 horizontal padding. */
const PILL_H = 32;

type Props = {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  action: string;
  onAction: () => void;
  actionLabel?: string;
  onDismiss?: () => void;
  dismissLabel?: string;
};

/** A single-line card with an icon, two lines of text, one action pill and an optional close button. */
export function Banner({ icon: Icon, title, subtitle, action, onAction, actionLabel, onDismiss, dismissLabel = 'Dismiss' }: Props) {
  const { colors } = useTheme();
  return (
    <Animated.View entering={FADE_ENTER} exiting={FADE_EXIT} layout={LAYOUT_TRANSITION}>
      <SurfaceCard className="flex-row items-center" style={{ paddingVertical: INSET, paddingLeft: INSET + 4, paddingRight: onDismiss ? 4 : INSET + 4 }}>
        <View
          className="bg-surface-2 items-center justify-center mr-3"
          style={{ width: ICON, height: ICON, borderRadius: concentric(RADIUS.card, INSET, 10), borderCurve: 'continuous' }}
        >
          <Icon size={18} color={colors.foreground} />
        </View>
        <View className="flex-1 mr-2" accessible accessibilityLabel={[title, subtitle].filter(Boolean).join('. ')}>
          <Text className="text-foreground text-[15px] font-semibold tracking-tight" numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text className="text-muted text-[13px] mt-0.5" style={TABULAR} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <PressableScale onPress={onAction} accessibilityLabel={actionLabel ?? action} hitSlop={{ top: tapSlop(PILL_H), bottom: tapSlop(PILL_H), left: 8, right: onDismiss ? 0 : 8 }}>
          <View className="rounded-full bg-cta px-4 justify-center" style={{ height: PILL_H }}>
            <Text className="text-cta-foreground text-[13px] font-semibold">{action}</Text>
          </View>
        </PressableScale>
        {onDismiss ? (
          <Pressable
            onPress={onDismiss}
            accessibilityRole="button"
            accessibilityLabel={dismissLabel}
            className="items-center justify-center ml-1"
            style={{ width: MIN_TAP, height: MIN_TAP }}
          >
            <X size={16} color={colors.subtle} />
          </Pressable>
        ) : null}
      </SurfaceCard>
    </Animated.View>
  );
}
