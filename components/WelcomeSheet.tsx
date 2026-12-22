import React, { useEffect } from 'react';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import Animated from 'react-native-reanimated';
import { Bug, Lightbulb } from 'lucide-react-native';
import { useProfile } from '../store/selectors';
import { useWelcomePending, useWelcomeStore, type WelcomeTab } from '../store/useWelcomeStore';
import { FADE_ENTER, FADE_EXIT } from '../theme/motion';
import { useTheme } from '../theme/useTheme';
import { reportBug, suggestFeature } from '../utils/feedback';
import { WHATS_NEW, type Note } from '../utils/releaseNotes';
import { BottomSheet } from './ui/BottomSheet';
import { PressableScale } from './ui/PressableScale';
import { SegmentedControl } from './ui/SegmentedControl';
import { SiriusLogo } from './ui/SiriusLogo';

/** Lets Home settle (and the first sync start) before the sheet slides up. */
const OPEN_DELAY_MS = 800;

const TABS = [
  { value: 'welcome', label: 'Welcome' },
  { value: 'new', label: "What's new" },
] as const;

/** Name prefixes that would make an odd greeting on their own ("Hi, Muhammad" for most of the class). */
const PREFIXES = new Set(['muhammad', 'muhammed', 'mohammad', 'mohammed', 'm', 'md', 'syed', 'syeda', 'hafiz', 'mr', 'ms', 'miss']);

function firstName(full?: string | null): string | null {
  const words = (full ?? '').replace(/\./g, ' ').split(/\s+/).filter(Boolean);
  const word = words.find((w) => !PREFIXES.has(w.toLowerCase())) ?? words[0];
  return word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : null;
}

/**
 * Opens the welcome sheet on Home the first time (and once after each update). Called from Home
 * only, so the sheet never covers sign-in.
 */
export function useWelcomeAutoOpen() {
  const pending = useWelcomePending();
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => {
      const { hydrated, open: already, show } = useWelcomeStore.getState();
      if (hydrated && !already) show();
    }, OPEN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [pending]);
}

/**
 * Greets the student and asks for bug reports and ideas, with a tab for what's new in this
 * update. Mounted once at the root so About can open it too; it sits under the app lock screen.
 */
export function WelcomeSheet() {
  const open = useWelcomeStore((s) => s.open);
  const tab = useWelcomeStore((s) => s.tab);

  const close = () => useWelcomeStore.getState().close();

  return (
    <BottomSheet visible={open} onClose={close} backdropLabel="Close" zIndex={950}>
      <View className="pt-1">
        <SegmentedControl options={TABS} value={tab} onChange={(t: WelcomeTab) => useWelcomeStore.getState().setTab(t)} accessibilityLabel="Welcome sections" />
        <Animated.View key={tab} entering={FADE_ENTER} exiting={FADE_EXIT} className="mt-5">
          {tab === 'welcome' ? <Greeting /> : <Notes />}
        </Animated.View>
        <PressableScale onPress={close} accessibilityLabel={tab === 'welcome' ? 'Get started' : 'Done'} style={{ marginTop: 20 }}>
          <View className="h-14 items-center justify-center bg-cta" style={{ borderRadius: 16, borderCurve: 'continuous' }}>
            <Text className="text-cta-foreground text-[15px] font-semibold">{tab === 'welcome' ? 'Get started' : 'Done'}</Text>
          </View>
        </PressableScale>
      </View>
    </BottomSheet>
  );
}

function Greeting() {
  const profile = useProfile();
  const name = firstName(profile?.name);
  return (
    <View className="items-center px-1">
      <SiriusLogo size={56} />
      <Text className="text-foreground text-xl font-bold tracking-tight mt-4 text-center">{name ? `Welcome to Sirius, ${name}` : 'Welcome to Sirius'}</Text>
      <Text className="text-muted text-sm leading-5 mt-2 text-center">
        Sirius is built by a fellow SSUET student, for students. It's still growing, so if something looks wrong or you have an idea, please tell me. Every report makes it better for the whole class.
      </Text>
      <View className="flex-row gap-3 mt-5 self-stretch">
        <FeedbackButton icon={Bug} label="Report a bug" onPress={reportBug} />
        <FeedbackButton icon={Lightbulb} label="Suggest a feature" onPress={suggestFeature} />
      </View>
      <Text className="text-subtle text-xs mt-3 text-center">You can find these again any time in Profile, under About & Source.</Text>
    </View>
  );
}

function FeedbackButton({ icon: Icon, label, onPress }: { icon: typeof Bug; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <PressableScale onPress={onPress} accessibilityLabel={label} style={{ flex: 1 }}>
      <View className="h-12 flex-row items-center justify-center gap-2 bg-surface-2" style={{ borderRadius: 14, borderCurve: 'continuous' }}>
        <Icon size={18} color={colors.foreground} strokeWidth={2.25} />
        <Text className="text-foreground text-[14px] font-semibold">{label}</Text>
      </View>
    </PressableScale>
  );
}

function Notes() {
  const { height } = useWindowDimensions();
  return (
    <View>
      <Text className="text-subtle text-xs font-semibold uppercase tracking-wider px-1 mb-3">In version {WHATS_NEW.version}</Text>
      <ScrollView style={{ maxHeight: height * 0.45 }} showsVerticalScrollIndicator={false}>
        {WHATS_NEW.notes.map((note) => (
          <NoteRow key={note.title} note={note} />
        ))}
      </ScrollView>
    </View>
  );
}

function NoteRow({ note }: { note: Note }) {
  const { colors } = useTheme();
  const Icon = note.icon;
  return (
    <View className="flex-row px-1 mb-4">
      <View className="w-9 h-9 rounded-xl bg-primary-soft items-center justify-center mr-3" style={{ borderCurve: 'continuous' }}>
        <Icon size={18} color={colors.primary} strokeWidth={2.25} />
      </View>
      <View className="flex-1">
        <Text className="text-foreground text-[15px] font-semibold">{note.title}</Text>
        <Text className="text-muted text-[13px] leading-5 mt-0.5">{note.detail}</Text>
      </View>
    </View>
  );
}
