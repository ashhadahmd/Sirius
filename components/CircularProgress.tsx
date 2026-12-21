import React, { useEffect, useRef } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Stop } from 'react-native-svg';
import Animated, { Easing, ReduceMotion, cancelAnimation, useAnimatedProps, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { TIMING_CONFIG } from '../theme/motion';
import { useTheme } from '../theme/useTheme';
import { useSvgId } from './ui/useSvgId';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedGradient = Animated.createAnimatedComponent(LinearGradient);

/** One full turn of the gradient, in ms. Slow enough to read as a living sheen, not a spinner. */
const SHEEN_PERIOD_MS = 9000;

type Tone = 'brand' | 'warn' | 'danger';

interface CircularProgressProps {
  percentage: number;
  radius?: number;
  strokeWidth?: number;
  /** 'brand' draws the gradient; 'warn'/'danger' use the semantic colour. */
  tone?: Tone;
  /** Explicit stroke colour; overrides tone. */
  color?: string;
  /** Hide the centre percentage (e.g. to overlay an icon). */
  hideLabel?: boolean;
  /** Slowly turn the brand gradient around the ring. Pass false while the ring is off screen. */
  sheen?: boolean;
}

export const CircularProgress = ({
  percentage,
  radius = 60,
  strokeWidth = 10,
  tone = 'brand',
  color,
  hideLabel = false,
  sheen = false,
}: CircularProgressProps) => {
  const { colors } = useTheme();
  const gradientId = useSvgId('progress');
  const clamped = Math.max(0, Math.min(100, percentage || 0));
  const innerRadius = radius - strokeWidth / 2;
  const circumference = 2 * Math.PI * innerRadius;

  const progress = useSharedValue(clamped / 100);
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    progress.value = withTiming(clamped / 100, TIMING_CONFIG.data);
  }, [clamped]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.value),
  }));

  // The gradient's axis turns around the ring's centre. It only runs while asked to, and
  // Reduce Motion leaves it still.
  const angle = useSharedValue(-Math.PI / 4);
  useEffect(() => {
    if (!sheen) {
      cancelAnimation(angle);
      return;
    }
    angle.value = withRepeat(
      withTiming(angle.value + 2 * Math.PI, { duration: SHEEN_PERIOD_MS, easing: Easing.linear, reduceMotion: ReduceMotion.System }),
      -1,
      false,
      undefined,
      ReduceMotion.System,
    );
    return () => cancelAnimation(angle);
  }, [sheen]);
  const gradientProps = useAnimatedProps(() => {
    const dx = Math.cos(angle.value) / 2;
    const dy = Math.sin(angle.value) / 2;
    return { x1: 0.5 - dx, y1: 0.5 - dy, x2: 0.5 + dx, y2: 0.5 + dy };
  });

  const solid = color ?? (tone === 'warn' ? colors.warn : tone === 'danger' ? colors.danger : null);
  const [from, via, to] = colors.gradient;
  const size = radius * 2;

  return (
    <View
      className="items-center justify-center"
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped) }}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {!solid && (
          <Defs>
            <AnimatedGradient id={gradientId} animatedProps={gradientProps}>
              <Stop offset="0" stopColor={from} />
              <Stop offset="0.55" stopColor={via} />
              <Stop offset="1" stopColor={to} />
            </AnimatedGradient>
          </Defs>
        )}
        <G rotation="-90" origin={`${radius}, ${radius}`}>
          <Circle cx={radius} cy={radius} r={innerRadius} stroke={colors.surface2} strokeWidth={strokeWidth} fill="transparent" />
          <AnimatedCircle
            cx={radius}
            cy={radius}
            r={innerRadius}
            stroke={solid ?? `url(#${gradientId})`}
            strokeWidth={strokeWidth}
            fill="transparent"
            strokeDasharray={circumference}
            animatedProps={animatedProps}
            strokeLinecap="round"
          />
        </G>
      </Svg>
      {!hideLabel && (
        <View className="absolute items-center justify-center" style={{ width: size, height: size }}>
          <Text className="font-bold text-foreground" style={{ fontSize: radius * 0.4, fontVariant: ['tabular-nums'] }}>
            {Math.round(clamped)}%
          </Text>
        </View>
      )}
    </View>
  );
};
