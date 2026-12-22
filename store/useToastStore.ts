import { create } from 'zustand';

export type ToastKind = 'warn' | 'offline' | 'limited';

/** A short message shown over any screen; not saved. `id` changes with each new message. */
interface ToastState {
  message: string | null;
  kind: ToastKind;
  id: number;
  show: (message: string, kind?: ToastKind) => void;
  hide: () => void;
}

export const useToastStore = create<ToastState>()((set) => ({
  message: null,
  kind: 'warn',
  id: 0,
  show: (message, kind = 'warn') => set((s) => ({ message, kind, id: s.id + 1 })),
  hide: () => set({ message: null }),
}));
