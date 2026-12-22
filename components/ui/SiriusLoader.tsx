import React from 'react';
import { View } from 'react-native';
import LottieView from 'lottie-react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useTheme } from '../../theme/useTheme';

const ON_DARK = require('../../assets/lottie/sirius-loader-on-dark.json');
const ON_LIGHT = require('../../assets/lottie/sirius-loader-on-light.json');

type Props = {
  size?: number;
  accessibilityLabel?: string;
  /** 'auto' follows the app theme; 'onDark' / 'onLight' force a version, e.g. on the always-dark galaxy. */
  variant?: 'auto' | 'onDark' | 'onLight';
};

export function SiriusLoader({ size = 48, accessibilityLabel = 'Loading', variant = 'auto' }: Props) {
  const theme = useTheme();
  const isDark = variant === 'auto' ? theme.isDark : variant === 'onDark';
  const reduceMotion = useReducedMotion();

  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="progressbar" accessibilityLabel={accessibilityLabel}>
      <LottieView
        key={isDark ? 'dark' : 'light'}
        source={isDark ? ON_DARK : ON_LIGHT}
        autoPlay={!reduceMotion}
        progress={reduceMotion ? 0 : undefined}
        loop
        style={{ width: size, height: size }}
      />
    </View>
  );
}
