import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import type { WrapVisual } from '../utils/weekStats';

const SIZE = 64;
const C = SIZE / 2;
const WHITE = '#FFFFFF';
const PALE_IRIS = '#DDD6FE';
const PALE_SAPPHIRE = '#C7D7FE';
const PALE_BLUE = '#BAE6FD';
/** Slow, so the corner never competes with the text. */
const ORBIT_MS = 24000;

/** At most this many points, so a heavy week stays a graphic and not a crowd. */
const MAX_POINTS = 12;

/**
 * The graphic beside each Wrapped fact. The bright star is always the student; everything else is
 * about their week: the classes around them, the day rising and setting, a course they orbit with.
 * Thin lines and points of light in the galaxy's colours; only the orbits move, slowly.
 */
export function WrapGraphic({ visual, animate }: { visual: WrapVisual; animate: boolean }) {
  switch (visual.kind) {
    case 'constellation':
      return <WeekConstellation count={visual.count} />;
    case 'moons':
      return <Moons count={visual.count} animate={animate} />;
    case 'rise':
      return <Horizon rising />;
    case 'set':
      return <Horizon rising={false} />;
    case 'binary':
      return <Binary animate={animate} />;
    case 'home':
      return <Home />;
    case 'break':
      return <Break />;
    case 'trail':
      return <Trail />;
  }
}

/** The student: a bright point with a soft halo. */
function Me({ x = C, y = C, r = 3 }: { x?: number; y?: number; r?: number }) {
  return (
    <>
      <Circle cx={x} cy={y} r={r * 2.6} fill={WHITE} opacity={0.16} />
      <Circle cx={x} cy={y} r={r} fill={WHITE} />
    </>
  );
}

/** Spins its children slowly around the graphic's centre (the spinning layer is cached as a GPU texture on Android). */
function useSpin(animate: boolean, ms: number) {
  const angle = useSharedValue(0);
  useEffect(() => {
    if (!animate) return;
    angle.value = withRepeat(withTiming(angle.value + 360, { duration: ms, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(angle);
  }, [animate, ms]);
  return useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));
}

const onRing = (i: number, n: number, r: number, offset = -90) => {
  const a = ((offset + (360 / n) * i) * Math.PI) / 180;
  return { x: C + r * Math.cos(a), y: C + r * Math.sin(a) };
};

/** The week's classes as a constellation around the student. */
function WeekConstellation({ count }: { count: number }) {
  const n = Math.max(3, Math.min(count, MAX_POINTS));
  const points = Array.from({ length: n }, (_, i) => onRing(i, n, i % 2 ? 22 : 26));
  return (
    <Svg width={SIZE} height={SIZE}>
      {points.map((p, i) => {
        const q = points[(i + 1) % n];
        return <Line key={`l${i}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={PALE_SAPPHIRE} strokeOpacity={0.28} strokeWidth={1} />;
      })}
      {points.map((p, i) => (
        <Circle key={`p${i}`} cx={p.x} cy={p.y} r={1.3} fill={PALE_IRIS} opacity={0.85} />
      ))}
      <Me />
    </Svg>
  );
}

/** A day's classes as moons circling the student: more moons on the marathon day. */
function Moons({ count, animate }: { count: number; animate: boolean }) {
  const spin = useSpin(animate, ORBIT_MS);
  const n = Math.max(1, Math.min(count, 8));
  return (
    <View style={styles.box}>
      <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
        <Circle cx={C} cy={C} r={22} stroke={PALE_SAPPHIRE} strokeOpacity={0.25} strokeWidth={1} strokeDasharray="2 3" fill="none" />
        <Me />
      </Svg>
      <Animated.View renderToHardwareTextureAndroid style={[StyleSheet.absoluteFill, spin]}>
        <Svg width={SIZE} height={SIZE}>
          {Array.from({ length: n }, (_, i) => {
            const p = onRing(i, n, 22);
            return <Circle key={i} cx={p.x} cy={p.y} r={2} fill={PALE_IRIS} />;
          })}
        </Svg>
      </Animated.View>
    </View>
  );
}

/** Rising over the horizon for the first class, or setting after the last. */
function Horizon({ rising }: { rising: boolean }) {
  const star = rising ? { x: 16, y: 36 } : { x: 48, y: 36 };
  return (
    <Svg width={SIZE} height={SIZE}>
      <Path d="M 8 46 A 24 24 0 0 1 56 46" stroke={PALE_SAPPHIRE} strokeOpacity={0.3} strokeWidth={1} strokeDasharray="2 3" fill="none" />
      <Line x1={4} y1={46} x2={60} y2={46} stroke={PALE_IRIS} strokeOpacity={0.45} strokeWidth={1} />
      <Me x={star.x} y={star.y} />
    </Svg>
  );
}

/** The student and their most-attended course, orbiting a shared centre. */
function Binary({ animate }: { animate: boolean }) {
  const spin = useSpin(animate, ORBIT_MS / 2);
  return (
    <View style={styles.box}>
      <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
        <Circle cx={C} cy={C} r={22} stroke={PALE_SAPPHIRE} strokeOpacity={0.25} strokeWidth={1} strokeDasharray="2 3" fill="none" />
        <Circle cx={C} cy={C} r={8} stroke={PALE_IRIS} strokeOpacity={0.2} strokeWidth={1} fill="none" />
      </Svg>
      <Animated.View renderToHardwareTextureAndroid style={[StyleSheet.absoluteFill, spin]}>
        <Svg width={SIZE} height={SIZE}>
          <Me x={C - 8} y={C} />
          <Circle cx={C + 22} cy={C} r={2} fill={PALE_BLUE} />
        </Svg>
      </Animated.View>
    </View>
  );
}

/** The student settled in their usual room: rings around them, like walls. */
function Home() {
  return (
    <Svg width={SIZE} height={SIZE}>
      <Circle cx={C} cy={C} r={12} stroke={PALE_IRIS} strokeOpacity={0.35} strokeWidth={1} fill="none" />
      <Circle cx={C} cy={C} r={22} stroke={PALE_SAPPHIRE} strokeOpacity={0.22} strokeWidth={1} strokeDasharray="2 3" fill="none" />
      <Me />
    </Svg>
  );
}

/** The longest break: the day's orbit with a gap in it. */
function Break() {
  // A 22-radius ring is about 138 long; one 30-long gap, turned to the top right.
  return (
    <Svg width={SIZE} height={SIZE}>
      <Circle cx={C} cy={C} r={22} stroke={PALE_SAPPHIRE} strokeOpacity={0.4} strokeWidth={1.2} strokeDasharray="108 30" strokeLinecap="round" fill="none" rotation={-60} origin={`${C}, ${C}`} />
      <Me />
    </Svg>
  );
}

/** Every class attended: a trail of points leading up to the student. */
function Trail() {
  const steps = 7;
  return (
    <Svg width={SIZE} height={SIZE}>
      {Array.from({ length: steps }, (_, i) => {
        const t = i / steps;
        const x = 6 + t * 40;
        const y = 56 - t * 34 - Math.sin(t * Math.PI) * 6;
        return <Circle key={i} cx={x} cy={y} r={0.8 + t * 1.4} fill={PALE_IRIS} opacity={0.3 + t * 0.6} />;
      })}
      <Me x={50} y={20} />
    </Svg>
  );
}

const styles = StyleSheet.create({ box: { width: SIZE, height: SIZE } });
