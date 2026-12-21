import React, { useState } from 'react';
import { Screen } from '../components/ui/Screen';
import { TABULAR } from '../theme/tokens';
import { Linking, Platform, ScrollView, Share, Text } from 'react-native';
import Constants from 'expo-constants';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import { Code2, Download, FolderGit2, Mail, RefreshCw, Share2, Stethoscope } from 'lucide-react-native';
import { checkLatestVersion, RELEASES_PAGE_URL, REPO_URL } from '../services/updateService';
import { useAttendanceStore } from '../store/useAttendanceStore';
import { useSyncStore } from '../store/useSyncStore';
import { useCopy } from '../utils/clipboard';
import { GroupedCard, ListRow, SectionLabel } from '../components/ui/GroupedList';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { SiriusLogo } from '../components/ui/SiriusLogo';
import { SurfaceCard } from '../components/ui/SurfaceCard';
import { staggeredEnter } from '../theme/motion';

const DEVELOPER_REG_NO = '2023F-BCS-023';
const SUPPORT_EMAIL = '2023f-bcs-023@ssuet.edu.pk';
const APP_VERSION = Constants.expoConfig?.version ?? 'unknown';

type UpdateCheck = { state: 'idle' } | { state: 'checking' } | { state: 'latest' } | { state: 'available'; version: string };

function ago(ms: number): string {
  const min = Math.floor(ms / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  return h < 24 ? `${h} h ago` : `${Math.floor(h / 24)} d ago`;
}

/** App and phone details for a bug report, with nothing personal: no name, roll number, email or cookies. */
function diagnostics(): string {
  const last = useSyncStore.getState().lastSyncedAt;
  const error = useAttendanceStore.getState().error;
  return [
    `Sirius ${APP_VERSION}`,
    `${Platform.OS === 'ios' ? 'iOS' : 'Android'} ${Platform.Version}`,
    `Last sync: ${last ? ago(Date.now() - last) : 'never'}`,
    `Last sync error: ${error ?? 'none'}`,
  ].join('\n');
}

export default function AboutScreen() {
  const [update, setUpdate] = useState<UpdateCheck>({ state: 'idle' });
  const { copied, copy } = useCopy();
  const checkUpdate = async () => {
    if (update.state === 'checking') return;
    if (update.state === 'available') return Linking.openURL(RELEASES_PAGE_URL);
    setUpdate({ state: 'checking' });
    const result = await checkLatestVersion();
    // checkLatestVersion fails open (reports "latest" offline); an unchanged version and no network look the same.
    setUpdate(result.isLatest ? { state: 'latest' } : { state: 'available', version: result.latestVersion });
  };
  const updateSubtitle =
    update.state === 'checking'
      ? 'Checking…'
      : update.state === 'latest'
        ? `Up to date · v${APP_VERSION}`
        : update.state === 'available'
          ? `Update available · v${update.version}`
          : `You have v${APP_VERSION}`;

  const openSupport = () =>
    Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Sirius support (v${APP_VERSION})`)}`);
  const openRepo = () => Linking.openURL(REPO_URL);
  const shareApp = () =>
    Share.share({ message: `Sirius, a faster way to use the SSUET student portal. Get the latest version: ${RELEASES_PAGE_URL}` }).catch(() => {});

  return (
    <LayoutAnimationConfig skipEntering>
      <Screen>
        <ScreenHeader variant="back" title="About" />

        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
          <Animated.View entering={staggeredEnter(0)} className="mb-6">
            <SurfaceCard glow className="items-center px-6 py-8">
              <SiriusLogo size={80} />
              <Text className="text-foreground text-base font-semibold tracking-tight mt-4" style={TABULAR}>
                Sirius · v{APP_VERSION}
              </Text>
              <Text className="text-muted text-sm text-center leading-5 mt-1.5">
                A fast companion for the SSUET student portal. Built by a student, free for students.
              </Text>
            </SurfaceCard>
          </Animated.View>

          <Animated.View entering={staggeredEnter(1)} className="mb-6">
            <SectionLabel>Developer</SectionLabel>
            <GroupedCard>
              <ListRow icon={Code2} title="ashhadahmd" subtitle={`SSUET · ${DEVELOPER_REG_NO}`} />
            </GroupedCard>
          </Animated.View>

          <Animated.View entering={staggeredEnter(2)} className="mb-6">
            <SectionLabel>Support</SectionLabel>
            <GroupedCard>
              <ListRow icon={Mail} title="Priority Support" subtitle="Email the developer" trailing="external" onPress={openSupport} />
              <ListRow icon={FolderGit2} title="GitHub Repository" subtitle="Read the source or report a bug" trailing="external" onPress={openRepo} />
              <ListRow
                icon={update.state === 'available' ? Download : RefreshCw}
                title={update.state === 'available' ? 'Download update' : 'Check for updates'}
                subtitle={updateSubtitle}
                trailing={update.state === 'available' ? 'external' : 'none'}
                onPress={checkUpdate}
              />
              <ListRow
                icon={Stethoscope}
                title="Copy diagnostic info"
                subtitle="App version, phone and sync status. Nothing personal."
                trailing="none"
                badge={copied ? 'Copied' : undefined}
                onPress={() => copy(diagnostics(), 'diagnostics')}
              />
            </GroupedCard>
          </Animated.View>

          <Animated.View entering={staggeredEnter(3)}>
            <GroupedCard>
              <ListRow icon={Share2} title="Share App" subtitle="Send Sirius to a classmate" onPress={shareApp} />
            </GroupedCard>
          </Animated.View>
        </ScrollView>
      </Screen>
    </LayoutAnimationConfig>
  );
}
