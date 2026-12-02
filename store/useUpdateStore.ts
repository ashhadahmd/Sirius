import { create } from 'zustand';
import { checkLatestVersion } from '../services/updateService';

interface UpdateState {
  available: string | null;
  /** Hidden for the rest of this session. */
  dismissed: boolean;
  check: () => Promise<void>;
  dismiss: () => void;
}

let checked = false;

export const useUpdateStore = create<UpdateState>()((set) => ({
  available: null,
  dismissed: false,
  check: async () => {
    if (checked) return;
    checked = true;
    const { isLatest, latestVersion } = await checkLatestVersion();
    if (!isLatest) set({ available: latestVersion });
  },
  dismiss: () => set({ dismissed: true }),
}));
