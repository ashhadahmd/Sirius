import { Directory, File, Paths } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import { apkDownloadUrl } from './updateService';

/**
 * Downloads a release's APK into the app's cache and hands it to Android's installer, so updating is
 * tap, wait, Update, with no browser or Downloads folder in between. Android still asks the student
 * to confirm the install (and, the first time, to let Sirius install apps); nothing can skip that.
 */

const FLAG_GRANT_READ_URI_PERMISSION = 1;
const APK_TYPE = 'application/vnd.android.package-archive';
/** A real release is ~50 MB; anything tiny is an error page, not an APK. */
const MIN_APK_BYTES = 1_000_000;

const updatesDir = () => new Directory(Paths.cache, 'updates');
const apkFile = (version: string) => new File(updatesDir(), `Sirius-${version}.apk`);

/** Removes downloaded updates: once installed (or superseded) they're ~50 MB of dead weight. */
export function clearDownloadedUpdates(): void {
  try {
    const dir = updatesDir();
    if (dir.exists) dir.delete();
  } catch {
    // Cache cleanup is best effort; Android clears the cache under storage pressure anyway.
  }
}

/** Fraction 0–1, or null when GitHub doesn't say how big the file is. */
export type Progress = number | null;

/** Downloads the APK (reusing a finished earlier download of the same version). */
export async function downloadUpdate(version: string, onProgress: (p: Progress) => void, signal?: AbortSignal): Promise<File> {
  const target = apkFile(version);
  if (target.exists && target.size >= MIN_APK_BYTES) return target;

  // Only one version is ever kept: drop older or half-finished downloads first.
  clearDownloadedUpdates();
  const dir = updatesDir();
  dir.create({ intermediates: true, idempotent: true });
  // Downloaded under a temporary name and renamed when complete, so a cut-off download is never installed.
  const partial = new File(dir, `Sirius-${version}.apk.part`);
  try {
    await File.downloadFileAsync(apkDownloadUrl(version), partial, {
      idempotent: true,
      signal,
      onProgress: ({ bytesWritten, totalBytes }) => onProgress(totalBytes > 0 ? Math.min(1, bytesWritten / totalBytes) : null),
    });
    if (partial.size < MIN_APK_BYTES) throw new Error('The download was incomplete');
    partial.move(target);
    return target;
  } catch (e) {
    try {
      if (partial.exists) partial.delete();
    } catch {}
    throw e;
  }
}

/**
 * Opens Android's installer on the downloaded APK. Resolves when the installer closes; if the update
 * goes through, Android restarts Sirius on the new version before that matters.
 */
export async function openInstaller(apk: File): Promise<void> {
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: apk.contentUri,
    type: APK_TYPE,
    flags: FLAG_GRANT_READ_URI_PERMISSION,
  });
}
