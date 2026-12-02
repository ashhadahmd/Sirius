import React, { useEffect, useRef } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Stop } from 'react-native-svg';
import Animated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { TIMING_CONFIG } from '../theme/motion';
import { useTheme } from '../theme/useTheme';
import { useSvgId } from './ui/useSvgId';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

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
}

export const CircularProgress = ({
  percentage,
  radius = 60,
  strokeWidth = 10,
  tone = 'brand',
  color,
  hideLabel = false,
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
            <LinearGradient id={gradientId} x1="0" y1="1" x2="1" y2="0">
              <Stop offset="0" stopColor={from} />
              <Stop offset="0.55" stopColor={via} />
              <Stop offset="1" stopColor={to} />
            </LinearGradient>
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
