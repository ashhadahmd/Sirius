import React, { useCallback, useState } from 'react';
import { RefreshControl, type RefreshControlProps } from 'react-native';
import * as Haptics from 'expo-haptics';
import { syncPortal } from '../services/portal/sync';
import { useAttendanceStore } from '../store/useAttendanceStore';
import { useToastStore } from '../store/useToastStore';
import { useTheme } from '../theme/useTheme';

/**
 * Pull to sync. Joins a sync that's already running instead of starting another, and gives a
 * light tap when the pull triggers and a warning buzz if the portal couldn't be reached.
 */
export function SyncRefreshControl(props: Omit<RefreshControlProps, 'refreshing' | 'onRefresh'>) {
  const { colors } = useTheme();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      await syncPortal();
      const error = useAttendanceStore.getState().error;
      if (error) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
        useToastStore.getState().show(error);
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  return (
    <RefreshControl
      {...props}
      refreshing={refreshing}
      onRefresh={onRefresh}
      tintColor={colors.primary}
      colors={[colors.primary]}
      progressBackgroundColor={colors.surface}
    />
  );
}
