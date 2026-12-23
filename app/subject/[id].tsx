import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Screen } from '../../components/ui/Screen';
import { Pressable, Text, View, type ListRenderItem } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Minus, Plus, TriangleAlert } from 'lucide-react-native';
import type { LectureRecord, Subject, SubjectDetail } from '../../services/portal/types';
import { useAttendanceStore } from '../../store/useAttendanceStore';
import { useSubjectDetails } from '../../store/selectors';
import { GalaxyPull } from '../../components/GalaxyPull';
import { FlatList as PullFlatList, ScrollView as PullScrollView } from 'react-native-gesture-handler';
import { AttendanceRow } from '../../components/AttendanceRow';
import { AttendanceStats } from '../../components/AttendanceStats';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { GalaxyLoader } from '../../components/ui/GalaxyLoader';
import { StatusPill } from '../../components/ui/StatusPill';
import { CARD_RADIUS, SurfaceCard } from '../../components/ui/SurfaceCard';
import { attendanceTone, ThresholdBar, toneColor } from '../../components/ui/ThresholdBar';
import { ATTENDANCE_THRESHOLD, attendanceStatus, percentOf, recoveryBanner, safeMiss, STATUS_META } from '../../utils/attendance';
import { formatPercent } from '../../utils/format';
import { staggeredEnter } from '../../theme/motion';
import { TABULAR, concentric, tapSlop } from '../../theme/tokens';
import { useTheme } from '../../theme/useTheme';

type LogFilter = 'all' | LectureRecord['status'];

const LOG_FILTERS: { value: LogFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'A', label: 'Absent' },
  { value: 'L', label: 'Late' },
  { value: 'P', label: 'Present' },
  { value: 'LR', label: 'Late Reg' },
];

const STEP = 28;

function Stepper({ label, value, onChange }: { label: string; value: number; onChange: (next: number) => void }) {
  const { colors } = useTheme();
  const change = (next: number) => {
    if (next < 0 || next > 99) return;
    Haptics.selectionAsync().catch(() => {});
    onChange(next);
  };
  const button = (Icon: typeof Plus, next: number, a11y: string, disabled: boolean) => (
    <Pressable
      onPress={() => change(next)}
      disabled={disabled}
      hitSlop={tapSlop(STEP)}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      className="items-center justify-center bg-surface border border-border"
      style={{ width: STEP, height: STEP, borderRadius: concentric(12, 4), borderCurve: 'continuous', opacity: disabled ? 0.4 : 1 }}
    >
      <Icon size={14} color={colors.foreground} strokeWidth={2.5} />
    </Pressable>
  );
  return (
    <View
      className="flex-1 flex-row items-center justify-between bg-surface-2 px-1"
      style={{ height: STEP + 8, borderRadius: 12, borderCurve: 'continuous' }}
      accessible={false}
    >
      {button(Minus, value - 1, `One less ${label.toLowerCase()}`, value === 0)}
      <Text className="text-foreground text-[13px] font-semibold" style={TABULAR} accessibilityLabel={`${label}: ${value}`}>
        {label} {value}
      </Text>
      {button(Plus, value + 1, `One more ${label.toLowerCase()}`, value >= 99)}
    </View>
  );
}

function WhatIf({ attend, miss, onAttend, onMiss }: { attend: number; miss: number; onAttend: (n: number) => void; onMiss: (n: number) => void }) {
  const simulated = attend > 0 || miss > 0;
  return (
    <View>
      <View className="flex-row items-center justify-between mb-2.5" style={{ minHeight: 24 }}>
        <View className="flex-row items-center">
          <Text className="text-subtle text-[11px] font-semibold uppercase tracking-wider">What if</Text>
          {simulated ? (
            <View className="ml-2">
              <StatusPill label="Simulated" tone="neutral" dot={false} />
            </View>
          ) : null}
        </View>
        {simulated ? (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onAttend(0);
              onMiss(0);
            }}
            hitSlop={tapSlop(24)}
            accessibilityRole="button"
            accessibilityLabel="Reset the simulation"
          >
            <Text className="text-primary text-[13px] font-semibold">Reset</Text>
          </Pressable>
        ) : null}
      </View>
      <View className="flex-row gap-2">
        <Stepper label="Attend" value={attend} onChange={onAttend} />
        <Stepper label="Miss" value={miss} onChange={onMiss} />
      </View>
    </View>
  );
}

function LogFilters({ lectures, filter, onChange }: { lectures: LectureRecord[]; filter: LogFilter; onChange: (f: LogFilter) => void }) {
  const counts = useMemo(() => {
    const c: Record<LogFilter, number> = { all: lectures.length, P: 0, A: 0, L: 0, LR: 0 };
    lectures.forEach((l) => (c[l.status] += 1));
    return c;
  }, [lectures]);
  const visible = LOG_FILTERS.filter((f) => f.value === 'all' || counts[f.value] > 0);
  if (visible.length <= 2) return null; // Only one kind of status: nothing to filter.
  return (
    <PullScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      // Bleeds to the screen edges so pills scroll under them, while lining up with the cards at rest.
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 10, gap: 8, alignItems: 'center' }}
      style={{ flexGrow: 0, flexShrink: 0, marginHorizontal: -20 }}
    >
      {visible.map((f) => {
        const active = f.value === filter;
        return (
          <Pressable
            key={f.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${f.label}, ${counts[f.value]} class${counts[f.value] === 1 ? '' : 'es'}`}
            onPress={() => {
              if (active) return;
              Haptics.selectionAsync().catch(() => {});
              onChange(f.value);
            }}
            hitSlop={{ top: tapSlop(36), bottom: tapSlop(36) }}
            className={`flex-row items-center h-9 px-3.5 rounded-full border ${active ? 'bg-cta border-cta' : 'bg-surface-2 border-border'}`}
          >
            <Text className={`text-[13px] font-semibold ${active ? 'text-cta-foreground' : 'text-foreground'}`}>{f.label}</Text>
            <Text className={`text-[13px] font-semibold ml-1.5 ${active ? 'text-cta-foreground opacity-60' : 'text-subtle'}`} style={TABULAR}>
              {counts[f.value]}
            </Text>
          </Pressable>
        );
      })}
    </PullScrollView>
  );
}

function Summary({ subject, attend, miss, onAttend, onMiss }: { subject: Subject; attend: number; miss: number; onAttend: (n: number) => void; onMiss: (n: number) => void }) {
  const { colors } = useTheme();
  // Real numbers plus the what-if classes; everything in the card reads from these.
  const present = subject.present + attend;
  const absent = subject.absent + miss;
  const total = subject.totalClasses + attend + miss;
  const percentage = attend || miss ? Math.round(percentOf(present, total) * 10) / 10 : subject.percentage;

  const status = attendanceStatus(present, total);
  const tone = attendanceTone(present, total);
  const marked = total > 0;
  const badge = status === 'short' ? 'Short of Attendance' : STATUS_META[status].label;
  const banner = recoveryBanner(present, total);
  const canMiss = safeMiss(present, total);
  const meta = [subject.teacher, subject.section && `Sec ${subject.section}`, subject.creditHours != null && `${subject.creditHours} Cr`].filter(Boolean).join(' · ');
  // Late Reg is only explained when the numbers show it's left out (taken = present + absent).
  const lateRegExcluded = !!subject.lateReg && subject.totalClasses === subject.present + subject.absent;

  return (
    <SurfaceCard glow className="p-5">
      {meta ? (
        <Text className="text-muted text-sm mb-3" numberOfLines={1}>
          {meta}
        </Text>
      ) : null}
      <View className="flex-row items-end justify-between mb-2">
        <View>
          <Text className="text-5xl font-bold tracking-tight" style={[TABULAR, { color: marked ? toneColor(tone, colors) : colors.subtle }]}>
            {marked ? `${formatPercent(percentage)}%` : '--'}
          </Text>
          <View className="mt-2">
            <StatusPill label={badge} tone={STATUS_META[status].tone} />
          </View>
        </View>
        <Text className="text-subtle text-xs mb-1">{ATTENDANCE_THRESHOLD}% required</Text>
      </View>
      <ThresholdBar percentage={marked ? percentage : null} tone={tone} height={8} />

      {banner ? (
        <View
          className={`flex-row items-center mt-4 px-3.5 py-3 ${status === 'short' ? 'bg-danger/10' : 'bg-warn-soft'}`}
          style={{ borderRadius: 14, borderCurve: 'continuous' }}
          accessible
          accessibilityLabel={banner}
          accessibilityLiveRegion="polite"
        >
          <TriangleAlert size={16} color={status === 'short' ? colors.danger : colors.warn} strokeWidth={2.25} />
          <Text className={`flex-1 ml-2.5 text-[13px] font-medium leading-[18px] ${status === 'short' ? 'text-danger' : 'text-warn'}`}>{banner}</Text>
        </View>
      ) : canMiss ? (
        <Text className="text-muted text-[13px] font-medium mt-2" accessibilityLiveRegion="polite">
          {canMiss} and stay above {ATTENDANCE_THRESHOLD}%
        </Text>
      ) : null}

      <View className="h-px bg-border my-4" />
      <AttendanceStats total={total} present={present} absent={absent} lateReg={subject.lateReg} size="lg" />
      {lateRegExcluded ? (
        <Text className="text-subtle text-xs mt-3 leading-4">
          Late Reg classes were held before you registered and don't count toward your {ATTENDANCE_THRESHOLD}%.
        </Text>
      ) : null}

      {marked || attend || miss ? (
        <>
          <View className="h-px bg-border my-4" />
          <WhatIf attend={attend} miss={miss} onAttend={onAttend} onMiss={onMiss} />
        </>
      ) : null}
    </SurfaceCard>
  );
}

/** Hairline between log rows, inside the card's side borders. Defined once so rows don't remount it. */
const keyOf = (record: LectureRecord, index: number) => `${record.date}-${record.classNumber ?? index}`;

function LogDivider() {
  return (
    <View className="bg-surface border-x border-border">
      <View className="h-px bg-border ml-[60px]" />
    </View>
  );
}

export default function SubjectDetailScreen() {
  const { id } = useLocalSearchParams();
  const syncing = useAttendanceStore((s) => s.syncing);
  const subjectDetails = useSubjectDetails();
  const detail: SubjectDetail | undefined = typeof id === 'string' ? subjectDetails[id] : undefined;
  const subject = detail?.subject;

  const [attend, setAttend] = useState(0);
  const [miss, setMiss] = useState(0);
  const [filter, setFilter] = useState<LogFilter>('all');
  useEffect(() => {
    setAttend(0);
    setMiss(0);
    setFilter('all');
  }, [id]);

  const lectures = detail?.lectures ?? [];
  // A sync can empty the chosen status; fall back to All so the pills don't vanish with nothing shown.
  const activeFilter: LogFilter = filter === 'all' || lectures.some((l) => l.status === filter) ? filter : 'all';
  const shown = useMemo(() => (activeFilter === 'all' ? lectures : lectures.filter((l) => l.status === activeFilter)), [lectures, activeFilter]);
  const last = shown.length - 1;
  // Steady across renders, so tapping the what-if steppers doesn't redraw every row of the log.
  const renderItem = useCallback<ListRenderItem<LectureRecord>>(
    ({ item, index }) => (
      // Each row draws its slice of one rounded card: top corners on the first, bottom on the last.
      <View
        className={`bg-surface border-x border-border ${index === 0 ? 'border-t' : ''} ${index === last ? 'border-b' : ''}`}
        style={{
          borderCurve: 'continuous',
          borderTopLeftRadius: index === 0 ? CARD_RADIUS : 0,
          borderTopRightRadius: index === 0 ? CARD_RADIUS : 0,
          borderBottomLeftRadius: index === last ? CARD_RADIUS : 0,
          borderBottomRightRadius: index === last ? CARD_RADIUS : 0,
          overflow: 'hidden',
        }}
      >
        <AttendanceRow record={item} />
      </View>
    ),
    [last],
  );

  const header = subject ? (
    <>
      <Animated.View entering={staggeredEnter(0)} className="mb-6">
        <Summary subject={subject} attend={attend} miss={miss} onAttend={setAttend} onMiss={setMiss} />
      </Animated.View>
      <View className="flex-row items-baseline justify-between px-1 mb-2">
        <Text className="text-subtle text-xs font-semibold uppercase tracking-wider" accessibilityRole="header">
          Lecture log
        </Text>
        <Text className="text-subtle text-xs" style={TABULAR}>
          {lectures.length} {lectures.length === 1 ? 'class' : 'classes'}
        </Text>
      </View>
      <LogFilters lectures={lectures} filter={activeFilter} onChange={setFilter} />
    </>
  ) : undefined;

  const screenHeader = <ScreenHeader variant="back" eyebrow={subject?.courseCode} title={subject?.name ?? 'Course'} />;

  return (
    <LayoutAnimationConfig skipEntering>
      <Screen>
        {detail && subject ? (
          <GalaxyPull scope="subject" header={screenHeader}>
            {(pull) => (
          <PullFlatList
            {...pull}
            data={shown}
            ListHeaderComponent={header}
            renderItem={renderItem}
            keyExtractor={keyOf}
            ItemSeparatorComponent={LogDivider}
            ListEmptyComponent={
              <SurfaceCard>
                <Text className="text-muted text-center p-6">{lectures.length ? 'No classes with this status.' : 'No lectures recorded yet.'}</Text>
              </SurfaceCard>
            }
            initialNumToRender={12}
            maxToRenderPerBatch={12}
            windowSize={5}
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 40 }}
            showsVerticalScrollIndicator={false}
          />
            )}
          </GalaxyPull>
        ) : (
          <>
          {screenHeader}
          <View className="px-5 pt-1">
            {syncing ? (
              <GalaxyLoader variant="card" title="Syncing course details…" />
            ) : (
              <SurfaceCard className="p-6 items-center">
                <Text className="text-muted text-center">This course's details aren't available yet.</Text>
              </SurfaceCard>
            )}
          </View>
          </>
        )}
      </Screen>
    </LayoutAnimationConfig>
  );
}
