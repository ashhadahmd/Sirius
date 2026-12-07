export type Subject = {
  id: string;
  name: string;
  teacher: string;
  totalClasses: number;
  present: number;
  absent: number;
  percentage: number;
  detailUrl?: string;
  /** e.g. "CS-401". */
  courseCode?: string;
  /** e.g. "D". */
  section?: string;
  creditHours?: number;
  lateReg?: number;
};

export type AttendanceData = {
  overallPercentage: number;
  subjects: Subject[];
};

export type LectureRecord = {
  date: string;
  status: 'P' | 'A' | 'L' | 'LR';
  /** 1-based class number within the course. */
  classNumber?: number;
  /** 24h "HH:MM". */
  startTime?: string;
  endTime?: string;
};

export type SubjectDetail = {
  subject: Subject;
  lectures: LectureRecord[];
};

export type UserProfile = {
  name?: string;
  regNo: string;
  program: string;
  session?: string;
  /** e.g. "7th"; shown as "7th Sem". */
  semester?: string;
  /** e.g. "Fall". */
  term?: string;
  /** e.g. "D"; shown as "Sec D". */
  section?: string;
  status: string;
  profilePicture?: string;
  cgpa?: string;
  balance?: string;
};

export type ClassSlot = {
  id: string;
  day: number;
  start: string;
  end: string;
  courseCode: string;
  courseName: string;
  /** e.g. "D"; shown as "Sec D". */
  section?: string;
  teacher?: string;
  room?: string;
};

/** Headline fee figures for Home and the Fees screen. */
export type FeeSummary = {
  /** Amount still owed; 0 means clear. */
  outstanding: number;
  currency: string;
  /** ISO date (YYYY-MM-DD) the current voucher is due, when there is one. */
  dueDate?: string;
  billNumber?: string;
  /** 'pending' means the portal hasn't generated this term's bill yet. */
  billStatus?: 'pending' | 'generated' | 'paid';
  /** As the portal words it, e.g. "Submitted". */
  registrationStatus?: string;
  banks?: FeeBank[];
  /** Courses the bill charges for. */
  courses?: FeeCourse[];
};

export type FeeBank = {
  /** The portal's bank id, sent when requesting the bill. */
  id: string;
  /** As the portal names it, e.g. "Meezan Bank Ltd". */
  name: string;
};

export type FeeCourse = {
  code: string;
  name: string;
  creditHours: number;
};
