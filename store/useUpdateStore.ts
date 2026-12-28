import { Linking, Platform } from 'react-native';
import { create } from 'zustand';
import { clearDownloadedUpdates, downloadUpdate, openInstaller, type Progress } from '../services/apkInstaller';
import { apkDownloadUrl, checkLatestVersion } from '../services/updateService';

/** Where an in-app update is: shared by the Home banner, About and the sign-in screen's update card. */
export type InstallState =
  | { step: 'idle' }
  | { step: 'downloading'; progress: Progress }
  | { step: 'installing' }
  | { step: 'failed' };

interface UpdateState {
  available: string | null;
  /** Hidden for the rest of this session. */
  dismissed: boolean;
  install: InstallState;
  check: () => Promise<void>;
  dismiss: () => void;
  /** Downloads `version` and opens Android's installer. Safe to call repeatedly: a running download is kept. */
  update: (version: string) => Promise<void>;
}

let checked = false;
/** After two failed downloads in a session, the browser takes over: something between us and GitHub is wrong. */
let failures = 0;
/** Progress events arrive many times a second; the UI only needs whole percents. */
let lastPercent = -1;

export const useUpdateStore = create<UpdateState>()((set, get) => ({
  available: null,
  dismissed: false,
  install: { step: 'idle' },
  check: async () => {
    if (checked) return;
    checked = true;
    const { isLatest, latestVersion, checked: reached } = await checkLatestVersion();
    if (!isLatest) set({ available: latestVersion });
    // Up to date: any APK left from the update that got us here is no longer needed.
    else if (reached) clearDownloadedUpdates();
  },
  dismiss: () => set({ dismissed: true }),
  update: async (version) => {
    const step = get().install.step;
    if (step === 'downloading' || step === 'installing') return;
    if (Platform.OS !== 'android' || failures >= 2) {
      void Linking.openURL(apkDownloadUrl(version));
      return;
    }
    lastPercent = -1;
    set({ install: { step: 'downloading', progress: null } });
    try {
      const apk = await downloadUpdate(version, (progress) => {
        const percent = progress === null ? -1 : Math.floor(progress * 100);
        if (percent === lastPercent && progress !== null) return;
        lastPercent = percent;
        set({ install: { step: 'downloading', progress } });
      });
      set({ install: { step: 'installing' } });
      await openInstaller(apk);
      // Back from the installer without updating (cancelled, or the permission declined): let them retry.
      set({ install: { step: 'idle' } });
    } catch {
      failures++;
      set({ install: { step: 'failed' } });
    }
  },
}));

/** Button and status wording for an update in progress, kept the same on every screen. */
export function installCopy(install: InstallState): { action: string; status: string | null } {
  switch (install.step) {
    case 'downloading':
      return { action: 'Downloading…', status: install.progress === null ? 'Downloading…' : `Downloading · ${Math.round(install.progress * 100)}%` };
    case 'installing':
      return { action: 'Opening installer…', status: 'Confirm the update to finish' };
    case 'failed':
      return { action: 'Try again', status: failures >= 2 ? "Couldn't download · Tap to get it in the browser" : "Couldn't download · Tap to try again" };
    default:
      return { action: 'Update', status: null };
  }
}
