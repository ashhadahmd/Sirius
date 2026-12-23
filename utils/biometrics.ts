import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';

export type BiometricSupport = {
  available: boolean;
  /** What to call it here: "Face ID", "Touch ID", "Fingerprint"… */
  label: string;
  reason?: 'no-hardware' | 'not-enrolled';
};

const UNKNOWN: BiometricSupport = { available: false, label: 'Biometrics', reason: 'no-hardware' };

export async function getBiometricSupport(): Promise<BiometricSupport> {
  try {
    const [hardware, enrolled, types] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);
    const face = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
    const finger = types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT);
    const label = Platform.OS === 'ios' ? (face ? 'Face ID' : 'Touch ID') : finger ? 'Fingerprint' : face ? 'Face unlock' : 'Biometrics';
    if (!hardware) return { available: false, label, reason: 'no-hardware' };
    if (!enrolled) return { available: false, label, reason: 'not-enrolled' };
    return { available: true, label };
  } catch {
    return UNKNOWN;
  }
}

let prompting = 0;

/** True while the system biometric prompt is up; it takes the app out of the 'active' state. */
export const isAuthenticating = () => prompting > 0;

/**
 * How a biometric prompt ended: unlocked, dismissed by the student (or the system, e.g. switching
 * apps), too many tries (the phone has paused biometrics for a while), biometrics no longer set up
 * on the phone, or anything else.
 */
export type AuthResult = 'ok' | 'cancelled' | 'lockout' | 'unavailable' | 'failed';

export async function authenticate(promptMessage: string): Promise<AuthResult> {
  prompting += 1;
  try {
    const result = await LocalAuthentication.authenticateAsync({ promptMessage, cancelLabel: 'Cancel', disableDeviceFallback: false });
    if (result.success) return 'ok';
    switch (result.error) {
      case 'user_cancel':
      case 'system_cancel':
      case 'app_cancel':
      case 'user_fallback':
        return 'cancelled';
      case 'lockout':
        return 'lockout';
      case 'not_enrolled':
      case 'not_available':
      case 'passcode_not_set':
        return 'unavailable';
      default:
        return 'failed';
    }
  } catch {
    return 'failed';
  } finally {
    prompting -= 1;
  }
}

/** What to tell the student after a prompt that didn't unlock, or null when there's nothing to say. */
export function authMessage(result: AuthResult, label: string): string | null {
  switch (result) {
    case 'lockout':
      return `Too many tries. Unlock your phone with its PIN or pattern, then try ${label} again.`;
    case 'unavailable':
      return `${label} isn't set up on this phone any more. Set it up in Settings, or sign out.`;
    case 'failed':
      return `${label} didn't recognise you. Try again.`;
    default:
      return null;
  }
}

export function useBiometricSupport(): BiometricSupport | null {
  const [support, setSupport] = useState<BiometricSupport | null>(null);
  useEffect(() => {
    let alive = true;
    const check = () => getBiometricSupport().then((s) => alive && setSupport(s));
    check();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && check());
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return support;
}
