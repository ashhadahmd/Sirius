import React from 'react';
import { TABULAR } from '../theme/tokens';
import { Text, View } from 'react-native';
import { useAttendanceStore } from '../store/useAttendanceStore';
import { useSyncStore } from '../store/useSyncStore';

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

/** Green when recently updated, primary while updating, amber after a failure or when the data is old. */
export function SyncDot({ now }: { now: Date }) {
  const last = useSyncStore((s) => s.lastSyncedAt);
  const syncing = useAttendanceStore((s) => s.syncing);
  const error = useAttendanceStore((s) => s.error);
  const tone = syncing ? 'bg-primary' : error || !last || now.getTime() - last > STALE_AFTER_MS ? 'bg-warn' : 'bg-success';
  return <View className={`w-2 h-2 rounded-full mr-3 ${tone}`} />;
}

/** "Updated 4 min ago", or a warning when the last manual sync failed. `now` drives the refresh. */
export function SyncStatus({ now }: { now: Date }) {
  const last = useSyncStore((s) => s.lastSyncedAt);
  const syncing = useAttendanceStore((s) => s.syncing);
  const error = useAttendanceStore((s) => s.error);

  const text = syncing ? 'Updating…' : error ? `Couldn't update${last ? ` · from ${ago(now.getTime() - last)}` : ''}` : last ? `Updated ${ago(now.getTime() - last)}` : 'Not synced yet';
  return (
    <Text className={`text-[12px] mt-0.5 ${error && !syncing ? 'text-warn' : 'text-muted'}`} style={TABULAR} numberOfLines={1} accessibilityLiveRegion="polite">
      {text}
    </Text>
  );
}
