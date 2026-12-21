import React from 'react';
import { TABULAR } from '../theme/tokens';
import { pushOnce } from '../utils/navigation';
import { Text, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import type { Subject } from '../services/portal/types';
import { attendanceStatus, recoveryInsight, STATUS_META } from '../utils/attendance';
import { formatPercent } from '../utils/format';
import { useTheme } from '../theme/useTheme';
import { AttendanceStats } from './AttendanceStats';
import { PressableScale } from './ui/PressableScale';
import { StatusPill } from './ui/StatusPill';
import { SurfaceCard } from './ui/SurfaceCard';
import { attendanceTone, ThresholdBar, toneColor } from './ui/ThresholdBar';


/** "CS-401 · Sec D · 3 Cr" from whichever parts the portal provides. */
export function courseEyebrow(subject: Pick<Subject, 'courseCode' | 'section' | 'creditHours'>): string {
  return [subject.courseCode, subject.section && `Sec ${subject.section}`, subject.creditHours != null && `${subject.creditHours} Cr`]
    .filter(Boolean)
    .join(' · ');
}

export const SubjectCard = React.memo(function SubjectCard({ subject }: { subject: Subject }) {
  const { colors } = useTheme();
  const status = attendanceStatus(subject.present, subject.totalClasses);
  const meta = STATUS_META[status];
  const tone = attendanceTone(subject.present, subject.totalClasses);
  const marked = subject.totalClasses > 0;
  const percent = marked ? `${formatPercent(subject.percentage)}%` : '--';
  const insight = recoveryInsight(subject.present, subject.totalClasses);
  const eyebrow = courseEyebrow(subject);

  return (
    <PressableScale
      onPress={() => pushOnce({ pathname: '/subject/[id]', params: { id: subject.id } })}
      accessibilityLabel={`${subject.name}, ${marked ? `${percent} attendance` : 'not marked yet'}, ${meta.label}${insight ? `. ${insight}` : ''}`}
      accessibilityHint="Opens the lecture log"
    >
      <SurfaceCard className="p-4">
        <View className="flex-row items-start mb-3.5">
          <View className="flex-1 pr-3">
            {eyebrow ? (
              <Text className="text-subtle text-[11px] font-semibold uppercase tracking-wider mb-1" style={TABULAR} numberOfLines={1}>
                {eyebrow}
              </Text>
            ) : null}
            <Text className="text-foreground font-semibold text-base leading-snug" numberOfLines={2}>
              {subject.name}
            </Text>
            {subject.teacher ? (
              <Text className="text-muted text-sm mt-0.5" numberOfLines={1}>
                {subject.teacher}
              </Text>
            ) : null}
          </View>
          <View className="items-end">
            <View className="flex-row items-center">
              <Text className="text-2xl font-bold" style={[TABULAR, { color: marked ? toneColor(tone, colors) : colors.subtle }]}>
                {percent}
              </Text>
              <ChevronRight size={16} color={colors.subtle} style={{ marginLeft: 2, marginRight: -4 }} />
            </View>
            <View className="mt-1.5">
              <StatusPill label={meta.label} tone={meta.tone} dot={false} />
            </View>
          </View>
        </View>

        <ThresholdBar percentage={marked ? subject.percentage : null} tone={tone} />

        {insight ? (
          <Text className={`text-[13px] font-medium mt-1.5 ${status === 'short' ? 'text-danger' : status === 'atRisk' ? 'text-warn' : 'text-muted'}`} numberOfLines={1}>
            {insight}
          </Text>
        ) : null}

        <View className="bg-surface-2 px-3.5 py-2.5 mt-3" style={{ borderRadius: 12, borderCurve: 'continuous' }}>
          <AttendanceStats total={subject.totalClasses} present={subject.present} absent={subject.absent} lateReg={subject.lateReg} />
        </View>
      </SurfaceCard>
    </PressableScale>
  );
});
