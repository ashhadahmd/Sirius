import React, { useEffect, useState } from 'react';
import { Screen } from '../components/ui/Screen';
import { TABULAR } from '../theme/tokens';
import { Linking, ScrollView, Text, View } from 'react-native';
import Constants from 'expo-constants';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import { Bug, Code2, Download, FolderGit2, GitPullRequest, Lightbulb, Mail, RefreshCw, Sparkles, Stethoscope } from 'lucide-react-native';
import { checkLatestVersion, REPO_URL } from '../services/updateService';
import { installCopy, useUpdateStore } from '../store/useUpdateStore';
import { refreshNetworkState } from '../store/useNetworkStore';
import { useWelcomeStore } from '../store/useWelcomeStore';
import { useContributorsStore, type Contributor } from '../store/useContributorsStore';
import { Avatar } from '../components/ui/Avatar';
import { PressableScale } from '../components/ui/PressableScale';
import { diagnostics, emailSupport, reportBug, suggestFeature } from '../utils/feedback';
import { useCopy } from '../utils/clipboard';
import { GroupedCard, ListRow, SectionLabel } from '../components/ui/GroupedList';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { SiriusLogo } from '../components/ui/SiriusLogo';
import { SurfaceCard } from '../components/ui/SurfaceCard';
import { staggeredEnter } from '../theme/motion';

const DEVELOPER_REG_NO = '2023F-BCS-023';
const APP_VERSION = Constants.expoConfig?.version ?? 'unknown';

type UpdateCheck = { state: 'idle' } | { state: 'checking' } | { state: 'offline' } | { state: 'failed'; limited: boolean } | { state: 'latest' } | { state: 'available'; version: string };

export default function AboutScreen() {
  const [update, setUpdate] = useState<UpdateCheck>({ state: 'idle' });
  const { copied, copy } = useCopy();
  const install = useUpdateStore((s) => s.install);
  const installStatus = installCopy(install).status;
  const checkUpdate = async () => {
    if (update.state === 'checking') return;
    if (update.state === 'available') return useUpdateStore.getState().update(update.version);
    setUpdate({ state: 'checking' });
    const network = await refreshNetworkState();
    if (network === 'offline') return setUpdate({ state: 'offline' });
    const result = await checkLatestVersion();
    // GitHub unreachable: say so rather than "up to date" (checkLatestVersion fails open for the banner).
    if (!result.checked) return setUpdate({ state: 'failed', limited: network === 'limited' });
    setUpdate(result.isLatest ? { state: 'latest' } : { state: 'available', version: result.latestVersion });
  };
  const updateSubtitle =
    update.state === 'available' && installStatus
      ? installStatus
      : update.state === 'checking'
      ? 'Checking…'
      : update.state === 'offline'
        ? 'Offline · Connect to check'
        : update.state === 'failed'
          ? update.limited
            ? 'No internet · Connect to check'
            : "Couldn't check · Tap to try again"
        : update.state === 'latest'
        ? `Up to date · v${APP_VERSION}`
        : update.state === 'available'
          ? `Update available · v${update.version}`
          : `You have v${APP_VERSION}`;

  const openRepo = () => Linking.openURL(REPO_URL);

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
                A fast companion for the SSUET student portal. Free, and built in the open by SSUET students.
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
            <SectionLabel>Built in the open</SectionLabel>
            <GroupedCard>
              <Contributors />
              <ListRow icon={FolderGit2} title="Source code" subtitle="Every line of Sirius is public on GitHub" trailing="external" onPress={openRepo} />
              <ListRow
                icon={GitPullRequest}
                title="Become a contributor"
                subtitle="Fix a bug or build a feature, and your name shows up here"
                trailing="external"
                onPress={() => Linking.openURL(`${REPO_URL}/fork`)}
              />
            </GroupedCard>
          </Animated.View>

          <Animated.View entering={staggeredEnter(3)} className="mb-6">
            <SectionLabel>Feedback</SectionLabel>
            <GroupedCard>
              <ListRow icon={Bug} title="Report a bug" subtitle="Something broken or wrong? Email it in." trailing="external" onPress={reportBug} />
              <ListRow icon={Lightbulb} title="Suggest a feature" subtitle="Send an idea for the next update" trailing="external" onPress={suggestFeature} />
              <ListRow icon={Sparkles} title="What's new" subtitle="See what changed in this update" onPress={() => useWelcomeStore.getState().show('new')} />
            </GroupedCard>
          </Animated.View>

          <Animated.View entering={staggeredEnter(4)}>
            <SectionLabel>Support</SectionLabel>
            <GroupedCard>
              <ListRow icon={Mail} title="Priority Support" subtitle="Email the developer" trailing="external" onPress={emailSupport} />
              <ListRow
                icon={update.state === 'available' ? Download : RefreshCw}
                title={update.state === 'available' ? 'Update Sirius' : 'Check for updates'}
                subtitle={updateSubtitle}
                trailing="none"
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
        </ScrollView>
      </Screen>
    </LayoutAnimationConfig>
  );
}

/** Everyone who has contributed to Sirius, live from GitHub (saved for offline, refreshed daily). */
function Contributors() {
  const list = useContributorsStore((s) => s.list);
  useEffect(() => {
    useContributorsStore.getState().refresh();
  }, []);

  if (!list.length) {
    return (
      <View className="px-4 py-4">
        <Text className="text-muted text-sm">Contributors show up here once you're online.</Text>
      </View>
    );
  }
  return (
    <View className="px-4 pt-4 pb-3">
      <Text className="text-subtle text-xs mb-3" style={TABULAR}>
        {list.length === 1 ? '1 contributor' : `${list.length} contributors`}
      </Text>
      <View className="flex-row flex-wrap" style={{ gap: 12 }}>
        {list.map((c) => (
          <ContributorTile key={c.login} contributor={c} />
        ))}
      </View>
    </View>
  );
}

function ContributorTile({ contributor: c }: { contributor: Contributor }) {
  return (
    <PressableScale
      onPress={() => Linking.openURL(c.url)}
      accessibilityLabel={`${c.login}, ${c.contributions === 1 ? '1 contribution' : `${c.contributions} contributions`}`}
      accessibilityHint="Opens their GitHub profile"
      style={{ width: 64, alignItems: 'center' }}
    >
      <Avatar size={44} name={c.login} uri={c.avatar} />
      <Text className="text-foreground text-[11px] font-medium mt-1.5" numberOfLines={1}>
        {c.login}
      </Text>
    </PressableScale>
  );
}
