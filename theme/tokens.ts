export type ColorTokens = {
  canvas: string;
  surface: string;
  surface2: string;
  border: string;
  foreground: string;
  muted: string;
  subtle: string;
  /** Iris: the single solid accent (active states, spinners, links). */
  primary: string;
  primaryForeground: string;
  primarySoft: string;
  /** Semantic only: good / active / present. Not a brand colour. */
  success: string;
  warn: string;
  /** Tinted background behind warn text (slow-portal banners etc.). */
  warnSoft: string;
  danger: string;
  ctaBg: string;
  ctaFg: string;
  /** Floating chrome (tab dock) background, slightly translucent. */
  dock: string;
  /** Brand gradient, 3 stops (logo, progress rings). */
  gradient: readonly [string, string, string];
};

export const GRADIENT = ['#4285F4', '#7B61FF', '#2DD4BF'] as const;

/** Paper: warm off-white canvas, white surfaces, neutral greys. */
export const paper: ColorTokens = {
  canvas: '#F6F6F4',
  surface: '#FFFFFF',
  surface2: '#EEEEEB',
  border: 'rgba(0,0,0,0.08)',
  foreground: '#111113',
  muted: '#5F5F66',
  subtle: '#76767F',
  primary: '#6B4EFF',
  primaryForeground: '#FFFFFF',
  primarySoft: '#EFEBFF',
  success: '#15803D',
  warn: '#B45309',
  warnSoft: '#FEF3C7',
  danger: '#B91C1C',
  ctaBg: '#111113',
  ctaFg: '#FFFFFF',
  dock: 'rgba(255,255,255,0.95)',
  gradient: GRADIENT,
};

/** Obsidian: near-black neutral surfaces with 8% white hairlines. */
export const obsidian: ColorTokens = {
  canvas: '#09090B',
  surface: '#121215',
  surface2: '#1B1B20',
  border: 'rgba(255,255,255,0.08)',
  foreground: '#F4F4F5',
  muted: '#A1A1AA',
  subtle: '#85858F',
  primary: '#9A87FF',
  primaryForeground: '#09090B',
  primarySoft: '#1D1A33',
  success: '#4ADE80',
  warn: '#FBBF24',
  warnSoft: '#2A2210',
  danger: '#F87171',
  ctaBg: '#F4F4F5',
  ctaFg: '#09090B',
  dock: 'rgba(18,18,21,0.94)',
  gradient: GRADIENT,
};

export const palettes = { paper, obsidian } as const;

/** Corner radii. Everything uses borderCurve: 'continuous' (squircle corners). */
export const RADIUS = {
  /** Cards and grouped lists. */
  card: 26,
  /** Bottom sheet top corners. */
  sheet: 30,
};

/** Padding inside a card that holds a corner-hugging control (buttons, inner tiles). */
export const CARD_INSET = 16;

/**
 * Radius for a shape nested `inset` points inside one of radius `outer`, so both curves share a
 * centre: R_inner = R_outer − d. A floor keeps tight insets from producing hard square corners.
 */
export function concentric(outer: number, inset: number, floor = 6): number {
  return Math.max(outer - inset, floor);
}

/** Apple's minimum touch target, in points. */
export const MIN_TAP = 44;

/** hitSlop that grows a visible control of `size` points to the 44pt minimum. */
export function tapSlop(size: number): number {
  return Math.max(0, Math.ceil((MIN_TAP - size) / 2));
}

/** Figures that line up in columns and don't shift width as they change. */
export const TABULAR = { fontVariant: ['tabular-nums' as const] };
