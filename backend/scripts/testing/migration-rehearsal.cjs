// Rehearses backup, restore, migration, import and rollback on a disposable local PostgreSQL server.
//   ADMIN_DATABASE_URL=postgresql://postgres@127.0.0.1:5432/postgres node scripts/testing/migration-rehearsal.cjs
//     [--backup FILE]    an authorised pg_dump -Fc backup; without it, synthetic records are created
//     [--archive FILE]   the original Curriculum.zip; without it, a synthetic package is built
//     [--report FILE]    write the result as JSON (counts and hashes only, no personal data)
// Run from backend/ after `npm run build`. Only databases named rehearsal_* on this computer are touched.
const { execFileSync, spawnSync } = require("child_process");
const crypto = require("crypto"), fs = require("fs"), os = require("os"), path = require("path");
const { createRequire } = require("module");
const root = path.resolve(__dirname, "../.."), load = createRequire(path.join(root, "package.json"));
const FIRST_NEW = "20261224010000_curriculum_source_staging"; // first migration of this release
const arg = (name) => { const i = process.argv.indexOf(name); return i < 0 ? undefined : path.resolve(process.argv[i + 1]); };
const admin = new URL(process.env.ADMIN_DATABASE_URL || "");
if (!["127.0.0.1", "localhost"].includes(admin.hostname) || admin.search) throw Error("ADMIN_DATABASE_URL must be a plain local server address.");
const url = (db) => Object.assign(new URL(admin), { pathname: `/${db}` }).href;
const work = fs.mkdtempSync(path.join(os.tmpdir(), "rehearsal-"));
const DBS = ["rehearsal_source", "rehearsal_target", "rehearsal_rollback"];
const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["pipe", "pipe", "pipe"], ...opts });
const sql = (db, text) => run("psql", ["-X", "-A", "-t", "-q", "-v", "ON_ERROR_STOP=1", "-d", url(db)], { input: text }).trim();
const prisma = (db, args) => run("npx", ["prisma", ...args], { env: { ...process.env, DATABASE_URL: url(db), DIRECT_URL: url(db) } });
const checks = [];
const check = (name, ok, detail) => { checks.push({ name, ok: !!ok, detail }); console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`); };

const columns = (db) => JSON.parse(sql(db, `SELECT json_object_agg(table_name, cols) FROM (SELECT c.table_name, json_agg(c.column_name ORDER BY c.ordinal_position) cols
  FROM information_schema.columns c JOIN information_schema.tables t USING (table_schema, table_name)
  WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE' AND c.table_name <> '_prisma_migrations' GROUP BY 1) x`));
// One row count and one content hash per table, over the columns the original database had.
const q = (name) => `"${name.replace(/"/g, '""')}"`;
const digest = (db, cols) => JSON.parse(sql(db, "SELECT json_object_agg(t, v) FROM (" + Object.entries(cols).map(([t, c]) =>
  `SELECT '${t}' t, (SELECT json_build_array(count(*), md5(coalesce(string_agg(h, '' ORDER BY h), ''))) FROM (SELECT md5(ROW(${c.map(q).join(",")})::text) h FROM ${q(t)}) r) v`).join(" UNION ALL ") + ") x"));
const same = (a, b) => Object.keys(a).filter((t) => JSON.stringify(a[t]) !== JSON.stringify(b[t]));

function synthetic(db) {
  const dir = path.join(work, "prisma"); fs.mkdirSync(path.join(dir, "migrations"), { recursive: true });
  fs.copyFileSync(path.join(root, "prisma/schema.prisma"), path.join(dir, "schema.prisma"));
  for (const m of fs.readdirSync(path.join(root, "prisma/migrations"))) if (m < FIRST_NEW || !/^\d/.test(m))
    fs.cpSync(path.join(root, "prisma/migrations", m), path.join(dir, "migrations", m), { recursive: true });
  prisma(db, ["migrate", "deploy", "--schema", path.join(dir, "schema.prisma")]);
  run(process.execPath, [path.join(__dirname, "learner-compatibility.cjs"), "seed"], { env: { ...process.env, DATABASE_URL: url(db), DIRECT_URL: url(db) } });
  // Payment and subscription rows, filled from each table's own required columns.
  const tables = sql(db, `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    AND table_name ~* 'subscri|payment|purchase|callback' ORDER BY 1`).split("\n");
  const skipped = [];
  for (const t of tables) {
    const need = JSON.parse(sql(db, `SELECT coalesce(json_agg(json_build_object('n', c.column_name, 'u', c.udt_name, 'e', (SELECT enumlabel FROM pg_enum e JOIN pg_type y ON y.oid = e.enumtypid WHERE y.typname = c.udt_name ORDER BY enumsortorder LIMIT 1),
      'f', (SELECT json_build_array(k.confrelid::regclass::text, a2.attname) FROM pg_constraint k JOIN pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = k.conkey[1] JOIN pg_attribute a2 ON a2.attrelid = k.confrelid AND a2.attnum = k.confkey[1]
        WHERE k.contype = 'f' AND k.conrelid = format('%I', c.table_name)::regclass AND a.attname = c.column_name LIMIT 1))), '[]')
      FROM information_schema.columns c WHERE c.table_schema = 'public' AND c.table_name = '${t}' AND c.is_nullable = 'NO' AND c.column_default IS NULL`));
    const value = ({ u, e, f }) => f ? `(SELECT ${q(f[1])} FROM ${f[0]} ORDER BY 1 LIMIT 1)` : e ? `'${e}'` : /^(int|float|numeric)/.test(u) ? "300" : u === "bool" ? "false" : /^timestamp|^date/.test(u) ? "'2026-01-05'" : /^json/.test(u) ? "'{}'" : u === "uuid" ? "gen_random_uuid()" : u.startsWith("_") ? "'{}'" : "gen_random_uuid()::text";
    try { sql(db, `INSERT INTO ${q(t)} (${need.map((c) => q(c.n)).join(",")}) VALUES (${need.map(value).join(",")})`); } catch { skipped.push(t); }
  }
  return { tables, skipped };
}

(async () => {
  const backup = arg("--backup"), archive = arg("--archive"), started = Date.now();
  for (const db of DBS) sql(admin.pathname.slice(1) || "postgres", `DROP DATABASE IF EXISTS ${db} WITH (FORCE)`);
  for (const db of DBS) sql(admin.pathname.slice(1) || "postgres", `CREATE DATABASE ${db}`);
  let dump = backup;
  if (backup) run("pg_restore", ["--no-owner", "--no-acl", "--exit-on-error", "-d", url(DBS[0]), backup]);
  else {
    const { tables, skipped } = synthetic(DBS[0]);
    console.log(`synthetic records; ${tables.length - skipped.length} of ${tables.length} payment and subscription tables filled${skipped.length ? `, not filled: ${skipped.join(", ")}` : ""}`);
    dump = path.join(work, "backup.dump");
    run("pg_dump", ["-Fc", "-f", dump, url(DBS[0])]);
  }
  const sha = crypto.createHash("sha256").update(fs.readFileSync(dump)).digest("hex");
  const cols = columns(DBS[0]), before = digest(DBS[0], cols), total = (d) => Object.values(d).reduce((n, [c]) => n + c, 0);
  run("pg_restore", ["--no-owner", "--no-acl", "--exit-on-error", "-d", url(DBS[1]), dump]);
  let diff = same(before, digest(DBS[1], cols));
  check("backup restores with identical records", !diff.length, diff.length ? diff.join(", ") : `${Object.keys(before).length} tables, ${total(before)} rows`);
  const drift = (db) => { const r = spawnSync("npx", ["prisma", "migrate", "diff", "--from-url", url(db), "--to-schema-datamodel", "prisma/schema.prisma", "--script"], { cwd: root, encoding: "utf8" }); if (r.status) throw Error(r.stderr); return r.stdout; };

  prisma(DBS[1], ["migrate", "deploy"]);
  check("release migrations apply", /up to date/.test(prisma(DBS[1], ["migrate", "status"])));
  diff = same(before, digest(DBS[1], cols));
  check("migrations leave every existing record unchanged", !diff.length, diff.join(", "));
  const added = Object.keys(columns(DBS[1])).filter((t) => !cols[t]), left = drift(DBS[1]);
  const touched = added.filter((t) => new RegExp(`"${t}"`).test(left));
  check("new tables match the Prisma schema", added.length > 0 && !touched.length, touched.join(", ") || `${added.length} new tables`);
  const group = (re) => { const t = Object.keys(before).filter((x) => re.test(x)); return `${t.length} tables, ${t.reduce((n, x) => n + before[x][0], 0)} rows`; };
  const kept = { users: before.users[0], schools: before.schools[0], subscriptions: group(/subscri/i), payments: group(/payment|purchase|callback/i), learning: group(/submission|attempt|enrol|progress|session|coach|project/i) };
  console.log("     kept: " + JSON.stringify(kept));

  const python = process.env.PYTHON || "python3", zip = archive || path.join(work, "synthetic.zip"), file = path.join(work, "import.sql");
  if (!archive) run(python, ["-c", `import sys; sys.path.insert(0, "scripts"); from curriculum_fixture import build_archive; build_archive(${JSON.stringify(zip)})`]);
  run(python, ["scripts/curriculum-import.py", zip, "--write-sql", file, ...(archive ? ["--require-validated"] : [])]);
  const imported = () => sql(DBS[1], ["level", "subject", "course", "listing", "document", "edition", "page", "candidate", "practice_link", "issue"].map((t) => `SELECT '${t} ' || count(*) FROM curriculum_import_${t}`).join(" UNION ALL "));
  sql(DBS[1], fs.readFileSync(file, "utf8")); const first = imported();
  sql(DBS[1], `INSERT INTO curriculum_review(id, fingerprint, entity_type, course_id, status, reason, updated_at) SELECT 'rehearsal', fingerprint, 'COURSE', min(id), 'REJECTED', 'rehearsal', now() FROM curriculum_import_course GROUP BY fingerprint`);
  const review = () => sql(DBS[1], "SELECT md5(string_agg(r::text, '|' ORDER BY r::text)) FROM curriculum_review r"), decided = review();
  sql(DBS[1], fs.readFileSync(file, "utf8"));
  check("repeat import adds no rows", imported() === first, first.replace(/\n/g, ", "));
  check("repeat import is recorded", sql(DBS[1], "SELECT count(*) FROM curriculum_import_run") === "2");
  check("review decision survives a repeat import", review() === decided);
  check("no outcome is approved by an import", sql(DBS[1], "SELECT count(*) FROM curriculum_review WHERE status = 'APPROVED'") === "0");

  const { MathematicsService } = require(path.join(root, "dist/src/student/mathematics.service.js"));
  const db = new (load("@prisma/client").PrismaClient)({ datasources: { db: { url: url(DBS[1]) } } });
  const mid = digest(DBS[1], columns(DBS[1])), m = await new MathematicsService(db).reconciliation({ page: 1 }, { id: 0, role: "PLATFORM_ADMIN", schoolId: 0 });
  await db.$disconnect();
  check("mathematics report reads without writing", !same(mid, digest(DBS[1], columns(DBS[1]))).length, `${m.total} senior learners, ${JSON.stringify(m.summary)}`);
  diff = same(before, digest(DBS[1], cols));
  check("existing records unchanged after import and report", !diff.length, diff.join(", "));

  run("pg_restore", ["--no-owner", "--no-acl", "--exit-on-error", "-d", url(DBS[2]), dump]);
  diff = same(before, digest(DBS[2], cols));
  check("rollback by restore returns the original database", !diff.length && !Object.keys(columns(DBS[2])).some((t) => !cols[t]), diff.join(", "));
  const failed = checks.filter((c) => !c.ok).length, result = { source: backup ? "supplied backup" : "SYNTHETIC records, not production", package: archive ? "supplied package" : "SYNTHETIC package", server: sql(DBS[1], "SHOW server_version"), backup_sha256: sha, seconds: Math.round((Date.now() - started) / 1000), kept, checks };
  if (arg("--report")) fs.writeFileSync(arg("--report"), JSON.stringify(result, null, 2));
  fs.rmSync(work, { recursive: true, force: true });
  console.log(`${checks.length - failed} of ${checks.length} checks passed on ${result.source}, PostgreSQL ${result.server}, ${result.seconds}s`);
  process.exitCode = failed ? 1 : 0;
})().catch((e) => { console.error(String(e.stderr || e.message).slice(0, 2000)); fs.rmSync(work, { recursive: true, force: true }); process.exit(1); });
