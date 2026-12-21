import React, { useEffect, useRef } from 'react';
import { TABULAR } from '../../theme/tokens';
import { Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { TIMING_CONFIG } from '../../theme/motion';
import type { ColorTokens } from '../../theme/tokens';
import { useTheme } from '../../theme/useTheme';
import { ATTENDANCE_THRESHOLD, attendanceStatus } from '../../utils/attendance';

export { ATTENDANCE_THRESHOLD };

export type AttendanceTone = 'brand' | 'warn' | 'danger' | 'none';

export function attendanceTone(present: number, totalClasses: number): AttendanceTone {
  const status = attendanceStatus(present, totalClasses);
  return status === 'short' ? 'danger' : status === 'atRisk' ? 'warn' : status === 'safe' ? 'brand' : 'none';
}

export function toneColor(tone: AttendanceTone, colors: ColorTokens): string {
  return tone === 'brand' ? colors.foreground : tone === 'warn' ? colors.warn : tone === 'danger' ? colors.danger : colors.subtle;
}

/** Fill colour for a band. */
function toneFill(tone: AttendanceTone, colors: ColorTokens): string {
  return tone === 'brand' ? colors.primary : tone === 'none' ? colors.subtle : toneColor(tone, colors);
}

type Props = {
  /** 0..100, or null for an empty (dimmed) track. */
  percentage: number | null;
  tone?: AttendanceTone;
  height?: number;
  /** Show a "75%" caption centred under the tick. */
  showThresholdLabel?: boolean;
};

const LABEL_WIDTH = 40;

export function ThresholdBar({ percentage, tone = 'brand', height = 6, showThresholdLabel = false }: Props) {
  const { colors } = useTheme();
  const value = percentage == null ? 0 : Math.max(0, Math.min(100, percentage));
  const progress = useSharedValue(value);
  const mounted = useRef(false);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    progress.value = withTiming(value, TIMING_CONFIG.data);
  }, [value]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${progress.value}%` }));
  const dimmed = percentage == null;

  return (
    <View>
      <View
        accessibilityRole="progressbar"
        accessibilityValue={dimmed ? undefined : { min: 0, max: 100, now: Math.round(value) }}
        accessibilityLabel={`${ATTENDANCE_THRESHOLD}% minimum attendance`}
        className="justify-center"
        style={{ height: height + 8 }}
      >
        <View className="w-full rounded-full bg-surface-2 overflow-hidden" style={{ height, opacity: dimmed ? 0.6 : 1 }}>
          <Animated.View className="h-full rounded-full" style={[{ backgroundColor: toneFill(tone, colors) }, fillStyle]} />
        </View>
        <View
          pointerEvents="none"
          className="absolute top-0 bottom-0 rounded-full bg-foreground"
          style={{ left: `${ATTENDANCE_THRESHOLD}%`, width: 2, marginLeft: -1, opacity: dimmed ? 0.35 : 0.55 }}
        />
      </View>
      {showThresholdLabel && (
        <View style={{ height: 16 }}>
          <View pointerEvents="none" style={{ position: 'absolute', left: `${ATTENDANCE_THRESHOLD}%`, width: LABEL_WIDTH, marginLeft: -LABEL_WIDTH / 2 }}>
            <Text className="text-subtle text-[11px] text-center" style={TABULAR}>
              {ATTENDANCE_THRESHOLD}%
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}
