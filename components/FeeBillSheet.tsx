import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import * as Sharing from 'expo-sharing';
import type { File } from 'expo-file-system';
import { ChevronRight, CircleAlert, CircleCheck, FileText, Share2, X } from 'lucide-react-native';
import type { FeeBank } from '../services/portal/types';
import { downloadFeeBill, type FeeBillStep } from '../services/portal/feeBill';
import { PortalError } from '../services/portal/errors';
import { FADE_ENTER } from '../theme/motion';
import { useTheme } from '../theme/useTheme';
import { BankBadge, bankDisplayName } from './BankLogo';
import { GroupedCard } from './ui/GroupedList';
import { BottomSheet } from './ui/BottomSheet';
import { PressableScale } from './ui/PressableScale';
import { SiriusLoader } from './ui/SiriusLoader';

type Phase = { kind: 'choose' } | { kind: 'working'; step: FeeBillStep } | { kind: 'done'; file: File } | { kind: 'error'; message: string; bankId: string };

const STEP_TEXT: Record<FeeBillStep, { title: string; detail?: string }> = {
  requesting: { title: 'Requesting your bill…' },
  preparing: { title: 'The portal is preparing your bill…', detail: 'This can take a minute. Keep this sheet open.' },
  downloading: { title: 'Downloading…' },
};

const PDF = { mimeType: 'application/pdf', title: 'Fee bill' };

async function shareBill(file: File) {
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri, { mimeType: PDF.mimeType, UTI: 'com.adobe.pdf', dialogTitle: PDF.title });
}

async function openBill(file: File) {
  try {
    await file.preview(PDF);
  } catch {
    await shareBill(file).catch(() => {});
  }
}

type Props = {
  visible: boolean;
  banks: FeeBank[];
  onClose: () => void;
};

export function FeeBillSheet({ visible, banks, onClose }: Props) {
  const { colors } = useTheme();
  const [phase, setPhase] = useState<Phase>({ kind: 'choose' });
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    if (visible) setPhase({ kind: 'choose' });
    else controller.current?.abort();
  }, [visible]);
  useEffect(() => () => controller.current?.abort(), []);

  const start = async (bankId: string) => {
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    setPhase({ kind: 'working', step: 'requesting' });
    try {
      const file = await downloadFeeBill(bankId, { signal: abort.signal, onStep: (step) => !abort.signal.aborted && setPhase({ kind: 'working', step }) });
      if (abort.signal.aborted) return;
      setPhase({ kind: 'done', file });
      openBill(file);
    } catch (error) {
      if (abort.signal.aborted) return;
      setPhase({ kind: 'error', bankId, message: error instanceof PortalError ? error.message : 'Could not download your fee bill. Check your connection and try again.' });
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
        <Text className="flex-1 text-foreground text-lg font-bold">{phase.kind === 'choose' ? 'Choose a bank' : 'Fee bill'}</Text>
        <Pressable onPress={close} accessibilityRole="button" accessibilityLabel={working ? 'Cancel download' : 'Close'} hitSlop={10} className="w-9 h-9 rounded-full bg-surface-2 items-center justify-center">
          <X size={18} color={colors.muted} />
        </Pressable>
      </View>

      {phase.kind === 'choose' && (
        <Animated.View entering={FADE_ENTER}>
          <Text className="text-muted text-sm mb-4 leading-5">Your bill is printed with the bank you'll pay at.</Text>
          <GroupedCard>
            {banks.map((bank) => (
              <PressableScale
                key={bank.id}
                onPress={() => start(bank.id)}
                scaleTo={0.985}
                accessibilityLabel={bankDisplayName(bank.name)}
                accessibilityHint="Downloads your fee bill for this bank"
              >
                <View className="flex-row items-center px-4 py-3 min-h-[60px]">
                  <BankBadge name={bank.name} />
                  <Text className="flex-1 ml-3 text-foreground text-[15px] font-medium" numberOfLines={1}>
                    {bankDisplayName(bank.name)}
                  </Text>
                  <ChevronRight size={18} color={colors.subtle} />
                </View>
              </PressableScale>
            ))}
          </GroupedCard>
        </Animated.View>
      )}

      {phase.kind === 'working' && (
        <Animated.View entering={FADE_ENTER} className="items-center py-8" accessibilityLiveRegion="polite">
          <SiriusLoader size={56} />
          <Text className="text-foreground text-[15px] font-semibold mt-4 text-center">{STEP_TEXT[phase.step].title}</Text>
          {STEP_TEXT[phase.step].detail ? <Text className="text-muted text-[13px] mt-1 text-center">{STEP_TEXT[phase.step].detail}</Text> : null}
        </Animated.View>
      )}

      {phase.kind === 'done' && (
        <Animated.View entering={FADE_ENTER}>
          <View className="items-center py-4">
            <CircleCheck size={40} color={colors.success} strokeWidth={1.75} />
            <Text className="text-foreground text-[15px] font-semibold mt-3">Your fee bill is ready</Text>
          </View>
          <View className="flex-row gap-3 mt-4">
            <SheetButton label="Open bill" icon={FileText} primary onPress={() => openBill(phase.file)} />
            <SheetButton label="Share" icon={Share2} onPress={() => shareBill(phase.file).catch(() => {})} />
          </View>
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
