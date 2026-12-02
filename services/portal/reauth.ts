type SilentSignInHandler = () => Promise<boolean>;

let handler: SilentSignInHandler | null = null;
let inFlight: Promise<boolean> | null = null;

export function setSilentSignInHandler(next: SilentSignInHandler): () => void {
  handler = next;
  return () => {
    if (handler === next) handler = null;
  };
}

export function requestSilentSignIn(): Promise<boolean> {
  if (inFlight) return inFlight;
  if (!handler) return Promise.resolve(false);
  inFlight = handler()
    .catch(() => false)
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}
