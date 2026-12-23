import React, { useRef } from 'react';
import { Pressable, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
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

  /**
   * The shrink runs on the UI thread, so it answers the finger at once even while JavaScript is busy.
   * The gesture never activates (manualActivation, never triggered): it only watches the touch, and the
   * Pressable underneath still handles the press itself, its accessibility, and scrolls cancelling it.
   * A scroll, pull or tab swipe taking over the touch cancels it, which springs the card back.
   */
  const feedback = useTapGesture({
    enabled: !disabled,
    manualActivation: true,
    maxDuration: 60_000,
    maxDistance: TAP_SLOP,
    onBegin: () => {
      'worklet';
      scale.value = withSpring(scaleTo, SPRING.press);
    },
    onFinalize: () => {
      'worklet';
      scale.value = withSpring(1, SPRING.press);
    },
  });

  const handlePressIn = (e: GestureResponderEvent) => {
    start.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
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
    onPressOut?.(e);
  };

  return (
    <GestureDetector gesture={feedback}>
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
    </GestureDetector>
  );
}
