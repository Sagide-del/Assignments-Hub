import { AgreeNote } from "../components/ui/Legal";
import { recordTerms } from "../api/terms.api";
import type { TokenPair } from "../types";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, Link } from "react-router-dom";
import { api, apiErrorMessage } from "../api/axios";
import { authApi } from "../api/auth.api";
import { useAuthStore } from "../store/auth.store";
import { Plus, Trash2, ArrowRight, ShieldCheck } from "lucide-react";
import { GoogleSignInButton } from "../components/auth/GoogleSignInButton";
import { TEACHING_GRADES, teachingGradeName } from "../../../backend/src/common/utils/teaching-grade";
type Pair = { grade: number; subject: string };
export default function IndependentTeacherRegister() {
  const navigate = useNavigate();
  const [catalogue, setCatalogue] = useState<Pair[]>([]),
    [choices, setChoices] = useState<Pair[]>([{ grade: 7, subject: "" }]);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirm: "",
    school_name: "",
  });
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [created, setCreated] = useState(false),
    [showPasswordRegistration, setShowPasswordRegistration] = useState(false),
    [loaded, setLoaded] = useState(false),
    [googleCredential, setGoogleCredential] = useState(""),
    [linkPassword, setLinkPassword] = useState("");
  const load = () => {
    setError("");
    api
      .get<Pair[]>("/auth/teacher/subjects")
      .then((r) => {
        setCatalogue(r.data);
        setLoaded(true);
      })
      .catch(() => setError("Could not load teaching subjects. Please retry."));
  };
  useEffect(load, []);
  const input =
    "mt-1 w-full min-h-11 rounded-lg border border-slate-200 px-3 text-base focus:outline-none focus:ring-2 focus:ring-lime-400";
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!showPasswordRegistration) return;
    if (choices.some((choice) => !choice.subject)) {
      setError("Choose at least one teaching subject.");
      return;
    }
    if (form.password !== form.confirm) {
      setError("Passwords must match.");
      return;
    }
    setBusy(true);
    try {
      if (!created) {
        await api.post("/auth/teacher/register", {
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone.trim(),
          password: form.password,
          school_name: form.school_name.trim() || undefined,
          teaching_subjects: choices,
        });
        setCreated(true);
      }
      const pair = (await authApi.login(form.email.trim(), form.password)) as TokenPair;
      useAuthStore.getState().setSession(pair);
      recordTerms();
      navigate("/teacher/productivity");
    } catch (e) {
      setError(
        apiErrorMessage(
          e,
          "Could not finish setup. If your account was created, sign in to continue.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  async function signUpWithGoogle(credential: string, passwordConfirmation?: string) {
    setError("");
    if (!form.phone.trim()) {
      setError("Add your phone number before continuing with Google.");
      return;
    }
    setBusy(true);
    try {
      const pair = await authApi.googleTeacher(credential, {
        ...(passwordConfirmation ? { passwordConfirmation } : {}),
        registration: {
          phone: form.phone.trim(),
          school_name: form.school_name.trim() || undefined,
          teaching_subjects: choices.filter((choice) => choice.subject.trim()),
        },
      });
      useAuthStore.getState().setSession(pair);
      recordTerms();
      navigate("/teacher/productivity");
    } catch (e: any) {
      if (e?.response?.status === 409 && /password/i.test(apiErrorMessage(e))) {
        setGoogleCredential(credential);
        setError("An independent teacher account already uses this Google email. Confirm its password to link Google sign-in.");
      } else setError(apiErrorMessage(e, "Google sign-in could not finish setup."));
    } finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-slate-600">
        Plan and prepare independently. Your school does not need an account.
      </p>
      <AgreeNote />
      <fieldset disabled={busy || created} className="space-y-4 disabled:opacity-70">
        <label className="block text-sm font-medium">
          Phone number
          <input className={input} required type="tel" autoComplete="tel" value={form.phone} maxLength={200} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <span className="text-xs text-slate-500">Used only to set up your private teacher account.</span>
        </label>
        <label className="block text-sm font-medium">
          School name <span className="text-slate-400">(optional, for document headings)</span>
          <input className={input} maxLength={150} value={form.school_name} onChange={(e) => setForm({ ...form, school_name: e.target.value })} />
        </label>
      </fieldset>
      <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-sm font-semibold text-slate-800">Continue with Google</p>
        <p className="text-xs leading-5 text-slate-500">After adding your phone number above, continue with Google. Google supplies your verified name and email; teaching grades and subjects can be added later.</p>
        <GoogleSignInButton disabled={busy} onCredential={(credential) => signUpWithGoogle(credential)} />
      </div>
      <div className="border-t border-slate-200 pt-4">
        <button type="button" className="text-sm font-semibold text-[#203e30] underline underline-offset-4" onClick={() => setShowPasswordRegistration(!showPasswordRegistration)}>
          {showPasswordRegistration ? "Hide email and password registration" : "Or create an account with email and password"}
        </button>
      </div>
      {showPasswordRegistration && <fieldset disabled={busy || created} className="space-y-4 disabled:opacity-70">
        {(["name", "email"] as const).map((key) => (
          <label className="block text-sm font-medium" key={key}>
            {
              {
                name: "Full name",
                email: "Email address",
              }[key]
            }
            <input
              className={input}
              required
              type={key === "email" ? "email" : "text"}
              autoComplete={key}
              value={form[key]}
              maxLength={key === "name" ? 120 : 200}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
            />
          </label>
        ))}
        <div>
          <h2 className="text-sm font-semibold">What do you teach?</h2>
          <p className="mb-2 text-xs text-slate-500">
            These selections personalise your planning tools. They do not grant
            school access.
          </p>
          {choices.map((p, i) => (
            <div key={i} className="mb-2 flex gap-2">
              <select
                aria-label={`Grade ${i + 1}`}
                className={input + " w-28"}
                value={p.grade}
                onChange={(e) =>
                  setChoices(
                    choices.map((x, j) =>
                      j === i
                        ? { grade: Number(e.target.value), subject: "" }
                        : x,
                    ),
                  )
                }
              >
                {TEACHING_GRADES.map((n) => (
                  <option key={n} value={n}>
                    {teachingGradeName(n)}
                  </option>
                ))}
              </select>
              <select
                aria-label={`Subject ${i + 1}`}
                className={input}
                required
                value={p.subject}
                onChange={(e) =>
                  setChoices(
                    choices.map((x, j) =>
                      j === i ? { ...x, subject: e.target.value } : x,
                    ),
                  )
                }
              >
                <option value="">Choose subject</option>
                {catalogue
                  .filter((c) => c.grade === p.grade)
                  .map((c) => (
                    <option key={c.subject}>{c.subject}</option>
                  ))}
              </select>
              {loaded && !catalogue.some((c) => c.grade === p.grade) && (
                <p role="status" className="self-center text-xs text-amber-900">
                  The learning areas for {teachingGradeName(p.grade)} are not loaded on this site yet. Choose
                  another grade for now; you can add this one later from your workspace.
                </p>
              )}
              {choices.length > 1 && (
                <button
                  type="button"
                  aria-label={`Remove subject ${i + 1}`}
                  onClick={() => setChoices(choices.filter((_, j) => j !== i))}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            className="mt-1 flex items-center gap-1 text-sm font-medium text-[#496d35]"
            disabled={choices.length >= 24}
            onClick={() => setChoices([...choices, { grade: 7, subject: "" }])}
          >
            <Plus size={15} />
            Add a teaching subject
          </button>
        </div>
        <label className="block text-sm font-medium">
          Password
          <input
            className={input}
            aria-label="Password"
            required
            minLength={12}
            maxLength={72}
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <span className="text-xs text-slate-500">
            At least 12 characters.
          </span>
        </label>
        <label className="block text-sm font-medium">
          Confirm password
          <input
            className={input}
            required
            type="password"
            autoComplete="new-password"
            value={form.confirm}
            onChange={(e) => setForm({ ...form, confirm: e.target.value })}
          />
        </label>
      </fieldset>}
      {googleCredential && (
        <div className="space-y-3 rounded-lg border border-[#c9d8ba] bg-[#f6faef] p-3">
          <label className="block text-sm font-medium">Confirm existing password
            <input className={input} type="password" autoComplete="current-password" value={linkPassword} onChange={(e) => setLinkPassword(e.target.value)} />
          </label>
          <button type="button" disabled={busy || !linkPassword} onClick={() => signUpWithGoogle(googleCredential, linkPassword)} className="min-h-11 w-full rounded-lg bg-[#203e30] px-4 text-sm font-semibold text-white disabled:opacity-50">Confirm and link Google</button>
        </div>
      )}
      <p className="flex gap-2 rounded-lg bg-lime-50 p-3 text-xs leading-5 text-slate-600">
        <ShieldCheck size={20} className="shrink-0" />
        Generate, view and edit free. PDF and Word downloads require the KES
        199 / 30-day subscription. Pay only when you want to download.
      </p>
      {error && (
        <div role="alert" className="text-sm text-red-700">
          {error}
          {!loaded && (
            <button type="button" className="ml-2 underline" onClick={load}>
              Retry loading subjects
            </button>
          )}
        </div>
      )}
      {showPasswordRegistration && <button
        disabled={busy || !loaded}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#101820] px-4 font-semibold text-white disabled:opacity-50"
      >
        {busy
          ? "Setting up…"
          : created
            ? "Continue to workspace"
            : "Create teacher account"}
        <ArrowRight size={17} />
      </button>}
      {created && showPasswordRegistration && (
        <Link className="block text-center text-sm underline" to="/login">
          Account created — sign in
        </Link>
      )}
    </form>
  );
}
