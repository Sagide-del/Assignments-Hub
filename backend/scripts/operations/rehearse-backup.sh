#!/usr/bin/env bash
# Restores an encrypted backup into a private PostgreSQL in this container, applies this commit's migrations to a copy, and checks that
# every original record is unchanged and that the application starts. Refuses to run if it holds a database address. Prints counts only.
# Needs: node:22-bookworm, /backup, RELEASE_SHA, BACKUP_DIR and S3_* for the private bucket that holds the recovery key.
set -uo pipefail
say() { echo "[rehearsal] $*"; }; die() { say "FAIL $*"; say "RESULT: FAILED"; exit 1; }
env | grep -qiE 'postgres(ql)?://|^(DATABASE_URL|DIRECT_URL|PGHOST|PGPASSWORD)=' && die "this job must hold no database address"
echo "127.0.0.9 postgres.railway.internal" >>/etc/hosts
(apt-get update -qq && apt-get install -y -qq --no-install-recommends postgresql-common ca-certificates age && /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y && apt-get install -y -qq --no-install-recommends postgresql-18) >/dev/null 2>&1 || die tools
W=$(mktemp -d); chmod 755 "$W"; B=${BACKUP_DIR:?}; export PATH=/usr/lib/postgresql/18/bin:$PATH
(cd "$B" && sha256sum -c --quiet production.dump.age.sha256) >/dev/null 2>&1 || die "encrypted checksum"
(umask 077; curl -sS --fail --aws-sigv4 "aws:amz:${S3_REGION}:s3" --user "$S3_KEY:$S3_SECRET" -o "$W/k" "https://${S3_BUCKET}.${S3_ENDPOINT#https://}/recovery/backup-key.txt" && age -d -i "$W/k" -o "$W/d" "$B/production.dump.age") 2>/dev/null || die decryption
rm -f "$W/k"; unset S3_KEY S3_SECRET
[ "$(sha256sum <"$W/d" | cut -d' ' -f1)" = "$(cat "$B/plain.sha256")" ] || die "decrypted checksum"
say "ok   backup decrypts and matches the original export"
install -d -o postgres "$W/p"; runuser -u postgres -- initdb -D "$W/p" -A trust -E UTF8 --locale=C.UTF-8 >/dev/null && runuser -u postgres -- pg_ctl -D "$W/p" -o "-p 5544 -c listen_addresses=127.0.0.1 -k /tmp" -l "$W/p/l" -w start >/dev/null || die "private PostgreSQL"
U=postgresql://postgres@127.0.0.1:5544
for d in before after; do psql -X $U/postgres -qc "CREATE DATABASE $d" && pg_restore --no-owner --no-acl --exit-on-error -d $U/$d "$W/d" 2>/dev/null || die "restore"; done; rm -f "$W/d"
counts() { psql -X $U/$1 -Atc "SELECT (SELECT count(*) FROM information_schema.tables WHERE table_schema='public')||' tables, '||(SELECT count(*) FROM users)||' users, '||(SELECT count(*) FROM schools)||' schools, '||(SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL)||' migrations'"; }
say "restored: $(counts before)"
(git clone -q https://github.com/Sagide-del/Assignments-Hub /app && cd /app && git checkout -q "${RELEASE_SHA:?}" && cd backend && npm ci && npx prisma generate && npm run build) >/tmp/b.log 2>&1 || die "build of the release"
cd /app/backend; export DATABASE_URL=$U/after DIRECT_URL=$U/after
npx prisma migrate deploy >/tmp/m.log 2>&1 || die "migration: $(grep -m1 -i error /tmp/m.log | cut -c1-160)"
say "migrated: $(counts after)"
cat >"$W/cmp.cjs" <<'J'
const { execFileSync } = require("child_process"), u = process.argv[2], i = (n) => `"${n}"`;
const q = (db, t) => JSON.parse(execFileSync("psql", ["-X", "-At", "-v", "ON_ERROR_STOP=1", "-d", `${u}/${db}`], { input: t, encoding: "utf8", maxBuffer: 1 << 28 }));
const cols = q("before", "SELECT json_object_agg(t,c) FROM (SELECT table_name t,json_agg(column_name ORDER BY ordinal_position) c FROM information_schema.columns JOIN information_schema.tables USING(table_schema,table_name) WHERE table_schema='public' AND table_type='BASE TABLE' AND table_name<>'_prisma_migrations' GROUP BY 1) z");
const sums = (db) => q(db, "SELECT json_object_agg(t,v) FROM (" + Object.entries(cols).map(([t, c]) => `SELECT '${t}' t,(SELECT json_build_array(count(*),md5(coalesce(string_agg(h,'' ORDER BY h),''))) FROM (SELECT md5(ROW(${c.map(i)})::text) h FROM ${i(t)}) r) v`).join(" UNION ALL ") + ") z");
const a = sums("before"), b = sums("after"), differ = Object.keys(a).filter((t) => "" + a[t] !== "" + b[t]), added = [], bad = [];
// A migration may add rows. Every original row must still be there, unchanged and as many times as before.
const hashes = (db, t) => q(db, `SELECT coalesce(json_agg(md5(ROW(${cols[t].map(i)})::text)),'[]') FROM ${i(t)}`);
for (const t of differ) { const left = new Map(); for (const h of hashes("after", t)) left.set(h, (left.get(h) ?? 0) + 1);
  const lost = hashes("before", t).filter((h) => { const n = left.get(h) ?? 0; left.set(h, n - 1); return n < 1; }).length;
  if (lost) bad.push(t); else added.push(`${t} +${b[t][0] - a[t][0]}`); }
console.log(`[rehearsal] ${Object.values(a).reduce((s, [c]) => s + c, 0)} original records in ${Object.keys(a).length} tables, changed: ${bad.join(", ") || "none"}; added: ${added.join(", ") || "none"}`);
process.exit(bad.length ? 1 : 0);
J
node "$W/cmp.cjs" "$U" || die "original records changed"
# The application on the migrated copy, with no provider keys. The administrator's password is replaced in this copy only.
cat >"$W/set.cjs" <<'J'
const { PrismaClient } = require("/app/backend/node_modules/@prisma/client"), db = new PrismaClient();
(async () => { const u = await db.user.findFirst({ where: { role: "PLATFORM_ADMIN", isActive: true }, include: { school: true } });
  await db.user.update({ where: { id: u.id }, data: { passwordHash: await require("/app/backend/node_modules/bcrypt").hash(process.argv[2], 10) } });
  require("fs").writeFileSync(process.argv[3], JSON.stringify({ id: u.id, schoolCode: u.school.code, email: u.email })); await db.$disconnect(); })().catch(() => process.exit(1));
J
T=$(head -c 24 /dev/urandom | base64); node "$W/set.cjs" "$T" "$W/a.json" || die "an administrator exists"
env -i PATH="$PATH" HOME="$W" DATABASE_URL="$DATABASE_URL" DIRECT_URL="$DIRECT_URL" JWT_SECRET="$(head -c 32 /dev/urandom | base64)" GOOGLE_CLIENT_ID=rehearsal PORT=4100 CORS_ORIGIN=http://localhost node dist/src/main.js >"$W/api.log" 2>&1 &
cat >"$W/api.cjs" <<'J'
const a = JSON.parse(require("fs").readFileSync(process.argv[3])), base = "http://127.0.0.1:4100/api/v1/", say = (ok, t) => { console.log(`[rehearsal] ${ok ? "ok  " : "FAIL"} ${t}`); if (!ok) process.exitCode = 1; };
const call = async (m, p, body, t) => { const r = await fetch(base + p, { method: m, body: body && JSON.stringify(body), headers: { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}) } }); return { s: r.status, b: await r.json().catch(() => null) }; };
(async () => {
  for (let i = 0; i < 90; i++) { try { await call("GET", "academic/levels"); break; } catch { await new Promise((r) => setTimeout(r, 1000)); } }
  const signIn = () => call("POST", "auth/staff/login", { schoolCode: a.schoolCode, email: a.email, password: process.argv[2] });
  let one = await signIn();
  if (one.b?.two_step) { // On for the real account. Switched off in this private copy only, to reach the other pages.
    say(!one.b.accessToken, "the password is accepted and two-step sign-in then asks for a code, with no session before it");
    require("child_process").execFileSync("psql", ["-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", process.env.DATABASE_URL, "-c", `UPDATE admin_security SET totp_secret=NULL, totp_enabled_at=NULL WHERE user_id=${Number(a.id)}`]);
    one = await signIn();
  }
  if (!one.b?.accessToken) console.log(`[rehearsal] sign-in answered ${one.s}: ${String(one.b?.message ?? "no message").slice(0, 80)}`);
  say(one.b?.user?.id === a.id && one.b.user.role === "PLATFORM_ADMIN", "existing administrator signs in with a password, same account and role");
  const page = await call("GET", "platform/account-security", null, one.b?.accessToken);
  say(page.s === 200 && typeof page.b.google.linked === "boolean" && typeof page.b.two_step.on === "boolean", "Account and Security opens with its saved settings");
  const lab = await call("GET", "platform/language-lab/coverage", null, one.b?.accessToken), rows = Array.isArray(lab.b) ? lab.b : [];
  say(lab.s === 200 && rows.length > 0, `Language Lab opens; ${rows.filter((r) => r.outcomes > 0).length} of ${rows.length} grade and subject pairs have usable outcomes`);
  console.log(`[rehearsal] no usable outcome: ${rows.filter((r) => !r.outcomes).map((r) => `${r.grade} ${r.subject}`).join(", ") || "none"}`);
  say((await call("GET", "platform/account-security")).s === 401, "signed-out access is refused");
  say((await call("POST", "auth/admin/google", { credential: "x".repeat(40) })).s === 401, "an invalid Google token is refused");
  say((await call("POST", "auth/refresh", { refreshToken: one.b?.refreshToken })).b?.user?.id === a.id, "the session renews");
})();
J
node "$W/api.cjs" "$T" "$W/a.json" || die "application checks"
say "sha256 $(cut -d' ' -f1 "$B/production.dump.age.sha256")"; say "RESULT: PASSED"
