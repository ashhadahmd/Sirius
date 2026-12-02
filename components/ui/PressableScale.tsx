import React, { useRef } from 'react';
import { Pressable, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { PRESS_SCALE, SPRING } from '../../theme/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const TAP_SLOP = 12;

export type PressableScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  haptic?: boolean;
  /** Override the pressed scale (default 0.975). */
  scaleTo?: number;
};

export function PressableScale({
  haptic = true,
  scaleTo = PRESS_SCALE,
  onPress,
  onPressIn,
  onPressOut,
  style,
  disabled,
  children,
  ...rest
}: PressableScaleProps) {
  const scale = useSharedValue(1);
  const start = useRef<{ x: number; y: number } | null>(null);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handlePressIn = (e: GestureResponderEvent) => {
    start.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
    scale.value = withSpring(scaleTo, SPRING.press);
    onPressIn?.(e);
  };
  const handlePress = (e: GestureResponderEvent) => {
    const from = start.current;
    start.current = null;
    if (from && (Math.abs(e.nativeEvent.pageX - from.x) > TAP_SLOP || Math.abs(e.nativeEvent.pageY - from.y) > TAP_SLOP)) return;
    if (haptic) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress?.(e);
  };
  const handlePressOut = (e: GestureResponderEvent) => {
    scale.value = withSpring(1, SPRING.press);
    onPressOut?.(e);
  };

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      accessibilityRole={rest.accessibilityRole ?? 'button'}
      accessibilityState={{ disabled: !!disabled, ...rest.accessibilityState }}
      onPress={onPress ? handlePress : undefined}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[style, animatedStyle]}
    >
      {children}
    </AnimatedPressable>
  );
}
