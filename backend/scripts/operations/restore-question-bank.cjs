#!/usr/bin/env node
/* Copies platform-owned bank questions from a restored private copy into another database. Dry run unless --apply.
 *   SOURCE_DATABASE_URL  the restored old copy; only read      TARGET_DATABASE_URL  the database that receives them
 *   node restore-question-bank.cjs                             counts only, changes nothing
 *   node restore-question-bank.cjs --apply --expect=N --manifest=/private/file.json
 * Inserts only. School-owned rows and assignment questions are counted and never copied. Prints no question text.
 * Restored rows wait for review (REJECTED stays REJECTED), so nothing reaches a teacher or learner by itself. */
const fs = require("fs"), { createHash, randomUUID } = require("crypto"), { PrismaClient } = require("@prisma/client");
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split("=").slice(1).join("="), apply = process.argv.includes("--apply");
const say = (s) => console.log(`[questions] ${s}`), stop = (s) => { throw Object.assign(new Error(s), { safe: true }); };
const flat = (v) => String(v ?? "").trim().replace(/\s+/g, " ").toLowerCase(), md5 = (s) => createHash("md5").update(s).digest("hex");
const canon = (v) => Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v;
const wording = (q) => md5([flat(q.grade).replace(/^grade\s*/, ""), flat(q.subject), flat(q.question_text)].join("|"));
const answer = (q) => md5(JSON.stringify([q.question_type, flat(q.correct_answer), canon(q.options ?? null), canon(q.config ?? null)]));
const columns = async (db) => (await db.$queryRawUnsafe("SELECT column_name::text AS c FROM information_schema.columns WHERE table_schema='public' AND table_name='question_bank'")).map((r) => r.c);
const identity = async (db) => (await db.$queryRawUnsafe("SELECT current_database()::text || '|' || (SELECT system_identifier FROM pg_control_system())::text AS i"))[0].i;
const seal = async (db, before) => (await db.$queryRawUnsafe(`SELECT (SELECT count(*)||':'||coalesce(md5(string_agg(md5(t::text),'' ORDER BY id)),'') FROM question_bank t WHERE id<=$1::int) || '/' ||
  (SELECT count(*)||':'||coalesce(md5(string_agg(md5(t::text),'' ORDER BY id)),'') FROM questions t) || '/' || (SELECT count(*)||':'||coalesce(md5(string_agg(md5(t::text),'' ORDER BY id)),'') FROM assignments t) AS s`, before))[0].s;
// Links to rows of the old database. They would point at the wrong record here, so they are dropped and counted.
const DROP = ["id", "school_id", "created_by_id", "source_document_id", "curriculum_unit_id", "curriculum_source_ids", "batch_id", "generation_batch_id", "reviewed_by_id", "reviewed_at", "published_assignment_id", "published_at", "status", "source", "is_global", "updatedAt"];

(async () => {
  const { SOURCE_DATABASE_URL: from, TARGET_DATABASE_URL: to } = process.env;
  if (!from || !to) stop("SOURCE_DATABASE_URL and TARGET_DATABASE_URL are needed");
  const source = new PrismaClient({ datasourceUrl: from, log: [] }), target = new PrismaClient({ datasourceUrl: to, log: [] });
  try {
    if (await identity(source) === await identity(target)) stop("the source and the target are the same database");
    const { rows, sourceColumns } = await source.$transaction(async (tx) => {
      await tx.$executeRawUnsafe("SET TRANSACTION READ ONLY");
      return { sourceColumns: await columns(tx), rows: (await tx.$queryRawUnsafe("SELECT to_jsonb(q) AS q FROM question_bank q ORDER BY id")).map((r) => r.q) };
    }, { timeout: 60000 });
    const shared = (await columns(target)).filter((c) => sourceColumns.includes(c) && !DROP.includes(c));
    const run = `restore-${randomUUID()}`;
    await target.$transaction(async (tx) => {
      if (!apply) await tx.$executeRawUnsafe("SET TRANSACTION READ ONLY");
      else await tx.$executeRawUnsafe("LOCK TABLE question_bank, questions, assignments IN SHARE ROW EXCLUSIVE MODE");
      const have = new Map(), n = { school: 0, incomplete: 0, present: 0, conflict: 0, repeated: 0 }, take = [], lost = { curriculum: 0, publication: 0, upload: 0 };
      for (const { q } of await tx.$queryRawUnsafe("SELECT to_jsonb(q) AS q FROM question_bank q")) have.set(wording(q), [...(have.get(wording(q)) ?? []), answer(q)]);
      const mine = new Map();
      for (const q of rows) {
        const w = wording(q), a = answer(q);
        if (q.source !== "PLATFORM" || q.is_global !== true || q.school_id != null) n.school++;
        else if (!flat(q.question_text) || !flat(q.correct_answer)) n.incomplete++;
        else if (have.has(w)) have.get(w).includes(a) ? n.present++ : n.conflict++;
        else if (mine.has(w)) mine.get(w) === a ? n.repeated++ : n.conflict++;
        else {
          mine.set(w, a); take.push(q);
          if (q.curriculum_unit_id != null || q.curriculum_source_ids != null) lost.curriculum++;
          if (q.published_assignment_id != null) lost.publication++;
          if (String(q.diagram_url ?? "").includes("/uploads/")) lost.upload++;
        }
      }
      say(`in the old copy: ${rows.length}`);
      say(`left out: ${n.school} school-owned, ${n.incomplete} without wording or answer, ${n.present} already here, ${n.repeated} repeated in the old copy, ${n.conflict} same wording but different answer`);
      say(`to add: ${take.length}; of these ${lost.curriculum} lose an old curriculum link, ${lost.publication} were published before, ${lost.upload} use an uploaded picture that must be checked`);
      if (!apply) return say("DRY RUN: nothing was changed");
      if (String(take.length) !== arg("expect")) stop(`--expect must equal the approved number, ${take.length}`);
      const file = arg("manifest"); if (!file) stop("--manifest is needed: a new private file for the rollback list");
      const owners = await tx.$queryRawUnsafe(`SELECT id FROM users WHERE role='PLATFORM_ADMIN' AND is_active`);
      if (owners.length !== 1) stop(`exactly one active platform administrator is needed, found ${owners.length}`);
      const max = Number((await tx.$queryRawUnsafe("SELECT coalesce(max(id),0) AS m FROM question_bank"))[0].m), before = await seal(tx, max);
      const names = shared.map((c) => `"${c}"`).join(","), added = [];
      for (const q of take) {
        const [r] = await tx.$queryRawUnsafe(`INSERT INTO question_bank (${names}, source, is_global, school_id, created_by_id, status, generation_batch_id, "updatedAt")
          SELECT ${names}, 'PLATFORM', true, NULL, $2::int, $3::text::"QuestionBankStatus", $4, now() FROM jsonb_populate_record(NULL::question_bank, $1::jsonb) RETURNING id`, JSON.stringify(q), owners[0].id, q.status === "REJECTED" ? "REJECTED" : "GENERATED", run);
        added.push({ old: q.id, new: r.id });
      }
      if (await seal(tx, max) !== before) stop("an existing record changed; everything was undone");
      fs.writeFileSync(file, JSON.stringify({ run, added }), { flag: "wx", mode: 0o600 });
      say(`run ${run}`);
    }, { timeout: 120000, maxWait: 10000 });
    if (apply) say("APPLIED: existing bank questions, assignment questions and assignments are identical");
  } finally { await source.$disconnect(); await target.$disconnect(); }
})().catch((e) => { say(`STOPPED: ${e.safe ? e.message : `database error ${e.code ?? ""} (details not shown)`}`); process.exit(1); });
