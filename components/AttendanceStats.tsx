import React from 'react';
import { Text, View } from 'react-native';

type Props = {
  total: number;
  present: number;
  absent: number;
  /** The portal's "Late Reg" column; shown as "--" when it isn't published. */
  lateReg?: number;
  size?: 'sm' | 'lg';
};

const TABULAR = { fontVariant: ['tabular-nums' as const] };

export function AttendanceStats({ total, present, absent, lateReg, size = 'sm' }: Props) {
  const valueClass = size === 'lg' ? 'text-xl font-bold' : 'text-base font-semibold';
  const items = [
    { label: 'Taken', a11y: 'Classes taken', value: total, color: 'text-foreground' },
    { label: 'Present', a11y: 'Present', value: present, color: 'text-success' },
    { label: 'Absent', a11y: 'Absent', value: absent, color: absent ? 'text-danger' : 'text-foreground' },
    { label: 'Late Reg', a11y: 'Late registration', value: lateReg, color: lateReg ? 'text-warn' : 'text-foreground' },
  ];
  return (
    <View className="flex-row">
      {items.map((item) => (
        <View key={item.label} className="flex-1" accessible accessibilityLabel={`${item.a11y}: ${item.value ?? 'not available'}`}>
          <Text className="text-subtle text-[11px] font-semibold uppercase tracking-wider mb-0.5" numberOfLines={1}>
            {item.label}
          </Text>
          <Text className={`${valueClass} ${item.value == null ? 'text-subtle' : item.color}`} style={TABULAR}>
            {item.value ?? '--'}
          </Text>
        </View>
      ))}
    </View>
  );
}
