import Constants from 'expo-constants';

export const REPO = 'ashhadahmd/Sirius';
export const REPO_URL = `https://github.com/${REPO}`;
const LATEST_RELEASE_URL = `https://api.github.com/repos/${REPO}/releases/latest`;
/** The installed app version (from app.json). */
export const CURRENT_VERSION = Constants.expoConfig?.version || '1.0.0';

export const RELEASES_PAGE_URL = `${REPO_URL}/releases/latest`;

function isNewer(remote: string, current: string): boolean {
  const a = remote.split('.').map((n) => parseInt(n, 10) || 0);
  const b = current.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  }
  return false;
}

/** Fails open: on network errors the app is treated as up to date. */
export async function checkLatestVersion(): Promise<{ isLatest: boolean; latestVersion: string }> {
  const currentVersion = CURRENT_VERSION;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(LATEST_RELEASE_URL, {
      headers: { Accept: 'application/vnd.github.v3+json' },
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));
    const { tag_name } = await res.json();
    const latestVersion = String(tag_name).replace(/^v/, '');
    return { isLatest: !isNewer(latestVersion, currentVersion), latestVersion };
  } catch {
    return { isLatest: true, latestVersion: currentVersion };
  }
}
