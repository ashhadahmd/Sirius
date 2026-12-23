import { createContext, useContext } from 'react';
import type { usePanGesture } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';

export const TABS = [
  { key: 'home', title: 'Home' },
  { key: 'timetable', title: 'Timetable' },
  { key: 'courses', title: 'Courses' },
  { key: 'profile', title: 'Profile' },
] as const;

export type TabKey = (typeof TABS)[number]['key'];

export type CoursesParams = { filter?: string; at?: string };

export type PagerGesture = ReturnType<typeof usePanGesture>;

/** What never changes while Home is open: reading it doesn't re-render on a tab switch. */
export type TabActions = {
  position: SharedValue<number>;
  /** Home's sideways pager gesture, so a pull-to-refresh inside a tab can hold it off. */
  pagerGesture?: PagerGesture;
  goTo: (tab: TabKey, params?: CoursesParams) => void;
};

/** What changes with the tab: only the few components that read it re-render. */
export type TabState = {
  /** Index of the settled (or target) page. */
  index: number;
  coursesParams: CoursesParams;
};

export const TabActionsContext = createContext<TabActions | null>(null);
export const TabStateContext = createContext<TabState | null>(null);

function required<T>(value: T | null): T {
  if (!value) throw new Error('Tab hooks must be used inside the home tab shell');
  return value;
}

export const useTabActions = (): TabActions => required(useContext(TabActionsContext));
export const useTabIndex = (): number => required(useContext(TabStateContext)).index;
export const useCoursesParams = (): CoursesParams => required(useContext(TabStateContext)).coursesParams;
