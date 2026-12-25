import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import qrcode from "qrcode-generator";
import { adminAccountApi, type AccountSecurityView } from "../../api/admin-account.api";
import { apiErrorMessage } from "../../api/axios";
import { AdminGoogleButton } from "../../components/auth/AdminGoogleButton";
import { PageHeader } from "../../components/ui/Saas";

const input = "mt-1 min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-base";
const main = "min-h-11 rounded-lg bg-[#203e30] px-4 text-sm font-semibold text-white disabled:opacity-50";
const plain = "min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold disabled:opacity-50";
const when = (v: string | null) => (v ? new Date(v).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "Not recorded");
const METHODS: Record<string, string> = { PASSWORD: "Password", GOOGLE: "Google", EARLIER: "Signed in earlier" };
type Action = "link" | "disconnect" | "password" | "twostep" | "off" | "codes";
const NEEDS_PASSWORD: Action[] = ["link", "disconnect"];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section aria-label={title} className="space-y-3 rounded-xl border bg-white p-4 text-sm sm:p-5"><h2 className="text-base font-semibold">{title}</h2>{children}</section>;
}
function Qr({ text }: { text: string }) {
  const svg = useMemo(() => { const q = qrcode(0, "M"); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }); }, [text]);
  return <div role="img" aria-label="QR code for your authenticator app" className="h-48 w-48 border bg-white" dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** How the platform administrator signs in. Every change asks for a recent confirmation, and the server enforces it. */
export function AccountSecurity() {
  const cache = useQueryClient(), query = useQuery({ queryKey: ["admin-account-security"], queryFn: adminAccountApi.overview, gcTime: 0 }), d = query.data;
  const [action, setAction] = useState<Action | null>(null), [ready, setReady] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(""), [done, setDone] = useState("");
  const [chosen, setChosen] = useState<{ email: string; name: string | null; closes: { type: string; name: string } | null; token: string } | null>(null), [setup, setSetup] = useState<{ token: string; secret: string; uri: string } | null>(null), [codes, setCodes] = useState<string[] | null>(null);
  const linkNonce = useCallback(() => adminAccountApi.nonce("LINK"), []);
  const reload = () => cache.invalidateQueries({ queryKey: ["admin-account-security"] });
  const close = () => { setAction(null); setReady(false); setChosen(null); setSetup(null); setError(""); };
  async function run(work: () => Promise<string | void>) {
    setBusy(true); setError(""); setDone("");
    try { const said = await work(); if (said) { close(); setDone(said); } await reload(); }
    catch (e) {
      setError(apiErrorMessage(e, "That could not be completed."));
      if (/^Confirm (it is you|with your password)/.test(apiErrorMessage(e, ""))) setReady(false);
    } finally { setBusy(false); }
  }
  /** Opens a change, asking who it is first unless that was done in the last few minutes. */
  function start(next: Action) {
    close(); setDone(""); setCodes(null); setAction(next);
    const c = d?.confirmed, still = !!c && +new Date(c.until) > Date.now() + 60_000;
    if (still && (c.with === "PASSWORD" || !NEEDS_PASSWORD.includes(next))) setReady(true);
  }
  const askFor = (which: Action[], form: ReactNode) => action && which.includes(action) && d ? (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
      {ready ? form : <Confirm view={d} passwordOnly={NEEDS_PASSWORD.includes(action)} busy={busy} onConfirm={(dto) => run(async () => { await adminAccountApi.confirm(dto); setReady(true); })} />}
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <button type="button" className={plain} onClick={close}>Cancel</button>
    </div>
  ) : null;

  if (query.error) return <p role="alert" className="text-sm text-red-700">{apiErrorMessage(query.error, "Account and Security could not be loaded.")}</p>;
  if (!d) return <p role="status" className="text-sm text-slate-500">Loading…</p>;
  const unread = d.notices.filter((n) => n.unread), others = d.sessions.filter((s) => !s.current).length;
  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader title="Account and Security" meta="How you sign in, and where you are signed in." />
      {done && <p role="status" className="rounded-xl border bg-emerald-50 p-4 text-sm text-emerald-900">{done}</p>}
      {!action && error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {!!unread.length && (
        <div role="status" className="space-y-2 rounded-xl border bg-amber-50 p-4 text-sm text-amber-900">
          {unread.map((n) => <p key={n.id}><b>{n.text}.</b> {when(n.at)}{n.device ? `, ${n.device}` : ""}</p>)}
          <p>If any of this was not you, change your password and sign out other sessions.</p>
          <button type="button" className={plain} disabled={busy} onClick={() => run(async () => { await adminAccountApi.seen(); })}>This was me</button>
        </div>
      )}
      {codes && (
        <Section title="Your recovery codes">
          <p>Save these now. They are shown once. Each signs you in one time if you lose your phone.</p>
          <ul className="grid grid-cols-1 gap-1 font-mono min-[380px]:grid-cols-2">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={plain} onClick={() => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([`Assignment Hub recovery codes. Each works once.\r\n\r\n${codes.join("\r\n")}\r\n`])); a.download = "assignment-hub-recovery-codes.txt"; a.click(); URL.revokeObjectURL(a.href); }}>Download</button>
            <button type="button" className={main} onClick={() => setCodes(null)}>I have saved them</button>
          </div>
        </Section>
      )}

      <Section title="Profile">
        <dl className="grid gap-3 sm:grid-cols-3">{[["Name", d.profile.name], ["Registered email", d.profile.email ?? "None"], ["Account created", when(d.profile.since)]].map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-slate-500">{k}</dt><dd className="break-words font-semibold">{v}</dd></div>)}</dl>
      </Section>

      <Section title="Google sign-in">
        {d.google.linked ? <p>Linked to <b className="break-all">{d.google.email ?? "a Google account"}</b> since {when(d.google.linked_at)}.</p> : <p>No Google account is linked. You can use a personal Gmail address, even if it differs from your registered email.</p>}
        {action !== "link" && action !== "disconnect" && (d.google.linked ? <button type="button" className={plain} onClick={() => start("disconnect")}>Disconnect Google</button> : <button type="button" className={main} disabled={!d.google.available} onClick={() => start("link")}>Link Google account</button>)}
        {askFor(["link"], chosen ? <>
          <p>Link this Google account to your administrator account?</p>
          <p className="rounded-lg border bg-white p-3"><b className="break-all">{chosen.email}</b>{chosen.name && <span className="block text-slate-500">{chosen.name}</span>}</p>
          {chosen.closes && <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900"><b>This Google account now opens your {chosen.closes.type} account, {chosen.closes.name}.</b> If you continue, that account is closed and this Google account opens only Super Admin. Its documents and payment records are kept, but you can no longer sign in to it.</p>}
          <p>Anyone who can open this Google account will be able to sign in as you.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={main} disabled={busy} onClick={() => run(async () => `${(await adminAccountApi.link(chosen.token, !!chosen.closes)).email} is linked. You can now use Continue with Google.`)}>{chosen.closes ? `Close ${chosen.closes.type} account and link` : "Yes, link this account"}</button>
            <button type="button" className={plain} disabled={busy} onClick={() => setChosen(null)}>Choose another</button>
          </div>
        </> : <><p>Choose your Google account. You will be asked to confirm before it is linked.</p><AdminGoogleButton getNonce={linkNonce} disabled={busy} onCredential={(c) => run(async () => { setChosen(await adminAccountApi.preview(c)); })} /></>)}
        {askFor(["disconnect"], <><p>You will sign in with your password. Other sessions that used Google will be signed out.</p><button type="button" className={main} disabled={busy} onClick={() => run(async () => { await adminAccountApi.disconnect(); return "Google is disconnected. Your password still works."; })}>Disconnect Google</button></>)}
      </Section>

      <Section title="Password">
        <p>{d.password.changed_at ? `Last changed ${when(d.password.changed_at)}.` : "Your current password works as before."}</p>
        {action !== "password" && <button type="button" className={plain} onClick={() => start("password")}>Change password</button>}
        {askFor(["password"], <NewPassword busy={busy} onSave={(p) => run(async () => { const n = (await adminAccountApi.changePassword(p)).sessions_ended; return `Your password is changed.${n ? ` ${n} other ${n === 1 ? "session was" : "sessions were"} signed out.` : ""}`; })} />)}
      </Section>

      <Section title="Two-step sign-in">
        <p>{d.two_step.on ? `On since ${when(d.two_step.since)}. ${d.two_step.recovery_codes_left} recovery codes left.` : "Off. When it is on, you also enter a code from an app on your phone, after your password or Google."}</p>
        {!["twostep", "off", "codes"].includes(action ?? "") && <div className="flex flex-wrap gap-2">{d.two_step.on ? <><button type="button" className={plain} onClick={() => start("codes")}>New recovery codes</button><button type="button" className={plain} onClick={() => start("off")}>Turn off</button></> : <button type="button" className={plain} onClick={() => start("twostep")}>Turn on</button>}</div>}
        {askFor(["twostep"], setup ? <TwoStepSetup setup={setup} busy={busy} onCode={(code) => run(async () => { const r = await adminAccountApi.enableTwoStep(setup.token, code); setCodes(r.recovery_codes); window.scrollTo({ top: 0 }); return "Two-step sign-in is on."; })} />
          : <><p>You need an authenticator app, such as Google Authenticator or Microsoft Authenticator.</p><button type="button" className={main} disabled={busy} onClick={() => run(async () => { setSetup(await adminAccountApi.startTwoStep()); })}>Show my QR code</button></>)}
        {askFor(["off"], <><p>Your account will no longer ask for a code.</p><button type="button" className={main} disabled={busy} onClick={() => run(async () => { await adminAccountApi.disableTwoStep(); return "Two-step sign-in is off."; })}>Turn off two-step sign-in</button></>)}
        {askFor(["codes"], <><p>Your old recovery codes will stop working.</p><button type="button" className={main} disabled={busy} onClick={() => run(async () => { setCodes((await adminAccountApi.renewCodes()).recovery_codes); window.scrollTo({ top: 0 }); return "You have new recovery codes."; })}>Create new codes</button></>)}
      </Section>

      <Section title="Active sessions">
        <ul className="divide-y">{d.sessions.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <span><b>{s.device ?? "Unknown device"}</b>{s.current && " (this one)"}<span className="block text-slate-500">{METHODS[s.method] ?? s.method}. Last active {when(s.last_seen_at)}{s.ip ? `. ${s.ip}` : ""}</span></span>
            {!s.current && <button type="button" className={plain} disabled={busy} onClick={() => run(async () => { await adminAccountApi.endSessions(s.id); return "That session was signed out."; })}>Sign out</button>}
          </li>
        ))}</ul>
        <button type="button" className={plain} disabled={busy || !others} onClick={() => run(async () => { await adminAccountApi.endSessions(); return "Your other sessions were signed out."; })}>Sign out other sessions</button>
      </Section>

      <Section title="Recent sign-ins">
        <ul className="divide-y">{d.history.map((h) => <li key={h.id} className="py-2"><b className={h.result === "Signed in" ? "" : "text-red-700"}>{h.result}</b>{h.result === "Signed in" && ` with ${h.method}`}<span className="block text-slate-500">{when(h.at)}{h.device ? `. ${h.device}` : ""}{h.ip ? `. ${h.ip}` : ""}</span></li>)}</ul>
      </Section>
      <Section title="Security notices">
        <p className="text-slate-500">{d.email_ready ? "Changes are also emailed to you." : "Notices appear here. Email notices start once a sending address is set up on the server."}</p>
        {d.notices.length ? <ul className="divide-y">{d.notices.map((n) => <li key={n.id} className="py-2">{n.text}<span className="block text-slate-500">{when(n.at)}{n.device ? `. ${n.device}` : ""}</span></li>)}</ul> : <p>No changes yet.</p>}
      </Section>
    </div>
  );
}

function Confirm({ view, passwordOnly, busy, onConfirm }: { view: AccountSecurityView; passwordOnly: boolean; busy: boolean; onConfirm: (dto: { password?: string; credential?: string; code?: string }) => void }) {
  const [password, setPassword] = useState(""), [code, setCode] = useState(""), nonce = useCallback(() => adminAccountApi.nonce("CONFIRM"), []);
  const extra = view.two_step.on ? { code } : {};
  return (
    <form className="space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); onConfirm({ password, ...extra }); }}>
      <p>First, confirm it is you.</p>
      {view.two_step.on && <label className="block">Code from your authenticator app<input required name="code" autoComplete="one-time-code" maxLength={40} value={code} onChange={(e) => setCode(e.target.value)} className={input} /></label>}
      <label className="block">Your current password<input required name="current-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={input} /></label>
      <button className={main} disabled={busy}>{busy ? "Checking…" : "Confirm"}</button>
      {!passwordOnly && view.google.linked && (!view.two_step.on || code.trim()) && <div className="space-y-2"><p>Forgotten it? Confirm with Google instead.</p><AdminGoogleButton getNonce={nonce} disabled={busy} onCredential={(credential) => onConfirm({ credential, ...extra })} /></div>}
    </form>
  );
}
function NewPassword({ busy, onSave }: { busy: boolean; onSave: (password: string) => void }) {
  const [a, setA] = useState(""), [b, setB] = useState(""), differ = !!b && a !== b;
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (a === b) onSave(a); }}>
      <label className="block">New password, at least 12 characters<input required name="new-password" type="password" minLength={12} maxLength={72} autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} className={input} /></label>
      <label className="block">New password again<input required name="new-password-again" type="password" autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} className={input} /></label>
      {differ && <p className="text-red-700">The two passwords are different.</p>}
      <button className={main} disabled={busy || differ}>Save new password</button>
    </form>
  );
}
function TwoStepSetup({ setup, busy, onCode }: { setup: { secret: string; uri: string }; busy: boolean; onCode: (code: string) => void }) {
  const [code, setCode] = useState("");
  useEffect(() => setCode(""), [setup]);
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); onCode(code); }}>
      <p>Scan this with your authenticator app, then enter the six-digit code it shows.</p>
      <Qr text={setup.uri} />
      <p>Cannot scan? Enter this key in the app: <code className="break-all font-semibold">{setup.secret.match(/.{1,4}/g)!.join(" ")}</code></p>
      <label className="block">Six-digit code<input required name="setup-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className={input} /></label>
      <button className={main} disabled={busy}>Turn on two-step sign-in</button>
    </form>
  );
}
