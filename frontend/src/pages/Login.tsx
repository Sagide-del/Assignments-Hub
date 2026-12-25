import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import { AuthFrame } from "../components/auth/AuthFrame";
import { authApi } from "../api/auth.api";
import { apiErrorMessage } from "../api/axios";
import { useAuthStore } from "../store/auth.store";
import { dashboardPathForRole } from "../services/authService";
import { productReturnPath } from "../utils/product-return";
import { AdminGoogleButton } from "../components/auth/AdminGoogleButton";
import { TwoStepForm } from "../components/auth/TwoStepForm";
import { adminAccountApi } from "../api/admin-account.api";
import type { SignInResult, TokenPair } from "../types";
import { GoogleSignInButton } from "../components/auth/GoogleSignInButton";

const ACCOUNTS = [
  { key: "learner", label: "Learner", identifier: "Email, username or admission number", secret: "Password or learner PIN", code: "Independent learners can leave this blank." },
  { key: "teacher", label: "Teacher", identifier: "Email address", secret: "Password", code: "Independent teachers can leave this blank." },
  { key: "trainee", label: "Teacher trainee", identifier: "Email address", secret: "Password", code: "" },
  { key: "school", label: "School administration", identifier: "Email address", secret: "Password", code: "The code Assignment Hub gave your school." },
] as const;
/** Not one of the choices above: the platform administrator arrives by link, and nobody can register for it. */
const ADMIN = { key: "admin", label: "Administrator", identifier: "Email address", secret: "Password", code: "Leave this blank unless you were given one." } as const;

export default function Login() {
  const { schoolCode: fixedSchoolCode } = useParams<{ schoolCode?: string }>();
  const navigate = useNavigate(),
    location = useLocation(),
    [params] = useSearchParams();
  const asked = params.get("account"), account = fixedSchoolCode ? "learner" : asked === "admin" ? "admin" : ACCOUNTS.find((a) => a.key === asked)?.key ?? "learner";
  const trainee = account === "trainee", admin = account === "admin", words = admin ? ADMIN : ACCOUNTS.find((a) => a.key === account)!;
  const [identifier, setIdentifier] = useState(""),
    [password, setPassword] = useState(""),
    [schoolCode, setSchoolCode] = useState(fixedSchoolCode ?? "");
  const [visible, setVisible] = useState(false),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [googleCredential, setGoogleCredential] = useState(""),
    [linkPassword, setLinkPassword] = useState(""),
    [challenge, setChallenge] = useState("");
  useEffect(() => {
    setSchoolCode(fixedSchoolCode ?? "");
  }, [fixedSchoolCode]);
  const input =
    "mt-2 min-h-12 w-full rounded-lg border border-slate-200 bg-white px-3 text-base outline-none focus:border-[#647f42] focus:ring-2 focus:ring-[#647f42]/10";
  function enter(pair: SignInResult) {
    if ("two_step" in pair) return setChallenge(pair.challenge);
    open(pair);
  }
  function open(pair: TokenPair) {
    useAuthStore.getState().setSession(pair);
    navigate(
      pair.user.isIndependentTeacher ? "/teacher/productivity" : (productReturnPath(location.state?.from, pair.user.role) ?? dashboardPathForRole(pair.user.role)),
      { replace: true },
    );
  }
  async function adminGoogle(credential: string) {
    setError(""); setLoading(true);
    try { enter(await adminAccountApi.googleSignIn(credential)); }
    catch (e) { setError(apiErrorMessage(e, "Google sign-in could not be completed.")); }
    finally { setLoading(false); }
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const pair = await authApi.login(
        identifier.trim(),
        password,
        (!trainee && schoolCode.trim().toUpperCase()) || undefined,
      );
      enter(pair);
    } catch (e) {
      setError(apiErrorMessage(e, "Check your login details and school code."));
    } finally {
      setLoading(false);
    }
  }
  async function signInWithGoogle(credential: string, passwordConfirmation?: string) {
    setError(""); setLoading(true);
    try {
      const pair = await (trainee ? authApi.googleTrainee : authApi.googleTeacher)(credential, passwordConfirmation ? { passwordConfirmation } : undefined);
      useAuthStore.getState().setSession(pair);
      // The account decides the workspace, whichever tab was open.
      navigate(pair.user.isIndependentTeacher ? "/teacher/productivity" : dashboardPathForRole(pair.user.role), { replace: true });
    } catch (e: any) {
      if (e?.response?.status === 409 && /password/i.test(apiErrorMessage(e))) {
        setGoogleCredential(credential);
        setError("Confirm your existing Assignment Hub password to link Google sign-in.");
      } else setError(apiErrorMessage(e, "Google sign-in could not be completed."));
    } finally { setLoading(false); }
  }
  if (challenge) return (
    <AuthFrame account="staff" mode="login" title="Two-step sign-in" subtitle="One more step to open your account." registration={false}>
      <TwoStepForm challenge={challenge} onDone={open} onCancel={() => { setChallenge(""); setPassword(""); }} />
    </AuthFrame>
  );
  return (
    <AuthFrame
      account="independent"
      mode="login"
      fixedSchoolCode={fixedSchoolCode}
      traineeRegistration={trainee}
      {...(admin ? { title: "Administrator sign in", subtitle: "For the Assignment Hub team.", registration: false } : {})}
    >
      {!fixedSchoolCode && !admin && (
        <label className="mb-6 block text-sm font-medium text-slate-700">
          I am signing in as
          <select
            aria-label="Account type"
            value={account}
            onChange={(event) => {
              const next = event.target.value;
              setError("");
              setGoogleCredential("");
              navigate(next === "learner" ? "/login" : `/login?account=${next}`, { replace: true, state: location.state });
            }}
            className="mt-2 min-h-12 w-full rounded-lg border border-slate-200 bg-[#f8faf7] px-3 text-base text-[#101820] outline-none focus:border-[#647f42] focus:ring-2 focus:ring-[#647f42]/10"
          >
            {ACCOUNTS.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
      )}
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-medium text-slate-700">
          {words.identifier}
          <input
            name="identifier"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            className={input}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          {words.secret}
          <div className="relative">
            <input
              name="password"
              type={visible ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${input} pr-12`}
            />
            <button
              type="button"
              aria-label={visible ? "Hide password" : "Show password"}
              aria-pressed={visible}
              onClick={() => setVisible(!visible)}
              className="absolute bottom-0 right-0 flex h-12 w-12 items-center justify-center text-slate-400"
            >
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </label>
        {!trainee && <details open={!!fixedSchoolCode || account === "school" || admin || undefined} className="group rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3">
          <summary className="cursor-pointer text-sm font-medium text-slate-700 marker:text-slate-400">Have a school code? <span className="font-normal text-slate-500">Add it here</span></summary>
          <label className="mt-3 block text-sm font-medium text-slate-700">
          School code{" "}
          <span className="font-normal text-slate-400">(school accounts)</span>
          <input
            name="schoolCode"
            autoComplete="organization"
            autoCapitalize="characters"
            value={schoolCode}
            readOnly={!!fixedSchoolCode}
            onChange={(e) => setSchoolCode(e.target.value)}
            className={input}
          />
          <span className="mt-2 block text-xs font-normal text-slate-500">
            {words.code}
          </span>
          </label>
        </details>}
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900"
          >
            {error}
          </p>
        )}
        <button
          disabled={loading}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#203e30] px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          {loading ? "Signing in…" : "Sign in"}
          <ArrowRight size={16} />
        </button>
        {!fixedSchoolCode && (trainee || account === "teacher") && (
          <div className="space-y-3 border-t border-slate-200 pt-5">
            <p className="text-center text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">{trainee ? "Teacher trainees" : "Independent teachers"}</p>
            <GoogleSignInButton disabled={loading} onCredential={(credential) => signInWithGoogle(credential)} />
          </div>
        )}
        {admin && (
          <div className="space-y-3 border-t border-slate-200 pt-5">
            <AdminGoogleButton getNonce={adminAccountApi.loginNonce} disabled={loading} onCredential={adminGoogle} />
            <p className="text-center text-xs text-slate-500">Works after you link your Google account in Account and Security.</p>
          </div>
        )}
        {googleCredential && (
          <div className="space-y-3 rounded-lg border border-[#c9d8ba] bg-[#f6faef] p-3">
            <label className="block text-sm font-medium text-slate-700">Confirm existing password
              <input className={input} type="password" autoComplete="current-password" value={linkPassword} onChange={(e) => setLinkPassword(e.target.value)} />
            </label>
            <button type="button" disabled={loading || !linkPassword} onClick={() => signInWithGoogle(googleCredential, linkPassword)} className="min-h-11 w-full rounded-lg bg-[#203e30] px-4 text-sm font-semibold text-white disabled:opacity-50">Confirm and continue with Google</button>
          </div>
        )}
        {admin ? <p className="text-center text-xs text-slate-500"><Link className="inline-flex min-h-11 items-center font-semibold text-[#536d00] underline" to="/recover-account?account=admin">Forgot your password?</Link>{" "}<Link className="ml-3 inline-flex min-h-11 items-center underline" to="/login">Other accounts</Link></p> : <p className="text-center text-xs leading-5 text-slate-500">
          <a className="font-semibold text-[#536d00] underline" href="/recover-account">Forgot your password?</a>{!trainee && <span className="mt-1 block">School learners: contact your school administrator.</span>}
          {account === "school" && <Link className="mt-2 flex min-h-11 items-center justify-center underline" to="/login?account=admin" state={location.state}>Assignment Hub team? Administrator sign in</Link>}
        </p>}
      </form>
    </AuthFrame>
  );
}
