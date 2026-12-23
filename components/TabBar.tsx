import React, { useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import Animated, { interpolate, Extrapolation, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { BookOpen, CalendarDays, House, User, type LucideIcon } from 'lucide-react-native';
import { TABS, type TabKey } from '../screens/tabs';
import { useTheme } from '../theme/useTheme';

const ICONS: Record<TabKey, LucideIcon> = {
  home: House,
  timetable: CalendarDays,
  courses: BookOpen,
  profile: User,
};

/** The dock's left/right margin (Tailwind left-8 / right-8). */
const DOCK_MARGIN = 32;
/** Gap between the dock edge and the gliding pill. */
const INSET = 6;
const BORDER = 1;
const DOCK_RADIUS = 28;
const PILL_RADIUS = DOCK_RADIUS - INSET;
const ICON_SIZE = 22;

const tabWidthFor = (dockWidth: number) => (dockWidth - INSET * 2 - BORDER * 2) / TABS.length;

type Props = {
  index: number;
  /** Continuous page position from the pager, on the UI thread. */
  position: SharedValue<number>;
  onSelect: (index: number) => void;
};

function TabIcon({ i, position, Icon }: { i: number; position: SharedValue<number>; Icon: LucideIcon }) {
  const { colors } = useTheme();
  const activeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(position.value, [i - 0.5, i, i + 0.5], [0, 1, 0], Extrapolation.CLAMP),
  }));
  return (
    <View style={{ width: ICON_SIZE, height: ICON_SIZE }}>
      <Icon size={ICON_SIZE} color={colors.muted} strokeWidth={2} />
      <Animated.View style={[StyleSheet.absoluteFill, activeStyle]}>
        <Icon size={ICON_SIZE} color={colors.ctaFg} strokeWidth={2.25} />
      </Animated.View>
    </View>
  );
}

export function TabBar({ index, position, onSelect }: Props) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const [measured, setMeasured] = useState<number | null>(null);
  const dockWidth = measured ?? windowWidth - DOCK_MARGIN * 2;
  const tabWidth = tabWidthFor(dockWidth);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (Math.abs(w - dockWidth) > 0.5) setMeasured(w);
  };

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(position.value, [0, TABS.length - 1], [0, (TABS.length - 1) * tabWidth], Extrapolation.CLAMP) }],
  }));

  return (
    <View
      onLayout={onLayout}
      accessibilityRole="tablist"
      className="absolute flex-row items-center border border-border"
      style={{
        left: DOCK_MARGIN,
        right: DOCK_MARGIN,
        height: 64,
        bottom: Math.max(insets.bottom, 16) + 4,
        paddingHorizontal: INSET,
        borderRadius: DOCK_RADIUS,
        borderCurve: 'continuous',
        backgroundColor: colors.dock,
        shadowColor: '#000',
        shadowOpacity: 0.12,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 6 },
        elevation: 8,
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            left: INSET,
            top: INSET,
            bottom: INSET,
            width: tabWidth,
            borderRadius: PILL_RADIUS,
            borderCurve: 'continuous',
            backgroundColor: colors.ctaBg,
          },
          pillStyle,
        ]}
      />
      {TABS.map((tab, i) => (
        <Pressable
          key={tab.key}
          onPress={() => {
            // Like the system tab bars: only the tab already open is ignored, so quick taps across
            // tabs all land (goTo retargets the slide from wherever it is).
            if (i === index) return;
            Haptics.selectionAsync().catch(() => {});
            onSelect(i);
          }}
          accessibilityRole="tab"
          accessibilityLabel={tab.title}
          accessibilityState={{ selected: i === index }}
          className="flex-1 h-full items-center justify-center"
        >
          <TabIcon i={i} position={position} Icon={ICONS[tab.key]} />
        </Pressable>
      ))}
    </View>
  );
}
