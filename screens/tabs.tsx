import { createContext, useContext } from 'react';
import type { SharedValue } from 'react-native-reanimated';

export const TABS = [
  { key: 'home', title: 'Home' },
  { key: 'timetable', title: 'Timetable' },
  { key: 'courses', title: 'Courses' },
  { key: 'profile', title: 'Profile' },
] as const;

export type TabKey = (typeof TABS)[number]['key'];

export type CoursesParams = { filter?: string; at?: string };

export type TabsApi = {
  /** Index of the settled page. */
  index: number;
  position: SharedValue<number>;
  goTo: (tab: TabKey, params?: CoursesParams) => void;
  coursesParams: CoursesParams;
};

export const TabsContext = createContext<TabsApi | null>(null);

export function useTabs(): TabsApi {
  const api = useContext(TabsContext);
  if (!api) throw new Error('useTabs must be used inside the home tab shell');
  return api;
}
