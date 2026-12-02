import type { AttendanceData, ClassSlot, FeeSummary, LectureRecord, Subject, SubjectDetail, UserProfile } from './portal/types';

export const USE_SAMPLE_DATA = __DEV__;

export const SAMPLE_PROFILE: UserProfile = {
  regNo: '2023F-BCS-023',
  program: 'BCS',
  session: '2023 – 2027',
  semester: '7th',
  term: 'Fall',
  section: 'D',
  status: 'Active',
  cgpa: '3.42',
};

const subject = (
  courseCode: string,
  name: string,
  teacher: string,
  present: number,
  totalClasses: number,
  creditHours: number,
  lateReg = 0,
): Subject => ({
  id: courseCode.toLowerCase(),
  courseCode,
  section: 'D',
  creditHours,
  lateReg,
  name,
  teacher,
  present,
  totalClasses,
  absent: totalClasses - present,
  percentage: totalClasses ? Math.round((present / totalClasses) * 1000) / 10 : 0,
});

const SUBJECTS: Subject[] = [
  subject('CS-401', 'Artificial Intelligence', 'Dr. Sana Rehman', 26, 28, 3),
  subject('CS-403', 'Compiler Construction', 'Mr. Faraz Ali', 19, 26, 3),
  subject('CS-405', 'Computer Networks', 'Ms. Hira Siddiqui', 20, 26, 3, 2),
  subject('CS-407', 'Software Project Management', 'Mr. Usman Tariq', 24, 26, 3),
  subject('HS-411', 'Professional Ethics', 'Ms. Maryam Khan', 14, 15, 2),
  subject('CS-499', 'Final Year Project I', 'Dr. Sana Rehman', 0, 0, 3),
];

export const SAMPLE_ATTENDANCE: AttendanceData = {
  overallPercentage: 0,
  subjects: SUBJECTS,
};

function lectures(s: Subject): LectureRecord[] {
  const start = new Date(2026, 8, 1);
  const lateReg = s.lateReg ?? 0;
  const absences = new Set(Array.from({ length: s.absent }, (_, k) => lateReg + Math.floor(((k + 0.5) * s.totalClasses) / s.absent)));
  const lateAt = s.totalClasses > 6 ? lateReg + 4 : -1;
  return Array.from({ length: lateReg + s.totalClasses }, (_, i): LectureRecord => ({
    date: new Date(start.getTime() + i * 3.5 * 86_400_000).toISOString().slice(0, 10),
    status: i < lateReg ? 'LR' : absences.has(i) ? 'A' : i === lateAt ? 'L' : 'P',
    classNumber: i + 1,
    startTime: i % 2 ? '10:30' : '08:50',
    endTime: i % 2 ? '11:20' : '09:40',
  })).reverse();
}

export const SAMPLE_SUBJECT_DETAILS: Record<string, SubjectDetail> = Object.fromEntries(
  SUBJECTS.map((s) => [s.id, { subject: s, lectures: lectures(s) }]),
);

type Course = Pick<ClassSlot, 'courseCode' | 'courseName' | 'teacher'>;
const AI: Course = { courseCode: 'CS-401', courseName: 'Artificial Intelligence', teacher: 'Dr. Sana Rehman' };
const CC: Course = { courseCode: 'CS-403', courseName: 'Compiler Construction', teacher: 'Mr. Faraz Ali' };
const CN: Course = { courseCode: 'CS-405', courseName: 'Computer Networks', teacher: 'Ms. Hira Siddiqui' };
const SPM: Course = { courseCode: 'CS-407', courseName: 'Software Project Management', teacher: 'Mr. Usman Tariq' };
const PE: Course = { courseCode: 'HS-411', courseName: 'Professional Ethics', teacher: 'Ms. Maryam Khan' };

/** [course, start, end, room] per weekday (1 = Monday … 5 = Friday). */
const WEEK: Record<number, [Course, string, string, string][]> = {
  1: [[AI, '08:50', '09:40', 'CS-204'], [CC, '10:30', '12:10', 'Lab 3'], [CN, '13:30', '14:20', 'CS-110']],
  2: [[SPM, '08:00', '08:50', 'CS-301'], [CN, '09:40', '11:20', 'Networks Lab'], [PE, '12:10', '13:00', 'A-12']],
  3: [[AI, '08:50', '10:30', 'AI Lab'], [CC, '11:20', '12:10', 'CS-204']],
  4: [[SPM, '09:40', '10:30', 'CS-301'], [CN, '10:30', '11:20', 'CS-110'], [AI, '13:30', '14:20', 'CS-204'], [PE, '14:20', '15:10', 'A-12']],
  5: [[CC, '08:50', '09:40', 'CS-204']],
};

export function sampleTimetable(today = new Date().getDay()): ClassSlot[] {
  const days = Object.entries(WEEK).map(([day, rows]) => [Number(day), rows] as const);
  if (today === 0 || today === 6) days.push([today, WEEK[1]]);
  return days.flatMap(([day, rows]) =>
    rows.map(([course, start, end, room], i) => ({ id: `t${day}-${i}`, day, start, end, room, section: 'D', ...course })),
  );
}

export const SAMPLE_FEES: FeeSummary = {
  outstanding: 132_000,
  currency: 'PKR',
  dueDate: '2026-12-07',
  billNumber: '2026-11-048213',
  billStatus: 'generated',
  registrationStatus: 'Submitted',
  banks: [
    { id: '25', name: 'MCB BANK LTD' },
    { id: '43', name: 'Meezan Bank Ltd' },
  ],
  courses: SUBJECTS.map((s) => ({ code: s.courseCode ?? '', name: s.name, creditHours: s.creditHours ?? 0 })),
};
