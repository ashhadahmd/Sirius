export const PORTAL_HOST = 'student.ssuet.edu.pk';
export const PORTAL_ORIGIN = `https://${PORTAL_HOST}`;

export const PORTAL_PATHS = {
  login: '/PortalAccount/Login',
  dashboard: '/student',
  courses: '/student/Courses',
  attendance: '/student/Attendance',
  timetable: '/student/Timetable',
  fees: '/student/FeeBill',
  admitCards: '/student/AdmitCards',
  signInByEmail: '/MicrosoftAccount/SignInByEmail',
  microsoftCallback: '/MicrosoftAccount/Callback',
} as const;

export const MICROSOFT_LOGIN_HOST = 'login.microsoftonline.com';

export const UNIVERSITY_EMAIL_DOMAIN = 'ssuet.edu.pk';

export const LOGIN_STATE_COOKIE = 'Lms.Microsoft.LoginState';

export const SILENT_SIGN_IN_TIMEOUT_MS = 30_000;

export const PORTAL_START_TIMEOUT_MS = 30_000;
