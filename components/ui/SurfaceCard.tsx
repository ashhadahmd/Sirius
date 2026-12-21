import React from 'react';
import { View, type ViewProps } from 'react-native';
import { AmbientGlow } from './AmbientGlow';
import { RADIUS } from '../../theme/tokens';

export const CARD_RADIUS = RADIUS.card;

type Props = ViewProps & {
  className?: string;
  /** Mount a soft brand aura behind the content. */
  glow?: boolean;
};

export function SurfaceCard({ className = '', glow = false, style, children, ...rest }: Props) {
  return (
    <View
      {...rest}
      className={`bg-surface border border-border overflow-hidden ${className}`}
      style={[{ borderRadius: CARD_RADIUS, borderCurve: 'continuous' }, style]}
    >
      {glow && <AmbientGlow />}
      {children}
    </View>
  );
}
