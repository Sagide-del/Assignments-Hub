import { useEffect, useRef } from 'react';

type CredentialResponse = { credential?: string };
type GoogleAccounts = {
  id: {
    initialize: (options: { client_id: string; nonce?: string; callback: (response: CredentialResponse) => void }) => void;
    renderButton: (element: HTMLElement, options: { theme: 'outline'; size: 'large'; text: 'continue_with'; width: number }) => void;
  };
};

declare global { interface Window { google?: { accounts: GoogleAccounts } } }

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export function GoogleSignInButton({
  disabled = false,
  onCredential,
  nonce,
}: {
  disabled?: boolean;
  onCredential: (credential: string) => void;
  nonce?: string;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const callback = useRef(onCredential);
  callback.current = onCredential;

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || disabled || !holder.current) return;
    const render = () => {
      if (!holder.current || !window.google) return;
      holder.current.replaceChildren();
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        ...(nonce ? { nonce } : {}),
        callback: (response) => { if (response.credential) callback.current(response.credential); },
      });
      window.google.accounts.id.renderButton(holder.current, { theme: 'outline', size: 'large', text: 'continue_with', width: Math.max(240, holder.current.clientWidth) });
    };
    const existing = document.getElementById('google-identity-services');
    if (window.google) render();
    else if (existing) existing.addEventListener('load', render, { once: true });
    else {
      const script = document.createElement('script');
      script.id = 'google-identity-services';
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.addEventListener('load', render, { once: true });
      document.head.appendChild(script);
    }
  }, [disabled, nonce]);

  if (!GOOGLE_CLIENT_ID) return null;
  return <div className={disabled ? 'pointer-events-none opacity-50' : ''} ref={holder} aria-label="Continue with Google" />;
}
