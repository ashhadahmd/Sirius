import React from 'react';
import { Share } from 'react-native';
import { IdCard, Sparkles } from 'lucide-react-native';
import { REPO_URL } from '../services/updateService';
import { useAdmitCardStore } from '../store/useAdmitCardStore';
import { usePromptStore } from '../store/usePromptStore';
import { openAdmitCards } from '../utils/admitCards';
import { pushOnce } from '../utils/navigation';
import { Banner } from './ui/Banner';

/** Shown while an admit card is open for download and the student hasn't dismissed it. */
export function AdmitCardBanner({ now }: { now: Date }) {
  const cards = useAdmitCardStore((s) => s.cards);
  const seen = usePromptStore((s) => s.admitSeen);
  const card = openAdmitCards(cards, now).find((c) => !seen.includes(c.id));
  if (!card) return null;
  return (
    <Banner
      icon={IdCard}
      title={`${card.exam} admit card`}
      subtitle="Ready to download"
      action="View"
      actionLabel={`View ${card.exam} admit card`}
      onAction={() => pushOnce('/admit-cards')}
      onDismiss={() => usePromptStore.getState().dismissAdmit(card.id)}
    />
  );
}

const SHARE_MESSAGE = `Sirius puts your SSUET attendance, timetable, fees and admit cards in one clean app. Get it here: ${REPO_URL}/releases/latest`;

/** A one-time nudge to tell classmates about the app. Gone for good once shared or dismissed. */
export function ShareBanner() {
  const done = usePromptStore((s) => s.shareDone);
  if (done) return null;
  const share = async () => {
    try {
      const res = await Share.share({ message: SHARE_MESSAGE });
      if (res.action === Share.sharedAction) usePromptStore.getState().finishShare();
    } catch {}
  };
  return (
    <Banner
      icon={Sparkles}
      title="Enjoying Sirius?"
      subtitle="Share it with your classmates"
      action="Share"
      actionLabel="Share Sirius with classmates"
      onAction={share}
      onDismiss={() => usePromptStore.getState().finishShare()}
      dismissLabel="Don't show again"
    />
  );
}
