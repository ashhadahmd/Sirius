import React from 'react';
import { Text, View } from 'react-native';
import { Coffee } from 'lucide-react-native';
import type { ClassSlot } from '../services/portal/types';
import { TABULAR } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import { useNow } from '../utils/clock';
import { formatDuration, minutesOf } from '../utils/time';
import { freeTimeToday, type FreeGap } from '../utils/weekStats';
import { PressableScale } from './ui/PressableScale';
import { SurfaceCard } from './ui/SurfaceCard';

/** Shows at most this many gaps; a day rarely has more. */
const MAX_GAPS = 3;

/**
 * Today's breaks between classes, for planning lunch, the library or a group meeting. Hidden on days
 * without classes and once the day's last class is over (the next class tile says so already).
 */
export function FreeTimeCard({ slots, onPress }: { slots: ClassSlot[]; onPress: () => void }) {
  const { colors } = useTheme();
  const now = useNow();
  const { gaps, now: current, doneAt, done } = freeTimeToday(slots, now);
  if (!doneAt || done) return null;

  const mins = now.getHours() * 60 + now.getMinutes();
  const headline = current
    ? `Free now · ${formatDuration(minutesOf(current.end!) - mins)} left`
    : gaps.length
      ? `${gaps.length === 1 ? '1 break' : `${gaps.length} breaks`} today`
      : 'Back to back today';
  const footer = `Free from ${doneAt}`;

  return (
    <PressableScale onPress={onPress} accessibilityLabel={`Free time today. ${headline}. ${gaps.map(describe).join('. ')}. ${footer}`} accessibilityHint="Opens your timetable">
      <SurfaceCard className="p-4">
        <View className="flex-row items-center">
          <Coffee size={14} color={colors.subtle} strokeWidth={2.25} />
          <Text className="text-subtle text-[11px] font-semibold uppercase tracking-wider ml-1.5" style={TABULAR}>
            Free time today
          </Text>
        </View>
        <Text className="text-foreground text-lg font-bold tracking-tight mt-2" style={TABULAR} numberOfLines={1}>
          {headline}
        </Text>
        {gaps.length > 0 ? (
          <View className="mt-3 gap-2">
            {gaps.slice(0, MAX_GAPS).map((gap) => (
              <GapRow key={gap.start} gap={gap} live={gap === current} />
            ))}
          </View>
        ) : null}
        <Text className="text-subtle text-xs mt-3" style={TABULAR}>
          {footer}
        </Text>
      </SurfaceCard>
    </PressableScale>
  );
}

const describe = (gap: FreeGap) => `${gap.start} to ${gap.end}, ${formatDuration(gap.minutes)}`;

function GapRow({ gap, live }: { gap: FreeGap; live: boolean }) {
  return (
    <View className={`flex-row items-center rounded-xl px-3 py-2 ${live ? 'bg-primary-soft' : 'bg-surface-2'}`} style={{ borderCurve: 'continuous' }}>
      {live ? <View className="w-1.5 h-1.5 rounded-full bg-success mr-2" /> : null}
      <Text className={`flex-1 text-[13px] font-semibold ${live ? 'text-primary' : 'text-foreground'}`} style={TABULAR}>
        {gap.start} – {gap.end}
      </Text>
      <Text className={`text-[13px] ${live ? 'text-primary' : 'text-muted'}`} style={TABULAR}>
        {formatDuration(gap.minutes)}
      </Text>
    </View>
  );
}
