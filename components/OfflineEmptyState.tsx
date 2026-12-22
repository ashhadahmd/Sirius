import React from 'react';
import { GlobeOff, WifiOff } from 'lucide-react-native';
import { useAttendanceStore } from '../store/useAttendanceStore';
import { useNetworkStore } from '../store/useNetworkStore';
import { useHasSynced } from '../store/useSyncStore';
import { EmptyState } from './ui/EmptyState';

type Reason = 'offline' | 'limited';

/**
 * Nothing has ever synced and the network is why: 'offline', or 'limited' (connected, no internet)
 * once a sync attempt has failed. Null otherwise, so screens show their usual states.
 */
export function useFirstLaunchOffline(): Reason | null {
  const hasSynced = useHasSynced();
  const status = useNetworkStore((s) => s.status);
  const syncing = useAttendanceStore((s) => s.syncing);
  const failed = useAttendanceStore((s) => s.error !== null);
  if (hasSynced) return null;
  if (status === 'offline') return 'offline';
  // Still worth trying on a limited network: blame the connection only once an attempt has failed.
  // (`!syncing` alone is also true on the first frames, before the first sync starts.) The first
  // sync is never quiet, so its failure always sets `error`.
  if (status === 'limited' && !syncing && failed) return 'limited';
  return null;
}

/** Shown instead of "No courses yet" and the like when the real reason is the connection. */
export function OfflineEmptyState({ reason = 'offline' }: { reason?: Reason | null }) {
  return reason === 'limited' ? (
    <EmptyState
      icon={GlobeOff}
      title="Connected, but no internet"
      message="Your network isn't reaching the internet. On campus Wi-Fi, you may need to sign in to it first."
    />
  ) : (
    <EmptyState icon={WifiOff} title="You're offline" message="Connect once to load your SSUET data." />
  );
}
