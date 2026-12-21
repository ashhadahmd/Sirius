import React from 'react';
import { TABULAR } from '../../theme/tokens';
import { Text, View } from 'react-native';
import { formatAmount } from '../../utils/format';


const SIZES = {
  md: { figure: 'text-xl', currency: 'text-[13px]' },
  lg: { figure: 'text-3xl', currency: 'text-[15px]' },
  xl: { figure: 'text-4xl', currency: 'text-lg' },
} as const;

type Props = {
  amount: number;
  currency: string;
  size?: keyof typeof SIZES;
  /** Text colour class for the figure. */
  tone?: string;
};

/**
 * A currency amount that always fits its container: the figure is its own single-line text so
 * adjustsFontSizeToFit can shrink it, which a figure nested inside another Text can't do on Android.
 */
export function Amount({ amount, currency, size = 'md', tone = 'text-foreground' }: Props) {
  const s = SIZES[size];
  const figure = formatAmount(amount);
  return (
    <View className="flex-row items-baseline" accessible accessibilityLabel={`${currency} ${figure}`}>
      <Text className={`text-muted ${s.currency} font-semibold mr-1`}>{currency}</Text>
      <Text
        className={`flex-1 ${tone} ${s.figure} font-bold tracking-tight`}
        style={TABULAR}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.5}
      >
        {figure}
      </Text>
    </View>
  );
}
