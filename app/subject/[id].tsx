import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import { TriangleAlert } from 'lucide-react-native';
import type { SubjectDetail } from '../../services/portal/types';
import { useAttendanceStore } from '../../store/useAttendanceStore';
import { useSubjectDetails } from '../../store/selectors';
import { AttendanceRow } from '../../components/AttendanceRow';
import { AttendanceStats } from '../../components/AttendanceStats';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { SiriusLoader } from '../../components/ui/SiriusLoader';
import { StatusPill } from '../../components/ui/StatusPill';
import { SurfaceCard } from '../../components/ui/SurfaceCard';
import { attendanceTone, ThresholdBar, toneColor } from '../../components/ui/ThresholdBar';
import { ATTENDANCE_THRESHOLD, attendanceStatus, recoveryBanner, STATUS_META } from '../../utils/attendance';
import { formatPercent } from '../../utils/format';
import { FADE_ENTER, staggeredEnter } from '../../theme/motion';
import { useAfterTransition } from '../../utils/useAfterTransition';
import { useTheme } from '../../theme/useTheme';

const TABULAR = { fontVariant: ['tabular-nums' as const] };

export default function SubjectDetailScreen() {
  const { id } = useLocalSearchParams();
  const { colors } = useTheme();
  const syncing = useAttendanceStore((s) => s.syncing);
  const subjectDetails = useSubjectDetails();
  const showLog = useAfterTransition();
  const detail: SubjectDetail | undefined = typeof id === 'string' ? subjectDetails[id] : undefined;
  const subject = detail?.subject;

  const status = subject ? attendanceStatus(subject.present, subject.totalClasses) : 'none';
  const tone = subject ? attendanceTone(subject.present, subject.totalClasses) : 'none';
  const marked = !!subject && subject.totalClasses > 0;
  const badge = status === 'short' ? 'Short of Attendance' : STATUS_META[status].label;
  const banner = subject ? recoveryBanner(subject.present, subject.totalClasses) : null;
  const meta = subject
    ? [subject.teacher, subject.section && `Sec ${subject.section}`, subject.creditHours != null && `${subject.creditHours} Cr`].filter(Boolean).join(' · ')
    : '';

  return (
    <LayoutAnimationConfig skipEntering>
      <SafeAreaView className="flex-1 bg-canvas">
        <ScreenHeader variant="back" eyebrow={subject?.courseCode} title={subject?.name ?? 'Course'} />

        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
          {syncing && !detail ? (
            <View className="items-center justify-center py-20">
              <SiriusLoader size={56} />
              <Text className="text-muted mt-4 text-sm">Syncing details…</Text>
            </View>
          ) : detail && subject ? (
            <>
              <Animated.View entering={staggeredEnter(0)} className="mb-6">
                <SurfaceCard glow className="p-5">
                  {meta ? (
                    <Text className="text-muted text-sm mb-3" numberOfLines={1}>
                      {meta}
                    </Text>
                  ) : null}
                  <View className="flex-row items-end justify-between mb-2">
                    <View>
                      <Text className="text-5xl font-bold tracking-tight" style={[TABULAR, { color: marked ? toneColor(tone, colors) : colors.subtle }]}>
                        {marked ? `${formatPercent(subject.percentage)}%` : '--'}
                      </Text>
                      <View className="mt-2">
                        <StatusPill label={badge} tone={STATUS_META[status].tone} />
                      </View>
                    </View>
                    <Text className="text-subtle text-xs mb-1">{ATTENDANCE_THRESHOLD}% required</Text>
                  </View>
                  <ThresholdBar percentage={marked ? subject.percentage : null} tone={tone} height={8} />

                  {banner ? (
                    <View
                      className={`flex-row items-center mt-4 px-3.5 py-3 ${status === 'short' ? 'bg-danger/10' : 'bg-warn-soft'}`}
                      style={{ borderRadius: 14, borderCurve: 'continuous' }}
                      accessible
                      accessibilityLabel={banner}
                    >
                      <TriangleAlert size={16} color={status === 'short' ? colors.danger : colors.warn} strokeWidth={2.25} />
                      <Text className={`flex-1 ml-2.5 text-[13px] font-medium leading-[18px] ${status === 'short' ? 'text-danger' : 'text-warn'}`}>{banner}</Text>
                    </View>
                  ) : null}

                  <View className="h-px bg-border my-4" />
                  <AttendanceStats total={subject.totalClasses} present={subject.present} absent={subject.absent} lateReg={subject.lateReg} size="lg" />
                </SurfaceCard>
              </Animated.View>

              <Animated.View entering={staggeredEnter(1)}>
                <View className="flex-row items-baseline justify-between px-1 mb-2">
                  <Text className="text-subtle text-xs font-semibold uppercase tracking-wider">Lecture log</Text>
                  <Text className="text-subtle text-xs" style={TABULAR}>
                    {detail.lectures.length} {detail.lectures.length === 1 ? 'class' : 'classes'}
                  </Text>
                </View>

                {showLog ? (
                  <Animated.View entering={FADE_ENTER}>
                    <SurfaceCard>
                      {detail.lectures.length > 0 ? (
                        detail.lectures.map((record, index) => (
                          <View key={`${record.date}-${record.classNumber ?? index}`}>
                            {index > 0 && <View className="h-px bg-border ml-[60px]" />}
                            <AttendanceRow record={record} />
                          </View>
                        ))
                      ) : (
                        <Text className="text-muted text-center p-6">No lectures recorded yet.</Text>
                      )}
                    </SurfaceCard>
                  </Animated.View>
                ) : null}
              </Animated.View>
            </>
          ) : (
            <SurfaceCard className="p-6 items-center">
              <Text className="text-muted text-center">This course's details aren't available yet.</Text>
            </SurfaceCard>
          )}
        </ScrollView>
      </SafeAreaView>
    </LayoutAnimationConfig>
  );
}
