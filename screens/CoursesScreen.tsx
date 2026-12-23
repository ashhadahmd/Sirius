import React, { useEffect, useMemo, useState } from 'react';
import { TABULAR } from '../theme/tokens';
import { GalaxyPull } from '../components/GalaxyPull';
import { ScrollView as PullScrollView } from 'react-native-gesture-handler';
import { Pressable, Text, View } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { BookOpen } from 'lucide-react-native';
import type { Subject } from '../services/portal/types';
import { useAttendance, useSubjectDetails } from '../store/selectors';
import { SubjectCard } from '../components/SubjectCard';
import { SyncingPill } from '../components/SyncingPill';
import { useCoursesParams } from './tabs';
import { EmptyState } from '../components/ui/EmptyState';
import { OfflineEmptyState, useFirstLaunchOffline } from '../components/OfflineEmptyState';
import { SkeletonList, useFirstSync } from '../components/ui/Skeleton';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { attendanceStatus, classesNeeded, type AttendanceStatus } from '../utils/attendance';
import { FADE_EXIT, LAYOUT_TRANSITION, staggeredEnter } from '../theme/motion';

type Filter = 'all' | 'short' | 'atRisk' | 'safe';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'short', label: 'Short' },
  { value: 'atRisk', label: 'At Risk' },
  { value: 'safe', label: 'On Track' },
];

const matches = (filter: Filter, status: AttendanceStatus) => filter === 'all' || filter === status;

function FilterPills({ filter, onChange, counts }: { filter: Filter; onChange: (f: Filter) => void; counts: Record<Filter, number> }) {
  const visible = FILTERS.filter((f) => f.value === 'all' || counts[f.value] > 0);
  return (
    <PullScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 8, gap: 8, alignItems: 'center' }}
      style={{ flexGrow: 0, flexShrink: 0 }}
    >
      {visible.map((f) => {
        const active = f.value === filter;
        return (
          <Pressable
            key={f.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${f.label}, ${counts[f.value]} course${counts[f.value] === 1 ? '' : 's'}`}
            onPress={() => {
              if (active) return;
              Haptics.selectionAsync().catch(() => {});
              onChange(f.value);
            }}
            className={`flex-row items-center h-9 px-3.5 rounded-full border ${active ? 'bg-cta border-cta' : 'bg-surface-2 border-border'}`}
          >
            <Text className={`text-[13px] font-semibold ${active ? 'text-cta-foreground' : 'text-foreground'}`}>{f.label}</Text>
            <Text className={`text-[13px] font-semibold ml-1.5 ${active ? 'text-cta-foreground opacity-60' : 'text-subtle'}`} style={TABULAR}>
              {counts[f.value]}
            </Text>
          </Pressable>
        );
      })}
    </PullScrollView>
  );
}

const TIER: Record<AttendanceStatus, number> = { short: 0, atRisk: 1, safe: 2, none: 3 };

/** Courses that need attention first: Short, then At Risk, then On Track, lowest percentage first in each. */
function byUrgency(a: Subject, b: Subject): number {
  const sa = attendanceStatus(a.present, a.totalClasses);
  const sb = attendanceStatus(b.present, b.totalClasses);
  if (sa !== sb) return TIER[sa] - TIER[sb];
  if (sa === 'none') return 0; // Stable sort keeps the portal's order.
  if (a.percentage !== b.percentage) return a.percentage - b.percentage;
  return sa === 'short' ? classesNeeded(b.present, b.totalClasses) - classesNeeded(a.present, a.totalClasses) : 0;
}

export default function CoursesScreen() {
  const data = useAttendance();
  const subjectDetails = useSubjectDetails();
  const [selected, setSelected] = useState<Filter>('all');
  const firstSync = useFirstSync();
  const firstLaunchOffline = useFirstLaunchOffline();

  const params = useCoursesParams();
  useEffect(() => {
    if (params.filter && FILTERS.some((f) => f.value === params.filter)) setSelected(params.filter as Filter);
  }, [params.filter, params.at]);

  const subjects: Subject[] = useMemo(
    () => (data?.subjects ?? []).map((s) => subjectDetails[s.id]?.subject ?? s),
    [data, subjectDetails],
  );
  const statusOf = (s: Subject) => attendanceStatus(s.present, s.totalClasses);
  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: subjects.length, short: 0, atRisk: 0, safe: 0 };
    subjects.forEach((s) => {
      const status = statusOf(s);
      if (status !== 'none') c[status] += 1;
    });
    return c;
  }, [subjects]);

  // Fall back to All if a sync empties the chosen filter.
  const filter: Filter = counts[selected] > 0 ? selected : 'all';
  const shown = useMemo(() => subjects.filter((s) => matches(filter, statusOf(s))).sort(byUrgency), [subjects, filter]);

  return (
    <LayoutAnimationConfig skipEntering>
      <View className="flex-1 bg-canvas">
        <GalaxyPull
          scope="courses"
          header={
            <>
              <ScreenHeader title="Courses" trailing={<SyncingPill />} />
              {subjects.length > 0 && <FilterPills filter={filter} onChange={setSelected} counts={counts} />}
            </>
          }
        >
          {(pull) => (
        <PullScrollView {...pull} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
          {shown.length > 0 ? (
            shown.map((subject, index) => (
              <Animated.View key={subject.id} entering={staggeredEnter(index)} exiting={FADE_EXIT} layout={LAYOUT_TRANSITION} className="mb-3">
                <SubjectCard subject={subject} />
              </Animated.View>
            ))
          ) : firstSync && !data ? (
            <SkeletonList count={3} lines={3} />
          ) : firstLaunchOffline ? (
            <OfflineEmptyState reason={firstLaunchOffline} />
          ) : (
            <EmptyState icon={BookOpen} title="No courses yet" message="Your courses and their attendance will appear here once the portal starts publishing them." />
          )}
        </PullScrollView>
          )}
        </GalaxyPull>
      </View>
    </LayoutAnimationConfig>
  );
}
