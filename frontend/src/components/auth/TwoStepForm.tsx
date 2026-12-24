import { useState, type FormEvent } from 'react';
import { adminAccountApi } from '../../api/admin-account.api';
import { apiErrorMessage } from '../../api/axios';
import type { TokenPair } from '../../types';

export function TwoStepForm({ challenge, onDone, onCancel }: { challenge: string; onDone: (pair: TokenPair) => void; onCancel: () => void }) {
  const [code, setCode] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try { onDone(await adminAccountApi.twoStep(challenge, code.trim())); }
    catch (caught) { setError(apiErrorMessage(caught, 'That code could not be checked.')); setCode(''); }
    finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="space-y-5">
      <label className="block text-sm font-medium text-slate-700">Code from your authenticator app
        <input autoFocus required name="code" autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} maxLength={40} value={code} onChange={(e) => setCode(e.target.value)}
          className="mt-2 min-h-12 w-full rounded-lg border border-slate-200 bg-white px-3 text-base outline-none focus:border-[#647f42] focus:ring-2 focus:ring-[#647f42]/10" />
        <span className="mt-2 block text-xs font-normal text-slate-500">Lost your phone? Enter one of your recovery codes instead.</span>
      </label>
      {error && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
      <button disabled={busy} className="min-h-12 w-full rounded-lg bg-[#203e30] px-4 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Checking…' : 'Continue'}</button>
      <button type="button" onClick={onCancel} className="min-h-11 w-full text-sm font-semibold text-slate-600">Start again</button>
    </form>
  );
}
