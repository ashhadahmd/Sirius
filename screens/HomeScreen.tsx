import React, { useMemo } from 'react';
import { tapSlop, TABULAR } from '../theme/tokens';
import { SyncDot, SyncStatus } from '../components/SyncStatus';
import { GalaxyPull } from '../components/GalaxyPull';
import { ScrollView as PullScrollView } from 'react-native-gesture-handler';
import { useIsFocused } from 'expo-router';
import { useAppActive } from '../utils/appState';
import { useLiteMotion } from '../utils/liteMotion';
import { SkeletonCard, useFirstSync } from '../components/ui/Skeleton';
import { pushOnce } from '../utils/navigation';
import { useTabActions, useTabIndex } from './tabs';
import { UpdateBanner } from '../components/UpdateBanner';
import { AdmitCardBanner, ShareBanner } from '../components/HomeBanners';
import { FreeTimeCard } from '../components/FreeTimeCard';
import { WeekWrapped } from '../components/WeekWrapped';
import { Linking, ScrollView, Text, View } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import { ChevronRight, ExternalLink, TriangleAlert } from 'lucide-react-native';
import { PORTAL_ORIGIN } from '../services/portal/config';
import type { ClassSlot, FeeSummary, Subject } from '../services/portal/types';
import { useAuthStore } from '../store/useAuthStore';
import { useAttendance, useFeeSummary, useProfile, useTimetable } from '../store/selectors';
import { CircularProgress } from '../components/CircularProgress';
import { SyncingPill } from '../components/SyncingPill';
import { OfflineEmptyState, useFirstLaunchOffline } from '../components/OfflineEmptyState';
import { Avatar } from '../components/ui/Avatar';
import { PressableScale } from '../components/ui/PressableScale';
import { StatusPill } from '../components/ui/StatusPill';
import { SurfaceCard } from '../components/ui/SurfaceCard';
import { ATTENDANCE_THRESHOLD, classesNeeded, summariseAttendance, type AttendanceSummary, type StatusTone } from '../utils/attendance';
import { formatAmount, formatPercent } from '../utils/format';
import { dayProgress, formatDuration, formatDueDate, formatEyebrowDate, minutesOf } from '../utils/time';
import { useNow } from '../utils/clock';
import { feeStatus } from '../utils/fees';
import { Amount } from '../components/ui/Amount';
import { LAYOUT_TRANSITION, staggeredEnter } from '../theme/motion';
import { useTheme } from '../theme/useTheme';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 'es'}`;

type Chip = { label: string; tone: StatusTone };

function heroChip(summary: AttendanceSummary | null): Chip {
  if (!summary) return { label: 'Pending', tone: 'neutral' };
  if (summary.percentage < ATTENDANCE_THRESHOLD) return { label: `Below ${ATTENDANCE_THRESHOLD}%`, tone: 'danger' };
  return { label: 'On Track', tone: 'success' };
}

function ringTone(percentage: number): 'brand' | 'warn' | 'danger' {
  if (percentage >= ATTENDANCE_THRESHOLD) return 'brand';
  return percentage >= 70 ? 'warn' : 'danger';
}

/** Home is the screen in front of the student: focused, on the Home tab, with the app open. */
function useHomeInFront(): boolean {
  const focused = useIsFocused();
  const appActive = useAppActive();
  const onHomeTab = useTabIndex() === 0;
  return focused && onHomeTab && appActive;
}

function HeroCard({ summary }: { summary: AttendanceSummary | null }) {
  const { goTo } = useTabActions();
  // The sheen only runs while Home is the screen in front of the student.
  const lite = useLiteMotion();
  const sheen = useHomeInFront() && !lite;
  const chip = heroChip(summary);
  const shortCount = summary?.short.length ?? 0;
  const atRiskCount = summary?.atRisk.length ?? 0;
  const percent = summary ? `${formatPercent(summary.percentage)}%` : null;

  const card = (
    <SurfaceCard glow className="p-5">
      <View className="flex-row items-center justify-between mb-3">
        <Text className="text-muted text-sm font-semibold">Overall Attendance</Text>
        <StatusPill {...chip} />
      </View>
      <View className="flex-row items-center">
        <View className="flex-1 mr-4">
          <Text
            className={`text-[44px] leading-[50px] font-bold tracking-tight ${percent ? 'text-foreground' : 'text-subtle'}`}
            style={TABULAR}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {percent ?? '--'}
          </Text>
          {summary ? (
            <>
              <Text className="text-muted text-[13px] mt-0.5" style={TABULAR}>
                {summary.present} of {summary.total} counted classes
              </Text>
              <View className="flex-row mt-2.5 gap-4">
                <Text className={`text-xs font-medium ${shortCount ? 'text-danger' : 'text-subtle'}`} style={TABULAR}>
                  Short: {shortCount}
                </Text>
                <Text className={`text-xs font-medium ${atRiskCount ? 'text-warn' : 'text-subtle'}`} style={TABULAR}>
                  At risk: {atRiskCount}
                </Text>
              </View>
            </>
          ) : (
            <Text className="text-muted text-[13px] leading-[18px] mt-0.5">Shows up once the portal publishes attendance.</Text>
          )}
        </View>
        <CircularProgress percentage={summary?.percentage ?? 0} radius={38} strokeWidth={7} tone={summary ? ringTone(summary.percentage) : 'brand'} hideLabel sheen={sheen} />
      </View>
    </SurfaceCard>
  );

  if (!summary) return card;
  return (
    <PressableScale
      onPress={() => goTo('courses')}
      accessibilityLabel={`Overall attendance ${percent}, ${chip.label}`}
      accessibilityHint="Opens your courses"
    >
      {card}
    </PressableScale>
  );
}

/** Shared by the tiles and their loading placeholders, so nothing shifts when data arrives. */
const BENTO_MIN_HEIGHT = 124;

function BentoTile({
  eyebrow,
  eyebrowDot,
  children,
  footer,
  onPress,
  a11yLabel,
  a11yHint,
}: {
  eyebrow: string;
  eyebrowDot?: string;
  children: React.ReactNode;
  footer: string;
  onPress: () => void;
  a11yLabel: string;
  a11yHint: string;
}) {
  return (
    <PressableScale onPress={onPress} accessibilityLabel={a11yLabel} accessibilityHint={a11yHint} style={{ flex: 1 }}>
      <SurfaceCard className="flex-1 p-4 justify-between" style={{ minHeight: BENTO_MIN_HEIGHT }}>
        <View>
          <View className="flex-row items-center">
            <Text className="flex-shrink text-subtle text-[11px] font-semibold uppercase tracking-wider" style={TABULAR} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {eyebrow}
            </Text>
            {eyebrowDot ? <View className={`w-1.5 h-1.5 rounded-full ml-1.5 ${eyebrowDot}`} /> : null}
          </View>
          <View className="mt-2">{children}</View>
        </View>
        <Text className="text-subtle text-xs mt-3" numberOfLines={1}>
          {footer}
        </Text>
      </SurfaceCard>
    </PressableScale>
  );
}

const classesLeft = (n: number) => (n === 0 ? 'Last class today' : `${plural(n, 'class')} left`);

function NextClassTile({ slots }: { slots: ClassSlot[] | null }) {
  const now = useNow();
  const { today, current, following, left, started } = dayProgress(slots ?? [], now);
  const { goTo } = useTabActions();
  const open = () => goTo('timetable');

  if (!slots) {
    return (
      <BentoTile eyebrow="Next class" footer="Awaiting portal sync" onPress={open} a11yLabel="Next class: not available yet" a11yHint="Opens your timetable">
        <Text className="text-subtle text-xl font-bold" style={TABULAR}>
          --
        </Text>
      </BentoTile>
    );
  }

  const shown = current ?? following;
  if (!shown) {
    const message = today.length ? 'Done for today' : 'No classes today';
    return (
      <BentoTile eyebrow="Today" footer={today.length ? 'No more classes today' : 'Enjoy the break'} onPress={open} a11yLabel={message} a11yHint="Opens your timetable">
        <Text className="text-foreground text-xl font-bold tracking-tight" numberOfLines={2}>
          {message}
        </Text>
      </BentoTile>
    );
  }

  const live = shown === current;
  const mins = now.getHours() * 60 + now.getMinutes();
  const away = live ? minutesOf(shown.end) - mins : minutesOf(shown.start) - mins;
  // The countdown only while it's useful: during the class, or within the hour before the next one.
  const countdown = live ? `${formatDuration(away)} left` : away <= 60 ? `in ${formatDuration(away)}` : '';
  const eyebrow = [live ? 'Now' : started ? 'Up next' : 'Next class', countdown].filter(Boolean).join(' · ');
  // Before the day starts: the day's total. Once it has: what's still to come after the class shown.
  const footer = !started ? `${plural(today.length, 'class')} today` : classesLeft(live ? left : left - 1);
  const time = `${shown.start} – ${shown.end}`;
  return (
    <BentoTile
      eyebrow={eyebrow}
      eyebrowDot={live ? 'bg-success' : undefined}
      footer={footer}
      onPress={open}
      a11yLabel={`${eyebrow}: ${shown.courseName}${shown.room ? `, room ${shown.room}` : ''}, ${time}. ${footer}`}
      a11yHint="Opens your timetable"
    >
      <Text className="text-foreground text-xl font-bold tracking-tight" style={TABULAR} numberOfLines={1} adjustsFontSizeToFit>
        {time}
      </Text>
      <Text className="text-muted text-[13px] mt-0.5" numberOfLines={1}>
        {shown.room ? <Text className="text-foreground font-semibold">{shown.room} · </Text> : null}
        {shown.courseName}
      </Text>
    </BentoTile>
  );
}

function FeesTile({ fees }: { fees: FeeSummary | null }) {
  const open = () => pushOnce('/fees');

  if (!fees) {
    return (
      <BentoTile eyebrow="Fees" footer="Awaiting portal sync" onPress={open} a11yLabel="Fees: not available yet" a11yHint="Opens fee details">
        <Text className="text-subtle text-xl font-bold">--</Text>
      </BentoTile>
    );
  }

  const status = feeStatus(fees);
  if (status.kind === 'pending') {
    return (
      <BentoTile eyebrow="Fees" footer="Bill not generated yet" onPress={open} a11yLabel="Fees: bill not generated yet" a11yHint="Opens fee details">
        <Text className="text-foreground text-xl font-bold tracking-tight">Pending</Text>
      </BentoTile>
    );
  }

  if (status.kind !== 'due') {
    return (
      <BentoTile eyebrow="Fees" footer="Nothing due" onPress={open} a11yLabel="Fees: clear, nothing due" a11yHint="Opens fee details">
        <Text className="text-success text-xl font-bold tracking-tight">Clear</Text>
      </BentoTile>
    );
  }

  const { amount: owed, installment: next, dueDate: due, overdue } = status;
  const dueText = due ? `${overdue ? 'Was due' : 'Due'} ${formatDueDate(due)}` : '';
  const footer = next ? [`Installment ${next.number}`, dueText].filter(Boolean).join(' · ') : due ? `Unpaid · ${dueText}` : 'Bill generated';
  return (
    <BentoTile
      eyebrow="Fees"
      eyebrowDot={overdue ? 'bg-danger' : 'bg-warn'}
      footer={footer}
      onPress={open}
      a11yLabel={`Fees outstanding: ${status.currency} ${formatAmount(owed)}. ${footer}`}
      a11yHint="Opens fee details"
    >
      <Amount amount={owed} currency={status.currency} />
    </BentoTile>
  );
}

function AlertStrip({ short, atRisk }: { short: Subject[]; atRisk: Subject[] }) {
  const { goTo } = useTabActions();
  const { colors } = useTheme();
  const isShort = short.length > 0;
  const list = isShort ? short : atRisk;
  const first = list[0];
  const title = isShort
    ? `${list.length} course${list.length === 1 ? '' : 's'} below ${ATTENDANCE_THRESHOLD}%`
    : `${list.length} course${list.length === 1 ? '' : 's'} at risk`;
  const detail = isShort
    ? `${first.name} · Needs ${plural(classesNeeded(first.present, first.totalClasses), 'class')}`
    : `${first.name} · Can't miss the next class`;
  const onPress = () =>
    list.length === 1
      ? pushOnce({ pathname: '/subject/[id]', params: { id: first.id } })
      : goTo('courses', { filter: isShort ? 'short' : 'atRisk', at: String(Date.now()) });
  const tint = isShort ? colors.danger : colors.warn;

  return (
    <PressableScale onPress={onPress} accessibilityLabel={`${title}. ${detail}`} accessibilityHint={list.length === 1 ? 'Opens the course' : 'Opens your courses'}>
      <SurfaceCard className="flex-row items-center px-4 py-3.5">
        <View className={`w-9 h-9 rounded-full items-center justify-center mr-3 ${isShort ? 'bg-danger/10' : 'bg-warn/10'}`}>
          <TriangleAlert size={17} color={tint} strokeWidth={2.25} />
        </View>
        <View className="flex-1 mr-2">
          <Text className="text-foreground text-sm font-semibold" numberOfLines={1}>
            {title}
          </Text>
          <Text className="text-muted text-xs mt-0.5" numberOfLines={1}>
            {detail}
          </Text>
        </View>
        <ChevronRight size={18} color={colors.subtle} />
      </SurfaceCard>
    </PressableScale>
  );
}

/** Today's date over the name: the only part of the header that changes with the clock. */
function EyebrowDate() {
  const now = useNow();
  return (
    <Text className="text-subtle text-xs font-semibold tracking-wider" style={TABULAR}>
      {formatEyebrowDate(now)}
    </Text>
  );
}

/** The Wrapped card only moves on by itself while Home is in front of the student. */
function WrappedCard(props: Omit<React.ComponentProps<typeof WeekWrapped>, 'playing'>) {
  return <WeekWrapped {...props} playing={useHomeInFront()} />;
}

export default function HomeScreen() {
  const { goTo } = useTabActions();
  const email = useAuthStore((s) => s.email);
  const profile = useProfile();
  const attendance = useAttendance();
  const timetable = useTimetable();
  const fees = useFeeSummary();
  const { colors } = useTheme();

  const regNo = profile?.regNo || (email ? email.split('@')[0].toUpperCase() : '');
  const title = profile?.name || regNo || 'Welcome';
  const meta = [
    profile?.program,
    profile?.semester && `${profile.semester} Sem`,
    profile?.term,
    profile?.section && `Sec ${profile.section}`,
  ].filter(Boolean);

  // No classes held yet (start of semester) reads as pending, not a red 0%.
  const summary = useMemo(() => {
    if (!attendance?.subjects.length) return null;
    const s = summariseAttendance(attendance.subjects);
    return s.total > 0 ? s : null;
  }, [attendance]);
  const needsAttention = !!summary && (summary.short.length > 0 || summary.atRisk.length > 0);
  // Only ask to share once the app has shown real data.
  const hasData = !!attendance?.subjects.length;
  const firstSync = useFirstSync();
  const firstLaunchOffline = useFirstLaunchOffline();

  return (
    <LayoutAnimationConfig skipEntering>
      <View className="flex-1 bg-canvas">
        <GalaxyPull scope="home">
          {(pull) => (
        <PullScrollView {...pull} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }}>
          {/* Header */}
          <Animated.View entering={staggeredEnter(0)} className="flex-row items-center pt-4 pb-5">
            <View className="flex-1 mr-3">
              <EyebrowDate />
              <Text className="text-foreground text-2xl font-bold tracking-tight mt-1" numberOfLines={1}>
                {title}
              </Text>
              {meta.length > 0 && (
                <Text className="text-muted text-[13px] mt-0.5" numberOfLines={1}>
                  {meta.join(' · ')}
                </Text>
              )}
            </View>
            <SyncingPill />
            <PressableScale onPress={() => goTo('profile')} accessibilityLabel="Open profile" hitSlop={tapSlop(38)} style={{ marginLeft: 12, borderRadius: 999 }}>
              <Avatar size={38} name={profile?.name} uri={profile?.profilePicture} />
            </PressableScale>
          </Animated.View>

          <Animated.View layout={LAYOUT_TRANSITION} className="gap-3">
            <UpdateBanner />
            <AdmitCardBanner />
            {firstLaunchOffline ? (
              <Animated.View entering={staggeredEnter(1)}>
                <OfflineEmptyState reason={firstLaunchOffline} />
              </Animated.View>
            ) : (
              <>
                <Animated.View entering={staggeredEnter(1)}>
                  {firstSync && !summary ? <SkeletonCard lines={2} figure height={150} /> : <HeroCard summary={summary} />}
                </Animated.View>

                <Animated.View entering={staggeredEnter(2)} className="flex-row gap-3">
                  {firstSync && !timetable ? (
                    <View className="flex-1">
                      <SkeletonCard lines={2} height={BENTO_MIN_HEIGHT} />
                    </View>
                  ) : (
                    <NextClassTile slots={timetable} />
                  )}
                  {firstSync && !fees ? (
                    <View className="flex-1">
                      <SkeletonCard lines={2} height={BENTO_MIN_HEIGHT} />
                    </View>
                  ) : (
                    <FeesTile fees={fees} />
                  )}
                </Animated.View>
              </>
            )}

            {needsAttention && summary && (
              <Animated.View entering={staggeredEnter(3)} layout={LAYOUT_TRANSITION}>
                <AlertStrip short={summary.short} atRisk={summary.atRisk} />
              </Animated.View>
            )}

            {timetable && !firstLaunchOffline ? (
              <Animated.View entering={staggeredEnter(3)} layout={LAYOUT_TRANSITION}>
                <FreeTimeCard slots={timetable} onPress={() => goTo('timetable')} />
              </Animated.View>
            ) : null}

            {timetable && timetable.length > 0 && !firstLaunchOffline ? (
              <Animated.View entering={staggeredEnter(4)} layout={LAYOUT_TRANSITION}>
                <WrappedCard slots={timetable} subjects={attendance?.subjects ?? []} />
              </Animated.View>
            ) : null}

            <Animated.View entering={staggeredEnter(4)} layout={LAYOUT_TRANSITION}>
              <SurfaceCard className="flex-row items-center px-4 py-3">
                <SyncDot />
                <View className="flex-1 mr-3">
                  <Text className="text-foreground text-sm font-medium" numberOfLines={1}>
                    IEMS Student Portal
                  </Text>
                  <SyncStatus />
                </View>
                <PressableScale
                  onPress={() => Linking.openURL(PORTAL_ORIGIN)}
                  accessibilityLabel="Open the portal in your browser"
                  hitSlop={10}
                >
                  <View className="flex-row items-center rounded-full bg-surface-2 border border-border px-4 py-2">
                    <Text className="text-foreground text-xs font-semibold mr-1.5">Open</Text>
                    <ExternalLink size={13} color={colors.foreground} />
                  </View>
                </PressableScale>
              </SurfaceCard>
            </Animated.View>

            {hasData && <ShareBanner />}
          </Animated.View>
        </PullScrollView>
          )}
        </GalaxyPull>
      </View>
    </LayoutAnimationConfig>
  );
}
