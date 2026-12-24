import { useCallback, useEffect, useState } from 'react';
import { GoogleSignInButton } from './GoogleSignInButton';

/** Google's button with a one-time number from the server, replaced after each use and before it expires. `getNonce` must not change between renders. */
export function AdminGoogleButton({ getNonce, onCredential, disabled }: { getNonce: () => Promise<string>; onCredential: (credential: string) => void; disabled?: boolean }) {
  const [nonce, setNonce] = useState(''), [failed, setFailed] = useState(false);
  const renew = useCallback(() => getNonce().then((n) => { setNonce(n); setFailed(false); }, () => setFailed(true)), [getNonce]);
  useEffect(() => { void renew(); const timer = setInterval(renew, 8 * 60_000); return () => clearInterval(timer); }, [renew]);
  if (failed) return <p className="text-center text-sm text-slate-500">Google sign-in could not load. <button type="button" className="min-h-11 font-semibold underline" onClick={renew}>Try again</button></p>;
  return nonce ? <GoogleSignInButton nonce={nonce} disabled={disabled} onCredential={(c) => { onCredential(c); void renew(); }} /> : null;
}
