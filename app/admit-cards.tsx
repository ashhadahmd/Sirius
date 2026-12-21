import React, { useState } from 'react';
import { Screen } from '../components/ui/Screen';
import { SyncRefreshControl } from '../components/SyncRefreshControl';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import { Download, FileText, IdCard } from 'lucide-react-native';
import type { AdmitCard } from '../services/portal/types';
import { cachedAdmitCard, downloadAdmitCard } from '../services/portal/admitCard';
import { useAdmitCardStore } from '../store/useAdmitCardStore';
import { EmptyState } from '../components/ui/EmptyState';
import { SkeletonList, useFirstSync } from '../components/ui/Skeleton';
import { PressableScale } from '../components/ui/PressableScale';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { StatusPill } from '../components/ui/StatusPill';
import { SurfaceCard } from '../components/ui/SurfaceCard';
import { admitWindow, formatWindowTime } from '../utils/admitCards';
import { openPdf } from '../utils/pdf';
import { useNow } from '../utils/clock';
import { staggeredEnter } from '../theme/motion';
import { CARD_INSET, RADIUS, concentric, TABULAR } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

const BUTTON_RADIUS = concentric(RADIUS.card, CARD_INSET);

function AdmitCardItem({ card, now }: { card: AdmitCard; now: Date }) {
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A copy saved earlier opens instantly, even offline or after the download period ends.
  const [saved, setSaved] = useState(() => cachedAdmitCard(card));
  const window = admitWindow(card, now);
  const title = `${card.exam} admit card`;
  const pill =
    window === 'open' ? { label: 'Ready', tone: 'success' as const } : window === 'upcoming' ? { label: 'Not yet', tone: 'neutral' as const } : { label: 'Closed', tone: 'neutral' as const };
  const from = formatWindowTime(card.availableFrom);
  const until = formatWindowTime(card.availableUntil);

  const download = async () => {
    setBusy(true);
    setError(null);
    try {
      const file = await downloadAdmitCard(card);
      setSaved(file);
      await openPdf(file, title);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't download your admit card. Try again.");
    } finally {
      setBusy(false);
    }
  };

  // The phone can clear the cache while Sirius is open; then download again instead of failing quietly.
  const openSaved = () => {
    if (saved?.exists) return openPdf(saved, title);
    setSaved(null);
    if (window === 'open') download();
    else setError('The saved copy is gone from this phone, and the download period has ended.');
  };

  return (
    <SurfaceCard style={{ padding: CARD_INSET }}>
      <View className="flex-row items-center justify-between">
        <Text className="text-foreground text-[17px] font-semibold flex-1 mr-3" numberOfLines={1}>
          {card.exam}
        </Text>
        <StatusPill {...pill} />
      </View>
      {from || until ? (
        <Text className="text-muted text-[13px] mt-1.5" style={TABULAR}>
          {window === 'upcoming' ? `Opens ${from}` : until ? `Download until ${until}` : `Opened ${from}`}
        </Text>
      ) : null}
      {error ? <Text className="text-danger text-[13px] mt-2">{error}</Text> : null}
      {saved ? (
        <>
          <PressableScale onPress={openSaved} accessibilityLabel={`Open ${title}`} accessibilityHint="Opens the copy saved on this phone" style={{ marginTop: CARD_INSET }}>
            <View className="flex-row items-center justify-center h-12 bg-cta" style={{ borderRadius: BUTTON_RADIUS, borderCurve: 'continuous' }}>
              <FileText size={18} color={colors.ctaFg} strokeWidth={2.25} />
              <Text className="text-cta-foreground text-[15px] font-semibold ml-2">Open admit card</Text>
            </View>
          </PressableScale>
          {window === 'open' ? (
            <Pressable onPress={download} disabled={busy} accessibilityRole="button" className="self-center flex-row items-center mt-2 px-3 py-3">
              {busy ? <ActivityIndicator size="small" color={colors.muted} style={{ marginRight: 8 }} /> : null}
              <Text className="text-muted font-medium">{busy ? 'Downloading…' : 'Download latest copy'}</Text>
            </Pressable>
          ) : null}
        </>
      ) : window === 'open' ? (
        <PressableScale onPress={download} disabled={busy} accessibilityLabel={`Download ${title}`} style={{ marginTop: CARD_INSET }}>
          <View className="flex-row items-center justify-center h-12 bg-cta" style={{ borderRadius: BUTTON_RADIUS, borderCurve: 'continuous' }}>
            {busy ? <ActivityIndicator color={colors.ctaFg} /> : <Download size={18} color={colors.ctaFg} strokeWidth={2.25} />}
            <Text className="text-cta-foreground text-[15px] font-semibold ml-2">{busy ? 'Downloading…' : 'Download admit card'}</Text>
          </View>
        </PressableScale>
      ) : null}
    </SurfaceCard>
  );
}

export default function AdmitCardsScreen() {
  const cards = useAdmitCardStore((s) => s.cards);
  const now = useNow();
  const firstSync = useFirstSync();

  return (
    <LayoutAnimationConfig skipEntering>
      <Screen>
        <ScreenHeader variant="back" title="Admit Cards" />
        <ScrollView refreshControl={<SyncRefreshControl />} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
          {!cards && firstSync ? (
            <SkeletonList count={1} lines={2} />
          ) : !cards?.length ? (
            <Animated.View entering={staggeredEnter(0)}>
              <EmptyState
                icon={IdCard}
                title={cards ? 'No admit cards yet' : 'Not synced yet'}
                message={cards ? 'Admit cards show up here once the university opens their download period.' : 'Your admit cards will appear here after the next portal sync.'}
              />
            </Animated.View>
          ) : (
            <View className="gap-3">
              {cards.map((card, i) => (
                <Animated.View key={card.id} entering={staggeredEnter(i)}>
                  <AdmitCardItem card={card} now={now} />
                </Animated.View>
              ))}
              <Text className="text-subtle text-[12px] leading-5 px-1 mt-1">Always carry the latest copy. The university may update your admit card before the exam.</Text>
            </View>
          )}
        </ScrollView>
      </Screen>
    </LayoutAnimationConfig>
  );
}
