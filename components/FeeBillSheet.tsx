import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { File } from 'expo-file-system';
import { ChevronRight, CircleAlert, CircleCheck, FileText, Share2, X } from 'lucide-react-native';
import type { FeeBank } from '../services/portal/types';
import { cachedFeeBill, downloadFeeBill, type FeeBillStep } from '../services/portal/feeBill';
import { useFeeStore } from '../store/useFeeStore';
import { connectionHint, refreshNetworkState, useNetworkStore } from '../store/useNetworkStore';
import { TABULAR } from '../theme/tokens';
import { StatusPill } from './ui/StatusPill';
import { PortalError } from '../services/portal/errors';
import { FADE_ENTER } from '../theme/motion';
import { useTheme } from '../theme/useTheme';
import { BankBadge, bankDisplayName } from './BankLogo';
import { GroupedCard } from './ui/GroupedList';
import { BottomSheet } from './ui/BottomSheet';
import { PressableScale } from './ui/PressableScale';
import { GALAXY_TEXT, GalaxyLoader } from './ui/GalaxyLoader';
import { openPdf, sharePdf } from '../utils/pdf';

type Phase =
  | { kind: 'choose' }
  | { kind: 'working'; step: FeeBillStep; since: number }
  | { kind: 'done'; file: File; bankId: string; saved: boolean }
  | { kind: 'error'; message: string; bankId: string };

/** Seconds since `since`, ticking once a second while shown. */
function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const s = Math.max(0, Math.floor((now - since) / 1000));
  return (
    <Text className="text-xs mt-2" style={[TABULAR, { color: GALAXY_TEXT.secondary }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}
    </Text>
  );
}

const STEP_TEXT: Record<FeeBillStep, { title: string; detail?: string }> = {
  requesting: { title: 'Requesting your bill…' },
  preparing: { title: 'The portal is preparing your bill…', detail: 'This can take a minute. Keep this sheet open.' },
  downloading: { title: 'Downloading…' },
};

const PDF_TITLE = 'Fee bill';
const OFFLINE_DOWNLOAD = "You're offline. Connect to download this file.";
const shareBill = (file: File) => sharePdf(file, PDF_TITLE);
const openBill = (file: File) => openPdf(file, PDF_TITLE);

type Props = {
  visible: boolean;
  banks: FeeBank[];
  /** The installment voucher to download; omit for the full bill. */
  installment?: { number: number; feeBillId?: string };
  /** Identifies the voucher's saved copies (feeBillKey). */
  billKey: string;
  onClose: () => void;
};

export function FeeBillSheet({ visible, banks, installment, billKey, onClose }: Props) {
  const { colors } = useTheme();
  const [phase, setPhase] = useState<Phase>({ kind: 'choose' });
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    if (visible) setPhase({ kind: 'choose' });
    else controller.current?.abort();
  }, [visible]);
  useEffect(() => () => controller.current?.abort(), []);

  const lastBankId = useFeeStore((s) => s.lastBankId);
  const offline = useNetworkStore((s) => s.status === 'offline');
  // Recomputed each time the sheet opens, so a bill saved in an earlier visit shows as Saved.
  const saved = useMemo(
    () => (visible ? new Set(banks.filter((b) => cachedFeeBill(billKey, b.id)).map((b) => b.id)) : new Set<string>()),
    [visible, banks, billKey, phase.kind === 'done'],
  );
  const ordered = useMemo(() => {
    const last = banks.find((b) => b.id === lastBankId);
    return last ? [last, ...banks.filter((b) => b !== last)] : banks;
  }, [banks, lastBankId]);

  const pick = (bankId: string) => {
    const file = cachedFeeBill(billKey, bankId);
    if (!file) return start(bankId);
    // Already on the phone: open it straight away; a fresh copy is one tap from the done view.
    useFeeStore.getState().setLastBankId(bankId);
    setPhase({ kind: 'done', file, bankId, saved: true });
    openBill(file);
  };

  const start = async (bankId: string) => {
    // Believed offline: re-check (the flag can be stale), then fail at once instead of a 30 s spinner.
    if (useNetworkStore.getState().status === 'offline' && (await refreshNetworkState()) === 'offline') {
      setPhase({ kind: 'error', bankId, message: OFFLINE_DOWNLOAD });
      return;
    }
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    setPhase({ kind: 'working', step: 'requesting', since: Date.now() });
    try {
      const file = await downloadFeeBill(bankId, {
        feeBillId: installment?.feeBillId,
        billKey,
        signal: abort.signal,
        onStep: (step) => !abort.signal.aborted && setPhase((p) => ({ kind: 'working', step, since: p.kind === 'working' ? p.since : Date.now() })),
      });
      if (abort.signal.aborted) return;
      useFeeStore.getState().setLastBankId(bankId);
      setPhase({ kind: 'done', file, bankId, saved: false });
      openBill(file);
    } catch (error) {
      if (abort.signal.aborted) return;
      // No portal request has worked on this network: the connection is the likely reason, so name it.
      setPhase({ kind: 'error', bankId, message: connectionHint() ?? (error instanceof PortalError ? error.message : 'Could not download your fee bill. Check your connection and try again.') });
    }
  };

  const close = () => {
    controller.current?.abort();
    onClose();
  };

  const working = phase.kind === 'working';

  return (
    <BottomSheet visible={visible} onClose={close} surface="canvas" backdropLabel={working ? 'Cancel download' : 'Close'}>
      <View className="flex-row items-center mb-4">
        <Text className="flex-1 text-foreground text-lg font-bold">{phase.kind === 'choose' ? 'Choose a bank' : installment ? `Installment ${installment.number}` : 'Fee bill'}</Text>
        <Pressable onPress={close} accessibilityRole="button" accessibilityLabel={working ? 'Cancel download' : 'Close'} hitSlop={10} className="w-9 h-9 rounded-full bg-surface-2 items-center justify-center">
          <X size={18} color={colors.muted} />
        </Pressable>
      </View>

      {phase.kind === 'choose' && (
        <Animated.View entering={FADE_ENTER}>
          <Text className="text-muted text-sm mb-4 leading-5">{installment ? `Installment ${installment.number} is` : 'Your bill is'} printed with the bank you'll pay at.</Text>
          <GroupedCard>
            {ordered.map((bank) => {
              const isSaved = saved.has(bank.id);
              const lastUsed = bank.id === lastBankId;
              // Saved bills stay fully available offline; the rest need a connection.
              const unavailable = offline && !isSaved;
              return (
                <PressableScale
                  key={bank.id}
                  onPress={() => pick(bank.id)}
                  scaleTo={0.985}
                  accessibilityLabel={[bankDisplayName(bank.name), lastUsed && 'last used', isSaved && 'saved on this phone'].filter(Boolean).join(', ')}
                  accessibilityHint={isSaved ? 'Opens the saved bill' : unavailable ? 'Offline. Connect to download' : 'Downloads your fee bill for this bank'}
                >
                  <View className="flex-row items-center px-4 py-3 min-h-[60px]" style={unavailable ? { opacity: 0.55 } : undefined}>
                    <BankBadge name={bank.name} />
                    <View className="flex-1 ml-3">
                      <Text className="text-foreground text-[15px] font-medium" numberOfLines={1}>
                        {bankDisplayName(bank.name)}
                      </Text>
                      {unavailable ? (
                        <Text className="text-subtle text-xs mt-0.5">Offline — connect to download</Text>
                      ) : lastUsed ? (
                        <Text className="text-subtle text-xs mt-0.5">Last used</Text>
                      ) : null}
                    </View>
                    {isSaved ? (
                      <View className="mr-2">
                        <StatusPill label="Saved" tone="success" dot={false} />
                      </View>
                    ) : null}
                    <ChevronRight size={18} color={colors.subtle} />
                  </View>
                </PressableScale>
              );
            })}
          </GroupedCard>
        </Animated.View>
      )}

      {phase.kind === 'working' && (
        // Up to a minute's wait: the galaxy (and its tap-to-find Easter egg) keeps it pleasant.
        <Animated.View entering={FADE_ENTER}>
          <GalaxyLoader variant="card" height={196} title={STEP_TEXT[phase.step].title} subtitle={STEP_TEXT[phase.step].detail}>
            {phase.step === 'preparing' ? <Elapsed since={phase.since} /> : null}
          </GalaxyLoader>
        </Animated.View>
      )}

      {phase.kind === 'done' && (
        <Animated.View entering={FADE_ENTER}>
          <View className="items-center py-4">
            <CircleCheck size={40} color={colors.success} strokeWidth={1.75} />
            <Text className="text-foreground text-[15px] font-semibold mt-3">{installment ? `Installment ${installment.number} is ready` : 'Your fee bill is ready'}</Text>
            {phase.saved ? <Text className="text-muted text-[13px] mt-1">Saved on this phone</Text> : null}
          </View>
          <View className="flex-row gap-3 mt-4">
            <SheetButton label="Open bill" icon={FileText} primary onPress={() => openBill(phase.file)} />
            <SheetButton label="Share" icon={Share2} onPress={() => shareBill(phase.file).catch(() => {})} />
          </View>
          {phase.saved ? (
            <Pressable onPress={() => start(phase.bankId)} accessibilityRole="button" className="self-center mt-3 px-3 py-3">
              <Text className="text-muted font-medium">Download fresh copy</Text>
            </Pressable>
          ) : null}
        </Animated.View>
      )}

      {phase.kind === 'error' && (
        <Animated.View entering={FADE_ENTER}>
          <View className="items-center py-4 px-2">
            <CircleAlert size={36} color={colors.danger} strokeWidth={1.75} />
            <Text className="text-foreground text-[15px] font-semibold mt-3">Couldn't get your bill</Text>
            <Text className="text-muted text-[13px] mt-1 text-center leading-5" accessibilityLiveRegion="polite">
              {phase.message}
            </Text>
          </View>
          <View className="flex-row gap-3 mt-4">
            <SheetButton label="Try again" primary onPress={() => start(phase.bankId)} />
            <SheetButton label="Other bank" onPress={() => setPhase({ kind: 'choose' })} />
          </View>
        </Animated.View>
      )}
    </BottomSheet>
  );
}

function SheetButton({ label, icon: Icon, primary, onPress }: { label: string; icon?: typeof FileText; primary?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <PressableScale onPress={onPress} accessibilityLabel={label} style={{ flex: 1 }}>
      <View className={`h-12 flex-row items-center justify-center ${primary ? 'bg-cta' : 'bg-surface-2 border border-border'}`} style={{ borderRadius: 14, borderCurve: 'continuous' }}>
        {Icon ? <Icon size={17} color={primary ? colors.ctaFg : colors.foreground} strokeWidth={2.25} /> : null}
        <Text className={`text-[15px] font-semibold ${Icon ? 'ml-2' : ''} ${primary ? 'text-cta-foreground' : 'text-foreground'}`}>{label}</Text>
      </View>
    </PressableScale>
  );
}
