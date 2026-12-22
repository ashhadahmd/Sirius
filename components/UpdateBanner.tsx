import React from 'react';
import { Linking } from 'react-native';
import { Download } from 'lucide-react-native';
import { apkDownloadUrl, CURRENT_VERSION } from '../services/updateService';
import { useUpdateStore } from '../store/useUpdateStore';
import { Banner } from './ui/Banner';

export function UpdateBanner() {
  const available = useUpdateStore((s) => s.available);
  const dismissed = useUpdateStore((s) => s.dismissed);
  if (!available || dismissed) return null;

  return (
    <Banner
      icon={Download}
      title="Update available"
      subtitle={`v${CURRENT_VERSION} → v${available}`}
      action="Download"
      actionLabel={`Download version ${available}`}
      onAction={() => Linking.openURL(apkDownloadUrl(available))}
      onDismiss={() => useUpdateStore.getState().dismiss()}
      dismissLabel="Hide until next launch"
    />
  );
}
