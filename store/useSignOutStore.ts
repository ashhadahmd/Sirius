import { create } from 'zustand';

/** Whether the sign-out confirmation is showing; not saved. */
interface SignOutState {
  visible: boolean;
  open: () => void;
  close: () => void;
}

export const useSignOutStore = create<SignOutState>()((set) => ({
  visible: false,
  open: () => set({ visible: true }),
  close: () => set({ visible: false }),
}));
