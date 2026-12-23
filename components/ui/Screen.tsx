import React from 'react';
import { Platform, StatusBar, View, type ViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * The top inset from the root SafeAreaProvider, which is already measured by the time a screen
 * mounts. A native SafeAreaView inside the tab pager waits for Android to send it insets after the
 * first layout, so the screen draws under the status bar and then drops down; this avoids that.
 * On a cold start the provider can still report 0 for a frame, so Android falls back to the
 * status bar height, which React Native knows up front.
 */
export function useTopInset(): number {
  const { top } = useSafeAreaInsets();
  if (top > 0 || Platform.OS !== 'android') return top;
  return StatusBar.currentHeight ?? 0;
}

/** A pushed screen's root: canvas background, padded clear of the status bar and the bottom system bar. */
export function Screen({ style, className = '', ...rest }: ViewProps & { className?: string }) {
  const top = useTopInset();
  const { bottom } = useSafeAreaInsets();
  return <View {...rest} className={`flex-1 bg-canvas ${className}`} style={[{ paddingTop: top, paddingBottom: bottom }, style]} />;
}
