import { Linking, Platform } from 'react-native';
import { CURRENT_VERSION, REPO_URL } from '../services/updateService';
import { useAttendanceStore } from '../store/useAttendanceStore';
import { useNetworkStore } from '../store/useNetworkStore';
import { SECTION_LABELS, useSyncStore } from '../store/useSyncStore';

export const SUPPORT_EMAIL = '2023f-bcs-023@ssuet.edu.pk';
/** GitHub issue forms (.github/ISSUE_TEMPLATE), for people with a GitHub account. */
export const BUG_REPORT_URL = `${REPO_URL}/issues/new?template=bug_report.yml`;
export const FEATURE_REQUEST_URL = `${REPO_URL}/issues/new?template=feature_request.yml`;

function ago(ms: number): string {
  const min = Math.floor(ms / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  return h < 24 ? `${h} h ago` : `${Math.floor(h / 24)} d ago`;
}

/** App and phone details for a bug report, with nothing personal: no name, roll number, email or cookies. */
export function diagnostics(): string {
  const { lastSyncedAt: last, failedSections } = useSyncStore.getState();
  const error = useAttendanceStore.getState().error;
  return [
    `Sirius ${CURRENT_VERSION}`,
    `${Platform.OS === 'ios' ? 'iOS' : 'Android'} ${Platform.Version}`,
    `Last sync: ${last ? ago(Date.now() - last) : 'never'}`,
    `Last sync error: ${error ?? 'none'}`,
    `Not updated: ${failedSections.length ? failedSections.map((s) => SECTION_LABELS[s]).join(', ') : 'none'}`,
    `Network: ${useNetworkStore.getState().status}`,
  ].join('\n');
}

const mail = (subject: string, body: string) =>
  Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`).catch(() => {});

/** Email works for every student; most don't have a GitHub account. */
export const reportBug = () =>
  mail(
    `Sirius bug report (v${CURRENT_VERSION})`,
    `What happened:\n\n\nWhat you expected instead:\n\n\nSteps to make it happen again:\n\n\n---\n${diagnostics()}\n`,
  );

export const suggestFeature = () =>
  mail(`Sirius feature idea (v${CURRENT_VERSION})`, `Your idea:\n\n\nHow it would help you:\n\n`);

export const emailSupport = () => mail(`Sirius support (v${CURRENT_VERSION})`, '');
