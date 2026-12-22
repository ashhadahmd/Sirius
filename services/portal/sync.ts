import { useAdmitCardStore } from '../../store/useAdmitCardStore';
import { useAttendanceStore } from '../../store/useAttendanceStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useFeeStore } from '../../store/useFeeStore';
import { useSyncStore } from '../../store/useSyncStore';
import { useTimetableStore } from '../../store/useTimetableStore';
import { refreshNetworkState, useNetworkStore } from '../../store/useNetworkStore';
import type { Subject, SubjectDetail } from './types';
import { portalRequest } from './client';
import { captureWebViewSession } from './cookies';
import { PORTAL_PATHS } from './config';
import { PortalError, SessionExpiredError } from './errors';
import { parseUrl, pathStartsWith } from './url';
import { parseAdmitCards, parseAttendance, parseCourses, parseDashboard, parseFees, parseTimetable, type PortalCourse } from './parsers';

const PAGES = PORTAL_PATHS;

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Loads a synced page, refusing a redirect to some other page (which would parse as empty data). */
async function fetchHtml(path: string): Promise<string> {
  const page = await portalRequest(path);
  const landed = parseUrl(page.url)?.path ?? '';
  if (!pathStartsWith(landed, path)) throw new PortalError("Couldn't load that page from the portal. Please try again.");
  return page.html;
}

/** `fromCache`: the courses are the last sync's, so ones no longer on the attendance page are dropped. */
function buildAttendance(courses: PortalCourse[], html: string, fromCache = false) {
  const attendance = parseAttendance(html);
  const byId = new Map(attendance.map((a) => [a.id, a]));
  const ordered = [...courses.map((c) => c.id).filter((id) => !fromCache || byId.has(id)), ...attendance.map((a) => a.id).filter((id) => !courses.some((c) => c.id === id))];

  const subjects: Subject[] = [];
  const details: Record<string, SubjectDetail> = {};
  for (const id of ordered) {
    const course = courses.find((c) => c.id === id);
    const record = byId.get(id);
    const subject: Subject = {
      id,
      name: record?.name || course?.name || '',
      courseCode: record?.code || course?.code,
      teacher: course?.teacher ?? '',
      section: course?.section,
      creditHours: course?.creditHours,
      totalClasses: record?.taken ?? 0,
      present: record?.present ?? 0,
      absent: record?.absent ?? 0,
      lateReg: record?.lateReg ?? 0,
      percentage: record?.taken ? round1((record.present / record.taken) * 100) : 0,
      detailUrl: `/student/Course/${id}`,
    };
    subjects.push(subject);
    details[id] = { subject, lectures: record?.lectures ?? [] };
  }

  const taken = subjects.reduce((sum, s) => sum + s.totalClasses, 0);
  const present = subjects.reduce((sum, s) => sum + s.present, 0);
  return { data: { overallPercentage: taken ? round1((present / taken) * 100) : 0, subjects }, details };
}

const SECTIONS = 6;

/** False once any caller asks for a sync that reports its errors, even if it joined a quiet one. */
let quietRun = true;

/** Bumped by cancelSync(); a run from an older generation (e.g. before sign-out) writes nothing. */
let generation = 0;

async function run(): Promise<void> {
  const runGen = generation;
  const live = () => runGen === generation;
  const attendanceStore = useAttendanceStore.getState();
  attendanceStore.setSyncing(true);
  attendanceStore.setSyncProgress({ current: 0, total: SECTIONS });
  // An automatic sync that fails keeps the last message (or none) rather than flashing a new error.
  const report = (message: string) => {
    if (!quietRun && live()) attendanceStore.setError(message);
  };
  // If the courses page fails, the last sync's teachers, sections and credit hours stand in for it.
  const cachedCourses: PortalCourse[] = (attendanceStore.data?.subjects ?? []).map((s) => ({
    id: s.id,
    code: s.courseCode ?? '',
    name: s.name,
    teacher: s.teacher || undefined,
    section: s.section,
    creditHours: s.creditHours,
  }));
  const cachedFeeCourses = useFeeStore.getState().fees?.courses;
  let coursesFailed = false;
  const failures: unknown[] = [];
  let anySucceeded = false;
  let done = 0;

  const section = async (work: () => Promise<void>) => {
    try {
      await work();
      anySucceeded = true;
    } catch (error) {
      if (error instanceof SessionExpiredError) throw error;
      failures.push(error);
    } finally {
      done += 1;
      if (live()) useAttendanceStore.getState().setSyncProgress({ current: done, total: SECTIONS });
    }
  };

  try {
    const coursesPage = fetchHtml(PAGES.courses).then(parseCourses);
    coursesPage.catch(() => {});
    const courses = () => coursesPage.catch((error) => {
      if (error instanceof SessionExpiredError) throw error;
      coursesFailed = true;
      return cachedCourses;
    });

    // Everything loads at once; an expired session is renewed once for all of them (see client.ts).
    await Promise.all([
      section(async () => {
        const profile = parseDashboard(await fetchHtml(PAGES.dashboard));
        if (!live()) return;
        const previous = useAuthStore.getState().profile;
        useAuthStore.getState().setProfile({ ...profile, profilePicture: previous?.profilePicture });
      }),
      section(async () => {
        await coursesPage;
      }),
      section(async () => {
        const html = await fetchHtml(PAGES.attendance);
        const list = await courses();
        const { data, details } = buildAttendance(list, html, coursesFailed);
        if (!live()) return;
        useAttendanceStore.getState().replaceAll(data, details);
      }),
      section(async () => {
        const slots = parseTimetable(await fetchHtml(PAGES.timetable));
        const byCode = new Map((await courses()).filter((c) => c.code).map((c) => [c.code, c]));
        if (!live()) return;
        useTimetableStore.getState().setEntries(
          slots.map((slot) => {
            const course = byCode.get(slot.courseCode);
            return { ...slot, teacher: course?.teacher, section: course?.section };
          }),
        );
      }),
      section(async () => {
        const fees = parseFees(await fetchHtml(PAGES.fees));
        const list = await courses();
        const assigned = list.map((c) => ({ code: c.code, name: c.name, creditHours: c.creditHours ?? 0 }));
        if (!live()) return;
        useFeeStore.getState().setFees({ ...fees, courses: coursesFailed ? cachedFeeCourses : assigned.length ? assigned : undefined });
      }),
      section(async () => {
        const cards = parseAdmitCards(await fetchHtml(PAGES.admitCards));
        if (live()) useAdmitCardStore.getState().setCards(cards);
      }),
    ]);

    if (!live()) return;
    if (anySucceeded) {
      useSyncStore.getState().markSynced();
      await captureWebViewSession().catch(() => {});
    }
    if (failures.length) {
      const first = failures[0];
      report(first instanceof PortalError ? first.message : anySucceeded ? "Some of your portal data couldn't be updated." : "Couldn't reach the portal. Please try again.");
    } else {
      attendanceStore.setError(null);
    }
  } catch (error) {
    report(error instanceof PortalError ? error.message : 'Sync failed.');
  } finally {
    if (live()) {
      useAttendanceStore.getState().setSyncProgress(null);
      useAttendanceStore.getState().setSyncing(false);
    }
  }
}

let inFlight: Promise<void> | null = null;

function start(quiet: boolean): Promise<void> {
  if (!inFlight) {
    quietRun = quiet;
    const current = run().finally(() => {
      if (inFlight === current) inFlight = null;
    });
    inFlight = current;
  } else if (!quiet) {
    quietRun = false;
  }
  return inFlight;
}

export type SyncResult = { offline?: boolean };

/** A sync skipped for being offline; autoSync runs it once the connection returns. */
let pendingWhileOffline = false;

/** True (once) if a sync was skipped while offline. */
export function consumePendingOfflineSync(): boolean {
  const pending = pendingWhileOffline;
  pendingWhileOffline = false;
  return pending;
}

const OFFLINE: SyncResult = { offline: true };

/**
 * Syncs everything from the portal. Only one sync runs at a time: a second call joins the one in
 * progress. `quiet` is for automatic syncs, whose failures shouldn't interrupt the student.
 * Offline it returns `{ offline: true }` at once without showing a spinner: a quiet sync trusts the
 * last known state, a manual one checks the connection afresh first.
 */
export async function syncPortal({ quiet = false }: { quiet?: boolean } = {}): Promise<SyncResult> {
  if (inFlight) {
    await start(quiet);
    return {};
  }
  const status = quiet ? useNetworkStore.getState().status : await refreshNetworkState();
  if (status === 'offline') {
    pendingWhileOffline = true;
    return OFFLINE;
  }
  await start(quiet);
  return {};
}

/** Abandons the sync in progress (on sign-out): it keeps running but its results are thrown away. */
export function cancelSync(): void {
  generation += 1;
  inFlight = null;
  pendingWhileOffline = false;
  const attendance = useAttendanceStore.getState();
  attendance.setSyncProgress(null);
  attendance.setSyncing(false);
}

export const isSyncInFlight = () => inFlight !== null;
