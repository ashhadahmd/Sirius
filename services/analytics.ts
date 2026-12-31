/**
 * Anonymous usage counts and crash reports through Firebase.
 *
 * - Analytics: only Firebase's automatic app-open and session events, so we know how many students use
 *   Sirius and on which version. The advertising and device IDs are off (firebase.json, app.json).
 * - Crashlytics: when Sirius crashes, or a screen falls over into the "Something went wrong" screen, the
 *   error and where in the code it happened, with the phone model and Android version.
 *
 * Neither ever gets anything from the portal. One switch in Profile turns both off.
 *
 * Builds without Firebase's config file (anyone building from the public source) have no Firebase app;
 * everything here then quietly does nothing.
 */
type Analytics = typeof import('@react-native-firebase/analytics');
type Crashlytics = typeof import('@react-native-firebase/crashlytics');

function firebase<T>(load: () => T): T | null {
  try {
    return load();
  } catch {
    return null; // No Firebase in this build.
  }
}

const analytics = () => firebase(() => require('@react-native-firebase/analytics') as Analytics);
const crashlytics = () => firebase(() => require('@react-native-firebase/crashlytics') as Crashlytics);

let sharing = true;

export function setUsageSharing(enabled: boolean): void {
  sharing = enabled;
  try {
    const a = analytics();
    a?.setAnalyticsCollectionEnabled(a.getAnalytics(), enabled).catch(() => {});
    const c = crashlytics();
    c?.setCrashlyticsCollectionEnabled(c.getCrashlytics(), enabled).catch(() => {});
  } catch {
    // Firebase isn't set up in this build.
  }
}

/** A screen crashed and the error screen caught it: worth a report, though the app itself survived. */
export function reportCaughtCrash(error: Error): void {
  if (!sharing) return;
  try {
    const c = crashlytics();
    if (c) c.recordError(c.getCrashlytics(), error, 'ScreenCrash');
  } catch {
    // Firebase isn't set up in this build.
  }
}
