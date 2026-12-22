import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { GalaxyBackdrop, SPACE } from './ui/GalaxyLoader';
import { WrapGraphic } from './WrapGraphic';
import { useLiteMotion } from '../utils/liteMotion';
import type { ClassSlot, Subject } from '../services/portal/types';
import { FADE_ENTER, FADE_EXIT } from '../theme/motion';
import { RADIUS, TABULAR } from '../theme/tokens';
import { weekWrapped } from '../utils/weekStats';

/** Each slide shows this long before moving on by itself. */
const SLIDE_MS = 5000;
/** The card's usual height; it grows past this when the phone's text size is turned up. */
const MIN_HEIGHT = 190;
/** Keeps the facts below the corner graphic, however tall the card grows. */
const TEXT_TOP = 50;

/**
 * "Your week, wrapped": a story-style card with one playful fact per slide, set in the
 * pull-to-refresh galaxy (at a calmer pace). The corner shows a small graphic for each fact, where
 * the bright star is the student: their week as a constellation, a day's classes as moons, and so on.
 * Tap the right side for the next fact and the left side to go back; it also moves on by itself
 * while Home is in front of the student (and not with Reduce Motion). Taps instead of swipes, so it
 * never fights the tab pager.
 */
export function WeekWrapped({ slots, subjects, playing }: { slots: ClassSlot[]; subjects: Subject[]; playing: boolean }) {
  const slides = useMemo(() => weekWrapped(slots, subjects), [slots, subjects]);
  // Lite mode: no auto-advance and still graphics; tapping through still works.
  const lite = useLiteMotion();
  const [index, setIndex] = useState(0);
  const at = slides.length ? index % slides.length : 0;
  const progress = useSharedValue(0);
  const auto = playing && !lite && slides.length > 1;

  // Fill the current segment, then move on. Restarts on every slide change and pauses off screen.
  useEffect(() => {
    if (!auto) {
      cancelAnimation(progress);
      return;
    }
    progress.value = 0;
    progress.value = withTiming(1, { duration: SLIDE_MS, easing: Easing.linear });
    const timer = setTimeout(() => setIndex((i) => i + 1), SLIDE_MS);
    return () => {
      clearTimeout(timer);
      cancelAnimation(progress);
    };
  }, [auto, at]);

  if (!slides.length) return null;
  const slide = slides[at];

  const onPress = (e: GestureResponderEvent) => {
    const back = e.nativeEvent.locationX < 90;
    setIndex((i) => (back ? Math.max(0, (i % slides.length) - 1) : (i % slides.length) + 1));
  };

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${slide.eyebrow}: ${slide.headline}. ${slide.detail}`}
      accessibilityHint={`Fact ${at + 1} of ${slides.length}. Tap for the next one.`}
      style={styles.card}
    >
      <GalaxyBackdrop playing={playing} />
      <Animated.View key={`visual-${slide.key}`} entering={FADE_ENTER} exiting={FADE_EXIT} pointerEvents="none" style={styles.visual}>
        <WrapGraphic visual={slide.visual} animate={playing && !lite} />
      </Animated.View>

      <View className="flex-row gap-1">
        {slides.map((s, i) => (
          <Segment key={s.key} state={i < at ? 'done' : i === at ? 'current' : 'todo'} progress={progress} auto={auto} />
        ))}
      </View>

      <Animated.View key={slide.key} entering={FADE_ENTER} exiting={FADE_EXIT} className="flex-1 justify-end" style={{ paddingTop: TEXT_TOP }}>
        <Text className="text-[11px] font-bold uppercase tracking-widest" style={[TABULAR, { color: 'rgba(255,255,255,0.75)' }]}>
          {slide.eyebrow}
        </Text>
        <Text className="text-[30px] leading-9 font-extrabold tracking-tight mt-1" style={[TABULAR, { color: '#FFFFFF' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
          {slide.headline}
        </Text>
        <Text className="text-[14px] leading-5 mt-1" style={{ color: 'rgba(255,255,255,0.85)' }} numberOfLines={4}>
          {slide.detail}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

function Segment({ state, progress, auto }: { state: 'done' | 'current' | 'todo'; progress: SharedValue<number>; auto: boolean }) {
  const fill = useAnimatedStyle(() => ({
    width: `${(state === 'done' ? 1 : state === 'current' ? (auto ? progress.value : 1) : 0) * 100}%`,
  }));
  return (
    <View style={styles.segment}>
      <Animated.View style={[styles.segmentFill, fill]} />
    </View>
  );
}

const styles = StyleSheet.create({
  // The same frame as the galaxy's card: deep space with a faint starlit edge.
  card: {
    minHeight: MIN_HEIGHT,
    borderRadius: RADIUS.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    overflow: 'hidden',
    padding: 18,
    backgroundColor: SPACE,
  },
  // Kept above the headline (which starts about 92 pt down, even with a two-line detail).
  visual: { position: 'absolute', top: 24, right: 16 },
  segment: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' },
  segmentFill: { height: '100%', backgroundColor: '#FFFFFF' },
});
