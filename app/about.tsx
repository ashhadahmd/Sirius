import React from 'react';
import { Linking, ScrollView, Share, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import { Code2, FolderGit2, Mail, Share2 } from 'lucide-react-native';
import { RELEASES_PAGE_URL, REPO_URL } from '../services/updateService';
import { GroupedCard, ListRow, SectionLabel } from '../components/ui/GroupedList';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { SiriusLogo } from '../components/ui/SiriusLogo';
import { SurfaceCard } from '../components/ui/SurfaceCard';
import { staggeredEnter } from '../theme/motion';

const DEVELOPER_REG_NO = '2023F-BCS-023';
const SUPPORT_EMAIL = '2023f-bcs-023@ssuet.edu.pk';
const APP_VERSION = Constants.expoConfig?.version ?? 'unknown';

export default function AboutScreen() {
  const openSupport = () =>
    Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Sirius support (v${APP_VERSION})`)}`);
  const openRepo = () => Linking.openURL(REPO_URL);
  const shareApp = () =>
    Share.share({ message: `Sirius, a faster way to use the SSUET student portal. Get the latest version: ${RELEASES_PAGE_URL}` }).catch(() => {});

  return (
    <LayoutAnimationConfig skipEntering>
      <SafeAreaView className="flex-1 bg-canvas">
        <ScreenHeader variant="back" title="About" />

        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
          <Animated.View entering={staggeredEnter(0)} className="mb-6">
            <SurfaceCard glow className="items-center px-6 py-8">
              <SiriusLogo size={80} />
              <Text className="text-foreground text-base font-semibold tracking-tight mt-4" style={{ fontVariant: ['tabular-nums'] }}>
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
            </GroupedCard>
          </Animated.View>

          <Animated.View entering={staggeredEnter(3)}>
            <GroupedCard>
              <ListRow icon={Share2} title="Share App" subtitle="Send Sirius to a classmate" onPress={shareApp} />
            </GroupedCard>
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    </LayoutAnimationConfig>
  );
}
