import React, { useEffect, type ReactNode } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';
import { FADE_ENTER, FADE_EXIT, SHEET_ENTER, SHEET_EXIT } from '../../theme/motion';

type Props = {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  surface?: 'canvas' | 'surface';
  /** Label for the dimmed backdrop, which closes the sheet when tapped. */
  backdropLabel?: string;
  /** Stacking order; raise it for a sheet that must cover the lock screen (1000). */
  zIndex?: number;
};

export function BottomSheet({ visible, onClose, children, surface = 'surface', backdropLabel = 'Close', zIndex = 900 }: Props) {
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { zIndex, elevation: zIndex }]}>
      {visible && (
        <Animated.View entering={FADE_ENTER} exiting={FADE_EXIT} style={StyleSheet.absoluteFill}>
          <Pressable className="flex-1 bg-black/40" onPress={onClose} accessibilityRole="button" accessibilityLabel={backdropLabel} />
        </Animated.View>
      )}
      {visible && (
        <Animated.View
          entering={SHEET_ENTER}
          exiting={SHEET_EXIT}
          accessibilityViewIsModal
          className={`absolute left-0 right-0 bottom-0 border-t border-border px-5 pt-2 ${surface === 'canvas' ? 'bg-canvas' : 'bg-surface'}`}
          style={{ borderTopLeftRadius: 28, borderTopRightRadius: 28, borderCurve: 'continuous', paddingBottom: Math.max(insets.bottom, 16) + 12 }}
        >
          <View className="self-center w-10 h-1 rounded-full bg-border mb-3" />
          {children}
        </Animated.View>
      )}
    </View>
  );
}
