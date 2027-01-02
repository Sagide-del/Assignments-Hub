#!/usr/bin/env node
/* Saves prepared teacher-trainee exam questions as drafts. Dry run unless --apply. Prints counts only, never a question.
 *   DATABASE_URL=… FILE_SHA256=… node load-exam-drafts.cjs /private/file.json [--apply]
 * It only adds rows: nothing is changed or deleted, a question whose code is already there is skipped, and trainees see nothing until an administrator publishes. */
const fs = require("fs"), { createHash } = require("crypto"), { PrismaClient } = require("@prisma/client");
const say = (s) => console.log(`[exam-drafts] ${s}`), stop = (s) => { throw Object.assign(new Error(s), { safe: true }); };
const PRIVATE = { isGlobal: false, schoolId: null, grade: "DTE", source: "PLATFORM" };
(async () => {
  const raw = fs.readFileSync(process.argv[2]), apply = process.argv.includes("--apply");
  if (createHash("sha256").update(raw).digest("hex") !== process.env.FILE_SHA256) stop("the file is not the expected one");
  const { subject, rows } = JSON.parse(raw), db = new PrismaClient({ log: [] });
  try {
    await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`trainee-exam-codes:${subject}`}))`;
      const all = await tx.questionBank.count(), admin = await tx.user.findFirst({ where: { role: "PLATFORM_ADMIN", isActive: true }, orderBy: { id: "asc" }, select: { id: true } });
      if (!admin) stop("there is no active administrator");
      const have = new Set((await tx.questionBank.findMany({ where: { ...PRIVATE, subject }, select: { config: true } })).map((r) => r.config.exam.code)), add = rows.filter((r) => !have.has(r.config.exam.code));
      say(`${rows.length} in the file, ${rows.length - add.length} already saved, ${add.length} to add, ${all} rows in the bank`);
      if (!apply) return say("dry run: nothing was changed");
      await tx.questionBank.createMany({ data: add.map((r) => ({ ...r, ...PRIVATE, subject, status: "GENERATED", createdById: admin.id })) });
      if (await tx.questionBank.count() !== all + add.length) stop("the count is not as expected, so nothing was saved");
      await tx.auditLog.create({ data: { action: "trainee_exam.drafts_loaded", userId: admin.id, resource: `TraineeExam:${subject}`, metadata: { added: add.length } } });
      say(`added ${add.length} drafts`);
    }, { timeout: 60000 });
  } finally { await db.$disconnect(); }
})().catch((e) => { console.error(`[exam-drafts] stopped: ${e.safe ? e.message : e.code ?? e.name}`); process.exit(1); });
