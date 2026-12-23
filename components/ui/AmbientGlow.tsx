import React, { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { TIMING } from '../../theme/motion';
import { useTheme } from '../../theme/useTheme';
import { useSvgId } from './useSvgId';

type Props = {
  /** Single-colour glow instead of the Sapphire -> Iris -> Teal aura. */
  color?: string;
  /** Peak opacity of each light. */
  intensity?: number;
  /** Centre of the aura, as fractions of the parent (0..1). */
  center?: { x: number; y: number };
  /** Radius as a fraction of the parent's larger side. */
  radius?: number;
  style?: StyleProp<ViewStyle>;
};

const clamp = (n: number) => Math.max(-0.2, Math.min(1.2, n));

export function AmbientGlow({ color, intensity, center = { x: 0.85, y: 0 }, radius = 0.75, style }: Props) {
  const { colors, isDark } = useTheme();
  const baseId = useSvgId('ambient-glow');
  const [size, setSize] = useState({ w: 0, h: 0 });
  const peak = intensity ?? (isDark ? 0.22 : 0.14);
  const spread = radius * 0.28;

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.w || height !== size.h) setSize({ w: width, h: height });
  };

  const lights = color
    ? [{ color, x: center.x, y: center.y, r: radius, peak }]
    : [
        { color: colors.gradient[0], x: clamp(center.x - spread), y: clamp(center.y - spread * 0.4), r: radius * 0.85, peak },
        { color: colors.gradient[1], x: center.x, y: center.y, r: radius, peak },
        { color: colors.gradient[2], x: clamp(center.x + spread * 0.6), y: clamp(center.y + spread), r: radius * 0.8, peak: peak * 0.85 },
      ];

  const { w, h } = size;
  const longSide = Math.max(w, h);

  return (
    <View pointerEvents="none" onLayout={onLayout} style={[StyleSheet.absoluteFill, style]}>
      {w > 0 && h > 0 && (
        // Drawn once into a GPU texture on Android, instead of re-rasterising three gradients on every
        // frame the card scrolls or the tabs slide.
        <Animated.View entering={FadeIn.duration(TIMING.fade)} renderToHardwareTextureAndroid>
        <Svg width={w} height={h}>
          <Defs>
            {lights.map((light, i) => (
              <RadialGradient
                key={i}
                id={`${baseId}-${i}`}
                gradientUnits="userSpaceOnUse"
                cx={light.x * w}
                cy={light.y * h}
                r={light.r * longSide}
              >
                <Stop offset="0" stopColor={light.color} stopOpacity={light.peak} />
                <Stop offset="0.5" stopColor={light.color} stopOpacity={light.peak * 0.35} />
                <Stop offset="1" stopColor={light.color} stopOpacity={0} />
              </RadialGradient>
            ))}
          </Defs>
          {lights.map((_, i) => (
            <Rect key={i} x={0} y={0} width={w} height={h} fill={`url(#${baseId}-${i})`} />
          ))}
        </Svg>
        </Animated.View>
      )}
    </View>
  );
}
