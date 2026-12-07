import React from 'react';
import { pushOnce } from '../utils/navigation';
import { useTabs } from './tabs';
import { UpdateBanner } from '../components/UpdateBanner';
import { Linking, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import { ChevronRight, ExternalLink, TriangleAlert } from 'lucide-react-native';
import { PORTAL_ORIGIN } from '../services/portal/config';
import type { ClassSlot, FeeSummary, Subject } from '../services/portal/types';
import { useAuthStore } from '../store/useAuthStore';
import { useAttendance, useFeeSummary, useProfile, useTimetable } from '../store/selectors';
import { CircularProgress } from '../components/CircularProgress';
import { SyncingPill } from '../components/SyncingPill';
import { Avatar } from '../components/ui/Avatar';
import { PressableScale } from '../components/ui/PressableScale';
import { StatusPill } from '../components/ui/StatusPill';
import { SurfaceCard } from '../components/ui/SurfaceCard';
import { ATTENDANCE_THRESHOLD, classesNeeded, summariseAttendance, type AttendanceSummary, type StatusTone } from '../utils/attendance';
import { formatAmount, formatPercent } from '../utils/format';
import { formatEyebrowDate, formatShortDate, todayClasses, useNow } from '../utils/time';
import { LAYOUT_TRANSITION, staggeredEnter } from '../theme/motion';
import { useTheme } from '../theme/useTheme';

const TABULAR = { fontVariant: ['tabular-nums' as const] };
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

function HeroCard({ summary }: { summary: AttendanceSummary | null }) {
  const { goTo } = useTabs();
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
        <CircularProgress percentage={summary?.percentage ?? 0} radius={38} strokeWidth={7} tone={summary ? ringTone(summary.percentage) : 'brand'} hideLabel />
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
      <SurfaceCard className="flex-1 p-4 justify-between" style={{ minHeight: 124 }}>
        <View>
          <View className="flex-row items-center">
            <Text className="text-subtle text-[11px] font-semibold uppercase tracking-wider">{eyebrow}</Text>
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

function NextClassTile({ slots }: { slots: ClassSlot[] | null }) {
  const now = useNow();
  const { today, next, ongoing } = todayClasses(slots ?? [], now);
  const { goTo } = useTabs();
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

  if (!next) {
    const message = today.length ? 'Done for today' : 'No classes today';
    return (
      <BentoTile eyebrow="Today" footer={today.length ? 'No more classes today' : 'Enjoy the break'} onPress={open} a11yLabel={message} a11yHint="Opens your timetable">
        <Text className="text-foreground text-xl font-bold tracking-tight" numberOfLines={2}>
          {message}
        </Text>
      </BentoTile>
    );
  }

  const time = `${next.start} – ${next.end}`;
  return (
    <BentoTile
      eyebrow={ongoing ? 'Now' : 'Next class'}
      eyebrowDot={ongoing ? 'bg-success' : undefined}
      footer={`${plural(today.length, 'class')} today`}
      onPress={open}
      a11yLabel={`${ongoing ? 'Now' : 'Next class'}: ${next.courseName}, ${time}. ${plural(today.length, 'class')} today`}
      a11yHint="Opens your timetable"
    >
      <Text className="text-foreground text-xl font-bold tracking-tight" style={TABULAR} numberOfLines={1} adjustsFontSizeToFit>
        {time}
      </Text>
      <Text className="text-muted text-[13px] mt-0.5" numberOfLines={1}>
        {next.courseName}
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

  if (fees.billStatus === 'pending') {
    return (
      <BentoTile eyebrow="Fees" footer="Bill not generated yet" onPress={open} a11yLabel="Fees: bill not generated yet" a11yHint="Opens fee details">
        <Text className="text-foreground text-xl font-bold tracking-tight">Pending</Text>
      </BentoTile>
    );
  }

  if (fees.outstanding <= 0) {
    return (
      <BentoTile eyebrow="Fees" footer="Nothing due" onPress={open} a11yLabel="Fees: clear, nothing due" a11yHint="Opens fee details">
        <Text className="text-success text-xl font-bold tracking-tight">Clear</Text>
      </BentoTile>
    );
  }

  const amount = formatAmount(fees.outstanding);
  const footer = fees.dueDate ? `Unpaid · Due ${formatShortDate(fees.dueDate).replace(/ \d{4}$/, '')}` : 'Bill generated';
  return (
    <BentoTile
      eyebrow="Fees"
      eyebrowDot="bg-warn"
      footer={footer}
      onPress={open}
      a11yLabel={`Fees outstanding: ${fees.currency} ${amount}. ${footer}`}
      a11yHint="Opens fee details"
    >
      <Text className="text-foreground text-xl font-bold tracking-tight" style={TABULAR} numberOfLines={1} adjustsFontSizeToFit>
        <Text className="text-muted text-[13px] font-semibold">{fees.currency} </Text>
        {amount}
      </Text>
    </BentoTile>
  );
}

function AlertStrip({ short, atRisk }: { short: Subject[]; atRisk: Subject[] }) {
  const { goTo } = useTabs();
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

export default function HomeScreen() {
  const { goTo } = useTabs();
  const email = useAuthStore((s) => s.email);
  const profile = useProfile();
  const attendance = useAttendance();
  const timetable = useTimetable();
  const fees = useFeeSummary();
  const { colors } = useTheme();
  const now = useNow(60_000);

  const regNo = profile?.regNo || (email ? email.split('@')[0].toUpperCase() : '');
  const title = profile?.name || regNo || 'Welcome';
  const meta = [
    profile?.program,
    profile?.semester && `${profile.semester} Sem`,
    profile?.term,
    profile?.section && `Sec ${profile.section}`,
  ].filter(Boolean);

  const summary = attendance?.subjects.length ? summariseAttendance(attendance.subjects) : null;
  const needsAttention = !!summary && (summary.short.length > 0 || summary.atRisk.length > 0);

  return (
    <LayoutAnimationConfig skipEntering>
      <SafeAreaView edges={['top']} className="flex-1 bg-canvas">
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }}>
          {/* Header */}
          <Animated.View entering={staggeredEnter(0)} className="flex-row items-center pt-4 pb-5">
            <View className="flex-1 mr-3">
              <Text className="text-subtle text-xs font-semibold tracking-wider" style={TABULAR}>
                {formatEyebrowDate(now)}
              </Text>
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
            <PressableScale onPress={() => goTo('profile')} accessibilityLabel="Open profile" style={{ marginLeft: 12, borderRadius: 999 }}>
              <Avatar size={38} name={profile?.name} uri={profile?.profilePicture} />
            </PressableScale>
          </Animated.View>

          <Animated.View layout={LAYOUT_TRANSITION} className="gap-3">
            <UpdateBanner />
            <Animated.View entering={staggeredEnter(1)}>
              <HeroCard summary={summary} />
            </Animated.View>

            <Animated.View entering={staggeredEnter(2)} className="flex-row gap-3">
              <NextClassTile slots={timetable} />
              <FeesTile fees={fees} />
            </Animated.View>

            {needsAttention && summary && (
              <Animated.View entering={staggeredEnter(3)} layout={LAYOUT_TRANSITION}>
                <AlertStrip short={summary.short} atRisk={summary.atRisk} />
              </Animated.View>
            )}

            <Animated.View entering={staggeredEnter(4)} layout={LAYOUT_TRANSITION}>
              <SurfaceCard className="flex-row items-center px-4 py-3">
                <View className="w-2 h-2 rounded-full bg-success mr-3" />
                <Text className="flex-1 text-foreground text-sm font-medium mr-3" numberOfLines={1}>
                  IEMS Student Portal
                </Text>
                <PressableScale
                  onPress={() => Linking.openURL(PORTAL_ORIGIN)}
                  accessibilityLabel="Open the portal in your browser"
                  hitSlop={10}
                >
                  <View className="flex-row items-center rounded-full bg-surface-2 border border-border px-3 py-2">
                    <Text className="text-foreground text-xs font-semibold mr-1.5">Open</Text>
                    <ExternalLink size={13} color={colors.foreground} />
                  </View>
                </PressableScale>
              </SurfaceCard>
            </Animated.View>
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    </LayoutAnimationConfig>
  );
}
