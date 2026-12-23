import React, { useEffect, useMemo, useRef, useState } from 'react';
import { TABULAR, tapSlop } from '../theme/tokens';
import { GalaxyPull } from '../components/GalaxyPull';
import { ScrollView as PullScrollView } from 'react-native-gesture-handler';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import Animated, { LayoutAnimationConfig, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { CalendarDays, ChevronRight, MapPin } from 'lucide-react-native';
import type { ClassSlot } from '../services/portal/types';
import { useAttendance, useProfile, useTimetable } from '../store/selectors';
import { pushOnce } from '../utils/navigation';
import { PressableScale } from '../components/ui/PressableScale';
import { Skeleton, SkeletonList, useFirstSync } from '../components/ui/Skeleton';
import { SyncingPill } from '../components/SyncingPill';
import { EmptyState } from '../components/ui/EmptyState';
import { OfflineEmptyState, useFirstLaunchOffline } from '../components/OfflineEmptyState';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { CARD_RADIUS, SurfaceCard } from '../components/ui/SurfaceCard';
import { useSvgId } from '../components/ui/useSvgId';
import { BREAK_MIN, dayProgress, formatDuration, formatLongDay, formatMonthYear, minutesOf, shortWeekday } from '../utils/time';
import { useNowByMinute } from '../utils/clock';
import { FADE_ENTER, FADE_EXIT, SPRING, staggeredEnter } from '../theme/motion';
import { useTheme } from '../theme/useTheme';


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
        const weekday = shortWeekday(date);
        const dotColor = isSelected ? colors.ctaFg : isToday ? colors.gradient[2] : colors.subtle;
        return (
          <Pressable
            key={date.toDateString()}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`${formatLongDay(date)}${isToday ? ', today' : ''}, ${count ? `${count} class${count === 1 ? '' : 'es'}` : 'no classes'}`}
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

/** A class that just started still shows a clear tip beside its start time. */
const MIN_FILL = 0.08;

/**
 * The bar beside a period's times. For a live class it fills from the start time down toward the end
 * time; the gradient spans the whole bar, so its colours reveal as the class goes on rather than
 * squeezing into the filled part. "Up next" is a quiet full bar, so it never looks finished beside
 * a live class.
 */
function Indicator({ state, elapsed }: { state: PeriodState; elapsed: number | null }) {
  const { colors } = useTheme();
  const id = useSvgId('period');
  const [height, setHeight] = useState(0);
  const live = state === 'live';
  const fill = live ? Math.max(elapsed ?? 0, MIN_FILL) : 0;

  return (
    <View
      className="self-stretch rounded-full overflow-hidden mr-3.5"
      style={{ width: live ? 3 : 2.5, backgroundColor: live ? colors.surface2 : colors.border }}
      onLayout={live ? (e) => setHeight(e.nativeEvent.layout.height) : undefined}
      importantForAccessibility="no-hide-descendants"
    >
      {state === 'next' ? <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.primary, opacity: 0.38 }]} /> : null}
      {live && height > 0 ? (
        <Svg style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={height}>
              <Stop offset="0" stopColor={colors.gradient[0]} />
              <Stop offset="0.5" stopColor={colors.gradient[1]} />
              <Stop offset="1" stopColor={colors.gradient[2]} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height={height * fill} rx={1.5} fill={`url(#${id})`} />
        </Svg>
      ) : null}
    </View>
  );
}

type PeriodState = 'live' | 'next' | 'past' | 'upcoming';

/** "CS 401", "cs-401" and "CS401" are the same course. */
const codeKey = (code?: string) => (code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

function RoomBadge({ room }: { room: string }) {
  const { colors } = useTheme();
  return (
    <View className="self-start flex-row items-center bg-surface-2 border border-border rounded-md px-1.5 py-[1px] mr-2" style={{ borderCurve: 'continuous' }}>
      <MapPin size={11} color={colors.muted} />
      <Text className="text-foreground text-xs font-semibold ml-1" style={TABULAR} numberOfLines={1}>
        {room}
      </Text>
    </View>
  );
}

type PeriodProps = {
  slot: ClassSlot;
  state: PeriodState;
  /** Minutes left in a live class, or until a class that's up next. */
  minutesAway?: number;
  /** The course's attendance page, when the period matches one. */
  subjectId?: string;
};

const PeriodCard = React.memo(function PeriodCard({ slot, state, minutesAway, subjectId }: PeriodProps) {
  const { colors } = useTheme();
  const active = state === 'live' || state === 'next';
  const code = [slot.courseCode, slot.section && `Sec ${slot.section}`].filter(Boolean).join(' · ');
  const length = minutesOf(slot.end) - minutesOf(slot.start);
  const badge =
    state === 'live'
      ? minutesAway != null
        ? `Live · ${formatDuration(minutesAway)} left`
        : 'Live'
      : state === 'next'
        ? minutesAway != null
          ? `Up next · in ${formatDuration(minutesAway)}`
          : 'Up next'
        : null;
  const elapsed = state === 'live' && minutesAway != null && length > 0 ? Math.min(1, Math.max(0, 1 - minutesAway / length)) : null;
  const label = [`${slot.start} to ${slot.end}`, slot.courseName, code, slot.room && `Room ${slot.room}`, slot.teacher, badge].filter(Boolean).join(', ');

  const card = (
    <SurfaceCard
      glow={active}
      className="flex-row px-4 py-4"
      style={{ opacity: state === 'past' ? 0.55 : 1 }}
      accessible={!subjectId}
      accessibilityLabel={label}
    >
      <View className="w-16">
        <Text className="text-foreground text-[15px] font-bold" style={TABULAR}>
          {slot.start}
        </Text>
        <Text className="text-subtle text-[13px] mt-0.5" style={TABULAR}>
          {slot.end}
        </Text>
      </View>
      <Indicator state={state} elapsed={elapsed} />
      <View className="flex-1">
        <View className="flex-row items-start">
          <Text className="flex-1 text-foreground text-[15px] font-semibold leading-5" numberOfLines={2}>
            {slot.courseName}
          </Text>
          {badge ? (
            <View className={`ml-2 rounded-full px-2 py-0.5 ${state === 'live' ? 'bg-success/10' : 'bg-primary/10'}`}>
              <Text className={`text-[11px] font-semibold ${state === 'live' ? 'text-success' : 'text-primary'}`} style={TABULAR}>
                {badge}
              </Text>
            </View>
          ) : null}
          {subjectId ? <ChevronRight size={16} color={colors.subtle} style={{ marginLeft: 4, marginRight: -6, marginTop: 2 }} /> : null}
        </View>
        <View className="flex-row items-center mt-1.5">
          {slot.room ? <RoomBadge room={slot.room} /> : null}
          <Text className="flex-1 text-muted text-[13px]" numberOfLines={1}>
            {code}
          </Text>
        </View>
        {slot.teacher ? (
          <Text className="text-subtle text-xs mt-1" numberOfLines={1}>
            {slot.teacher}
          </Text>
        ) : null}
      </View>
    </SurfaceCard>
  );

  if (!subjectId) return card;
  return (
    <PressableScale
      onPress={() => pushOnce({ pathname: '/subject/[id]', params: { id: subjectId } })}
      accessibilityLabel={label}
      accessibilityHint="Opens this course's attendance"
    >
      {card}
    </PressableScale>
  );
});

function BreakGap({ minutes }: { minutes: number }) {
  return (
    <View className="flex-row items-center px-1" accessible accessibilityLabel={`${formatDuration(minutes)} break`}>
      <View className="flex-1 h-px bg-border" />
      <Text className="text-subtle text-xs font-medium mx-3" style={TABULAR}>
        {formatDuration(minutes)} break
      </Text>
      <View className="flex-1 h-px bg-border" />
    </View>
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
  // Minutes are all the timetable shows; each period card only redraws when its own state changes.
  const now = useNowByMinute();
  const today = useMemo(() => new Date(now.getFullYear(), now.getMonth(), now.getDate()), [now.toDateString()]);
  const days = useMemo(() => weekDays(today, slots ?? []), [today, slots]);
  const todayIndex = days.findIndex((d) => sameDay(d, today));
  const [selected, setSelected] = useState(Math.max(0, todayIndex));
  const pickedManually = useRef(false);
  useEffect(() => {
    if (!pickedManually.current) setSelected(Math.max(0, todayIndex));
    // todayIndex too: on a weekend it only becomes valid once the first sync brings weekend classes.
  }, [today.toDateString(), todayIndex]);
  const pickDay = (i: number) => {
    pickedManually.current = true;
    setSelected(i);
  };

  // The week can shrink after a sync (a weekend day losing its classes); never index past it.
  const safeSelected = Math.min(selected, Math.max(0, days.length - 1));
  const date = days[safeSelected] ?? days[0];
  const isToday = sameDay(date, today);
  const periods = useMemo(
    () => (slots ?? []).filter((s) => s.day === date.getDay()).sort((a, b) => minutesOf(a.start) - minutesOf(b.start)),
    [slots, date],
  );
  const { current, upNext } = useMemo(() => dayProgress(slots ?? [], now), [slots, now]);
  const mins = now.getHours() * 60 + now.getMinutes();

  const stateOf = (slot: ClassSlot): PeriodState => {
    if (!isToday) return 'upcoming';
    if (current?.id === slot.id) return 'live';
    if (upNext?.id === slot.id) return 'next';
    return minutesOf(slot.end) <= mins ? 'past' : 'upcoming';
  };
  const minutesAway = (slot: ClassSlot, state: PeriodState) =>
    state === 'live' ? minutesOf(slot.end) - mins : state === 'next' ? minutesOf(slot.start) - mins : undefined;

  const attendance = useAttendance();
  const subjectIds = useMemo(() => {
    const byKey = new Map<string, string>();
    for (const s of attendance?.subjects ?? []) {
      if (s.courseCode) byKey.set(codeKey(s.courseCode), s.id);
      byKey.set(`name:${s.name.trim().toLowerCase()}`, s.id);
    }
    return byKey;
  }, [attendance]);
  const subjectOf = (slot: ClassSlot) => subjectIds.get(codeKey(slot.courseCode)) ?? subjectIds.get(`name:${slot.courseName.trim().toLowerCase()}`);

  const firstSync = useFirstSync();
  const firstLaunchOffline = useFirstLaunchOffline();
  const showToday = todayIndex >= 0 && safeSelected !== todayIndex;
  const backToToday = () => {
    Haptics.selectionAsync().catch(() => {});
    pickedManually.current = false;
    setSelected(todayIndex);
  };

  const month = formatMonthYear(date);
  const subtitle = [month, profile?.term].filter(Boolean).join(' · ');

  return (
    <LayoutAnimationConfig skipEntering>
      <View className="flex-1 bg-canvas">
        <GalaxyPull
          scope="timetable"
          header={
            <ScreenHeader
              title="Timetable"
              subtitle={subtitle}
              trailing={
                <View className="flex-row items-center gap-2">
                  {showToday ? (
                    <Animated.View entering={FADE_ENTER} exiting={FADE_EXIT}>
                      <Pressable
                        onPress={backToToday}
                        hitSlop={tapSlop(30)}
                        accessibilityRole="button"
                        accessibilityLabel="Back to today"
                        className="h-[30px] px-3 rounded-full bg-surface-2 border border-border items-center justify-center"
                      >
                        <Text className="text-foreground text-[13px] font-semibold">Today</Text>
                      </Pressable>
                    </Animated.View>
                  ) : null}
                  <SyncingPill />
                </View>
              }
            />
          }
        >
          {(pull) => (
        <PullScrollView {...pull} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
          {!slots && firstSync ? (
            <View className="gap-3">
              <Skeleton height={76} radius={CARD_RADIUS} style={{ marginBottom: 4 }} />
              <SkeletonList count={3} />
            </View>
          ) : !slots ? (
            <Animated.View entering={staggeredEnter(0)}>
              {firstLaunchOffline ? (
                <OfflineEmptyState reason={firstLaunchOffline} />
              ) : (
                <EmptyState icon={CalendarDays} title="No timetable yet" message="Your weekly class schedule will appear here once it's synced from the portal." />
              )}
            </Animated.View>
          ) : (
            <>
              <Animated.View entering={staggeredEnter(0)} className="mb-4">
                <DayStrip days={days} selected={safeSelected} onSelect={pickDay} slots={slots} today={today} />
              </Animated.View>
              <Animated.View key={date.toDateString()} entering={FADE_ENTER} className="gap-3">
                {periods.length ? (
                  periods.map((slot, i) => {
                    const state = stateOf(slot);
                    const gap = i > 0 ? minutesOf(slot.start) - minutesOf(periods[i - 1].end) : 0;
                    return (
                      <React.Fragment key={slot.id}>
                        {gap >= BREAK_MIN ? <BreakGap minutes={gap} /> : null}
                        <PeriodCard slot={slot} state={state} minutesAway={minutesAway(slot, state)} subjectId={subjectOf(slot)} />
                      </React.Fragment>
                    );
                  })
                ) : (
                  <FreeDay />
                )}
              </Animated.View>
            </>
          )}
        </PullScrollView>
          )}
        </GalaxyPull>
      </View>
    </LayoutAnimationConfig>
  );
}
