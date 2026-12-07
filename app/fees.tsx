import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import { BookOpen, CalendarClock, ClipboardCheck, Download, FileText, Hash, Wallet } from 'lucide-react-native';
import type { FeeSummary } from '../services/portal/types';
import { useFeeSummary } from '../store/selectors';
import { FeeBillSheet } from '../components/FeeBillSheet';
import { EmptyState } from '../components/ui/EmptyState';
import { GroupedCard, ListRow, SectionLabel } from '../components/ui/GroupedList';
import { PressableScale } from '../components/ui/PressableScale';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { StatusPill } from '../components/ui/StatusPill';
import { SurfaceCard } from '../components/ui/SurfaceCard';
import { formatAmount } from '../utils/format';
import { formatShortDate } from '../utils/time';
import { staggeredEnter } from '../theme/motion';
import { useTheme } from '../theme/useTheme';

const TABULAR = { fontVariant: ['tabular-nums' as const] };

const billStatusLabel = (fees: FeeSummary) =>
  fees.billStatus === 'pending' ? 'Not generated' : fees.billStatus === 'paid' || fees.outstanding <= 0 ? 'Paid' : 'Generated';

function VoucherCard({ fees, onOpenBill }: { fees: FeeSummary; onOpenBill: () => void }) {
  const { colors } = useTheme();
  const status = billStatusLabel(fees);
  const registered = !!fees.registrationStatus && /submit|complete|approved/i.test(fees.registrationStatus);
  const canOpen = !!fees.banks?.length;

  return (
    <SurfaceCard glow className="p-5">
      <View className="flex-row items-center justify-between">
        <Text className="text-subtle text-[11px] font-semibold uppercase tracking-wider">Outstanding balance</Text>
        <StatusPill label={status} tone={status === 'Paid' ? 'success' : status === 'Not generated' ? 'neutral' : 'warn'} />
      </View>

      {fees.billStatus === 'pending' ? (
        <Text className="text-foreground text-2xl font-bold tracking-tight mt-3">Bill not generated yet</Text>
      ) : (
        <Text
          className="text-foreground text-4xl font-bold tracking-tight mt-3"
          style={TABULAR}
          numberOfLines={1}
          adjustsFontSizeToFit
          accessibilityLabel={`${fees.currency} ${formatAmount(fees.outstanding)} outstanding`}
        >
          <Text className="text-muted text-lg font-semibold">{fees.currency} </Text>
          {formatAmount(fees.outstanding)}
        </Text>
      )}

      <View className="flex-row items-center flex-wrap mt-3 gap-2">
        {fees.dueDate ? (
          <Text className="text-muted text-sm mr-1" style={TABULAR}>
            Due {formatShortDate(fees.dueDate)}
          </Text>
        ) : null}
        {fees.registrationStatus ? (
          <StatusPill label={`Registration: ${fees.registrationStatus}`} tone={registered ? 'success' : 'neutral'} dot={false} />
        ) : null}
      </View>

      <PressableScale
        onPress={onOpenBill}
        disabled={!canOpen}
        accessibilityLabel={canOpen ? 'Download fee bill' : 'Fee bill not available yet'}
        accessibilityHint={canOpen ? 'Choose a bank, then download your official fee bill' : undefined}
        style={{ marginTop: 20, opacity: canOpen ? 1 : 0.4 }}
      >
        <View className="flex-row items-center justify-center h-14 bg-cta" style={{ borderRadius: 16, borderCurve: 'continuous' }}>
          <Download size={18} color={colors.ctaFg} strokeWidth={2.25} />
          <Text className="text-cta-foreground text-[15px] font-semibold ml-2">{canOpen ? 'Download Fee Bill' : 'Bill not available yet'}</Text>
        </View>
      </PressableScale>
    </SurfaceCard>
  );
}

export default function FeesScreen() {
  const fees = useFeeSummary();
  const [billOpen, setBillOpen] = useState(false);
  const courses = fees?.courses ?? [];
  const totalCredits = courses.reduce((sum, c) => sum + c.creditHours, 0);

  return (
    <LayoutAnimationConfig skipEntering>
      <SafeAreaView className="flex-1 bg-canvas">
        <ScreenHeader variant="back" title="Fees & Ledger" />
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
          {!fees ? (
            <Animated.View entering={staggeredEnter(0)}>
              <EmptyState icon={Wallet} title="No fee details yet" message="Your vouchers, fee breakdown and bills will appear here once they're synced from the portal." />
            </Animated.View>
          ) : (
            <>
              <Animated.View entering={staggeredEnter(0)} className="mb-6">
                <VoucherCard fees={fees} onOpenBill={() => setBillOpen(true)} />
              </Animated.View>

              <Animated.View entering={staggeredEnter(1)} className="mb-6">
                <SectionLabel>Bill details</SectionLabel>
                <GroupedCard>
                  <ListRow icon={Hash} title="Bill Number" subtitle={fees.billNumber || '—'} />
                  <ListRow icon={ClipboardCheck} title="Registration Status" subtitle={fees.registrationStatus || '—'} />
                  <ListRow icon={FileText} title="Bill Status" subtitle={billStatusLabel(fees)} />
                  <ListRow icon={CalendarClock} title="Due Date" subtitle={fees.dueDate ? formatShortDate(fees.dueDate) : '—'} />
                </GroupedCard>
              </Animated.View>

              {courses.length > 0 && (
                <Animated.View entering={staggeredEnter(2)}>
                  <SectionLabel>{`Assigned courses · ${totalCredits} Cr`}</SectionLabel>
                  <GroupedCard>
                    {courses.map((c) => (
                      <ListRow key={c.code || c.name} icon={BookOpen} title={c.name} subtitle={[c.code, `${c.creditHours} Cr`].filter(Boolean).join(' · ')} />
                    ))}
                  </GroupedCard>
                </Animated.View>
              )}
            </>
          )}
        </ScrollView>

        <FeeBillSheet visible={billOpen} banks={fees?.banks ?? []} onClose={() => setBillOpen(false)} />
      </SafeAreaView>
    </LayoutAnimationConfig>
  );
}
