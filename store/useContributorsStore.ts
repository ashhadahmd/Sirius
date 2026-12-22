import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { REPO } from '../services/updateService';

export type Contributor = { login: string; avatar: string; url: string; contributions: number };

/** GitHub allows 60 unsigned requests an hour per network (campus Wi-Fi shares one): ask at most daily. */
const REFRESH_AFTER_MS = 24 * 60 * 60 * 1000;
const CONTRIBUTORS_URL = `https://api.github.com/repos/${REPO}/contributors?per_page=50`;

type GitHubContributor = { login?: string; avatar_url?: string; html_url?: string; contributions?: number; type?: string };

/**
 * Everyone who has contributed code to Sirius, straight from GitHub, so new contributors appear
 * without an app update. Saved on the phone (shown offline) and refreshed at most once a day, only
 * when About is opened. Survives sign-out: it's public, nothing personal.
 */
interface ContributorsState {
  list: Contributor[];
  fetchedAt: number;
  refresh: () => Promise<void>;
}

let inFlight = false;

export const useContributorsStore = create<ContributorsState>()(
  persist(
    (set, get) => ({
      list: [],
      fetchedAt: 0,
      refresh: async () => {
        if (inFlight || Date.now() - get().fetchedAt < REFRESH_AFTER_MS) return;
        inFlight = true;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        try {
          const res = await fetch(CONTRIBUTORS_URL, { headers: { Accept: 'application/vnd.github+json' }, signal: controller.signal });
          if (!res.ok) return;
          const data: unknown = await res.json();
          if (!Array.isArray(data)) return;
          const list = (data as GitHubContributor[])
            // People only: no bots such as dependabot.
            .filter((c) => c.type === 'User' && c.login && c.avatar_url && c.html_url)
            .map((c) => ({
              login: c.login!,
              // A small, square avatar: enough for a 40 pt circle on a sharp screen.
              avatar: `${c.avatar_url}${c.avatar_url!.includes('?') ? '&' : '?'}s=120`,
              url: c.html_url!,
              contributions: c.contributions ?? 0,
            }));
          set({ list, fetchedAt: Date.now() });
        } catch {
          // Offline or rate-limited: keep showing the saved list and try again next time.
        } finally {
          clearTimeout(timer);
          inFlight = false;
        }
      },
    }),
    { name: 'contributors', version: 1, storage: createJSONStorage(() => AsyncStorage), partialize: ({ list, fetchedAt }) => ({ list, fetchedAt }) },
  ),
);
