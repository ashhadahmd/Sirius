import React from 'react';
import { Download } from 'lucide-react-native';
import { CURRENT_VERSION } from '../services/updateService';
import { installCopy, useUpdateStore } from '../store/useUpdateStore';
import { Banner } from './ui/Banner';

export function UpdateBanner() {
  const available = useUpdateStore((s) => s.available);
  const dismissed = useUpdateStore((s) => s.dismissed);
  const install = useUpdateStore((s) => s.install);
  if (!available || dismissed) return null;
  const { action, status } = installCopy(install);

  return (
    <Banner
      icon={Download}
      title="Update available"
      subtitle={status ?? `v${CURRENT_VERSION} → v${available}`}
      action={action}
      actionLabel={install.step === 'idle' ? `Update to version ${available}` : (status ?? action)}
      onAction={() => useUpdateStore.getState().update(available)}
      // Hiding mid-download would lose the progress; the banner stays until the installer opens.
      onDismiss={install.step === 'downloading' || install.step === 'installing' ? undefined : () => useUpdateStore.getState().dismiss()}
      dismissLabel="Hide until next launch"
    />
  );
}
