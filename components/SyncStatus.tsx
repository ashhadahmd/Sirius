import React from 'react';
import { TABULAR } from '../theme/tokens';
import { Text, View } from 'react-native';
import { useAttendanceStore } from '../store/useAttendanceStore';
import { useNetworkStore } from '../store/useNetworkStore';
import { useNow } from '../utils/clock';
import { staleSummary, useSyncStore } from '../store/useSyncStore';

function ago(ms: number): string {
  const min = Math.floor(ms / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

const STALE_AFTER_MS = 60 * 60_000;

/** Green when recently updated, primary while updating, amber after a failure or when the data is old; neutral offline. */
export function SyncDot() {
  const now = useNow();
  const last = useSyncStore((s) => s.lastSyncedAt);
  const syncing = useAttendanceStore((s) => s.syncing);
  const error = useAttendanceStore((s) => s.error);
  const partial = useSyncStore((s) => s.failedSections.length > 0);
  const network = useNetworkStore((s) => s.status);
  // Offline is a normal state, not an error: no amber. No internet is worth a look: amber.
  const tone = network === 'offline' ? 'bg-subtle' : network === 'limited' && !syncing ? 'bg-warn' : syncing ? 'bg-primary' : error || partial || !last || now.getTime() - last > STALE_AFTER_MS ? 'bg-warn' : 'bg-success';
  return <View className={`w-2 h-2 rounded-full mr-3 ${tone}`} />;
}

/** "Updated 4 min ago", a warning when the last manual sync failed, or which sections it couldn't update. Follows the shared clock. */
export function SyncStatus() {
  const now = useNow();
  const last = useSyncStore((s) => s.lastSyncedAt);
  const syncing = useAttendanceStore((s) => s.syncing);
  const error = useAttendanceStore((s) => s.error);
  const failed = useSyncStore((s) => s.failedSections);
  const network = useNetworkStore((s) => s.status);

  if (network === 'offline' || (network === 'limited' && !syncing)) {
    const reason = network === 'offline' ? 'Offline' : 'Connected, no internet';
    return (
      <Text className="text-[12px] mt-0.5 text-muted" style={TABULAR} numberOfLines={1} accessibilityLiveRegion="polite">
        {last ? `${reason} · Saved ${ago(now.getTime() - last)}` : `${reason} · Not synced yet`}
      </Text>
    );
  }

  const stale = staleSummary(failed);
  const text = syncing
    ? 'Updating…'
    : error
      ? `Couldn't update${last ? ` · from ${ago(now.getTime() - last)}` : ''}`
      : last
        ? `Updated ${ago(now.getTime() - last)}${stale ? ` · ${stale}` : ''}`
        : 'Not synced yet';
  return (
    <Text className={`text-[12px] mt-0.5 ${(error || stale) && !syncing ? 'text-warn' : 'text-muted'}`} style={TABULAR} numberOfLines={1} accessibilityLiveRegion="polite">
      {text}
    </Text>
  );
}
