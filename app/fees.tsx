import React, { useRef, useState } from 'react';
import { BehindSheets } from '../components/ui/BottomSheet';
import { Screen } from '../components/ui/Screen';
import { GalaxyPull } from '../components/GalaxyPull';
import { ScrollView as PullScrollView } from 'react-native-gesture-handler';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { LayoutAnimationConfig, useAnimatedStyle, useDerivedValue, withTiming } from 'react-native-reanimated';
import { BookOpen, ChevronRight, Download, Wallet } from 'lucide-react-native';
import type { FeeInstallment, FeeSummary } from '../services/portal/types';
import { useFeeSummary } from '../store/selectors';
import { FeeBillSheet } from '../components/FeeBillSheet';
import { Amount } from '../components/ui/Amount';
import { EmptyState } from '../components/ui/EmptyState';
import { OfflineEmptyState, useFirstLaunchOffline } from '../components/OfflineEmptyState';
import { SkeletonCard, SkeletonList, useFirstSync } from '../components/ui/Skeleton';
import { GroupedCard, ListRow, SectionLabel } from '../components/ui/GroupedList';
import { PressableScale } from '../components/ui/PressableScale';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { StatusPill } from '../components/ui/StatusPill';
import { SurfaceCard } from '../components/ui/SurfaceCard';
import type { StatusTone } from '../utils/attendance';
import { formatAmount } from '../utils/format';
import { formatDueDate, formatShortDate } from '../utils/time';
import { feeStatus, isOverdue } from '../utils/fees';
import { useCopy } from '../utils/clipboard';
import { feeBillKey } from '../services/portal/feeBill';
import { FADE_ENTER, FADE_EXIT, LAYOUT_TRANSITION, TIMING_CONFIG, staggeredEnter } from '../theme/motion';
import { CARD_INSET, RADIUS, concentric, TABULAR } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

/** Buttons sit CARD_INSET inside a card, so their corners follow the card's. */
const BUTTON_RADIUS = concentric(RADIUS.card, CARD_INSET);

function billStatus(fees: FeeSummary): { label: string; tone: StatusTone } {
  if (fees.billStatus === 'pending') return { label: 'Not generated', tone: 'neutral' };
  if (fees.installments) {
    const paid = fees.installments.filter((i) => i.status === 'paid').length;
    if (paid === fees.installments.length) return { label: 'Paid', tone: 'success' };
    return { label: `${paid} of ${fees.installments.length} paid`, tone: 'warn' };
  }
  if (fees.billStatus === 'paid' || fees.outstanding <= 0) return { label: 'Paid', tone: 'success' };
  const status = feeStatus(fees);
  if (status.kind === 'due' && status.overdue) return { label: 'Overdue', tone: 'danger' };
  return { label: 'Generated', tone: 'warn' };
}

function DownloadButton({ label, onPress, disabled, hint }: { label: string; onPress: () => void; disabled?: boolean; hint?: string }) {
  const { colors } = useTheme();
  return (
    <PressableScale onPress={onPress} disabled={disabled} accessibilityLabel={label} accessibilityHint={hint} style={{ marginTop: CARD_INSET, opacity: disabled ? 0.4 : 1 }}>
      <View className="flex-row items-center justify-center h-12 bg-cta" style={{ borderRadius: BUTTON_RADIUS, borderCurve: 'continuous' }}>
        <Download size={18} color={colors.ctaFg} strokeWidth={2.25} />
        <Text className="text-cta-foreground text-[15px] font-semibold ml-2">{label}</Text>
      </View>
    </PressableScale>
  );
}

/** "Bill 1234567 · Copy": the bill number, tappable to copy. */
function BillNumber({ billNumber, copied, onCopy }: { billNumber: string; copied: boolean; onCopy: () => void }) {
  return (
    <Pressable
      onPress={onCopy}
      hitSlop={{ top: 8, bottom: 8 }}
      accessibilityRole="button"
      accessibilityLabel={`Bill number ${billNumber}`}
      accessibilityHint="Copies the bill number"
      className="self-start flex-row items-center mt-1"
    >
      <Text className="text-muted text-[13px]" style={TABULAR}>
        Bill {billNumber}
      </Text>
      <Text className={`text-[13px] font-semibold ml-2 ${copied ? 'text-success' : 'text-primary'}`}>{copied ? 'Copied' : 'Copy'}</Text>
    </Pressable>
  );
}

/**
 * The top summary. With installments it's only the balance and status; each installment card
 * carries its own bill number, due date and download.
 */
function BalanceCard({ fees, onOpenBill, copied, onCopy }: { fees: FeeSummary; onOpenBill: () => void; copied: string | null; onCopy: (billNumber: string) => void }) {
  const status = billStatus(fees);
  const registered = !!fees.registrationStatus && /submit|complete|approved/i.test(fees.registrationStatus);
  const fullBill = !fees.installments && fees.billStatus !== 'pending';
  const settled = fees.billStatus === 'paid' || fees.outstanding <= 0;
  const dueDate = fullBill && !settled ? fees.dueDate : undefined;
  const overdue = status.label === 'Overdue';
  const canOpen = !!fees.banks?.length;

  return (
    <SurfaceCard glow style={{ padding: CARD_INSET }}>
      <View className="flex-row items-center justify-between">
        <Text className="text-subtle text-[11px] font-semibold uppercase tracking-wider">Outstanding balance</Text>
        <StatusPill {...status} />
      </View>

      <View className="mt-3">
        {fees.billStatus === 'pending' ? (
          <Text className="text-foreground text-2xl font-bold tracking-tight">Bill not generated yet</Text>
        ) : (
          <Amount amount={fees.outstanding} currency={fees.currency} size="xl" />
        )}
      </View>

      {dueDate || fees.registrationStatus ? (
        <View className="flex-row items-center flex-wrap mt-3 gap-2">
          {dueDate ? (
            <Text className="text-muted text-sm mr-1" style={TABULAR}>
              {overdue ? 'Was due' : 'Due'} {formatShortDate(dueDate)}
            </Text>
          ) : null}
          {fees.registrationStatus ? (
            <StatusPill label={`Registration: ${fees.registrationStatus}`} tone={registered ? 'success' : 'neutral'} dot={false} />
          ) : null}
        </View>
      ) : null}

      {fullBill && fees.billNumber ? (
        <View className="mt-2">
          <BillNumber billNumber={fees.billNumber} copied={copied === fees.billNumber} onCopy={() => onCopy(fees.billNumber!)} />
        </View>
      ) : null}

      {fullBill && (
        <DownloadButton
          label={canOpen ? 'Download Fee Bill' : 'Bill not available yet'}
          onPress={onOpenBill}
          disabled={!canOpen}
          hint={canOpen ? 'Choose a bank, then download your official fee bill' : undefined}
        />
      )}
    </SurfaceCard>
  );
}

/** "Due 02 Dec · Valid until 14 Dec · PKR 67,000 after"; the late amount only when it's actually higher. */
function installmentDates(item: FeeInstallment): string | null {
  const parts = [
    item.dueDate ? `Due ${formatDueDate(item.dueDate)}` : null,
    item.validUntil ? `Valid until ${formatDueDate(item.validUntil)}` : null,
    item.lateAmount != null && item.lateAmount > item.amount ? `${item.currency} ${formatAmount(item.lateAmount)} after` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}

function InstallmentCard({ item, onDownload, copied, onCopy }: { item: FeeInstallment; onDownload: () => void; copied: boolean; onCopy: (billNumber: string) => void }) {
  // A paid installment is a single quiet row, so the one still to pay stands out.
  if (item.status === 'paid') {
    return (
      <SurfaceCard style={{ paddingHorizontal: CARD_INSET, paddingVertical: 14, opacity: 0.7 }} accessible accessibilityLabel={`Installment ${item.number}, ${item.currency} ${formatAmount(item.amount)}, paid`}>
        <View className="flex-row items-center">
          <Text className="text-foreground text-[15px] font-semibold">Installment {item.number}</Text>
          <Text className="flex-1 text-muted text-[15px] ml-2" style={TABULAR} numberOfLines={1}>
            {item.currency} {formatAmount(item.amount)}
          </Text>
          <StatusPill label="Paid" tone="success" />
        </View>
      </SurfaceCard>
    );
  }

  const overdue = isOverdue(item);
  const dates = installmentDates(item);
  const billNumber = item.billNumber;
  return (
    <SurfaceCard style={{ padding: CARD_INSET }}>
      <View className="flex-row items-center justify-between">
        <Text className="text-foreground text-[15px] font-semibold">Installment {item.number}</Text>
        <StatusPill label={overdue ? 'Overdue' : 'Unpaid'} tone={overdue ? 'danger' : 'warn'} />
      </View>
      <View className="mt-2">
        <Amount amount={item.amount} currency={item.currency} size="lg" />
      </View>
      {dates ? (
        <Text className="text-muted text-[13px] mt-1" style={TABULAR} numberOfLines={2}>
          {dates}
        </Text>
      ) : null}
      {billNumber ? <BillNumber billNumber={billNumber} copied={copied} onCopy={() => onCopy(billNumber)} /> : null}
      <DownloadButton
        label={item.banks?.length ? `Download installment ${item.number}` : 'Voucher not available yet'}
        onPress={onDownload}
        disabled={!item.banks?.length}
        hint={item.banks?.length ? 'Choose a bank, then download this installment voucher' : undefined}
      />
    </SurfaceCard>
  );
}

/** The courses this bill charges for, folded away until asked for. */
function BilledCourses({ courses }: { courses: NonNullable<FeeSummary['courses']> }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const turn = useDerivedValue(() => withTiming(open ? 90 : 0, TIMING_CONFIG.fast));
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  const credits = courses.reduce((sum, c) => sum + c.creditHours, 0);
  const summary = `${courses.length} ${courses.length === 1 ? 'course' : 'courses'} · ${credits} Cr`;

  return (
    <Animated.View layout={LAYOUT_TRANSITION}>
      <GroupedCard>
        <PressableScale
          key="header"
          onPress={() => setOpen((o) => !o)}
          scaleTo={0.985}
          accessibilityRole="button"
          accessibilityLabel={`Billed courses, ${summary}`}
          accessibilityState={{ expanded: open }}
        >
          <View className="flex-row items-center px-4 py-3 min-h-[60px]">
            <View className="w-9 h-9 rounded-[10px] bg-surface-2 items-center justify-center mr-3" style={{ borderCurve: 'continuous' }}>
              <BookOpen size={18} color={colors.muted} />
            </View>
            <View className="flex-1 mr-2">
              <Text className="text-foreground text-[15px] font-medium">Billed courses</Text>
              <Text className="text-muted text-[13px] mt-0.5" style={TABULAR}>
                {summary}
              </Text>
            </View>
            <Animated.View style={chevron}>
              <ChevronRight size={18} color={colors.subtle} />
            </Animated.View>
          </View>
        </PressableScale>
        {open
          ? courses.map((c) => (
              <Animated.View key={c.code || c.name} entering={FADE_ENTER} exiting={FADE_EXIT}>
                <ListRow icon={BookOpen} title={c.name} subtitle={[c.code, `${c.creditHours} Cr`].filter(Boolean).join(' · ')} />
              </Animated.View>
            ))
          : null}
      </GroupedCard>
    </Animated.View>
  );
}

type Sheet = { banks: FeeSummary['banks']; installment?: FeeInstallment } | null;

export default function FeesScreen() {
  const fees = useFeeSummary();
  const { copied, copy } = useCopy();
  const firstSync = useFirstSync();
  const firstLaunchOffline = useFirstLaunchOffline();
  const [sheet, setSheet] = useState<Sheet>(null);
  // The sheet keeps its last contents while it animates closed.
  const lastSheet = useRef<NonNullable<Sheet>>({ banks: [] });
  if (sheet) lastSheet.current = sheet;
  const shown = lastSheet.current;
  const courses = fees?.courses ?? [];

  return (
    <LayoutAnimationConfig skipEntering>
      <Screen>
        <BehindSheets layer="screen">
        <GalaxyPull scope="fees" header={<ScreenHeader variant="back" title="Fees & Bills" />}>
          {(pull) => (
        <PullScrollView {...pull} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
          {!fees && firstSync ? (
            <View className="gap-6">
              <SkeletonCard lines={2} figure height={170} />
              <SkeletonList count={1} lines={4} />
            </View>
          ) : !fees ? (
            <Animated.View entering={staggeredEnter(0)}>
              {firstLaunchOffline ? (
                <OfflineEmptyState reason={firstLaunchOffline} />
              ) : (
                <EmptyState icon={Wallet} title="No fee details yet" message="Your vouchers, fee breakdown and bills will appear here once they're synced from the portal." />
              )}
            </Animated.View>
          ) : (
            <>
              <Animated.View entering={staggeredEnter(0)} className="mb-6">
                <BalanceCard fees={fees} onOpenBill={() => setSheet({ banks: fees.banks })} copied={copied} onCopy={(n) => copy(n)} />
              </Animated.View>

              {fees.installments && (
                <Animated.View entering={staggeredEnter(1)} className="mb-6">
                  <SectionLabel>{`${fees.installments.length} installments`}</SectionLabel>
                  <View className="gap-3">
                    {fees.installments.map((item) => (
                      <InstallmentCard
                        key={item.number}
                        item={item}
                        onDownload={() => setSheet({ banks: item.banks, installment: item })}
                        copied={!!item.billNumber && copied === item.billNumber}
                        onCopy={(n) => copy(n)}
                      />
                    ))}
                  </View>
                </Animated.View>
              )}

              {courses.length > 0 && (
                <Animated.View entering={staggeredEnter(2)}>
                  <BilledCourses courses={courses} />
                </Animated.View>
              )}
            </>
          )}
        </PullScrollView>
          )}
        </GalaxyPull>
        </BehindSheets>

        <FeeBillSheet
          visible={!!sheet}
          banks={shown.banks ?? []}
          installment={shown.installment ? { number: shown.installment.number, feeBillId: shown.installment.feeBillId } : undefined}
          billKey={feeBillKey(fees?.billNumber, shown.installment?.feeBillId)}
          onClose={() => setSheet(null)}
        />
      </Screen>
    </LayoutAnimationConfig>
  );
}
