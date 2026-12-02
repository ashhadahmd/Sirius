import React from 'react';
import { Image, Text, View } from 'react-native';
import { User } from 'lucide-react-native';
import { useTheme } from '../../theme/useTheme';

type Props = {
  size: number;
  name?: string | null;
  uri?: string | null;
};

/** "Muhammad Ashhad Ahmed" -> "MA"; a single word gives one letter. */
function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter((w) => /^[a-z]/i.test(w));
  return words
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

export function Avatar({ size, name, uri }: Props) {
  const { colors } = useTheme();
  const initials = name ? initialsOf(name) : '';

  return (
    <View
      className="rounded-full bg-surface-2 border border-border items-center justify-center overflow-hidden"
      style={{ width: size, height: size }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size }} resizeMode="cover" />
      ) : initials ? (
        <Text className="text-muted font-semibold" style={{ fontSize: Math.round(size * 0.38) }}>
          {initials}
        </Text>
      ) : (
        <User size={Math.round(size * 0.45)} color={colors.muted} />
      )}
    </View>
  );
}
