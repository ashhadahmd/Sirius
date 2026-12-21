import React from 'react';
import { Text, View } from 'react-native';
import type { StatusTone } from '../../utils/attendance';

const CLASSES: Record<StatusTone, { bg: string; text: string; dot: string }> = {
  success: { bg: 'bg-success/10', text: 'text-success', dot: 'bg-success' },
  warn: { bg: 'bg-warn/10', text: 'text-warn', dot: 'bg-warn' },
  danger: { bg: 'bg-danger/10', text: 'text-danger', dot: 'bg-danger' },
  neutral: { bg: 'bg-surface-2', text: 'text-muted', dot: 'bg-subtle' },
};

/** Compact tinted status pill with a leading dot. */
export function StatusPill({ label, tone, dot = true }: { label: string; tone: StatusTone; dot?: boolean }) {
  const c = CLASSES[tone];
  return (
    <View className={`flex-row items-center self-start rounded-full px-2.5 py-[5px] ${c.bg}`}>
      {dot && <View className={`w-1.5 h-1.5 rounded-full mr-1.5 ${c.dot}`} />}
      <Text className={`text-[11px] font-semibold ${c.text}`}>{label}</Text>
    </View>
  );
}
