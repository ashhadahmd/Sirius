import "./global.css";
import React from 'react';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useColorScheme } from 'nativewind';
import { PortalBridgeHost } from '../components/PortalBridgeHost';
import { SilentSignInHost } from '../components/SilentSignInHost';
import { AppLockGate } from '../components/AppLockGate';
import { SyncErrorToast } from '../components/SyncErrorToast';
import { SignOutSheet } from '../components/SignOutSheet';
import { SCREEN_ANIMATION } from '../theme/motion';
import { releaseNavigationLock } from '../utils/navigation';
import * as SplashScreen from 'expo-splash-screen';
import { useTheme } from '../theme/useTheme';
import '../store/useThemeStore';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const { colorScheme } = useColorScheme();
  const { isDark, colors } = useTheme();

  const base = isDark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    dark: isDark,
    colors: { ...base.colors, background: colors.canvas, card: colors.surface, text: colors.foreground, border: colors.border, primary: colors.primary },
  };

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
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
      <PortalBridgeHost />
      <SilentSignInHost />
      <SyncErrorToast />
      <AppLockGate />
      <SignOutSheet />
    </ThemeProvider>
  );
}
