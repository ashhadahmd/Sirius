import React, { useEffect } from 'react';
import { Pressable } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { SPRING } from '../../theme/motion';
import { useTheme } from '../../theme/useTheme';

const WIDTH = 50;
const HEIGHT = 30;
const BORDER = 1;
/** Gap between the knob and the track's outer edge (border included). */
const INSET = 3;
const KNOB = HEIGHT - INSET * 2;
const TRAVEL = WIDTH - INSET * 2 - KNOB;

type Props = {
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  accessibilityLabel: string;
  accessibilityHint?: string;
};

export function Toggle({ value, onValueChange, disabled, accessibilityLabel, accessibilityHint }: Props) {
  const { colors } = useTheme();
  const progress = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    progress.value = withSpring(value ? 1 : 0, SPRING.snappy);
  }, [value]);

  const { surface2, border, ctaBg, ctaFg, muted } = colors;
  const trackStyle = useAnimatedStyle(
    () => ({
      backgroundColor: interpolateColor(progress.value, [0, 1], [surface2, ctaBg]),
      borderColor: interpolateColor(progress.value, [0, 1], [border, ctaBg]),
    }),
    [surface2, border, ctaBg],
  );
  const knobStyle = useAnimatedStyle(
    () => ({
      transform: [{ translateX: progress.value * TRAVEL }],
      backgroundColor: interpolateColor(progress.value, [0, 1], [muted, ctaFg]),
    }),
    [muted, ctaFg],
  );

  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onValueChange(!value);
      }}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled: !!disabled }}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      style={{ opacity: disabled ? 0.4 : 1 }}
    >
      <Animated.View style={[{ width: WIDTH, height: HEIGHT, borderRadius: HEIGHT / 2, borderWidth: BORDER, paddingHorizontal: INSET - BORDER, justifyContent: 'center' }, trackStyle]}>
        <Animated.View style={[{ width: KNOB, height: KNOB, borderRadius: KNOB / 2 }, knobStyle]} />
      </Animated.View>
    </Pressable>
  );
}
