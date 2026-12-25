import type { StateStorage } from 'zustand/middleware';

// Each tab keeps its own sign-in, so a teacher and a student can be open side by side.
// sessionStorage: this tab's account. localStorage: the account used last, which a new tab starts with.
// Accounts replaced by another sign-in are not kept anywhere else, so a shared computer holds no extra sessions.
export const AUTH_KEY = 'assignments-hub-auth';

export interface StoredAuth {
  accessToken: string | null;
  refreshToken: string | null;
  user: { id: number } | null;
  accessTokenExpiresAt: number | null;
}

const read = (area: () => Storage): string | null => { try { return area().getItem(AUTH_KEY); } catch { return null; } };
const write = (area: () => Storage, value: string) => { try { area().setItem(AUTH_KEY, value); } catch { /* storage is blocked or full */ } };
const tab = () => window.sessionStorage;
const shared = () => window.localStorage;
const parse = (value: string | null): StoredAuth | null => { try { return value ? (JSON.parse(value).state ?? null) : null; } catch { return null; } };

export const sharedAuth = () => parse(read(shared));

/** The same account with a later renewal: its older token must not be used again. */
export const isNewer = (candidate: StoredAuth | null, current: StoredAuth) =>
  !!candidate?.user && candidate.user.id === current.user?.id && candidate.refreshToken !== current.refreshToken &&
  (candidate.accessTokenExpiresAt ?? 0) > (current.accessTokenExpiresAt ?? 0);

export const tabStorage: StateStorage = {
  getItem: () => {
    const own = read(tab), last = read(shared), ownAuth = parse(own);
    if (own && !(ownAuth && isNewer(parse(last), ownAuth))) return own;
    if (last) write(tab, last);
    return last;
  },
  setItem: (_name, value) => {
    const before = parse(read(tab)), next = parse(value), last = sharedAuth();
    write(tab, value);
    if (next?.user) {
      // A background tab renewing itself must not change which account new tabs start with.
      if (!last?.user || last.user.id === next.user.id || document.visibilityState === 'visible') write(shared, value);
    } else if (!last?.user || last.user.id === before?.user?.id) write(shared, value);
  },
  removeItem: () => { try { tab().removeItem(AUTH_KEY); } catch { /* storage is blocked */ } },
};

/** One renewal at a time for an account across tabs: each refresh token works once. */
export const withAccountLock = <T,>(userId: number, work: () => Promise<T>): Promise<T> =>
  navigator.locks ? (navigator.locks.request(`${AUTH_KEY}:${userId}`, work) as Promise<T>) : work();
