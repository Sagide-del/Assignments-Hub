import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { adminAccountApi } from "../api/admin-account.api";
import { apiErrorMessage } from "../api/axios";
import { AuthFrame } from "../components/auth/AuthFrame";

const input = "mt-2 min-h-12 w-full rounded-lg border border-slate-200 bg-white px-3 text-base outline-none focus:border-[#647f42] focus:ring-2 focus:ring-[#647f42]/10";
const button = "min-h-12 w-full rounded-lg bg-[#203e30] px-4 text-sm font-semibold text-white disabled:opacity-50";

/** Forgotten password for the platform administrator. The emailed link carries its token after the #, which no server sees. */
export default function AdminRecovery() {
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "");
  const [value, setValue] = useState(""), [again, setAgain] = useState(""), [done, setDone] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { if (token) window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search); }, [token]);
  async function submit(e: FormEvent) {
    e.preventDefault(); setError("");
    if (token && value !== again) return setError("The two passwords are different.");
    setBusy(true);
    try {
      if (token) setDone((await adminAccountApi.reset(token, value)).message);
      else {
        const { message, email_ready } = await adminAccountApi.requestReset(value.trim());
        setDone(email_ready ? message : "Recovery email is not set up on this site yet, so no link was sent. If Google is linked to your account, sign in with Google and choose a new password in Account and Security.");
      }
    } catch (caught) { setError(apiErrorMessage(caught, "That did not work. Please try again.")); }
    finally { setBusy(false); }
  }
  return (
    <AuthFrame account="staff" mode="login" title={token ? "Choose a new password" : "Reset your password"} subtitle="Assignment Hub administrators." registration={false}>
      {done ? <p role="status" className="rounded-xl border border-lime-200 bg-lime-50 p-3 text-sm leading-6 text-[#3e5515]">{done}</p> : (
        <form onSubmit={submit} className="space-y-5">
          {token ? <>
            <label className="block text-sm font-medium text-slate-700">New password<input required type="password" minLength={12} maxLength={72} autoComplete="new-password" value={value} onChange={(e) => setValue(e.target.value)} className={input} /><span className="mt-2 block text-xs font-normal text-slate-500">At least 12 characters.</span></label>
            <label className="block text-sm font-medium text-slate-700">New password again<input required type="password" maxLength={72} autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} className={input} /></label>
          </> : <label className="block text-sm font-medium text-slate-700">Administrator email<input required type="email" autoComplete="username" value={value} onChange={(e) => setValue(e.target.value)} className={input} /></label>}
          {error && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
          <button disabled={busy} className={button}>{busy ? "Please wait…" : token ? "Change password" : "Send reset link"}</button>
        </form>
      )}
      <Link to="/login?account=admin" className="mt-5 inline-flex min-h-11 items-center text-sm font-semibold text-[#536d00] hover:underline">Back to administrator sign in</Link>
    </AuthFrame>
  );
}
