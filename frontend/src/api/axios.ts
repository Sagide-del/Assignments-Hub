import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { adoptNewer, announceRenewal, useAuthStore } from '../store/auth.store';
import { withAccountLock } from '../store/tab-session';
import type { TokenPair } from '../types';

// CloudFront hosts the production SPA separately from the Render API. Keep the
// production default explicit so API calls never fall through to the S3 origin.
// Local development still uses Vite's same-origin proxy unless overridden.
const baseURL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? 'https://api.assignmenthub.co.ke/api/v1' : '/api/v1');

export const api = axios.create({ baseURL });

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Single-flight refresh: if several requests 401 at once, only one
// /auth/refresh call goes out and the rest wait on the same promise —
// matches the backend's refresh-token rotation (each refresh token is
// single-use; firing the endpoint twice concurrently would revoke sessions).
let refreshPromise: Promise<string | null> | null = null;

async function renew(): Promise<string | null> {
  const { user, refreshToken: held } = useAuthStore.getState();
  if (!user) return null;
  return withAccountLock(user.id, async () => {
    // Another tab of this account may have renewed while this one waited.
    adoptNewer();
    const { accessToken, refreshToken, setSession, clearSession } = useAuthStore.getState();
    if (refreshToken !== held) return accessToken;
    if (!refreshToken) return null;
    // Signed out, or signed in to another account, while the request ran.
    const replaced = () => useAuthStore.getState().refreshToken !== refreshToken;
    try {
      const { data } = await axios.post<TokenPair>(`${baseURL}/auth/refresh`, { refreshToken });
      if (replaced()) return null;
      setSession(data);
      announceRenewal();
      return data.accessToken;
    } catch {
      if (!replaced()) clearSession();
      return null;
    }
  });
}

function refreshAccessToken(): Promise<string | null> {
  refreshPromise ??= renew().finally(() => { refreshPromise = null; });
  return refreshPromise;
}

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;

    // A rejected sign-in belongs to the form, not the session-refresh flow.
    const signInRequest = /^\/auth\/(?:login|(?:teacher|trainee|admin)\/google|admin\/(?:google\/nonce|two-step|recovery\/confirm)|(?:student|staff|independent)\/login)$/.test(original?.url ?? '');
    if (error.response?.status === 401 && original && !original._retried && !signInRequest) {
      original._retried = true;
      // Already renewed while this request was out: use that token rather than renewing again.
      const current = useAuthStore.getState().accessToken;
      const newToken = current && original.headers.Authorization !== `Bearer ${current}` ? current : await refreshAccessToken();
      if (newToken) {
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      }
      // Refresh itself failed — session is dead, send the user back to login.
      if (typeof window !== 'undefined') {
        window.location.assign('/login');
      }
    }
    return Promise.reject(error);
  },
);

/** Extracts a human-readable message from the backend's error shape. */
export function apiErrorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string | string[] } | undefined;
    if (Array.isArray(data?.message)) return data!.message.join(', ');
    if (typeof data?.message === 'string') return data.message;
  }
  return fallback;
}
