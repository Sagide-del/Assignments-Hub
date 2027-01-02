#!/usr/bin/env node
/* Saves prepared five-stage trainee topics as drafts. Dry run unless --apply. Prints counts only, never the content.
 *   DATABASE_URL=… FILE_SHA256=… node load-topic-drafts.cjs /private/file.json [--apply]
 * It only adds rows: nothing is changed or deleted, a topic that is already saved is skipped, and trainees see nothing until an administrator publishes. */
const fs = require("fs"), { createHash } = require("crypto"), { PrismaClient } = require("@prisma/client");
const say = (s) => console.log(`[topic-drafts] ${s}`), stop = (s) => { throw Object.assign(new Error(s), { safe: true }); };
const PRIVATE = { isGlobal: false, schoolId: null, grade: "DTE-TOPIC", source: "PLATFORM" };
(async () => {
  const raw = fs.readFileSync(process.argv[2]), apply = process.argv.includes("--apply");
  if (createHash("sha256").update(raw).digest("hex") !== process.env.FILE_SHA256) stop("the file is not the expected one");
  const { rows } = JSON.parse(raw), subjects = [...new Set(rows.map((r) => r.subject))].sort(), db = new PrismaClient({ log: [] });
  try {
    await db.$transaction(async (tx) => {
      for (const s of subjects) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`trainee-topic-rows:${s}`}))`;
      const all = await tx.questionBank.count(), admin = await tx.user.findFirst({ where: { role: "PLATFORM_ADMIN", isActive: true }, orderBy: { id: "asc" }, select: { id: true } });
      if (!admin) stop("there is no active administrator");
      const key = (subject, config) => JSON.stringify([subject, config.covers]), have = new Set((await tx.questionBank.findMany({ where: { ...PRIVATE, subject: { in: subjects } }, select: { subject: true, config: true } })).map((r) => key(r.subject, r.config))), add = rows.filter((r) => !have.has(key(r.subject, r.config)));
      say(`${rows.length} in the file, ${rows.length - add.length} already saved, ${add.length} to add, ${all} rows in the bank`);
      if (!apply) return say("dry run: nothing was changed");
      await tx.questionBank.createMany({ data: add.map(({ subject, topic, questionText, config, points }) => ({ subject, topic, questionText, config, points, ...PRIVATE, status: "GENERATED", createdById: admin.id })) });
      if (await tx.questionBank.count() !== all + add.length) stop("the count is not as expected, so nothing was saved");
      await tx.auditLog.create({ data: { action: "trainee_topic.drafts_loaded", userId: admin.id, resource: "TraineeTopic", metadata: { added: add.length } } });
      say(`added ${add.length} drafts`);
    }, { timeout: 60000 });
  } finally { await db.$disconnect(); }
})().catch((e) => { console.error(`[topic-drafts] stopped: ${e.safe ? e.message : e.code ?? e.name}`); process.exit(1); });
