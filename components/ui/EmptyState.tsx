import React from 'react';
import { Text, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useTheme } from '../../theme/useTheme';
import { SurfaceCard } from './SurfaceCard';

type Props = {
  icon: LucideIcon;
  title: string;
  message: string;
};

/** Card shown where data will appear once the portal provides it. */
export function EmptyState({ icon: Icon, title, message }: Props) {
  const { colors } = useTheme();
  return (
    <SurfaceCard className="p-6 items-center">
      <View className="w-12 h-12 rounded-full bg-surface-2 items-center justify-center mb-3">
        <Icon size={22} color={colors.muted} />
      </View>
      <Text className="text-foreground font-semibold text-base mb-1 text-center">{title}</Text>
      <Text className="text-muted text-center leading-5">{message}</Text>
    </SurfaceCard>
  );
}
