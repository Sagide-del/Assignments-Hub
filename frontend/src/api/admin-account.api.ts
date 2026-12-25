import { api } from './axios';
import type { SignInResult, TokenPair } from '../types';

const post = <T>(path: string, body: object = {}) => api.post<T>(path, body).then((r) => r.data);
const here = '/platform/account-security';
export interface AccountSecurityView {
  profile: { name: string; email: string | null; since: string };
  password: { set: boolean; changed_at: string | null };
  google: { linked: boolean; email: string | null; linked_at: string | null; available: boolean };
  two_step: { on: boolean; since: string | null; recovery_codes_left: number };
  confirmed: { until: string; with: 'PASSWORD' | 'GOOGLE' } | null;
  email_ready: boolean;
  sessions: { id: string; current: boolean; method: string; device: string | null; ip: string | null; started_at: string; last_seen_at: string }[];
  notices: { id: number; text: string; at: string; ip: string | null; device: string | null; unread: boolean }[];
  history: { id: number; result: string; method: string; at: string; ip: string | null; device: string | null }[];
}
/** Matches backend/src/auth/admin/admin-account.controller.ts. */
export const adminAccountApi = {
  loginNonce: () => post<{ nonce: string }>('/auth/admin/google/nonce').then((r) => r.nonce),
  googleSignIn: (credential: string) => post<SignInResult>('/auth/admin/google', { credential }),
  twoStep: (challenge: string, code: string) => post<TokenPair>('/auth/admin/two-step', { challenge, code }),
  requestReset: (email: string) => post<{ message: string; email_ready: boolean }>('/auth/admin/recovery/request', { email }),
  reset: (token: string, password: string) => post<{ message: string }>('/auth/admin/recovery/confirm', { token, password }),
  overview: () => api.get<AccountSecurityView>(here).then((r) => r.data),
  seen: () => post(`${here}/notices/seen`),
  nonce: (purpose: 'CONFIRM' | 'LINK') => post<{ nonce: string }>(`${here}/google/nonce`, { purpose }).then((r) => r.nonce),
  confirm: (dto: { password?: string; credential?: string; code?: string }) => post(`${here}/confirm`, dto),
  preview: (credential: string) => post<{ email: string; name: string | null; closes: { type: 'teacher' | 'trainee'; name: string } | null; token: string }>(`${here}/google/preview`, { credential }),
  link: (token: string, close_other = false) => post<{ email: string }>(`${here}/google/link`, { token, ...(close_other ? { close_other } : {}) }),
  disconnect: () => post(`${here}/google/disconnect`),
  changePassword: (password: string) => post<{ sessions_ended: number }>(`${here}/password`, { password }),
  startTwoStep: () => post<{ token: string; secret: string; uri: string }>(`${here}/two-step/start`),
  enableTwoStep: (token: string, code: string) => post<{ recovery_codes: string[] }>(`${here}/two-step/enable`, { token, code }),
  disableTwoStep: () => post(`${here}/two-step/disable`),
  renewCodes: () => post<{ recovery_codes: string[] }>(`${here}/two-step/recovery-codes`),
  endSessions: (session_id?: string) => post<{ ended: number }>(`${here}/sessions/end`, session_id ? { session_id } : {}),
};
