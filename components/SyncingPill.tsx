import React, { useEffect, useRef, useState } from 'react';
import { TABULAR } from '../theme/tokens';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Check, GlobeOff, WifiOff } from 'lucide-react-native';
import { useAttendanceStore } from '../store/useAttendanceStore';
import { useNetworkStore } from '../store/useNetworkStore';
import { useSyncStore } from '../store/useSyncStore';
import { FADE_ENTER, FADE_EXIT, LAYOUT_TRANSITION, TIMING_CONFIG } from '../theme/motion';
import { useTheme } from '../theme/useTheme';
import { CrossfadeText } from './ui/CrossfadeText';

const SLOW_AFTER_MS = 8000;
/** How long "Updated" lingers after a sync that brought new data. */
const SETTLE_MS = 1200;
/** Same width in every state, so the header never shifts as the label changes. */
const PILL_MIN_WIDTH = 116;

type Mode = 'offline' | 'limited' | 'syncing' | 'done';

/** True once a sync has made no progress for 8 s. Shared by the pill and the galaxy refresh. */
export function useSyncSlow(): boolean {
  const syncing = useAttendanceStore((s) => s.syncing);
  const current = useAttendanceStore((s) => s.syncProgress?.current);
  const offline = useNetworkStore((s) => s.status === 'offline');
  const [slow, setSlow] = useState(false);
  const lastSubject = useRef<number | null | undefined>(null);
  useEffect(() => {
    if (!syncing || offline) {
      lastSubject.current = null;
      setSlow(false);
      return;
    }
    if (current === lastSubject.current) return;
    lastSubject.current = current;
    setSlow(false);
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [syncing, offline, current]);
  return slow;
}

/**
 * The header's status: Offline, Syncing n/6 (or "Portal is slow"), a brief "Updated", else nothing.
 * On a network without internet it says "No internet" (still syncing underneath, in case it's wrong).
 * One pill that morphs between states rather than separate badges popping in and out.
 */
export function SyncingPill() {
  const syncing = useAttendanceStore((s) => s.syncing);
  const syncProgress = useAttendanceStore((s) => s.syncProgress);
  const network = useNetworkStore((s) => s.status);
  const offline = network === 'offline';
  const limited = network === 'limited';
  const { colors } = useTheme();
  const slow = useSyncSlow();
  const [justSynced, setJustSynced] = useState(false);

  // "Updated" only when the sync actually saved new data (a quiet failure leaves lastSyncedAt alone).
  const syncedBefore = useRef(useSyncStore.getState().lastSyncedAt);
  useEffect(() => {
    if (syncing) {
      syncedBefore.current = useSyncStore.getState().lastSyncedAt;
      setJustSynced(false);
      return;
    }
    const last = useSyncStore.getState().lastSyncedAt;
    if (last === syncedBefore.current || useAttendanceStore.getState().error) {
      syncedBefore.current = last;
      return;
    }
    syncedBefore.current = last;
    setJustSynced(true);
    const timer = setTimeout(() => setJustSynced(false), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [syncing]);

  const warn = slow && syncing && network !== 'offline' && network !== 'limited';
  const warnAmount = useSharedValue(0);
  useEffect(() => {
    warnAmount.value = withTiming(warn ? 1 : 0, TIMING_CONFIG.color);
  }, [warn]);

  // The amber "Portal is slow" tint fades in as a layer on top. The pill's own colours stay fixed:
  // an animated colour on a view with entering/layout animations can show black on Android while
  // those run (when the pill appears or its label changes width). Opacity is safe there.
  const warnStyle = useAnimatedStyle(() => ({ opacity: warnAmount.value }));

  // While a sync on a limited network stalls, "No internet" is the honest reason, not "Portal is slow".
  const mode: Mode | null = offline ? 'offline' : limited && (!syncing || slow) ? 'limited' : syncing ? 'syncing' : justSynced ? 'done' : null;
  if (!mode) return null;

  const label =
    mode === 'offline' ? 'Offline' : mode === 'limited' ? 'No internet' : mode === 'done' ? 'Updated' : slow ? 'Portal is slow' : syncProgress ? `Syncing ${syncProgress.current}/${syncProgress.total}` : 'Syncing';
  const textClass = mode === 'offline' || mode === 'limited' ? 'text-muted' : warn ? 'text-warn' : 'text-foreground';

  return (
    <Animated.View
      entering={FADE_ENTER}
      exiting={FADE_EXIT}
      layout={LAYOUT_TRANSITION}
      className="flex-row items-center rounded-full border px-3 py-1.5"
      style={{ minWidth: PILL_MIN_WIDTH, justifyContent: 'center', backgroundColor: colors.surface2, borderColor: colors.border }}
    >
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { margin: -1, borderRadius: 999, borderWidth: 1, backgroundColor: colors.warnSoft, borderColor: colors.warn }, warnStyle]}
      />
      {/* Keyed by mode so the icon crossfades in with its label. A fixed slot (the spinner's size) keeps the label still. */}
      <Animated.View key={mode} entering={FADE_ENTER} style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center' }}>
        {mode === 'offline' ? (
          <WifiOff size={12} color={colors.muted} strokeWidth={2.5} />
        ) : mode === 'limited' ? (
          <GlobeOff size={12} color={colors.muted} strokeWidth={2.5} />
        ) : mode === 'done' ? (
          <Check size={12} color={colors.success} strokeWidth={3} />
        ) : (
          <View style={{ transform: [{ scale: 0.7 }] }}>
            <ActivityIndicator size="small" color={warn ? colors.warn : colors.primary} />
          </View>
        )}
      </Animated.View>
      <CrossfadeText text={label} className={`ml-1 text-[11px] font-bold ${textClass}`} style={TABULAR} />
    </Animated.View>
  );
}
