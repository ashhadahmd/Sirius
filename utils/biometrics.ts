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

export async function authenticate(promptMessage: string): Promise<boolean> {
  prompting += 1;
  try {
    const result = await LocalAuthentication.authenticateAsync({ promptMessage, cancelLabel: 'Cancel', disableDeviceFallback: false });
    return result.success;
  } catch {
    return false;
  } finally {
    prompting -= 1;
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
