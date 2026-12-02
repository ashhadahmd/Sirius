import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { BookOpen } from 'lucide-react-native';
import type { Subject } from '../services/portal/types';
import { useAttendance, useSubjectDetails } from '../store/selectors';
import { SubjectCard } from '../components/SubjectCard';
import { SyncingPill } from '../components/SyncingPill';
import { useTabs } from './tabs';
import { EmptyState } from '../components/ui/EmptyState';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { attendanceStatus, type AttendanceStatus } from '../utils/attendance';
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
    <ScrollView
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
            <Text className={`text-[13px] font-semibold ml-1.5 ${active ? 'text-cta-foreground opacity-60' : 'text-subtle'}`} style={{ fontVariant: ['tabular-nums'] }}>
              {counts[f.value]}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export default function SubjectsScreen() {
  const data = useAttendance();
  const subjectDetails = useSubjectDetails();
  const [selected, setSelected] = useState<Filter>('all');

  const params = useTabs().coursesParams;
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
  const shown = subjects.filter((s) => matches(filter, statusOf(s)));

  return (
    <LayoutAnimationConfig skipEntering>
      <SafeAreaView edges={['top']} className="flex-1 bg-canvas">
        <ScreenHeader title="Courses" trailing={<SyncingPill />} />
        {subjects.length > 0 && <FilterPills filter={filter} onChange={setSelected} counts={counts} />}

        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
          {shown.length > 0 ? (
            shown.map((subject, index) => (
              <Animated.View key={subject.id} entering={staggeredEnter(index)} exiting={FADE_EXIT} layout={LAYOUT_TRANSITION} className="mb-3">
                <SubjectCard subject={subject} />
              </Animated.View>
            ))
          ) : (
            <EmptyState icon={BookOpen} title="No courses yet" message="Your courses and their attendance will appear here once the portal starts publishing them." />
          )}
        </ScrollView>
      </SafeAreaView>
    </LayoutAnimationConfig>
  );
}
