import { useAttendanceStore } from '../../store/useAttendanceStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useFeeStore } from '../../store/useFeeStore';
import { useSyncStore } from '../../store/useSyncStore';
import { useTimetableStore } from '../../store/useTimetableStore';
import type { Subject, SubjectDetail } from './types';
import { portalRequest } from './client';
import { captureWebViewSession } from './cookies';
import { PORTAL_PATHS } from './config';
import { PortalError, SessionExpiredError } from './errors';
import { parseUrl, pathStartsWith } from './url';
import { parseAttendance, parseCourses, parseDashboard, parseFees, parseTimetable, type PortalCourse } from './parsers';

const PAGES = PORTAL_PATHS;

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Loads a synced page, refusing a redirect to some other page (which would parse as empty data). */
async function fetchHtml(path: string): Promise<string> {
  const page = await portalRequest(path);
  const landed = parseUrl(page.url)?.path ?? '';
  if (!pathStartsWith(landed, path)) throw new PortalError("Couldn't load that page from the portal. Please try again.");
  return page.html;
}

function buildAttendance(courses: PortalCourse[], html: string) {
  const attendance = parseAttendance(html);
  const byId = new Map(attendance.map((a) => [a.id, a]));
  const ordered = [...courses.map((c) => c.id), ...attendance.map((a) => a.id).filter((id) => !courses.some((c) => c.id === id))];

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

async function run(): Promise<void> {
  const attendanceStore = useAttendanceStore.getState();
  attendanceStore.setSyncing(true);
  attendanceStore.setError(null);
  const failures: unknown[] = [];
  let anySucceeded = false;

  const section = async (work: () => Promise<void>) => {
    try {
      await work();
      anySucceeded = true;
    } catch (error) {
      if (error instanceof SessionExpiredError) throw error;
      failures.push(error);
    }
  };

  try {
    await section(async () => {
      const profile = parseDashboard(await fetchHtml(PAGES.dashboard));
      const previous = useAuthStore.getState().profile;
      useAuthStore.getState().setProfile({ ...profile, profilePicture: previous?.profilePicture });
    });

    const coursesPage = fetchHtml(PAGES.courses).then(parseCourses);
    coursesPage.catch(() => {});
    const courses = () => coursesPage.catch((error) => {
      if (error instanceof SessionExpiredError) throw error;
      return [] as PortalCourse[];
    });

    await Promise.all([
      section(async () => {
        await coursesPage;
      }),
      section(async () => {
        const html = await fetchHtml(PAGES.attendance);
        const { data, details } = buildAttendance(await courses(), html);
        useAttendanceStore.getState().replaceAll(data, details);
      }),
      section(async () => {
        const slots = parseTimetable(await fetchHtml(PAGES.timetable));
        const byCode = new Map((await courses()).map((c) => [c.code, c]));
        useTimetableStore.getState().setEntries(
          slots.map((slot) => {
            const course = byCode.get(slot.courseCode);
            return { ...slot, teacher: course?.teacher, section: course?.section };
          }),
        );
      }),
      section(async () => {
        const fees = parseFees(await fetchHtml(PAGES.fees));
        const assigned = (await courses()).map((c) => ({ code: c.code, name: c.name, creditHours: c.creditHours ?? 0 }));
        useFeeStore.getState().setFees({ ...fees, courses: assigned.length ? assigned : undefined });
      }),
    ]);

    if (anySucceeded) {
      useSyncStore.getState().markSynced();
      await captureWebViewSession().catch(() => {});
    }
    if (failures.length) {
      const first = failures[0];
      attendanceStore.setError(
        first instanceof PortalError ? first.message : anySucceeded ? "Some of your portal data couldn't be updated." : "Couldn't reach the portal. Please try again.",
      );
    }
  } catch (error) {
    attendanceStore.setError(error instanceof PortalError ? error.message : 'Sync failed.');
  } finally {
    useAttendanceStore.getState().setSyncing(false);
  }
}

let inFlight: Promise<void> | null = null;

export function syncPortal(): Promise<void> {
  if (!inFlight) {
    inFlight = run().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}
