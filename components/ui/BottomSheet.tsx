import React, { createContext, useContext, useEffect, type ReactNode } from 'react';
import { BackHandler, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { create } from 'zustand';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';
import { FADE_ENTER, FADE_EXIT, SHEET_ENTER, SHEET_EXIT } from '../../theme/motion';

/**
 * Where a sheet is drawn: over the whole app (sheets mounted beside the navigator, like Sign out), or
 * inside a screen (like a fee bill's banks). TalkBack doesn't respect accessibilityViewIsModal on
 * Android, so whatever is behind an open sheet hides itself from screen readers (`BehindSheets`).
 */
type SheetLayer = 'app' | 'screen';

const useOpenSheets = create<Record<SheetLayer, number>>(() => ({ app: 0, screen: 0 }));
const SheetLayerContext = createContext<SheetLayer>('app');

/** Sheets inside this (the navigator's screens) count as screen sheets. */
export function ScreenSheetLayer({ children }: { children: ReactNode }) {
  return <SheetLayerContext.Provider value="screen">{children}</SheetLayerContext.Provider>;
}

/**
 * Content a sheet can open over: hidden from TalkBack and VoiceOver while one is open, so swiping
 * can't reach buttons behind the dimmed backdrop. `layer` says which sheets it sits behind: 'app'
 * for the whole navigator, 'screen' for a screen's own content (its sheet sits outside this).
 */
export function BehindSheets({ layer, style, children }: { layer: SheetLayer; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const covered = useOpenSheets((s) => (layer === 'app' ? s.app > 0 : s.app > 0 || s.screen > 0));
  return (
    <View
      style={[{ flex: 1 }, style]}
      importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}
      accessibilityElementsHidden={covered}
    >
      {children}
    </View>
  );
}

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
  const layer = useContext(SheetLayerContext);

  useEffect(() => {
    if (!visible) return;
    useOpenSheets.setState((s) => ({ [layer]: s[layer] + 1 }));
    return () => useOpenSheets.setState((s) => ({ [layer]: s[layer] - 1 }));
  }, [visible, layer]);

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
