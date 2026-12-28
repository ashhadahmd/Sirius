import React, { useEffect, useRef, useState } from 'react';
import { TABULAR } from '../../theme/tokens';
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, Redirect } from 'expo-router';
import Animated from 'react-native-reanimated';
import { AlertCircle, ArrowRight, Download, ShieldCheck, X } from 'lucide-react-native';
import { finishSignIn, normalizeEmail, SignInStep } from '../../services/portal/auth';
import { UNIVERSITY_EMAIL_DOMAIN } from '../../services/portal/config';
import { PortalError } from '../../services/portal/errors';
import { checkLatestVersion, CURRENT_VERSION } from '../../services/updateService';
import { installCopy, useUpdateStore } from '../../store/useUpdateStore';
import { useAuthStore } from '../../store/useAuthStore';
import { MicrosoftSignInWebView, SignInBrowserBar, type SignInBrowserBarHandle } from '../../components/MicrosoftSignInWebView';
import { MicrosoftLogo } from '../../components/ui/MicrosoftLogo';
import { PressableScale } from '../../components/ui/PressableScale';
import { GalaxyLoader } from '../../components/ui/GalaxyLoader';
import { SiriusLogo } from '../../components/ui/SiriusLogo';
import { SurfaceCard } from '../../components/ui/SurfaceCard';
import { FADE_ENTER, FADE_EXIT, LAYOUT_TRANSITION } from '../../theme/motion';
import { useTheme } from '../../theme/useTheme';
import { refreshNetworkState } from '../../store/useNetworkStore';

type Phase = 'idle' | 'starting' | 'microsoft' | 'finishing';
type LoginView = 'update' | 'reconnect' | 'fresh';

const SQUIRCLE = { borderCurve: 'continuous' } as const;

const SHEET_EDGES = Platform.OS === 'ios' ? (['bottom'] as const) : (['top', 'bottom'] as const);

function useKeyboardVisible(): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setVisible(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return visible;
}

/** "2023f-bcs-023@ssuet.edu.pk" -> "2023F-BCS-023" */
function usernameOf(email: string): string {
  return email.split('@')[0].toUpperCase();
}

const DOMAIN_SUFFIX = `@${UNIVERSITY_EMAIL_DOMAIN}`;
function rollNumberInput(text: string): string {
  return text.split('@')[0].replace(/\s+/g, '');
}

export default function LoginScreen() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const savedEmail = useAuthStore((s) => s.email);
  const setSignedIn = useAuthStore((s) => s.setSignedIn);
  const { colors } = useTheme();
  const [input, setInput] = useState('');
  const [useDifferentAccount, setUseDifferentAccount] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [updateRequired, setUpdateRequired] = useState(false);
  const install = useUpdateStore((s) => s.install);
  const installStatus = installCopy(install);
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const browserBar = useRef<SignInBrowserBarHandle>(null);
  const keyboardVisible = useKeyboardVisible();

  useEffect(() => {
    checkLatestVersion().then(({ isLatest, latestVersion: latest, isMajor }) => {
      if (isLatest) return;
      setLatestVersion(latest);
      setUpdateRequired(isMajor);
    });
  }, []);

  if (isAuthenticated) {
    return <Redirect href="/home" />;
  }

  const busy = phase !== 'idle';
  // A major update blocks sign-in; a minor or patch one can be skipped, so nobody is locked out before class.
  const view: LoginView = latestVersion && (updateRequired || !updateDismissed) ? 'update' : savedEmail && !useDifferentAccount ? 'reconnect' : 'fresh';

  const closeWebView = (message = '') => {
    setPendingEmail(null);
    setPhase('idle');
    setError(message);
  };

  const startSignIn = async (raw: string) => {
    const email = normalizeEmail(raw.includes('@') ? raw : `${raw.trim()}${DOMAIN_SUFFIX}`);
    if (!raw.trim() || !email) {
      setError('Enter your roll number.');
      return;
    }
    // Don't open Microsoft's sign-in just to show a dead page.
    if ((await refreshNetworkState()) === 'offline') {
      setError("You're offline. Connect to the internet to sign in.");
      return;
    }
    setError('');
    setPhase('starting');
    setPendingEmail(email);
  };

  const handleStepChange = (step: SignInStep) => {
    if (step.kind === 'microsoft') setPhase('microsoft');
    else if (step.kind === 'callback' || step.kind === 'signed-in') setPhase('finishing');
  };

  const handleSignedIn = async (email: string) => {
    setPhase('finishing');
    try {
      await finishSignIn();
      setSignedIn(email);
      setPendingEmail(null);
      router.replace('/home');
    } catch (err) {
      closeWebView(err instanceof PortalError ? err.message : 'Sign-in failed. Please try again.');
    }
  };

  const primaryCta = (label: string, onPress: () => void, icon: React.ReactNode = <MicrosoftLogo size={18} />) => (
    <PressableScale
      onPress={onPress}
      disabled={busy}
      accessibilityLabel={label}
      style={busy ? { opacity: 0.7 } : undefined}
    >
      <View className="h-14 rounded-2xl bg-cta flex-row items-center justify-center" style={SQUIRCLE}>
        {busy ? (
          <ActivityIndicator size="small" color={colors.ctaFg} />
        ) : (
          <>
            {icon}
            <Text className="text-cta-foreground font-semibold text-base ml-2.5" numberOfLines={1}>
              {label}
            </Text>
          </>
        )}
      </View>
    </PressableScale>
  );

  return (
    <SafeAreaView className="flex-1 bg-canvas">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 32 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View className="flex-1 justify-center">
            <View className="items-center mb-8" accessible accessibilityLabel="Sirius">
              <SiriusLogo size={88} />
            </View>

            <Animated.View layout={LAYOUT_TRANSITION}>
              {error ? (
                <Animated.View
                  entering={FADE_ENTER}
                  exiting={FADE_EXIT}
                  layout={LAYOUT_TRANSITION}
                  className="flex-row items-center rounded-2xl border border-danger/20 bg-danger/10 px-4 py-3 mb-4"
                  style={SQUIRCLE}
                  accessibilityLiveRegion="polite"
                >
                  <AlertCircle size={18} color={colors.danger} />
                  <Text className="text-danger font-medium flex-1 ml-3">{error}</Text>
                </Animated.View>
              ) : null}

              <Animated.View layout={LAYOUT_TRANSITION}>
                {view === 'update' && (
                  <Animated.View key="update" entering={FADE_ENTER} exiting={FADE_EXIT}>
                    <SurfaceCard glow className="p-6">
                      <View className="self-start flex-row items-center rounded-full bg-surface-2 border border-border px-3 py-1 mb-4">
                        <Text className="text-muted text-xs font-semibold" style={TABULAR}>
                          v{CURRENT_VERSION}
                        </Text>
                        <ArrowRight size={12} color={colors.muted} style={{ marginHorizontal: 6 }} />
                        <Text className="text-foreground text-xs font-bold" style={TABULAR}>
                          v{latestVersion}
                        </Text>
                      </View>
                      <Text className="text-foreground text-xl font-bold mb-2">{updateRequired ? 'Update required' : 'Update available'}</Text>
                      <Text className="text-muted leading-relaxed mb-6">
                        {updateRequired
                          ? 'This version of Sirius is out of date. Update to keep using the app.'
                          : 'A newer version of Sirius is out. You can update now or keep signing in with this one.'}
                      </Text>
                      {primaryCta(
                        install.step === 'idle' ? 'Update now' : installStatus.action,
                        () => useUpdateStore.getState().update(latestVersion ?? CURRENT_VERSION),
                        <Download size={18} color={colors.ctaFg} />,
                      )}
                      {installStatus.status && install.step !== 'downloading' ? (
                        <Text className="text-muted text-xs text-center mt-3">{installStatus.status}</Text>
                      ) : install.step === 'downloading' && install.progress !== null ? (
                        <Text className="text-muted text-xs text-center mt-3" style={TABULAR}>
                          {Math.round(install.progress * 100)}%
                        </Text>
                      ) : null}
                    </SurfaceCard>
                    {!updateRequired ? (
                      <Pressable
                        onPress={() => setUpdateDismissed(true)}
                        accessibilityRole="button"
                        className="self-center mt-5 px-3 py-2"
                      >
                        <Text className="text-muted font-medium">Continue to sign in</Text>
                      </Pressable>
                    ) : null}
                  </Animated.View>
                )}

                {view === 'reconnect' && savedEmail && (
                  <Animated.View key="reconnect" entering={FADE_ENTER} exiting={FADE_EXIT}>
                    <SurfaceCard className="p-6">
                      <View className="self-start rounded-full bg-warn-soft border border-warn/30 px-3 py-1 mb-4">
                        <Text className="text-warn text-xs font-semibold">Session expired</Text>
                      </View>
                      <Text className="text-foreground text-xl font-bold mb-1">Welcome back</Text>
                      <Text className="text-muted mb-6" numberOfLines={1}>
                        {savedEmail}
                      </Text>
                      {primaryCta(`Continue as ${usernameOf(savedEmail)}`, () => startSignIn(savedEmail))}
                    </SurfaceCard>
                    <Pressable
                      onPress={() => {
                        setError('');
                        setUseDifferentAccount(true);
                      }}
                      disabled={busy}
                      accessibilityRole="button"
                      className="self-center mt-5 px-3 py-2"
                    >
                      <Text className="text-muted font-medium">Use a different account</Text>
                    </Pressable>
                  </Animated.View>
                )}

                {view === 'fresh' && (
                  <Animated.View key="fresh" entering={FADE_ENTER} exiting={FADE_EXIT}>
                    <Text className="text-foreground text-xl font-bold mb-1">Sign in to Sirius</Text>
                    <Text className="text-muted mb-5">Use your SSUET Microsoft account.</Text>

                    <View className="h-14 rounded-2xl bg-surface-2 border border-border flex-row items-center mb-4" style={SQUIRCLE}>
                      <TextInput
                        className="flex-1 text-foreground text-base font-medium h-full pl-4 pr-2"
                        placeholder="Roll Number"
                        placeholderTextColor={colors.subtle}
                        value={input}
                        onChangeText={(text) => {
                          setInput(rollNumberInput(text));
                          if (error) setError('');
                        }}
                        onSubmitEditing={() => startSignIn(input)}
                        autoCapitalize="characters"
                        autoCorrect={false}
                        spellCheck={false}
                        editable={!busy}
                        textContentType="username"
                        autoComplete="username"
                        returnKeyType="go"
                        accessibilityLabel="Roll number"
                        accessibilityHint={`${DOMAIN_SUFFIX} is added for you`}
                      />
                      <View className="w-px self-stretch bg-border my-3" />
                      <Text className="text-muted text-[15px] font-medium px-3.5" importantForAccessibility="no" accessibilityElementsHidden>
                        {DOMAIN_SUFFIX}
                      </Text>
                    </View>

                    {primaryCta('Continue with Microsoft', () => startSignIn(input))}

                    {savedEmail && useDifferentAccount && (
                      <Pressable
                        onPress={() => {
                          setError('');
                          setUseDifferentAccount(false);
                        }}
                        disabled={busy}
                        accessibilityRole="button"
                        className="self-center mt-5 px-3 py-2"
                      >
                        <Text className="text-muted font-medium">Back to {usernameOf(savedEmail)}</Text>
                      </Pressable>
                    )}
                  </Animated.View>
                )}
              </Animated.View>
            </Animated.View>
          </View>

          <View className="justify-end items-center pt-6" style={{ minHeight: 64 }}>
            {!keyboardVisible && (
              <Animated.View entering={FADE_ENTER} exiting={FADE_EXIT} className="flex-row items-start justify-center px-2">
                <ShieldCheck size={14} color={colors.subtle} style={{ marginTop: 2 }} />
                <Text className="text-subtle text-xs ml-1.5 text-center leading-5 flex-shrink">
                  Authenticates directly with Microsoft. Your password is never stored.
                </Text>
              </Animated.View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={pendingEmail !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => {
        // Back is ignored while the session is being saved, so it can't cancel a sign-in that already worked.
        if (phase !== 'finishing') closeWebView();
      }}>
        <SafeAreaView edges={SHEET_EDGES} className="flex-1 bg-surface">
          <SignInBrowserBar
            ref={browserBar}
            trailing={
              <Pressable
                onPress={() => closeWebView()}
                disabled={phase === 'finishing'}
                accessibilityRole="button"
                accessibilityLabel="Cancel sign-in"
                hitSlop={10}
                className="w-11 h-11 items-center justify-center"
              >
                <X size={20} color={colors.muted} />
              </Pressable>
            }
          />
          {pendingEmail ? (
            <View className="flex-1">
              <MicrosoftSignInWebView
                email={pendingEmail}
                onStepChange={handleStepChange}
                onSignedIn={() => handleSignedIn(pendingEmail)}
                onFailed={(message) => closeWebView(message)}
                onPageLoadStart={(url) => browserBar.current?.start(url)}
                onPageLoadEnd={() => browserBar.current?.finish()}
              />
              {phase !== 'microsoft' ? (
                <Animated.View entering={FADE_ENTER} exiting={FADE_EXIT} className="absolute inset-0">
                  <GalaxyLoader variant="fullscreen" loaderSize={72} title={phase === 'finishing' ? 'Signing you in…' : 'Opening Microsoft sign-in…'} />
                </Animated.View>
              ) : null}
            </View>
          ) : null}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}
