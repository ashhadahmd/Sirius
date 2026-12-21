import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { HIDDEN_WEBVIEW_PROPS, HIDDEN_WEBVIEW_STYLE } from './TypedWebView';
import { finishSignIn } from '../services/portal/auth';
import { SILENT_SIGN_IN_TIMEOUT_MS } from '../services/portal/config';
import { setSilentSignInHandler } from '../services/portal/reauth';
import { useAuthStore } from '../store/useAuthStore';
import { MicrosoftSignInWebView } from './MicrosoftSignInWebView';

type Job = { id: number; email: string; resolve: (ok: boolean) => void };

export function SilentSignInHost() {
  const [job, setJob] = useState<Job | null>(null);
  const jobRef = useRef<Job | null>(null);
  const nextId = useRef(0);

  const settle = async (ok: boolean) => {
    const current = jobRef.current;
    if (!current) return;
    jobRef.current = null;
    setJob(null);
    if (ok) {
      try {
        await finishSignIn();
      } catch {
        ok = false;
      }
    }
    current.resolve(ok);
  };

  useEffect(() => {
    const detach = setSilentSignInHandler(async () => {
      const email = useAuthStore.getState().email;
      if (!email) return false;
      return new Promise<boolean>((resolve) => {
        const next = { id: ++nextId.current, email, resolve };
        jobRef.current = next;
        setJob(next);
      });
    });
    return () => {
      detach();
      // A sign-in still waiting when the host goes away fails, so nothing waits on it forever.
      jobRef.current?.resolve(false);
      jobRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!job) return;
    const timer = setTimeout(() => settle(false), SILENT_SIGN_IN_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [job]);

  if (!job) return null;

  return (
    <View {...HIDDEN_WEBVIEW_PROPS} style={HIDDEN_WEBVIEW_STYLE}>
      <MicrosoftSignInWebView
        key={job.id}
        email={job.email}
        silent
        onSignedIn={() => settle(true)}
        onFailed={() => settle(false)}
      />
    </View>
  );
}
