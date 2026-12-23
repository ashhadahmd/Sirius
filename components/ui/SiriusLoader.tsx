import React from 'react';
import { View } from 'react-native';
import LottieView, { type LottieViewProps } from 'lottie-react-native';
import Animated, { useAnimatedProps, useReducedMotion, type SharedValue } from 'react-native-reanimated';
import { useTheme } from '../../theme/useTheme';

const ON_DARK = require('../../assets/lottie/sirius-loader-on-dark.json');
const ON_LIGHT = require('../../assets/lottie/sirius-loader-on-light.json');

type Source = LottieViewProps['source'];

const AnimatedLottieView = Animated.createAnimatedComponent(LottieView);

type Props = {
  size?: number;
  accessibilityLabel?: string;
  /** 'auto' follows the app theme; 'onDark' / 'onLight' force a version, e.g. on the always-dark galaxy. */
  variant?: 'auto' | 'onDark' | 'onLight';
  /**
   * Holds the animation at this point (0 to 1), set on the UI thread, instead of playing it: the
   * pull-to-refresh turns the star with the finger. Without it, the animation loops by itself.
   */
  progress?: SharedValue<number>;
};

export function SiriusLoader({ size = 48, accessibilityLabel = 'Loading', variant = 'auto', progress }: Props) {
  const theme = useTheme();
  const isDark = variant === 'auto' ? theme.isDark : variant === 'onDark';
  const source = isDark ? ON_DARK : ON_LIGHT;

  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="progressbar" accessibilityLabel={accessibilityLabel}>
      {progress ? (
        <ScrubbedLottie key={`${isDark}-scrub`} source={source} size={size} progress={progress} />
      ) : (
        <PlayingLottie key={`${isDark}-play`} source={source} size={size} />
      )}
    </View>
  );
}

function PlayingLottie({ source, size }: { source: Source; size: number }) {
  const reduceMotion = useReducedMotion();
  return <LottieView source={source} autoPlay={!reduceMotion} progress={reduceMotion ? 0 : undefined} loop style={{ width: size, height: size }} />;
}

/** Follows the finger directly, so it moves even with Reduce Motion on: nothing plays by itself. */
function ScrubbedLottie({ source, size, progress }: { source: Source; size: number; progress: SharedValue<number> }) {
  const animatedProps = useAnimatedProps(() => ({ progress: progress.value }));
  return <AnimatedLottieView source={source} autoPlay={false} loop={false} animatedProps={animatedProps} style={{ width: size, height: size }} />;
}
