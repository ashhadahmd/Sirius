import React from 'react';
import { Text, View } from 'react-native';
import { Check, Clock, X, type LucideIcon } from 'lucide-react-native';
import type { LectureRecord } from '../services/portal/types';
import { useTheme } from '../theme/useTheme';

const TABULAR = { fontVariant: ['tabular-nums' as const] };
const pad = (n: number) => String(n).padStart(2, '0');

function formatLectureDate(raw: string): string {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  const date = iso ? new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])) : new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  const weekday = date.toLocaleDateString('en-US', { weekday: 'short' });
  const month = date.toLocaleDateString('en-US', { month: 'short' });
  return `${weekday}, ${pad(date.getDate())} ${month} ${date.getFullYear()}`;
}

/** One row of the lecture log; the parent card draws the dividers. */
export const AttendanceRow = ({ record }: { record: LectureRecord }) => {
  const { colors } = useTheme();
  const status: { label: string; color: string; Icon: LucideIcon | null } =
    record.status === 'P'
      ? { label: 'Present', color: colors.success, Icon: Check }
      : record.status === 'A'
        ? { label: 'Absent', color: colors.danger, Icon: X }
        : record.status === 'L'
          ? { label: 'Late', color: colors.warn, Icon: Clock }
          : { label: 'Late Reg', color: colors.subtle, Icon: null };

  const dateLabel = formatLectureDate(record.date);
  const meta = [
    record.classNumber != null && `Class ${record.classNumber}`,
    record.startTime && record.endTime && `${record.startTime} – ${record.endTime}`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View className="flex-row items-center px-4 py-3.5" accessible accessibilityLabel={`${dateLabel}${meta ? `, ${meta}` : ''}: ${status.label}`}>
      {status.Icon ? (
        <View className="w-8 h-8 rounded-full items-center justify-center mr-3" style={{ backgroundColor: `${status.color}1F` }}>
          <status.Icon size={16} color={status.color} strokeWidth={2.5} />
        </View>
      ) : (
        <View className="w-8 h-8 rounded-full items-center justify-center mr-3 bg-surface-2">
          <Text className="text-subtle text-[11px] font-semibold" style={TABULAR}>
            {record.classNumber != null ? `#${record.classNumber}` : '–'}
          </Text>
        </View>
      )}
      <View className="flex-1 mr-3">
        <Text className="text-foreground text-[15px]" style={TABULAR} numberOfLines={1}>
          {dateLabel}
        </Text>
        {meta ? (
          <Text className="text-muted text-[13px] mt-0.5" style={TABULAR} numberOfLines={1}>
            {meta}
          </Text>
        ) : null}
      </View>
      <Text className="text-sm font-semibold" style={{ color: status.color }}>
        {status.label}
      </Text>
    </View>
  );
};
