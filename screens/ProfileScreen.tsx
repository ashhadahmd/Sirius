import React from 'react';
import { TABULAR } from '../theme/tokens';
import { GalaxyPull } from '../components/GalaxyPull';
import { ScrollView as PullScrollView } from 'react-native-gesture-handler';
import { pushOnce } from '../utils/navigation';
import { ScrollView, Share, Text, View, useWindowDimensions } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import { CalendarRange, ChartColumn, Fingerprint, GraduationCap, Hash, IdCard, Info, LogOut, Mail, ScanFace, Share2, Wallet } from 'lucide-react-native';
import { useAuthStore } from '../store/useAuthStore';
import { SHARE_MESSAGE } from '../services/updateService';
import { useFeeSummary, useProfile } from '../store/selectors';
import { formatAmount } from '../utils/format';
import { formatShortDate } from '../utils/time';
import { feeStatus } from '../utils/fees';
import { useSignOutStore } from '../store/useSignOutStore';
import { useSecurityStore } from '../store/useSecurityStore';
import { usePrivacyStore } from '../store/usePrivacyStore';
import { useAdmitCardStore } from '../store/useAdmitCardStore';
import { openAdmitCards } from '../utils/admitCards';
import { authMessage, authenticate, useBiometricSupport } from '../utils/biometrics';
import { useToastStore } from '../store/useToastStore';
import { useThemeStore, type ThemePreference } from '../store/useThemeStore';
import { SyncingPill } from '../components/SyncingPill';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { Avatar } from '../components/ui/Avatar';
import { GroupedCard, ListRow, SectionLabel } from '../components/ui/GroupedList';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { Toggle } from '../components/ui/Toggle';
import { SurfaceCard } from '../components/ui/SurfaceCard';
import { staggeredEnter } from '../theme/motion';

const APPEARANCE_OPTIONS = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const satisfies readonly { value: ThemePreference; label: string }[];

const AVATAR = 84;

export default function ProfileScreen() {
  const email = useAuthStore((s) => s.email);
  const { width: windowWidth } = useWindowDimensions();
  const biometricLock = useSecurityStore((s) => s.biometricLock);
  const biometrics = useBiometricSupport();
  const profile = useProfile();
  const fees = useFeeSummary();
  const preference = useThemeStore((s) => s.preference);
  const setPreference = useThemeStore((s) => s.setPreference);

  const regNo = profile?.regNo || (email ? email.split('@')[0].toUpperCase() : '');
  const status = profile?.status;
  const term = [profile?.semester && `${profile.semester} Semester`, profile?.term, profile?.section && `Section ${profile.section}`]
    .filter(Boolean)
    .join(' · ');
  const fee = feeStatus(fees);
  const feesSubtitle =
    fee.kind === 'unknown'
      ? 'Vouchers, breakdown and bills'
      : fee.kind === 'pending'
        ? 'Bill not generated yet'
        : fee.kind === 'clear'
          ? 'Nothing due'
          : [
              `${fee.currency} ${formatAmount(fee.amount)}`,
              fee.installment && `Installment ${fee.installment.number}`,
              fee.dueDate && `${fee.overdue ? 'Was due' : 'Due'} ${formatShortDate(fee.dueDate)}`,
            ]
              .filter(Boolean)
              .join(' · ');

  const admitCards = useAdmitCardStore((st) => st.cards);
  const readyCards = openAdmitCards(admitCards).length;
  const admitSubtitle = !admitCards
    ? 'Exam admit cards'
    : readyCards
      ? `${readyCards} ready to download`
      : admitCards.length
        ? 'None open for download right now'
        : 'None issued yet';

  const handleSignOut = useSignOutStore((s) => s.open);

  const lockLabel = biometrics?.label ?? 'Biometric unlock';
  // The lock also turns on screen protection (AppLockGate), so say so before and after turning it on.
  const lockSubtitle = biometricLock
    ? 'Asked when you open Sirius. Screenshots and screen recording are off'
    : biometrics?.reason === 'not-enrolled'
      ? `Set up ${lockLabel} in your phone's settings first`
      : biometrics?.reason === 'no-hardware'
        ? 'Not available on this phone'
        : 'Off. Turning it on also blocks screenshots';
  const canToggle = biometricLock || !!biometrics?.available;
  const toggleLock = async (next: boolean) => {
    const result = await authenticate(next ? `Turn on ${lockLabel} for Sirius` : `Turn off ${lockLabel} for Sirius`);
    if (result === 'ok') useSecurityStore.getState().setBiometricLock(next);
    else {
      const message = authMessage(result, lockLabel);
      if (message) useToastStore.getState().show(message);
    }
  };

  return (
    <LayoutAnimationConfig skipEntering>
      <View className="flex-1 bg-canvas">
        <GalaxyPull scope="profile" header={<ScreenHeader title="Profile" trailing={<SyncingPill />} />}>
          {(pull) => (
        <PullScrollView {...pull} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>

          {/* Identity */}
          <Animated.View entering={staggeredEnter(0)} className="items-center pt-4 pb-7">
            <View className="mb-4">
              <Avatar size={AVATAR} name={profile?.name} uri={profile?.profilePicture} />
            </View>
            <Text className="text-foreground text-2xl font-bold text-center" numberOfLines={2}>
              {profile?.name || regNo || 'Student'}
            </Text>
            {profile?.name && regNo ? (
              <Text className="text-muted mt-1" style={TABULAR}>
                {regNo}
              </Text>
            ) : null}
            {status ? (
              <View className="mt-3 flex-row items-center rounded-full bg-surface-2 border border-border px-3 py-1">
                <View className={`w-1.5 h-1.5 rounded-full mr-1.5 ${/^active$/i.test(status) ? 'bg-success' : 'bg-subtle'}`} />
                <Text className="text-muted text-xs font-semibold">{status}</Text>
              </View>
            ) : null}
          </Animated.View>

          {/* Appearance */}
          <Animated.View entering={staggeredEnter(1)} className="mb-6">
            <SectionLabel>Appearance</SectionLabel>
            <SurfaceCard className="p-3">
              <SegmentedControl
                options={APPEARANCE_OPTIONS}
                value={preference}
                onChange={setPreference}
                accessibilityLabel="Appearance"
                estimatedWidth={windowWidth - 40 - 2 - 24}
              />
            </SurfaceCard>
          </Animated.View>

          {/* Academic */}
          <Animated.View entering={staggeredEnter(2)} className="mb-6">
            <SectionLabel>Academic</SectionLabel>
            <GroupedCard>
              <ListRow icon={GraduationCap} title="Program" subtitle={profile?.program || 'Awaiting portal sync'} />
              <ListRow icon={CalendarRange} title="Semester & Section" subtitle={term || 'Awaiting portal sync'} />
              <ListRow icon={Hash} title="Roll Number" subtitle={regNo || 'Not available'} />
              <ListRow icon={Mail} title="Email" subtitle={email || 'Not available'} />
            </GroupedCard>
          </Animated.View>

          {/* Finance & services */}
          <Animated.View entering={staggeredEnter(3)} className="mb-6">
            <SectionLabel>Services & Finance</SectionLabel>
            <GroupedCard>
              <ListRow icon={Wallet} title="Fees & Bills" subtitle={feesSubtitle} onPress={() => pushOnce('/fees')} />
              <ListRow icon={IdCard} title="Admit Cards" subtitle={admitSubtitle} onPress={() => pushOnce('/admit-cards')} />
            </GroupedCard>
          </Animated.View>

          {/* App & account */}
          <Animated.View entering={staggeredEnter(4)}>
            <SectionLabel>App & Account</SectionLabel>
            <GroupedCard>
              <ListRow
                icon={/face/i.test(lockLabel) ? ScanFace : Fingerprint}
                title={`Unlock with ${lockLabel}`}
                subtitle={lockSubtitle}
                accessory={
                  <Toggle
                    value={biometricLock}
                    onValueChange={toggleLock}
                    disabled={!canToggle}
                    accessibilityLabel={`Unlock with ${lockLabel}`}
                    accessibilityHint={lockSubtitle}
                  />
                }
              />
              <UsageRow />
              <ListRow
                icon={Share2}
                title="Share with classmates"
                subtitle="Send them the Sirius website"
                trailing="none"
                onPress={() => Share.share({ message: SHARE_MESSAGE }).catch(() => {})}
              />
              <ListRow icon={Info} title="About & Source" onPress={() => pushOnce('/about')} />
              <ListRow icon={LogOut} title="Sign out" destructive trailing="none" onPress={handleSignOut} />
            </GroupedCard>
          </Animated.View>
        </PullScrollView>
          )}
        </GalaxyPull>
      </View>
    </LayoutAnimationConfig>
  );
}

/** Its own component, so flipping it doesn't redraw the whole Profile screen. */
function UsageRow() {
  const shareUsage = usePrivacyStore((s) => s.shareUsage);
  const subtitle = shareUsage ? 'App opens and crash reports, anonymously. Nothing from your portal' : 'Off. Sirius sends no usage counts or crash reports';
  return (
    <ListRow
      icon={ChartColumn}
      title="Share usage & crash reports"
      subtitle={subtitle}
      accessory={
        <Toggle
          value={shareUsage}
          onValueChange={(on) => usePrivacyStore.getState().setShareUsage(on)}
          accessibilityLabel="Share usage and crash reports"
          accessibilityHint={subtitle}
        />
      }
    />
  );
}
