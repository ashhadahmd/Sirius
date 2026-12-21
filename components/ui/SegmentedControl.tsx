import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { SPRING } from '../../theme/motion';
import { useTheme } from '../../theme/useTheme';

type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
  estimatedWidth?: number;
};

const INSET = 3;
const BORDER = 1;

export function SegmentedControl<T extends string>({ options, value, onChange, accessibilityLabel, estimatedWidth }: Props<T>) {
  const { colors } = useTheme();
  const [measured, setMeasured] = useState<number | null>(null);
  const width = measured ?? estimatedWidth ?? 0;
  const segmentWidth = width ? (width - BORDER * 2 - INSET * 2) / options.length : 0;
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const translateX = useSharedValue(index * segmentWidth);
  const lastIndex = useRef(index);

  useEffect(() => {
    if (index !== lastIndex.current) {
      lastIndex.current = index;
      translateX.value = withSpring(index * segmentWidth, SPRING.snappy);
    } else {
      translateX.value = index * segmentWidth;
    }
  }, [index, segmentWidth]);

  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: translateX.value }] }));

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      onLayout={(e: LayoutChangeEvent) => {
        const w = e.nativeEvent.layout.width;
        if (Math.abs(w - width) > 0.5) setMeasured(w);
      }}
      className="flex-row h-10 rounded-full bg-surface-2 border border-border"
      style={{ padding: INSET }}
    >
      {segmentWidth > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              top: INSET,
              bottom: INSET,
              left: INSET,
              width: segmentWidth,
              borderRadius: 999,
              backgroundColor: colors.surface,
              shadowColor: '#000',
              shadowOpacity: 0.08,
              shadowRadius: 4,
              shadowOffset: { width: 0, height: 1 },
              elevation: 2,
            },
            thumbStyle,
          ]}
        />
      )}
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={option.label}
            onPress={() => {
              if (selected) return;
              Haptics.selectionAsync().catch(() => {});
              onChange(option.value);
            }}
            className="flex-1 items-center justify-center"
          >
            <Text className={`text-[13px] font-semibold ${selected ? 'text-foreground' : 'text-muted'}`}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
