import React, { useEffect } from 'react';
import { View, type DimensionValue, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useAttendanceStore } from '../../store/useAttendanceStore';
import { useHasSynced } from '../../store/useSyncStore';
import { TIMING_CONFIG } from '../../theme/motion';
import { CARD_INSET } from '../../theme/tokens';
import { SurfaceCard } from './SurfaceCard';

/** True during the very first sync, before there's any data to show. */
export function useFirstSync(): boolean {
  const syncing = useAttendanceStore((s) => s.syncing);
  const hasSynced = useHasSynced();
  return syncing && !hasSynced;
}

/** A soft placeholder block that breathes while content loads (still with Reduce Motion on). */
export function Skeleton({ width = '100%', height = 14, radius = 7, style }: { width?: DimensionValue; height?: number; radius?: number; style?: ViewStyle }) {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(0.6);
  useEffect(() => {
    if (reduceMotion) {
      opacity.value = 0.6;
      return;
    }
    opacity.value = 0.4;
    opacity.value = withRepeat(withTiming(0.85, TIMING_CONFIG.breathe), -1, true);
    return () => cancelAnimation(opacity);
  }, [reduceMotion]);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View className="bg-surface-2" style={[{ width, height, borderRadius: radius, borderCurve: 'continuous' }, style, animated]} />;
}

/** A card-shaped placeholder: a title line, a couple of text lines and an optional big figure. */
export function SkeletonCard({ lines = 2, figure = false, height }: { lines?: number; figure?: boolean; height?: number }) {
  return (
    <SurfaceCard style={{ padding: CARD_INSET, minHeight: height }} accessible accessibilityLabel="Loading" accessibilityRole="progressbar">
      <Skeleton width="45%" height={12} />
      {figure ? <Skeleton width="35%" height={30} radius={10} style={{ marginTop: 14 }} /> : null}
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} width={i === lines - 1 ? '60%' : '85%'} height={12} style={{ marginTop: 12 }} />
      ))}
    </SurfaceCard>
  );
}

/** Stacked placeholder cards, for list screens. */
export function SkeletonList({ count = 3, lines = 2, gap = 12 }: { count?: number; lines?: number; gap?: number }) {
  return (
    <View style={{ gap }}>
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} lines={lines} />
      ))}
    </View>
  );
}
