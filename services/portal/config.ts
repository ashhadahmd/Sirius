export const PORTAL_HOST = 'student.ssuet.edu.pk';
export const PORTAL_ORIGIN = `https://${PORTAL_HOST}`;

export const PORTAL_PATHS = {
  login: '/PortalAccount/Login',
  /** A tiny file on the portal's site, for the hidden page to sit on; see bridge.ts. */
  bridge: '/favicon.ico',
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

/** The host of an http(s) URL ("student.ssuet.edu.pk"), or null for anything else. */
export function hostOf(url: string | undefined): string | null {
  return (url && /^https?:\/\/([^/?#:]+)/i.exec(url)?.[1]?.toLowerCase()) || null;
}

export const UNIVERSITY_EMAIL_DOMAIN = 'ssuet.edu.pk';

export const LOGIN_STATE_COOKIE = 'Lms.Microsoft.LoginState';

export const SILENT_SIGN_IN_TIMEOUT_MS = 30_000;

export const PORTAL_START_TIMEOUT_MS = 30_000;
