import React, { useEffect, useRef, useState } from 'react';
import { TABULAR } from '../theme/tokens';
import { ActivityIndicator } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useAttendanceStore } from '../store/useAttendanceStore';
import { FADE_ENTER, FADE_EXIT, LAYOUT_TRANSITION, TIMING_CONFIG } from '../theme/motion';
import { useTheme } from '../theme/useTheme';
import { CrossfadeText } from './ui/CrossfadeText';

const SLOW_AFTER_MS = 8000;

export function SyncingPill() {
  const syncing = useAttendanceStore((s) => s.syncing);
  const syncProgress = useAttendanceStore((s) => s.syncProgress);
  const { colors } = useTheme();
  const [slow, setSlow] = useState(false);
  const lastSubject = useRef<number | null>(null);

  useEffect(() => {
    if (!syncing) {
      lastSubject.current = null;
      setSlow(false);
      return;
    }
    if (syncProgress?.current === lastSubject.current) return;
    lastSubject.current = syncProgress?.current ?? null;
    setSlow(false);
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [syncing, syncProgress?.current]);

  const warnAmount = useSharedValue(0);
  useEffect(() => {
    warnAmount.value = withTiming(slow ? 1 : 0, TIMING_CONFIG.color);
  }, [slow]);

  const { surface2, warnSoft, border, warn } = colors;
  const animatedStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(warnAmount.value, [0, 1], [surface2, warnSoft]),
    borderColor: interpolateColor(warnAmount.value, [0, 1], [border, warn]),
  }), [surface2, warnSoft, border, warn]);

  if (!syncing) return null;

  const label = slow ? 'Portal is slow' : syncProgress ? `Syncing ${syncProgress.current}/${syncProgress.total}` : 'Syncing';

  return (
    <Animated.View
      entering={FADE_ENTER}
      exiting={FADE_EXIT}
      layout={LAYOUT_TRANSITION}
      className="flex-row items-center rounded-full border px-3 py-1.5"
      style={[{ minWidth: 116, justifyContent: 'center' }, animatedStyle]}
    >
      <ActivityIndicator size="small" color={slow ? colors.warn : colors.primary} style={{ transform: [{ scale: 0.7 }] }} />
      <CrossfadeText
        text={label}
        className={`ml-1 text-[11px] font-bold ${slow ? 'text-warn' : 'text-foreground'}`}
        style={TABULAR}
      />
    </Animated.View>
  );
}
