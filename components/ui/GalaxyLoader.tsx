import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { FADE_ENTER, FADE_EXIT } from '../../theme/motion';
import { RADIUS, TABULAR } from '../../theme/tokens';
import { CrossfadeText } from './CrossfadeText';
import { SiriusLoader } from './SiriusLoader';
import { useLiteMotion } from '../../utils/liteMotion';

/** Always-dark deep space, whatever the app theme. */
export const SPACE = '#070812';
const STARLIGHT = '#F4F4F5';
const STARLIGHT_DIM = '#A1A1AA';
const SIRIUS_B = '#BAE6FD';
const WHITE = '#FFFFFF';
const PALE_SAPPHIRE = '#C7D7FE';
const PALE_IRIS = '#DDD6FE';

/** Fixed starfield, so it's the same sky every time: [x %, y %, size px, tint, twinkle band]. */
const STARS: ReadonlyArray<readonly [number, number, number, string, number]> = [
  [6, 14, 1.6, WHITE, 0], [14, 72, 1.2, PALE_SAPPHIRE, 1], [21, 33, 2.2, WHITE, 2], [27, 88, 1.4, PALE_IRIS, 3],
  [33, 9, 1.2, PALE_IRIS, 1], [39, 58, 1, WHITE, 0], [46, 22, 1.8, PALE_SAPPHIRE, 3], [52, 80, 1.2, WHITE, 2],
  [58, 6, 1.4, WHITE, 0], [63, 64, 2.4, PALE_SAPPHIRE, 1], [69, 30, 1, PALE_IRIS, 2], [74, 90, 1.6, WHITE, 3],
  [79, 16, 1.2, WHITE, 1], [84, 52, 1.8, PALE_IRIS, 0], [89, 78, 1, PALE_SAPPHIRE, 2], [94, 36, 1.4, WHITE, 3],
  [10, 46, 1, WHITE, 2], [42, 94, 1.2, PALE_SAPPHIRE, 0], [71, 4, 1, WHITE, 3], [97, 62, 1.2, PALE_IRIS, 1],
];
/** Each band twinkles at its own pace, out of phase with the others. */
const BANDS = [
  { duration: 1800, delay: 0 },
  { duration: 2300, delay: 400 },
  { duration: 2900, delay: 900 },
  { duration: 3400, delay: 200 },
];

/** Ambient shooting stars: [start x as a fraction of width, start y fraction, first delay, gap between runs]. */
const METEORS: ReadonlyArray<readonly [number, number, number, number]> = [
  [0.92, -0.05, 600, 2400],
  [0.7, -0.1, 1900, 3700],
  [1.02, 0.18, 3200, 5100],
];
/** The Easter egg's shower: a quick staggered wave. */
const SHOWER: ReadonlyArray<readonly [number, number]> = [
  [0.98, -0.08], [0.78, -0.12], [1.04, 0.1], [0.6, -0.1], [0.9, 0.22], [0.5, -0.06],
];

const WHISPERS = [
  'α Canis Majoris · 8.6 light-years away',
  'Sirius A & B · Never orbiting alone',
  'Brightest star in the night sky',
  'Keep it above 75% ✦',
  'Built at SSUET · Under the same sky',
];
/** Session-wide, so each discovery shows the next line. */
let whisperIndex = 0;

const EGG_MS = 3500;

/** A unique SVG gradient id per instance (3 ambient + 6 shower meteors never share one). */
let gradientSeq = 0;
const useGradientId = (prefix: string) => useState(() => `${prefix}${++gradientSeq}`)[0];

/** `pace` stretches the twinkle: 2 is half speed. */
function StarBand({ band, animate, pace = 1 }: { band: number; animate: boolean; pace?: number }) {
  const opacity = useSharedValue(0.85);
  useEffect(() => {
    if (!animate) {
      opacity.value = 0.85;
      return;
    }
    const { duration, delay } = BANDS[band];
    opacity.value = withDelay(delay * pace, withRepeat(withTiming(0.25, { duration: duration * pace, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(opacity);
  }, [animate, band, pace]);
  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));
  return (
    // Cached as one GPU texture on Android: twinkling only changes its opacity, never its contents.
    <Animated.View pointerEvents="none" renderToHardwareTextureAndroid style={[StyleSheet.absoluteFill, style]}>
      {STARS.filter((s) => s[4] === band).map(([x, y, size, tint]) => (
        <View
          key={`${x}-${y}`}
          style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: size, height: size, borderRadius: size / 2, backgroundColor: tint }}
        />
      ))}
    </Animated.View>
  );
}

const METEOR_LENGTH = 72;
/** Heading left and down: top-right to bottom-left. */
const METEOR_ANGLE = '148deg';

/** One streak. `gap` repeats it forever; without it, it flies once (the shower). */
function Meteor({ x, y, width, height, delay, gap, duration = 1100, tint = PALE_SAPPHIRE }: { x: number; y: number; width: number; height: number; delay: number; gap?: number; duration?: number; tint?: string }) {
  const id = useGradientId('meteor');
  const progress = useSharedValue(0);
  const travel = Math.hypot(width, height) * 0.85;
  useEffect(() => {
    const run = withTiming(1, { duration, easing: Easing.out(Easing.quad) });
    progress.value =
      gap === undefined
        ? withDelay(delay, run)
        : withDelay(delay, withRepeat(withSequence(run, withTiming(0, { duration: 0 }), withDelay(gap, withTiming(0, { duration: 0 }))), -1));
    return () => cancelAnimation(progress);
  }, []);
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.08, 0.7, 1], [0, 1, 1, 0]),
    transform: [{ translateX: x * width }, { translateY: y * height }, { rotate: METEOR_ANGLE }, { translateX: progress.value * travel }],
  }));
  return (
    <Animated.View pointerEvents="none" renderToHardwareTextureAndroid style={[{ position: 'absolute', left: 0, top: 0, width: METEOR_LENGTH, height: 2 }, style]}>
      <Svg width={METEOR_LENGTH} height={2}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={tint} stopOpacity={0} />
            <Stop offset="1" stopColor={WHITE} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width={METEOR_LENGTH} height={2} rx={1} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** Sirius B: the faint white-dwarf companion, circling the main star while the egg is open. */
function SiriusB({ radius, animate }: { radius: number; animate: boolean }) {
  const angle = useSharedValue(0);
  useEffect(() => {
    if (!animate) return;
    angle.value = withRepeat(withTiming(360, { duration: 4200, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(angle);
  }, [animate]);
  const orbit = useAnimatedStyle(() => ({ transform: [{ rotate: `${animate ? angle.value : 35}deg` }] }));
  return (
    <Animated.View entering={FADE_ENTER} exiting={FADE_EXIT} pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
      <Animated.View style={[{ width: radius * 2, height: radius * 2 }, orbit]}>
        <View style={{ position: 'absolute', right: -6, top: radius - 6, width: 12, height: 12, borderRadius: 6, backgroundColor: SIRIUS_B, opacity: 0.22 }} />
        <View style={{ position: 'absolute', right: -2, top: radius - 2, width: 4, height: 4, borderRadius: 2, backgroundColor: SIRIUS_B }} />
      </Animated.View>
    </Animated.View>
  );
}

type Props = {
  /**
   * 'card': a rounded window inside a screen. 'fullscreen': fills its parent edge to edge.
   * 'band': fills its parent edge to edge with compact card-sized text, and the whisper sits under the
   * title (the pull-to-refresh reveal, where only the middle of the band is visible).
   */
  variant?: 'card' | 'fullscreen' | 'band';
  /** Card height; ignored when fullscreen. */
  height?: number;
  title?: string;
  subtitle?: string;
  /** Extra content under the text, e.g. an elapsed timer. */
  children?: ReactNode;
  loaderSize?: number;
  /** Opens the Easter egg on its own shortly after this turns true (e.g. every 3rd pull-to-refresh). */
  autoEgg?: boolean;
  /** 0 → 1 while the galaxy is being uncovered: the star and text fade in where they already sit. */
  reveal?: SharedValue<number>;
  /** Drives the star's animation (0 to 1) instead of letting it play on its own, e.g. by a pull. */
  starProgress?: SharedValue<number>;
  /** Band only: the height of the top slice the star and text are centred in (where the pull rests open). */
  bandFocus?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Sirius's waiting screen: a small window of deep space with a twinkling starfield, the odd shooting
 * star and the Sirius loader at its centre. Always dark, in both themes. Tapping it opens a quiet
 * Easter egg: a meteor shower, Sirius B circling its star, and a one-line whisper.
 * Everything animates on the UI thread and stops on unmount; Reduce Motion keeps it still.
 */
export function GalaxyLoader({ variant = 'card', height = 148, title, subtitle, children, loaderSize, autoEgg = false, reveal, starProgress, bandFocus, style }: Props) {
  const reduceMotion = useReducedMotion();
  // Lite mode (low-end phone, Battery Saver, Reduce Motion): the sky rests; a tapped egg still plays.
  const lite = useLiteMotion();
  const nebulaId = useGradientId('nebula');
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [egg, setEgg] = useState<{ key: number; whisper: string } | null>(null);
  const eggTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const card = variant === 'card';
  const band = variant === 'band';
  /** Compact sizes: the card and the band. */
  const compact = card || band;
  // The star fills about half its Lottie canvas, so the band's 96 shows a roughly 48 pt star.
  const starSize = loaderSize ?? (band ? 96 : compact ? 44 : 88);
  const centerStyle = useAnimatedStyle(() => {
    if (!reveal) return {};
    // Fades in over the second half of the reveal, eased at both ends.
    const r = Math.min(Math.max((reveal.value - 0.3) / 0.7, 0), 1);
    return { opacity: r * r * (3 - 2 * r) };
  });
  const skyStyle = useAnimatedStyle(() => {
    if (!reveal) return {};
    // The nebula and stars come up gently from the deep-space base, eased at both ends.
    const r = Math.min(Math.max(reveal.value, 0), 1);
    return { opacity: 0.15 + 0.85 * r * r * (3 - 2 * r) };
  });
  // Band: the nebula centres on the star, wherever the focus slice puts it.
  const nebulaY = band && bandFocus && size ? `${Math.round((bandFocus / 2 / size.height) * 100)}%` : '45%';

  const openEgg = () => {
    if (eggTimer.current) return; // One at a time.
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setTimeout(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}), 90);
    const whisper = WHISPERS[whisperIndex++ % WHISPERS.length];
    setEgg({ key: Date.now(), whisper });
    eggTimer.current = setTimeout(() => {
      eggTimer.current = null;
      setEgg(null);
    }, EGG_MS);
  };

  useEffect(() => {
    if (!autoEgg) return;
    const auto = setTimeout(openEgg, 450);
    return () => clearTimeout(auto);
  }, [autoEgg]);

  useEffect(
    () => () => {
      if (eggTimer.current) clearTimeout(eggTimer.current);
      eggTimer.current = null;
    },
    [],
  );

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height: h } = e.nativeEvent.layout;
    if (!size || size.width !== width || size.height !== h) setSize({ width, height: h });
  };

  return (
    <Pressable
      onPress={openEgg}
      onLayout={onLayout}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={[title, subtitle].filter(Boolean).join('. ') || 'Loading'}
      accessibilityLiveRegion="polite"
      style={[
        { backgroundColor: SPACE, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
        card
          ? { height, borderRadius: RADIUS.card, borderCurve: 'continuous', borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)' }
          : { flex: 1 },
        style,
      ]}
    >
      {/* Nebula: Sirius's brand colours, faint, behind everything. */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, skyStyle]}>
      <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <RadialGradient id={nebulaId} cx="50%" cy={nebulaY} rx="65%" ry={band ? '95%' : '75%'}>
            <Stop offset="0" stopColor="#7B61FF" stopOpacity={0.24} />
            <Stop offset="0.45" stopColor="#4285F4" stopOpacity={0.18} />
            <Stop offset="0.75" stopColor="#2DD4BF" stopOpacity={0.07} />
            <Stop offset="1" stopColor="#2DD4BF" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${nebulaId})`} />
      </Svg>

      {BANDS.map((_, i) => (
        <StarBand key={i} band={i} animate={!lite} />
      ))}
      </Animated.View>

      {size && !lite
        ? METEORS.map(([x, y, delay, gap], i) => <Meteor key={i} x={x} y={y} width={size.width} height={size.height} delay={delay} gap={gap} />)
        : null}
      {size && egg && !reduceMotion
        ? SHOWER.map(([x, y], i) => (
            <Meteor key={`${egg.key}-${i}`} x={x} y={y} width={size.width} height={size.height} delay={i * 140} duration={850} tint={i % 2 ? PALE_IRIS : PALE_SAPPHIRE} />
          ))
        : null}

      <Animated.View
        className="items-center px-6"
        pointerEvents="none"
        style={[
          centerStyle,
          // Band: pinned to a fixed spot (and a fixed width, so a changing title can't shift it); the
          // pull only uncovers it.
          band ? { position: 'absolute', left: 0, right: 0, top: 0, height: bandFocus ?? '100%', justifyContent: 'center' } : null,
        ]}
      >
        <View style={{ width: starSize, height: starSize }}>
          {band ? <StarGlow size={starSize} /> : null}
          <SiriusLoader size={starSize} variant="onDark" accessibilityLabel={title ?? 'Loading'} progress={starProgress} />
          {egg ? <SiriusB radius={starSize * 0.62} animate={!reduceMotion} /> : null}
          {band && egg ? (
            // Just under the visible star (it fills the middle half of its canvas), inside the slice the
            // pull uncovers, and without taking space, so nothing shifts.
            <Animated.View
              key={egg.key}
              entering={FADE_ENTER}
              exiting={FADE_EXIT}
              style={{ position: 'absolute', top: starSize * 0.8, left: -120, right: -120, alignItems: 'center' }}
            >
              <Whisper text={egg.whisper} />
            </Animated.View>
          ) : null}
        </View>
        {title ? (
          <View className={compact ? 'mt-3' : 'mt-5'} style={band ? { alignSelf: 'stretch' } : null}>
            <CrossfadeText text={title} className={`${compact ? 'text-[15px]' : 'text-base'} font-semibold text-center`} style={{ color: STARLIGHT }} />
          </View>
        ) : null}
        {subtitle ? (
          <View className="mt-1">
            <CrossfadeText text={subtitle} numberOfLines={2} className="text-[13px] text-center" style={{ color: STARLIGHT_DIM }} />
          </View>
        ) : null}
        {children}
      </Animated.View>

      {egg && !band ? (
        <Animated.View key={egg.key} entering={FADE_ENTER} exiting={FADE_EXIT} pointerEvents="none" style={{ position: 'absolute', bottom: card ? 10 : 48, left: 16, right: 16, alignItems: 'center' }}>
          <Whisper text={egg.whisper} />
        </Animated.View>
      ) : null}
    </Pressable>
  );
}

/** A soft iris halo behind the band's star, so it reads as a light in the dark rather than an icon. */
function StarGlow({ size }: { size: number }) {
  const id = useGradientId('glow');
  const glow = size * 1.5;
  const offset = (size - glow) / 2;
  return (
    <Svg width={glow} height={glow} style={{ position: 'absolute', left: offset, top: offset }} pointerEvents="none">
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#8C90F7" stopOpacity={0.34} />
          <Stop offset="0.45" stopColor="#7B61FF" stopOpacity={0.14} />
          <Stop offset="1" stopColor="#7B61FF" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/** The backdrop's sky moves at this fraction of the galaxy's pace: calmer, for a card that's always on screen. */
const BACKDROP_PACE = 2;

/**
 * The pull-to-refresh galaxy as a backdrop for a card: the same nebula, stars and shooting stars,
 * at half the pace, with room for text on top. Everything stops while `playing` is false (the card's
 * screen isn't in front) and stays still with Reduce Motion.
 */
export function GalaxyBackdrop({ playing }: { playing: boolean }) {
  const lite = useLiteMotion();
  const nebulaId = useGradientId('backdrop');
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const animate = playing && !lite;
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (!size || size.width !== width || size.height !== height) setSize({ width, height });
  };
  return (
    <View pointerEvents="none" onLayout={onLayout} style={StyleSheet.absoluteFill}>
      {/* The galaxy's nebula, stop for stop. */}
      <Svg style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id={nebulaId} cx="50%" cy="45%" rx="65%" ry="75%">
            <Stop offset="0" stopColor="#7B61FF" stopOpacity={0.24} />
            <Stop offset="0.45" stopColor="#4285F4" stopOpacity={0.18} />
            <Stop offset="0.75" stopColor="#2DD4BF" stopOpacity={0.07} />
            <Stop offset="1" stopColor="#2DD4BF" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${nebulaId})`} />
      </Svg>
      {BANDS.map((_, i) => (
        <StarBand key={i} band={i} animate={animate} pace={BACKDROP_PACE} />
      ))}
      {size && animate
        ? METEORS.map(([x, y, delay, gap], i) => (
            <Meteor key={i} x={x} y={y} width={size.width} height={size.height} delay={delay * BACKDROP_PACE} gap={gap * BACKDROP_PACE * 1.5} duration={1100 * 1.4} />
          ))
        : null}
    </View>
  );
}

function Whisper({ text }: { text: string }) {
  return (
    <Text style={[TABULAR, { color: STARLIGHT_DIM, fontSize: 11, letterSpacing: 0.6 }]} numberOfLines={1}>
      {text}
    </Text>
  );
}

/** Starlight text colours, for content passed in as children. */
export const GALAXY_TEXT = { primary: STARLIGHT, secondary: STARLIGHT_DIM } as const;
