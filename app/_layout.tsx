import "./global.css";
import React, { useEffect } from 'react';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useColorScheme } from 'nativewind';
import { PortalBridgeHost } from '../components/PortalBridgeHost';
import { SilentSignInHost } from '../components/SilentSignInHost';
import { AppLockGate } from '../components/AppLockGate';
import { SyncErrorToast } from '../components/SyncErrorToast';
import { SignOutSheet } from '../components/SignOutSheet';
import { WelcomeSheet } from '../components/WelcomeSheet';
import { CrashScreen } from '../components/CrashScreen';
import { BehindSheets, ScreenSheetLayer } from '../components/ui/BottomSheet';
import { SCREEN_ANIMATION } from '../theme/motion';
import { releaseNavigationLock } from '../utils/navigation';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { useTheme } from '../theme/useTheme';
import '../store/useThemeStore';
// Loaded at launch so a student's choice about usage counts is applied straight away.
import '../store/usePrivacyStore';
import { startNetworkMonitor } from '../store/useNetworkStore';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** A screen that crashes while drawing shows a calm fallback with Try again, instead of closing the app. */
export { CrashScreen as ErrorBoundary };

export default function RootLayout() {
  const { colorScheme } = useColorScheme();
  const { isDark, colors } = useTheme();
  useEffect(() => startNetworkMonitor(), []);
  // The window behind the app (seen for a frame during transitions, the keyboard, or coming back to
  // the app) matches the app's own background in whichever theme is showing.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.canvas).catch(() => {});
  }, [colors.canvas]);

  const base = isDark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    dark: isDark,
    colors: { ...base.colors, background: colors.canvas, card: colors.surface, text: colors.foreground, border: colors.border, primary: colors.primary },
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <ThemeProvider value={navTheme}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      {/* Screens hide from screen readers while an app-wide sheet (Sign out, Welcome) is open. */}
      <BehindSheets layer="app">
        <ScreenSheetLayer>
          <Stack
            screenOptions={{ headerShown: false, animation: SCREEN_ANIMATION, contentStyle: { backgroundColor: colors.canvas } }}
            screenListeners={{ transitionEnd: releaseNavigationLock }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="home" />
            <Stack.Screen name="subject/[id]" />
            <Stack.Screen name="fees" />
            <Stack.Screen name="admit-cards" />
            <Stack.Screen name="about" />
          </Stack>
        </ScreenSheetLayer>
      </BehindSheets>
      <PortalBridgeHost />
      <SilentSignInHost />
      <SyncErrorToast />
      <WelcomeSheet />
      <AppLockGate />
      <SignOutSheet />
    </ThemeProvider>
    </GestureHandlerRootView>
  );
}
