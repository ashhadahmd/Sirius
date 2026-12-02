import React from 'react';
import Svg, { Defs, G, Mask, Path, Rect } from 'react-native-svg';
import { useTheme } from '../../theme/useTheme';
import { SIRIUS_ARC_PATH, SIRIUS_COLORS, SIRIUS_GAP_PATH, SIRIUS_STAR_PATH } from './siriusLogoPaths';
import { useSvgId } from './useSvgId';

type Props = {
  size?: number;
  variant?: 'auto' | 'onLight' | 'onDark' | 'mono';
  /** Colour for the 'mono' variant (defaults to the foreground colour). */
  color?: string;
  accessibilityLabel?: string;
};

/** Square frame around the mark, in the artwork's 1024-unit space. */
const VIEW_BOX = '155 152 720 720';

export function SiriusLogo({ size = 48, variant = 'auto', color, accessibilityLabel = 'Sirius' }: Props) {
  const { isDark, colors } = useTheme();
  const maskId = useSvgId('sirius-gap');

  const palette =
    variant === 'mono'
      ? { star: color ?? colors.foreground, arc: color ?? colors.foreground }
      : variant === 'onDark' || (variant === 'auto' && isDark)
        ? SIRIUS_COLORS.onDark
        : SIRIUS_COLORS.onLight;

  return (
    <Svg width={size} height={size} viewBox={VIEW_BOX} accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <Defs>
        <Mask id={maskId} maskUnits="userSpaceOnUse" x={0} y={0} width={1024} height={1024}>
          <Rect x={0} y={0} width={1024} height={1024} fill="#fff" />
          <Path d={SIRIUS_GAP_PATH} fill="#000" />
        </Mask>
      </Defs>
      <G>
        <Path d={SIRIUS_STAR_PATH} fill={palette.star} mask={`url(#${maskId})`} />
        <Path d={SIRIUS_ARC_PATH} fill={palette.arc} />
      </G>
    </Svg>
  );
}
