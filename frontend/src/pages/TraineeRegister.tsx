import { AgreeNote } from "../components/ui/Legal";
import { recordTerms } from "../api/terms.api";
import type { TokenPair } from "../types";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { GoogleSignInButton } from "../components/auth/GoogleSignInButton";
import { apiErrorMessage } from "../api/axios";
import { authApi } from "../api/auth.api";
import { workspaceApi } from "../api/workspace.api";
import { useAuthStore } from "../store/auth.store";

const details = [
  { key: "phone", label: "Phone number", type: "tel", complete: "tel", max: 20 },
  { key: "institution", label: "College (optional)", type: "text", complete: "organization", max: 150 },
] as const;
const fields = [
  { key: "name", label: "Full name", type: "text", complete: "name", max: 120 },
  { key: "email", label: "Email address", type: "email", complete: "email", max: 200 },
  { key: "password", label: "Password (at least 12 characters)", type: "password", complete: "new-password", max: 72 },
  { key: "confirm", label: "Confirm password", type: "password", complete: "new-password", max: 72 },
] as const;

export default function TraineeRegister() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", phone: "", institution: "", password: "", confirm: "" });
  const [year, setYear] = useState("");
  const [created, setCreated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [google, setGoogle] = useState(""), [linkPassword, setLinkPassword] = useState("");
  const phone = form.phone.replace(/[\s()-]/g, "");
  const extra = { phone, institution: form.institution.trim() || undefined, year_of_study: Number(year) || undefined };
  const input =
    "mt-1 w-full min-h-11 rounded-lg border border-slate-200 px-3 text-base focus:outline-none focus:ring-2 focus:ring-lime-400";
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirm) return setError("Passwords must match.");
    setBusy(true);
    try {
      if (!created) {
        await workspaceApi.registerTrainee({
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          password: form.password,
          ...extra,
        });
        setCreated(true);
      }
      useAuthStore.getState().setSession((await authApi.login(form.email.trim(), form.password)) as TokenPair);
      recordTerms();
      navigate("/trainee?section=choices");
    } catch (caught) {
      setError(apiErrorMessage(caught, "Could not finish setup. If your account was created, sign in to continue."));
    } finally {
      setBusy(false);
    }
  }
  async function signUpWithGoogle(credential: string, passwordConfirmation?: string) {
    setError("");
    if (!/^(?:\+?254|0)[17]\d{8}$/.test(phone)) return setError("Add your phone number, such as 0712345678, before continuing with Google.");
    setBusy(true);
    try {
      const pair = await authApi.googleTrainee(credential, { ...(passwordConfirmation ? { passwordConfirmation } : {}), registration: extra });
      useAuthStore.getState().setSession(pair);
      recordTerms();
      navigate(pair.user.isIndependentTeacher ? "/teacher/productivity" : "/trainee?section=choices");
    } catch (caught) {
      const text = apiErrorMessage(caught, "Google sign-in could not finish setup.");
      if (/confirm your existing/i.test(text)) setGoogle(credential);
      setError(text);
    } finally {
      setBusy(false);
    }
  }
  const box = (f: (typeof details)[number] | (typeof fields)[number]) => (
    <label key={f.key} className="block text-sm font-medium">
      {f.label}
      <input
        className={input}
        type={f.type}
        autoComplete={f.complete}
        required={f.key !== "institution"}
        minLength={f.type === "password" ? 12 : undefined}
        maxLength={f.max}
        value={form[f.key]}
        onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
      />
    </label>
  );
  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-slate-600">For student teachers taking the Diploma in Teacher Education.</p>
      <AgreeNote />
      <fieldset disabled={busy || created} className="space-y-4 disabled:opacity-70">
        {details.map(box)}
        <label className="block text-sm font-medium">
          Year of study (optional)
          <select className={input} value={year} onChange={(e) => setYear(e.target.value)}>
            <option value="">Not given</option>
            {[1, 2, 3].map((n) => (
              <option key={n} value={n}>
                Year {n}
              </option>
            ))}
          </select>
        </label>
        <div className="space-y-2">
          <GoogleSignInButton disabled={busy} onCredential={(credential) => void signUpWithGoogle(credential)} />
          {google && (
            <div className="space-y-3 rounded-lg border border-[#c9d8ba] bg-[#f6faef] p-3">
              <label className="block text-sm font-medium">
                Confirm existing password
                <input className={input} type="password" autoComplete="current-password" value={linkPassword} onChange={(e) => setLinkPassword(e.target.value)} />
              </label>
              <button type="button" disabled={busy || !linkPassword} onClick={() => void signUpWithGoogle(google, linkPassword)} className="min-h-11 w-full rounded-lg bg-[#203e30] px-4 text-sm font-semibold text-white disabled:opacity-50">
                Confirm and continue
              </button>
            </div>
          )}
          <p className="border-t border-slate-200 pt-4 text-sm font-semibold">Or use your email and a password</p>
        </div>
        {fields.map(box)}
      </fieldset>
      {error && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {error}
        </p>
      )}
      <button
        disabled={busy}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#203e30] px-4 text-sm font-semibold text-white disabled:opacity-50"
      >
        {busy ? "Creating account…" : "Create trainee account"}
        <ArrowRight size={16} />
      </button>
    </form>
  );
}
