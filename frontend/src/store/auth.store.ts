import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { AUTH_KEY, isNewer, sharedAuth, tabStorage, type StoredAuth } from './tab-session';
import type { AuthenticatedUser, TokenPair } from '../types';

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: AuthenticatedUser | null;
  // Wall-clock ms timestamp when the access token expires — set from the
  // login/refresh response's `expiresIn` (seconds), lets the axios
  // interceptor decide whether to proactively refresh before a 401.
  accessTokenExpiresAt: number | null;
  setSession: (pair: TokenPair) => void;
  clearSession: () => void;
  isAuthenticated: () => boolean;
}

// Persisted so a page reload doesn't log the user out, separately for each tab
// (see tab-session.ts). Only tokens + the user object are stored; no passwords,
// no school secrets.
export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      accessTokenExpiresAt: null,

      setSession: (pair) =>
        set({
          accessToken: pair.accessToken,
          refreshToken: pair.refreshToken,
          user: pair.user,
          accessTokenExpiresAt: Date.now() + pair.expiresIn * 1000,
        }),

      clearSession: () =>
        set({
          accessToken: null,
          refreshToken: null,
          user: null,
          accessTokenExpiresAt: null,
        }),

      isAuthenticated: () => !!get().accessToken && !!get().user,
    }),
    { name: AUTH_KEY, storage: createJSONStorage(() => tabStorage) },
  ),
);

const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(AUTH_KEY);

/** Takes over a later renewal of this tab's own account. Never changes the account. */
export function adoptNewer(candidate: StoredAuth | null = sharedAuth()): boolean {
  const current = useAuthStore.getState();
  if (!candidate || !isNewer(candidate, current)) return false;
  const { accessToken, refreshToken, accessTokenExpiresAt } = candidate;
  useAuthStore.setState({ accessToken, refreshToken, accessTokenExpiresAt });
  return true;
}

/** Tells other tabs of the same account about a renewal. */
export function announceRenewal() {
  const { accessToken, refreshToken, accessTokenExpiresAt, user } = useAuthStore.getState();
  if (user) channel?.postMessage({ accessToken, refreshToken, accessTokenExpiresAt, user: { id: user.id } });
}

if (channel) channel.onmessage = (event: MessageEvent<StoredAuth>) => { adoptNewer(event.data); };

// A new tab starts with the account of the tab in use, so links open in the right workspace.
if (typeof window !== 'undefined')
  window.addEventListener('focus', () => {
    if (!adoptNewer() && useAuthStore.getState().user) useAuthStore.setState({});
  });
