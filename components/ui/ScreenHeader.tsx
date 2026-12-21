import React, { useRef, type ReactNode } from 'react';
import { TABULAR } from '../../theme/tokens';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useTheme } from '../../theme/useTheme';
import { PressableScale } from './PressableScale';
import { releaseNavigationLock } from '../../utils/navigation';

type Props = {
  title: string;
  variant?: 'large' | 'back';
  /** Right-side content, e.g. the SyncingPill. */
  trailing?: ReactNode;
  /** Quiet line under a large title, e.g. "December 2026 · Fall". */
  subtitle?: string;
  /** Small uppercase line above a back-variant title, e.g. a course code. */
  eyebrow?: string;
};

/** Screen header on the 20px grid, shared by every screen. */
export function ScreenHeader({ title, variant = 'large', trailing, subtitle, eyebrow }: Props) {
  const { colors } = useTheme();
  const wentBack = useRef(false);
  const goBack = () => {
    if (wentBack.current || !router.canGoBack()) return;
    wentBack.current = true;
    releaseNavigationLock();
    router.back();
  };

  if (variant === 'back') {
    return (
      <View className="px-5 pt-2 pb-3 flex-row items-center">
        <PressableScale
          onPress={goBack}
          accessibilityLabel="Go back"
          hitSlop={10}
          style={{ marginRight: 12 }}
        >
          <View className="w-10 h-10 rounded-full bg-surface border border-border items-center justify-center">
            <ArrowLeft size={20} color={colors.foreground} />
          </View>
        </PressableScale>
        <View className="flex-1">
          {eyebrow ? (
            <Text className="text-subtle text-[11px] font-semibold uppercase tracking-wider" style={TABULAR} numberOfLines={1}>
              {eyebrow}
            </Text>
          ) : null}
          <Text className="text-foreground text-lg font-semibold" numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
        </View>
        {trailing}
      </View>
    );
  }

  return (
    <View className="px-5 pt-4 pb-3 flex-row items-center justify-between">
      <View className="flex-1 mr-3">
        <Text className="text-foreground text-3xl font-bold tracking-tight" accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text className="text-muted text-[13px] mt-0.5" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}
