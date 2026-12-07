import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { LayoutAnimationConfig, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { CalendarDays } from 'lucide-react-native';
import type { ClassSlot } from '../services/portal/types';
import { useProfile, useTimetable } from '../store/selectors';
import { SyncingPill } from '../components/SyncingPill';
import { EmptyState } from '../components/ui/EmptyState';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { CARD_RADIUS, SurfaceCard } from '../components/ui/SurfaceCard';
import { useSvgId } from '../components/ui/useSvgId';
import { minutesOf, todayClasses, useNow } from '../utils/time';
import { FADE_ENTER, SPRING, staggeredEnter } from '../theme/motion';
import { useTheme } from '../theme/useTheme';

const TABULAR = { fontVariant: ['tabular-nums' as const] };

const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

function weekDays(today: Date, slots: ClassSlot[]): Date[] {
  const has = (day: number) => slots.some((s) => s.day === day);
  const dow = today.getDay();
  let mondayOffset = -((dow + 6) % 7);
  if ((dow === 6 && !has(6)) || (dow === 0 && !has(0))) mondayOffset += 7;
  const offsets = [0, 1, 2, 3, 4];
  if (has(6)) offsets.push(5);
  if (has(0)) offsets.push(6);
  return offsets.map((o) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + mondayOffset + o));
}

const STRIP_INSET = 4;
const SCREEN_GUTTER = 20;

/** Week strip with the same gliding monochrome pill as the tab bar. */
function DayStrip({ days, selected, onSelect, slots, today }: { days: Date[]; selected: number; onSelect: (i: number) => void; slots: ClassSlot[]; today: Date }) {
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const [measured, setMeasured] = useState<number | null>(null);
  const stripWidth = measured ?? windowWidth - SCREEN_GUTTER * 2;
  const cellWidth = (stripWidth - STRIP_INSET * 2 - 2) / days.length;
  const translateX = useSharedValue(selected * cellWidth);
  const lastSelected = useRef(selected);

  useEffect(() => {
    if (selected !== lastSelected.current) {
      lastSelected.current = selected;
      translateX.value = withSpring(selected * cellWidth, SPRING.snappy);
    } else {
      translateX.value = selected * cellWidth;
    }
  }, [selected, cellWidth]);

  const pillStyle = useAnimatedStyle(() => ({ transform: [{ translateX: translateX.value }] }));

  return (
    <SurfaceCard
      accessibilityRole="tablist"
      className="flex-row h-[68px]"
      style={{ padding: STRIP_INSET }}
      onLayout={(e: LayoutChangeEvent) => {
        const w = e.nativeEvent.layout.width;
        if (Math.abs(w - stripWidth) > 0.5) setMeasured(w);
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            top: STRIP_INSET,
            bottom: STRIP_INSET,
            left: STRIP_INSET,
            width: cellWidth,
            borderRadius: CARD_RADIUS - STRIP_INSET,
            borderCurve: 'continuous',
            backgroundColor: colors.ctaBg,
          },
          pillStyle,
        ]}
      />
      {days.map((date, i) => {
        const isSelected = i === selected;
        const isToday = sameDay(date, today);
        const count = slots.filter((s) => s.day === date.getDay()).length;
        const weekday = date.toLocaleDateString('en-US', { weekday: 'short' });
        const dotColor = isSelected ? colors.ctaFg : isToday ? colors.gradient[2] : colors.subtle;
        return (
          <Pressable
            key={date.toDateString()}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`${date.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' })}${isToday ? ', today' : ''}, ${count ? `${count} class${count === 1 ? '' : 'es'}` : 'no classes'}`}
            onPress={() => {
              if (isSelected) return;
              Haptics.selectionAsync().catch(() => {});
              onSelect(i);
            }}
            className="flex-1 items-center justify-center"
          >
            <Text className="text-[11px] font-semibold" style={{ color: isSelected ? colors.ctaFg : isToday ? colors.foreground : colors.subtle }}>
              {weekday}
            </Text>
            <Text className="text-[17px] font-bold mt-0.5" style={[TABULAR, { color: isSelected ? colors.ctaFg : colors.foreground }]}>
              {date.getDate()}
            </Text>
            <View className="w-1 h-1 rounded-full mt-1" style={{ backgroundColor: count ? dotColor : 'transparent' }} />
          </Pressable>
        );
      })}
    </SurfaceCard>
  );
}

function Indicator({ active }: { active: boolean }) {
  const { colors } = useTheme();
  const id = useSvgId('period');
  return (
    <View className="self-stretch rounded-full overflow-hidden mr-3.5" style={{ width: 2.5, backgroundColor: active ? undefined : colors.border }}>
      {active && (
        <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.gradient[0]} />
              <Stop offset="1" stopColor={colors.gradient[2]} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      )}
    </View>
  );
}

type PeriodState = 'live' | 'next' | 'past' | 'upcoming';

function PeriodCard({ slot, state }: { slot: ClassSlot; state: PeriodState }) {
  const active = state === 'live' || state === 'next';
  const code = [slot.courseCode, slot.section && `Sec ${slot.section}`].filter(Boolean).join(' · ');
  const where = [slot.teacher, slot.room].filter(Boolean).join(' · ');

  return (
    <SurfaceCard
      glow={active}
      className="flex-row px-4 py-4"
      style={{ opacity: state === 'past' ? 0.55 : 1 }}
      accessible
      accessibilityLabel={`${slot.start} to ${slot.end}, ${slot.courseName}, ${code}${where ? `, ${where}` : ''}${state === 'live' ? ', in progress' : state === 'next' ? ', up next' : ''}`}
    >
      <View className="w-16">
        <Text className="text-foreground text-[15px] font-bold" style={TABULAR}>
          {slot.start}
        </Text>
        <Text className="text-subtle text-[13px] mt-0.5" style={TABULAR}>
          {slot.end}
        </Text>
      </View>
      <Indicator active={active} />
      <View className="flex-1">
        <View className="flex-row items-start">
          <Text className="flex-1 text-foreground text-[15px] font-semibold leading-5" numberOfLines={2}>
            {slot.courseName}
          </Text>
          {active && (
            <View className={`ml-2 rounded-full px-2 py-0.5 ${state === 'live' ? 'bg-success/10' : 'bg-primary/10'}`}>
              <Text className={`text-[11px] font-semibold ${state === 'live' ? 'text-success' : 'text-primary'}`}>{state === 'live' ? 'Live' : 'Up next'}</Text>
            </View>
          )}
        </View>
        <Text className="text-muted text-[13px] mt-1" numberOfLines={1}>
          {code}
        </Text>
        {where ? (
          <Text className="text-subtle text-xs mt-0.5" numberOfLines={1}>
            {where}
          </Text>
        ) : null}
      </View>
    </SurfaceCard>
  );
}

function FreeDay() {
  const { colors } = useTheme();
  return (
    <SurfaceCard className="items-center px-6 py-10">
      <View className="w-12 h-12 items-center justify-center bg-surface-2 mb-4" style={{ borderRadius: 14, borderCurve: 'continuous' }}>
        <CalendarDays size={22} color={colors.muted} />
      </View>
      <Text className="text-foreground text-base font-semibold">No classes scheduled</Text>
      <Text className="text-muted text-sm mt-1">Enjoy your day off.</Text>
    </SurfaceCard>
  );
}

export default function TimetableScreen() {
  const slots = useTimetable();
  const profile = useProfile();
  const now = useNow();
  const today = useMemo(() => new Date(now.getFullYear(), now.getMonth(), now.getDate()), [now.toDateString()]);
  const days = useMemo(() => weekDays(today, slots ?? []), [today, slots]);
  const todayIndex = days.findIndex((d) => sameDay(d, today));
  const [selected, setSelected] = useState(Math.max(0, todayIndex));
  const pickedManually = useRef(false);
  useEffect(() => {
    if (!pickedManually.current) setSelected(Math.max(0, todayIndex));
  }, [today.toDateString()]);
  const pickDay = (i: number) => {
    pickedManually.current = true;
    setSelected(i);
  };

  const date = days[selected] ?? days[0];
  const isToday = sameDay(date, today);
  const periods = (slots ?? []).filter((s) => s.day === date.getDay()).sort((a, b) => minutesOf(a.start) - minutesOf(b.start));
  const { next, ongoing } = todayClasses(slots ?? [], now);
  const mins = now.getHours() * 60 + now.getMinutes();

  const stateOf = (slot: ClassSlot): PeriodState => {
    if (!isToday) return 'upcoming';
    if (next?.id === slot.id) return ongoing ? 'live' : 'next';
    return minutesOf(slot.end) <= mins ? 'past' : 'upcoming';
  };

  const month = date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const subtitle = [month, profile?.term].filter(Boolean).join(' · ');

  return (
    <LayoutAnimationConfig skipEntering>
      <SafeAreaView edges={['top']} className="flex-1 bg-canvas">
        <ScreenHeader title="Timetable" subtitle={subtitle} trailing={<SyncingPill />} />
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
          {!slots ? (
            <Animated.View entering={staggeredEnter(0)}>
              <EmptyState icon={CalendarDays} title="No timetable yet" message="Your weekly class schedule will appear here once it's synced from the portal." />
            </Animated.View>
          ) : (
            <>
              <Animated.View entering={staggeredEnter(0)} className="mb-4">
                <DayStrip days={days} selected={selected} onSelect={pickDay} slots={slots} today={today} />
              </Animated.View>
              <Animated.View key={date.toDateString()} entering={FADE_ENTER} className="gap-3">
                {periods.length ? periods.map((slot) => <PeriodCard key={slot.id} slot={slot} state={stateOf(slot)} />) : <FreeDay />}
              </Animated.View>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </LayoutAnimationConfig>
  );
}
