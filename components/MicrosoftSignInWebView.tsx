import React, { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Lock } from 'lucide-react-native';
import { TypedWebView, WebViewHandle } from './TypedWebView';
import { classifySignInUrl, isMicrosoftAuthorizeUrl, SignInStep } from '../services/portal/auth';
import { MICROSOFT_LOGIN_HOST, PORTAL_HOST, PORTAL_ORIGIN, PORTAL_PATHS, PORTAL_START_TIMEOUT_MS } from '../services/portal/config';
import { TIMING_CONFIG } from '../theme/motion';
import { useTheme } from '../theme/useTheme';
import { useSvgId } from './ui/useSvgId';

interface MicrosoftSignInWebViewProps {
  email: string;
  silent?: boolean;
  onStepChange?: (step: SignInStep) => void;
  onSignedIn: () => void;
  /** Fires at most once, with a message that can be shown to the user. */
  onFailed: (message: string) => void;
  /** Top-frame page loads, e.g. to drive a SignInBrowserBar. */
  onPageLoadStart?: (url: string) => void;
  onPageLoadEnd?: (url: string) => void;
  style?: StyleProp<ViewStyle>;
}

const START_URL = `${PORTAL_ORIGIN}${PORTAL_PATHS.login}`;

const submitEmailScript = (email: string) =>
  `(function(){var post=function(m){window.ReactNativeWebView.postMessage(JSON.stringify(m));};` +
  `var input=document.getElementById('schoolEmail');var form=input&&input.form;` +
  `if(!form){post({type:'waiting'});return;}` +
  `input.value=${JSON.stringify(email)};post({type:'submitted'});` +
  `HTMLFormElement.prototype.submit.call(form);})();true;`;

const ALLOWED_SCHEMES = /^(https?|about|data|blob):/i;

export function MicrosoftSignInWebView({
  email,
  silent = false,
  onStepChange,
  onSignedIn,
  onFailed,
  onPageLoadStart,
  onPageLoadEnd,
  style,
}: MicrosoftSignInWebViewProps) {
  const ref = useRef<WebViewHandle>(null);
  const [uri, setUri] = useState(START_URL);
  const settled = useRef(false);
  const submitted = useRef(false);
  const reachedMicrosoft = useRef(false);

  const fail = (message: string) => {
    if (settled.current) return;
    settled.current = true;
    onFailed(message);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!reachedMicrosoft.current) fail('The portal is taking too long to respond. Please try again.');
    }, PORTAL_START_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, []);

  const handleNavigation = (navUrl: string, loading: boolean) => {
    if (settled.current || !navUrl) return;
    const step = classifySignInUrl(navUrl);
    onStepChange?.(step);
    if (step.kind === 'microsoft') reachedMicrosoft.current = true;
    else if (step.kind === 'failed') fail(step.message);
    else if (step.kind === 'signed-in' && !loading) {
      settled.current = true;
      onSignedIn();
    }
  };

  const handleLoadEnd = (navUrl: string) => {
    onPageLoadEnd?.(navUrl);
    if (settled.current) return;
    if (classifySignInUrl(navUrl).kind === 'portal-login') {
      if (submitted.current) fail('Microsoft sign-in was not completed.');
      else ref.current?.injectJavaScript(submitEmailScript(email));
    }
    handleNavigation(navUrl, false);
  };

  return (
    <TypedWebView
      ref={ref}
      source={{ uri }}
      style={style}
      sharedCookiesEnabled
      thirdPartyCookiesEnabled
      incognito={false}
      onMessage={(e) => {
        try {
          if (JSON.parse(e.nativeEvent.data).type === 'submitted') submitted.current = true;
        } catch {}
      }}
      onShouldStartLoadWithRequest={(req) => {
        if (req.isTopFrame === false) return true;
        if (!ALLOWED_SCHEMES.test(req.url)) return false;
        if (silent && isMicrosoftAuthorizeUrl(req.url) && !/[?&]prompt=/.test(req.url)) {
          setUri(`${req.url}&prompt=none`);
          return false;
        }
        return true;
      }}
      onNavigationStateChange={(nav) => handleNavigation(nav.url, nav.loading)}
      onLoadStart={(e) => onPageLoadStart?.(e.nativeEvent.url)}
      onLoadEnd={(e) => handleLoadEnd(e.nativeEvent.url)}
      onError={(e) => {
        const { code, description } = e.nativeEvent;
        if (code === -999 || /ERR_ABORTED|cancelled/i.test(description ?? '')) return;
        fail(`Could not load the sign-in page (${description || `error ${code}`}). Check your connection and try again.`);
      }}
    />
  );
}

export type SignInBrowserBarHandle = {
  /** A page started loading: sweep to 75% while it loads. */
  start: (url: string) => void;
  /** The page finished: complete to 100%, then fade out. */
  finish: () => void;
};

function hostOf(url: string): string | null {
  return /^https?:\/\/([^/?#]+)/i.exec(url)?.[1] ?? null;
}

export function SignInBrowserBar({
  ref,
  showPortal = false,
  trailing,
}: {
  ref?: Ref<SignInBrowserBarHandle>;
  showPortal?: boolean;
  trailing?: ReactNode;
}) {
  const { colors } = useTheme();
  const gradientId = useSvgId('signin-bar');
  const [host, setHost] = useState(showPortal ? PORTAL_HOST : MICROSOFT_LOGIN_HOST);
  const [barWidth, setBarWidth] = useState(0);
  const progress = useSharedValue(0);
  const opacity = useSharedValue(0);

  useImperativeHandle(ref, () => ({
    start: (url) => {
      const next = hostOf(url);
      if (next && (showPortal || next !== PORTAL_HOST)) setHost(next);
      opacity.value = 1;
      progress.value = 0;
      progress.value = withTiming(0.75, TIMING_CONFIG.data);
    },
    finish: () => {
      progress.value = withTiming(1, TIMING_CONFIG.fast);
      opacity.value = withDelay(TIMING_CONFIG.fast.duration, withTiming(0, TIMING_CONFIG.fade));
    },
  }));

  const barStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%`, opacity: opacity.value }));
  const [from, via, to] = colors.gradient;

  return (
    <View className="flex-row items-center border-b border-border px-2" onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}>
      <View className="w-11" />
      <View className="flex-1 items-center justify-center py-2.5">
        <View className="flex-row items-center rounded-full bg-surface-2 px-3 py-1.5">
          <Lock size={12} color={colors.muted} strokeWidth={2.5} />
          <Text className="text-muted text-[13px] font-medium ml-1.5" numberOfLines={1} accessibilityLabel={`Secure page: ${host}`}>
            {host}
          </Text>
        </View>
      </View>
      {trailing ?? <View className="w-11" />}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, bottom: 0, height: 2, overflow: 'hidden' }, barStyle]}>
        <Svg width={barWidth} height={2}>
          <Defs>
            <LinearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={barWidth} y2={0}>
              <Stop offset="0" stopColor={from} />
              <Stop offset="0.55" stopColor={via} />
              <Stop offset="1" stopColor={to} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={barWidth} height={2} fill={`url(#${gradientId})`} />
        </Svg>
      </Animated.View>
    </View>
  );
}
