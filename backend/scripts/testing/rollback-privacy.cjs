// Proves that going back to an older build keeps work for chosen learners private, with no manual step.
//   NEW=backend dir (built)  OLD=backend dir of the older version (built, with its own prisma client)  DATABASE_URL (a local compat_ copy, migrated)
const { spawn } = require("child_process"), { randomUUID } = require("crypto"), assert = require("node:assert/strict"), path = require("path");
const { createRequire } = require("module");
if (!/@(127\.0\.0\.1|localhost)[:/].*\/compat_/.test(process.env.DATABASE_URL || "")) throw Error("Use a local compat_ database.");
const JWT_SECRET = "local-test-only-secret-local-test-only", PORT = "4507", base = `http://127.0.0.1:${PORT}/api/v1/`;
const load = createRequire(path.resolve(process.env.NEW, "package.json"));
const db = new (load("@prisma/client").PrismaClient)(), jwt = new (load("@nestjs/jwt").JwtService)({ secret: JWT_SECRET });
const call = async (u, method, url, body) => {
  const r = await fetch(base + url, { method, headers: { Authorization: `Bearer ${jwt.sign({ sub: u.id, schoolId: u.schoolId, role: u.role }, { expiresIn: "1h" })}`, "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
async function running(dir, work) {
  const app = spawn("node", ["dist/src/main.js"], { cwd: path.resolve(dir), env: { ...process.env, DIRECT_URL: process.env.DATABASE_URL, JWT_SECRET, PORT }, stdio: "ignore" });
  try {
    for (let i = 0; ; i++) { if (await fetch(base + "auth/me").then(() => true, () => false)) break; if (i > 80) throw Error(`${dir} did not start`); await new Promise((r) => setTimeout(r, 500)); }
    await work();
  } finally { app.kill(); await new Promise((r) => app.once("exit", r)); }
}
(async () => {
  const tag = randomUUID().slice(0, 6), subject = "Integrated Science";
  const school = await db.school.create({ data: { name: "Rollback School", code: `RB${tag}`, subscriptionStatus: "ACTIVE" } });
  await db.curriculumTaxonomy.upsert({ where: { id: "rollback-g8-science" }, create: { id: "rollback-g8-science", level: "Junior", grade: 8, subject, topics: [] }, update: {} });
  const learner = (name) => db.user.create({ data: { name, role: "STUDENT", schoolId: school.id, grade: "Grade 8", parentPhone: "+254700000000", admissionNumber: name + tag, studentProfile: { create: { grade: "Grade 8", stream: "East" } } } });
  const chosen = await learner("Chosen"), other = await learner("Classmate");
  const teacher = await db.user.create({ data: { name: "Teacher", role: "TEACHER", schoolId: school.id, email: `rb${tag}@example.test` } });
  const stream = await db.stream.create({ data: { school_id: school.id, grade: "Grade 8", name: "East" } });
  await db.teacherAssignment.create({ data: { teacher_id: teacher.id, school_id: school.id, stream_id: stream.id, subject } });
  const body = { title: `Extra support ${tag}`, subject, grade: "Grade 8", targetStream: "East", isPublished: true, questions: [{ questionText: "Describe it.", questionType: "ESSAY", points: 5 }] };
  let own, whole;
  const sees = async (u, id) => (await call(u, "GET", "assignments")).body.some((a) => a.id === id);
  await running(process.env.NEW, async () => {
    own = (await call(teacher, "POST", "assignments", { ...body, purpose: "REMEDIAL", learnerIds: [chosen.id] })).body;
    whole = (await call(teacher, "POST", "assignments", { ...body, title: `Whole class ${tag}` })).body;
    assert.deepEqual([await sees(chosen, own.id), await sees(other, own.id), await sees(other, whole.id)], [true, false, true]);
    const questions = (await call(chosen, "GET", `assignments/${own.id}`)).body.questions;
    assert.equal((await call(chosen, "POST", `assignments/${own.id}/submissions`, { answers: [{ questionId: questions[0].id, answer: "Fixture answer" }] })).status, 201);
    console.log("new version: only the chosen learner sees the work, and submits it");
  });
  const kept = async () => JSON.stringify([await db.submission.findMany({ where: { assignmentId: own.id }, include: { answers: true } }), await db.assignmentRecipient.findMany({ where: { assignment_id: own.id } })]);
  const before = await kept();
  await running(process.env.OLD, async () => {
    const closed = async (when) => {
      assert.equal(await sees(other, whole.id), true, "class work still works");
      assert.equal(await sees(other, own.id), false, when);
      assert.equal((await call(other, "GET", `assignments/${own.id}`)).status, 404, when);
      assert.ok((await call(other, "POST", `assignments/${own.id}/submissions`, { answers: [] })).status >= 400, when);
      const plan = await call(other, "GET", "academic-results/me/plan");
      assert.ok(plan.status === 200 && !JSON.stringify(plan.body).includes(own.title), when);
    };
    await closed("closed at once");
    assert.ok((await call(teacher, "GET", "assignments")).body.some((a) => a.id === own.id && !a.isPublished), "the teacher sees a draft");
    const saved = await call(teacher, "PATCH", `assignments/${own.id}`, { title: own.title, isPublished: true, targetClass: "" });
    assert.equal(saved.status, 200);
    await closed("closed after its teacher publishes it");
    const text = await call(teacher, "POST", `sms/notify-assignment/${own.id}`);
    assert.ok(text.status < 300, "the notice was accepted");
    assert.equal(await db.smsLog.count({ where: { schoolId: school.id } }).catch(() => 0), 0, "no parent was texted");
    assert.equal(await kept(), before, "answers and the learner list are kept");
    console.log("old version: closed to the class, even after publishing it and notifying parents; answers kept");
  });
  await running(process.env.NEW, async () => {
    assert.deepEqual([await sees(chosen, own.id), await sees(other, own.id)], [true, false]);
    assert.equal(await kept(), before);
    console.log("new version again: open to the chosen learner alone");
  });
  console.log("PASS rollback privacy");
  await db.$disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
