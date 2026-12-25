import "reflect-metadata";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { PrismaClient, Role } from "@prisma/client";
import * as bcrypt from "bcrypt";
import { createHash, createSign, generateKeyPairSync, randomUUID } from "crypto";
import { OAuth2Client } from "google-auth-library";
import { matchTotp, totpAt } from "./totp";

/**
 * SIMULATED GOOGLE. The tokens are signed here with a throwaway key that stands in for Google's published keys, so the signature,
 * audience, issuer and expiry are really checked by Google's library. No request reaches Google and no real account is used.
 */
const DATABASE = process.env.ADMIN_ACCOUNT_TEST_DATABASE_URL;
const suite = DATABASE ? describe : describe.skip;
jest.setTimeout(60000);

describe("Authenticator codes", () => {
  it("match the published RFC 6238 examples", () => {
    const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    expect([59, 1111111109, 1234567890, 2000000000].map((t) => totpAt(secret, Math.floor(t / 30)))).toEqual(["287082", "081804", "005924", "279037"]);
    expect(matchTotp(secret, "287082", 59_000)).toBe(1);
    expect(matchTotp(secret, "287082", 59_000 + 90_000)).toBeNull();
  });
});

suite("Administrator sign-in and account security", () => {
  const audience = "admin-test.apps.googleusercontent.com", tag = randomUUID().slice(0, 8), password = "Original-pass-2026", saved: Record<string, string | undefined> = {};
  const good = generateKeyPairSync("rsa", { modulusLength: 2048 }), bad = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const mail: { to: unknown[]; text: string }[] = [];
  let app: INestApplication, db: PrismaClient, base: string, school: number, visitor = 1;
  type Reply = { status: number; body: any };

  const b64 = (v: object) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const token = (claims: object, key = good.privateKey) => {
    const now = Math.floor(Date.now() / 1000), text = `${b64({ alg: "RS256", kid: "local", typ: "JWT" })}.${b64({ iss: "https://accounts.google.com", aud: audience, email_verified: true, iat: now, exp: now + 3600, name: "Fixture", ...claims })}`;
    return `${text}.${createSign("RSA-SHA256").update(text).sign(key).toString("base64url")}`;
  };
  const call = async (method: string, path: string, access?: string | null, body?: object, ip = `10.0.${visitor >> 8}.${visitor++ & 255}`): Promise<Reply> => {
    const r = await fetch(`${base}/api/v1/${path}`, { method, body: body && JSON.stringify(body), headers: { "Content-Type": "application/json", "X-Real-IP": ip, "User-Agent": "Mozilla/5.0 (Windows NT 10.0) Chrome/120.0", ...(access ? { Authorization: `Bearer ${access}` } : {}) } });
    const text = await r.text();
    return { status: r.status, body: text ? JSON.parse(text) : null };
  };
  const S = "platform/account-security";
  const ok = async (p: Promise<Reply>) => { const r = await p; if (r.status >= 300) throw Error(JSON.stringify(r)); return r.body; };
  const make = async (role: Role = Role.PLATFORM_ADMIN, extra: object = {}) => {
    const email = `${randomUUID().slice(0, 12)}@example.test`;
    return { ...(await db.user.create({ data: { name: "Admin", role, schoolId: school, email, passwordHash: await bcrypt.hash(password, 4), ...extra } })), email };
  };
  const signIn = (email: string, pw = password, ip?: string) => call("POST", "auth/login", null, { identifier: email, password: pw }, ip);
  const nonce = async (access: string, purpose: string) => (await ok(call("POST", `${S}/google/nonce`, access, { purpose }))).nonce;
  const loginNonce = async () => (await ok(call("POST", "auth/admin/google/nonce"))).nonce;
  const google = async (sub: string, claims: object = {}, key = good.privateKey) => call("POST", "auth/admin/google", null, { credential: token({ sub, email: `${sub}@gmail.test`, nonce: await loginNonce(), ...claims }, key) });
  const confirm = (access: string, extra: object = {}) => call("POST", `${S}/confirm`, access, { password, ...extra });
  const link = async (access: string, sub: string) => {
    await ok(confirm(access));
    const shown = await ok(call("POST", `${S}/google/preview`, access, { credential: token({ sub, email: `${sub}@gmail.test`, nonce: await nonce(access, "LINK") }) }));
    return { shown, done: await call("POST", `${S}/google/link`, access, { token: shown.token }) };
  };
  const refusal = /cannot sign in here/;

  beforeAll(async () => {
    const url = new URL(DATABASE!);
    if (url.hostname !== "127.0.0.1" || url.pathname !== "/admin_account_test") throw Error("Use the disposable local admin_account_test database");
    const env = { DATABASE_URL: DATABASE!, DIRECT_URL: DATABASE!, JWT_SECRET: "admin-account-test-only", GOOGLE_CLIENT_ID: audience, RAILWAY_PROJECT_ID: "test", SECURITY_EMAIL_FROM: "security@example.test", FRONTEND_URL: "https://site.test" };
    for (const [k, v] of Object.entries(env)) { saved[k] = process.env[k]; process.env[k] = v; }
    jest.spyOn(OAuth2Client.prototype, "getFederatedSignonCertsAsync").mockResolvedValue({ certs: { local: good.publicKey.export({ type: "spki", format: "pem" }) as string }, format: "PEM" as never });
    const { AppModule } = await import("../../app.module"), { AccountMailer } = await import("./account-mailer.service"), { HttpExceptionFilter } = await import("../../common/filters/http-exception.filter");
    app = await NestFactory.create(AppModule, { logger: false });
    jest.spyOn(app.get(AccountMailer, { strict: false }), "send").mockImplementation(async (to, _s, text) => { mail.push({ to: to.filter(Boolean), text }); return true; });
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.useGlobalFilters(new HttpExceptionFilter());
    app.setGlobalPrefix("api/v1");
    await app.listen(0, "127.0.0.1");
    base = await app.getUrl();
    db = new PrismaClient({ datasources: { db: { url: DATABASE! } } });
    school = (await db.school.create({ data: { name: "Platform", code: `PLAT${tag}` } })).id;
  });
  afterAll(async () => {
    await app?.close(); await db?.$disconnect(); jest.restoreAllMocks();
    for (const [k, v] of Object.entries(saved)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  });

  it("keeps password sign-in, and a session from before this change, working", async () => {
    const admin = await make(), pair = await ok(signIn(admin.email));
    expect(pair.user).toMatchObject({ id: admin.id, role: "PLATFORM_ADMIN" });
    expect((await call("GET", S, pair.accessToken)).body).toMatchObject({ google: { linked: false }, two_step: { on: false }, sessions: [{ current: true, method: "PASSWORD", device: "Chrome on Windows" }] });
    const older = await make(), plain = randomUUID();
    await db.refreshToken.create({ data: { userId: older.id, tokenHash: createHash("sha256").update(plain).digest("hex"), expiresAt: new Date(Date.now() + 1e8) } });
    const next = await ok(call("POST", "auth/refresh", null, { refreshToken: plain }));
    expect((await ok(call("GET", S, next.accessToken))).sessions).toMatchObject([{ method: "EARLIER", current: true }]);
  });

  it("links Google only after a password check and a separate confirmation, then signs in to the same account", async () => {
    const admin = await make(), { accessToken } = await ok(signIn(admin.email)), sub = `g-${admin.id}`;
    expect((await call("POST", `${S}/google/nonce`, accessToken, { purpose: "LINK" })).status).toBe(403);
    expect((await call("POST", `${S}/confirm`, accessToken, { password: "wrong-password" })).status).toBe(403);
    await ok(confirm(accessToken));
    const shown = await ok(call("POST", `${S}/google/preview`, accessToken, { credential: token({ sub, email: "personal@gmail.test", nonce: await nonce(accessToken, "LINK") }) }));
    expect(shown.email).toBe("personal@gmail.test");
    expect((await db.user.findUniqueOrThrow({ where: { id: admin.id } })).googleSub).toBeNull();
    expect((await google(sub)).status).toBe(401);
    await ok(call("POST", `${S}/google/link`, accessToken, { token: shown.token }));
    expect((await call("POST", `${S}/google/link`, accessToken, { token: shown.token })).status).toBe(401);
    const before = await db.user.count(), pair = await ok(google(sub, { email: "personal@gmail.test" }));
    expect(pair.user).toMatchObject({ id: admin.id, role: "PLATFORM_ADMIN", email: admin.email });
    expect(await db.user.count()).toBe(before);
    expect((await signIn(admin.email)).status).toBeLessThan(300);
    const seen = await ok(call("GET", S, pair.accessToken));
    expect(seen.google).toMatchObject({ linked: true, email: "personal@gmail.test" });
    expect(seen.notices[0]).toMatchObject({ text: "A Google account was linked", unread: true });
    expect(JSON.stringify(seen)).not.toMatch(new RegExp(`${sub}|passwordHash|totp|tokenHash`));
    expect(mail.at(-1)!.to).toEqual([admin.email, "personal@gmail.test"]);
  });

  it("refuses a Google account that is not linked, even with the administrator's own email", async () => {
    const admin = await make(), before = await db.user.count();
    for (const r of [await google("unrelated"), await google("same-email", { email: admin.email })]) { expect(r.status).toBe(401); expect(r.body.message).toMatch(refusal); }
    // The teacher and trainee doors do not open it either.
    for (const door of ["teacher", "trainee"]) expect((await call("POST", `auth/${door}/google`, null, { credential: token({ sub: "same-email", email: admin.email }), passwordConfirmation: password })).status).toBe(409);
    expect(await db.user.count()).toBe(before);
    expect((await db.user.findUniqueOrThrow({ where: { id: admin.id } })).googleSub).toBeNull();
  });

  it("never raises another role, by signing in or by linking", async () => {
    const solo = await make(Role.TEACHER, { isIndependentTeacher: true, googleSub: `t-${tag}` }), trainee = await make(Role.TEACHER_TRAINEE, { googleSub: `tr-${tag}` }), head = await make(Role.SCHOOL_ADMIN);
    for (const sub of [`t-${tag}`, `tr-${tag}`]) expect((await google(sub)).body.message).toMatch(refusal);
    // Their own Google sign-in still works and keeps its role.
    expect((await ok(call("POST", "auth/teacher/google", null, { credential: token({ sub: `t-${tag}`, email: solo.email }) }))).user).toMatchObject({ id: solo.id, role: "TEACHER" });
    expect((await ok(call("POST", "auth/trainee/google", null, { credential: token({ sub: `tr-${tag}`, email: trainee.email }) }))).user).toMatchObject({ id: trainee.id, role: "TEACHER_TRAINEE" });
    const { accessToken } = await ok(signIn(head.email));
    for (const [m, p] of [["GET", ""], ["POST", "/confirm"], ["POST", "/google/nonce"], ["POST", "/google/link"]]) expect((await call(m, S + p, accessToken, m === "POST" ? {} : undefined)).status).toBe(403);
    expect((await call("GET", S)).status).toBe(401);
    expect((await call("POST", "users", accessToken, { name: "Sneaky", role: "PLATFORM_ADMIN", email: "s@example.test", password })).status).toBe(403);
    expect((await call("POST", "users", null, { name: "Sneaky", role: "PLATFORM_ADMIN", email: "s@example.test", password })).status).toBe(401);
  });

  it("does not link one Google account to two people, or replace a link silently", async () => {
    const a = await make(), b = await make(), sub = `dup-${tag}`, one = (await ok(signIn(a.email))).accessToken, two = (await ok(signIn(b.email))).accessToken;
    await ok(confirm(two));
    const early = await ok(call("POST", `${S}/google/preview`, two, { credential: token({ sub, email: "d@gmail.test", nonce: await nonce(two, "LINK") }) }));
    expect((await link(one, sub)).done.status).toBe(200);
    expect((await call("POST", `${S}/google/link`, two, { token: early.token })).status).toBe(409);
    await expect(link(two, sub)).rejects.toThrow("already signs in to another");
    await expect(link(one, "another")).rejects.toThrow("Disconnect the Google account");
    // A pending link belongs to the session that started it.
    const mine = await ok(call("POST", `${S}/google/preview`, two, { credential: token({ sub: "free", email: "f@gmail.test", nonce: await nonce(two, "LINK") }) }));
    const other = (await ok(signIn(b.email))).accessToken;
    await ok(confirm(other));
    expect((await call("POST", `${S}/google/link`, other, { token: mine.token })).status).toBe(401);
  });

  it("moves a Google account from the owner's own teacher account only when they agree to close it", async () => {
    const sub = `own-${tag}`, email = `own-${tag}@gmail.test`, admin = await make(), teacher = await make(Role.TEACHER, { isIndependentTeacher: true, googleSub: sub });
    await db.user.update({ where: { id: teacher.id }, data: { email } });
    const teaching = await ok(call("POST", "auth/teacher/google", null, { credential: token({ sub, email }) })), { accessToken } = await ok(signIn(admin.email));
    await ok(confirm(accessToken));
    const choose = async () => ok(call("POST", `${S}/google/preview`, accessToken, { credential: token({ sub, email, nonce: await nonce(accessToken, "LINK") }) }));
    const shown = await choose();
    expect(shown.closes).toEqual({ type: "teacher", name: "Admin" });
    expect((await call("POST", `${S}/google/link`, accessToken, { token: shown.token })).status).toBe(409);
    expect((await db.user.findUniqueOrThrow({ where: { id: teacher.id } })).googleSub).toBe(sub);
    expect(await ok(call("POST", `${S}/google/link`, accessToken, { token: (await choose()).token, close_other: true }))).toEqual({ linked: true, email, closed: true });
    expect(await db.user.findUniqueOrThrow({ where: { id: teacher.id } })).toMatchObject({ role: "TEACHER", isActive: false, googleSub: null, email: null });
    expect((await call("GET", "auth/me", teaching.accessToken)).status).toBe(401);
    expect((await call("POST", "auth/refresh", null, { refreshToken: teaching.refreshToken })).status).toBe(401);
    expect((await ok(google(sub, { email }))).user).toMatchObject({ id: admin.id, role: "PLATFORM_ADMIN" });
    expect((await call("POST", "auth/teacher/google", null, { credential: token({ sub, email }) })).status).toBe(401);
  });

  it("rejects forged, expired, misdirected, unverified and replayed Google tokens", async () => {
    const admin = await make(), sub = `v-${admin.id}`, { accessToken } = await ok(signIn(admin.email)), past = Math.floor(Date.now() / 1000) - 7200;
    expect((await link(accessToken, sub)).done.status).toBe(200);
    const refused = async (claims: object, key?: typeof good.privateKey) => expect((await google(sub, claims, key)).status).toBe(401);
    await refused({}, bad.privateKey);
    await refused({ iat: past - 3600, exp: past });
    await refused({ aud: "someone-else.apps.googleusercontent.com" });
    await refused({ iss: "https://evil.example" });
    await refused({ email_verified: false });
    await refused({ nonce: undefined });
    await refused({ nonce: "made-up" });
    await refused({ nonce: await nonce(accessToken, "CONFIRM") }); // issued for something else
    const credential = token({ sub, email: "x@gmail.test", nonce: await loginNonce() });
    expect((await call("POST", "auth/admin/google", null, { credential })).status).toBe(200);
    expect((await call("POST", "auth/admin/google", null, { credential })).status).toBe(401);
    expect((await call("POST", "auth/admin/google", null, { credential: "not-a-token-at-all-really" })).status).toBe(401);
  });

  it("asks for a two-step code after both the password and Google", async () => {
    const admin = await make(), sub = `m-${admin.id}`, { accessToken } = await ok(signIn(admin.email)), step = () => Math.floor(Date.now() / 30_000);
    await link(accessToken, sub);
    const setup = await ok(call("POST", `${S}/two-step/start`, accessToken));
    expect((await call("POST", `${S}/two-step/enable`, accessToken, { token: setup.token, code: "000000" })).status).toBe(400);
    const { recovery_codes: codes } = await ok(call("POST", `${S}/two-step/enable`, accessToken, { token: setup.token, code: totpAt(setup.secret, step() - 1) }));
    expect(codes).toHaveLength(10);
    const stored = JSON.stringify(await db.adminSecurity.findUnique({ where: { userId: admin.id } }));
    expect(stored).not.toContain(setup.secret); expect(stored).not.toContain(codes[0]);
    for (const first of [await ok(signIn(admin.email)), await ok(google(sub)), await ok(call("POST", "auth/staff/login", null, { schoolCode: `PLAT${tag}`, email: admin.email, password }))]) { expect(Object.keys(first).sort()).toEqual(["challenge", "two_step"]); }
    const { challenge } = await ok(google(sub)), two = (code: string, c = challenge) => call("POST", "auth/admin/two-step", null, { challenge: c, code });
    expect((await two("123")).status).toBe(401);
    const code = totpAt(setup.secret, step()), done = await ok(two(code));
    expect(done.user.id).toBe(admin.id);
    expect((await two(code)).status).toBe(401);
    // Neither the same app code nor the same recovery code works twice.
    const again = (await ok(signIn(admin.email))).challenge;
    expect((await two(code, again)).status).toBe(401);
    expect((await two(codes[0].toLowerCase(), again)).status).toBe(200);
    expect((await two(codes[0], (await ok(signIn(admin.email))).challenge)).status).toBe(401);
    // Confirming needs the code too.
    expect((await confirm(done.accessToken)).status).toBe(403);
    await ok(confirm(done.accessToken, { code: codes[1] }));
    await ok(call("POST", `${S}/two-step/disable`, done.accessToken));
    expect((await ok(signIn(admin.email))).accessToken).toBeTruthy();
  });

  it("pauses two-step codes after repeated wrong ones", async () => {
    const admin = await make(), { accessToken } = await ok(signIn(admin.email));
    await ok(confirm(accessToken));
    const setup = await ok(call("POST", `${S}/two-step/start`, accessToken)), { recovery_codes: codes } = await ok(call("POST", `${S}/two-step/enable`, accessToken, { token: setup.token, code: totpAt(setup.secret, Math.floor(Date.now() / 30_000)) }));
    let challenge = "";
    for (let i = 0; i < 8; i++) { if (i % 4 === 0) challenge = (await ok(signIn(admin.email))).challenge; await call("POST", "auth/admin/two-step", null, { challenge, code: "AAAA-AAAA-AAAA" }); }
    challenge = (await ok(signIn(admin.email))).challenge;
    expect((await call("POST", "auth/admin/two-step", null, { challenge, code: codes[0] })).status).toBe(401);
  });

  it("disconnects Google, ends its sessions and keeps the password", async () => {
    const admin = await make(), sub = `u-${admin.id}`, { accessToken } = await ok(signIn(admin.email));
    await link(accessToken, sub);
    const viaGoogle = await ok(google(sub));
    // Google can prove who it is, but disconnecting asks for the password, which shows that the password works.
    await ok(call("POST", `${S}/confirm`, viaGoogle.accessToken, { credential: token({ sub, email: "x@gmail.test", nonce: await nonce(viaGoogle.accessToken, "CONFIRM") }) }));
    expect((await call("POST", `${S}/google/disconnect`, viaGoogle.accessToken)).status).toBe(403);
    await ok(call("POST", `${S}/google/disconnect`, accessToken));
    expect((await google(sub)).status).toBe(401);
    expect((await call("GET", "auth/me", viaGoogle.accessToken)).status).toBe(401);
    expect((await signIn(admin.email)).status).toBeLessThan(300);
    expect((await link(accessToken, sub)).done.status).toBe(200);
    await db.user.update({ where: { id: admin.id }, data: { passwordHash: null } });
    expect((await call("POST", `${S}/google/disconnect`, accessToken)).status).toBe(409);
  });

  it("resets a forgotten password once, in time, without revealing accounts", async () => {
    const admin = await make(), old = await ok(signIn(admin.email)), ask = (email: string) => call("POST", "auth/admin/recovery/request", null, { email });
    const teacher = await make(Role.TEACHER), sent = mail.length;
    const replies = [await ask(admin.email), await ask("nobody@example.test"), await ask(teacher.email)];
    expect(new Set(replies.map((r) => JSON.stringify([r.status, r.body]))).size).toBe(1);
    await new Promise((r) => setTimeout(r, 500));
    expect(mail).toHaveLength(sent + 1);
    const link = /https:\/\/site\.test\/recover-account\?account=admin#token=([\w-]+)/.exec(mail.at(-1)!.text)![1];
    expect(JSON.stringify(await db.authChallenge.findMany({ where: { userId: admin.id } }))).not.toContain(link);
    const reset = (token: string, pw = "Brand-new-pass-2027") => call("POST", "auth/admin/recovery/confirm", null, { token, password: pw });
    expect((await reset(link, "short")).status).toBe(400);
    expect((await reset(link)).status).toBe(200);
    expect((await reset(link, "Another-pass-2028")).status).toBe(401);
    expect((await call("GET", "auth/me", old.accessToken)).status).toBe(401);
    expect((await signIn(admin.email)).status).toBe(401);
    expect((await signIn(admin.email, "Brand-new-pass-2027")).status).toBeLessThan(300);
    await ask(admin.email); await new Promise((r) => setTimeout(r, 500));
    const late = /token=([\w-]+)/.exec(mail.at(-1)!.text)![1];
    await db.authChallenge.updateMany({ where: { userId: admin.id, purpose: "PASSWORD_RESET" }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await reset(late, "Another-pass-2028")).status).toBe(401);
    // One visitor may ask three times in fifteen minutes.
    const statuses = []; for (let i = 0; i < 4; i++) statuses.push((await call("POST", "auth/admin/recovery/request", null, { email: "nobody@example.test" }, "10.9.9.9")).status);
    expect(statuses).toEqual([200, 200, 200, 429]);
  });

  it("ends other sessions at once and leaves the current one alone", async () => {
    const admin = await make(), here = await ok(signIn(admin.email)), there = await ok(signIn(admin.email));
    expect((await call("POST", `${S}/password`, here.accessToken, { password: "Second-pass-2027" })).status).toBe(403);
    expect((await ok(call("POST", `${S}/sessions/end`, here.accessToken, {}))).ended).toBe(1);
    expect((await call("GET", "auth/me", there.accessToken)).status).toBe(401);
    // The other device trying again must not sign this one out.
    expect((await call("POST", "auth/refresh", null, { refreshToken: there.refreshToken })).status).toBe(401);
    const next = await ok(call("POST", "auth/refresh", null, { refreshToken: here.refreshToken }));
    expect((await ok(call("GET", S, next.accessToken))).sessions).toHaveLength(1);
    const third = await ok(signIn(admin.email));
    await ok(confirm(next.accessToken));
    expect(await ok(call("POST", `${S}/password`, next.accessToken, { password: "Second-pass-2027" }))).toEqual({ changed: true, sessions_ended: 1 });
    expect((await call("GET", "auth/me", third.accessToken)).status).toBe(401);
    // A refresh token used twice ends its own session.
    const fourth = await ok(signIn(admin.email, "Second-pass-2027"));
    expect((await call("POST", "auth/refresh", null, { refreshToken: here.refreshToken })).status).toBe(401);
    expect((await call("GET", "auth/me", next.accessToken)).status).toBe(401);
    expect((await call("GET", "auth/me", fourth.accessToken)).status).toBe(200);
    expect((await call("POST", "auth/logout", null, { refreshToken: fourth.refreshToken })).status).toBe(204);
    expect((await call("GET", "auth/me", fourth.accessToken)).status).toBe(401);
  });

  it("pauses password guessing without locking the administrator out elsewhere", async () => {
    const admin = await make(), home = "10.50.0.1", stranger = "10.50.0.2";
    await ok(signIn(admin.email, password, home));
    for (let i = 0; i < 8; i++) await signIn(admin.email, "guess-guess-guess", stranger);
    expect((await signIn(admin.email, password, stranger)).status).toBe(401);
    expect((await signIn(admin.email, password, home)).status).toBeLessThan(300);
    await db.auditLog.createMany({ data: Array.from({ length: 40 }, (_, i) => ({ action: "auth.login.failed", resource: `User:${admin.id}`, ipAddress: `10.60.0.${i}` })) });
    expect((await signIn(admin.email, password, "10.50.0.3")).status).toBe(401);
    expect((await signIn(admin.email, password, home)).status).toBeLessThan(300);
    // The general account screen cannot get round the confirmation.
    const other = await ok(signIn((await make()).email));
    for (const change of [{ password: "Taken-over-2027" }, { isActive: false }]) expect((await call("PATCH", `users/${admin.id}`, other.accessToken, change)).status).toBe(403);
  });
});
