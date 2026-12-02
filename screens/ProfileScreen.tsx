import React from 'react';
import { pushOnce } from '../utils/navigation';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import { CalendarRange, Fingerprint, GraduationCap, Hash, IdCard, Info, LogOut, Mail, ScanFace, Wallet } from 'lucide-react-native';
import { useAuthStore } from '../store/useAuthStore';
import { useFeeSummary, useProfile } from '../store/selectors';
import { formatAmount } from '../utils/format';
import { formatShortDate } from '../utils/time';
import { signOutCompletely } from '../store/signOutCompletely';
import { useSecurityStore } from '../store/useSecurityStore';
import { authenticate, useBiometricSupport } from '../utils/biometrics';
import { useThemeStore, type ThemePreference } from '../store/useThemeStore';
import { SyncingPill } from '../components/SyncingPill';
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
  const { preference, setPreference } = useThemeStore();

  const regNo = profile?.regNo || (email ? email.split('@')[0].toUpperCase() : '');
  const status = profile?.status || 'Active';
  const term = [profile?.semester && `${profile.semester} Semester`, profile?.term, profile?.section && `Section ${profile.section}`]
    .filter(Boolean)
    .join(' · ');
  const feesSubtitle = !fees
    ? 'Vouchers, breakdown and bills'
    : fees.outstanding <= 0
      ? 'Nothing due'
      : [`${fees.currency} ${formatAmount(fees.outstanding)}`, fees.dueDate && `Due ${formatShortDate(fees.dueDate)}`].filter(Boolean).join(' · ');

  const handleSignOut = async () => {
    await signOutCompletely();
    router.replace('/(auth)/login');
  };

  const lockLabel = biometrics?.label ?? 'Biometric unlock';
  const lockSubtitle = biometricLock
    ? 'Asked when you open Sirius'
    : biometrics?.reason === 'not-enrolled'
      ? `Set up ${lockLabel} in your phone's settings first`
      : biometrics?.reason === 'no-hardware'
        ? 'Not available on this phone'
        : 'Off';
  const canToggle = biometricLock || !!biometrics?.available;
  const toggleLock = async (next: boolean) => {
    const ok = await authenticate(next ? `Turn on ${lockLabel} for Sirius` : `Turn off ${lockLabel} for Sirius`);
    if (ok) useSecurityStore.getState().setBiometricLock(next);
  };

  return (
    <LayoutAnimationConfig skipEntering>
      <SafeAreaView edges={['top']} className="flex-1 bg-canvas">
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
          <View className="flex-row items-center justify-between pt-4 pb-2">
            <Text className="text-foreground text-3xl font-bold tracking-tight">Profile</Text>
            <SyncingPill />
          </View>

          {/* Identity */}
          <Animated.View entering={staggeredEnter(0)} className="items-center pt-4 pb-7">
            <View className="mb-4">
              <Avatar size={AVATAR} name={profile?.name} uri={profile?.profilePicture} />
            </View>
            <Text className="text-foreground text-2xl font-bold text-center" numberOfLines={2}>
              {profile?.name || regNo || 'Student'}
            </Text>
            {profile?.name && regNo ? (
              <Text className="text-muted mt-1" style={{ fontVariant: ['tabular-nums'] }}>
                {regNo}
              </Text>
            ) : null}
            <View className="mt-3 flex-row items-center rounded-full bg-surface-2 border border-border px-3 py-1">
              <View className={`w-1.5 h-1.5 rounded-full mr-1.5 ${status === 'Active' ? 'bg-success' : 'bg-subtle'}`} />
              <Text className="text-muted text-xs font-semibold">{status}</Text>
            </View>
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
              <ListRow icon={Wallet} title="Fees & Bill" subtitle={feesSubtitle} onPress={() => pushOnce('/fees')} />
              <ListRow icon={IdCard} title="Admit Cards" subtitle="Available in the next update" badge="Soon" />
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
              <ListRow icon={Info} title="About & Source" onPress={() => pushOnce('/about')} />
              <ListRow icon={LogOut} title="Sign out" destructive trailing="none" onPress={handleSignOut} />
            </GroupedCard>
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    </LayoutAnimationConfig>
  );
}
