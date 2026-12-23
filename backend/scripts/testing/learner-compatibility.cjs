// Compares what each learner profile can reach on two builds of the API.
//   node learner-compatibility.cjs seed                      (DATABASE_URL: disposable local database)
//   node learner-compatibility.cjs capture API_URL OUT.json  (DATABASE_URL + JWT_SECRET of that API)
//   node learner-compatibility.cjs compare BEFORE.json AFTER.json
// Seed one database, clone it, migrate the clone, then capture both. All records are synthetic.
const { createRequire } = require("module");
const fs = require("fs");
const path = require("path");
const load = createRequire(path.join(process.cwd(), "package.json"));
const date = new Date("2026-01-05T08:00:00Z");
const MATHS = ["Mathematics", "Core Mathematics", "Essential Mathematics"];
const SHARED = ["English", "Kiswahili", ...MATHS];
const SENIOR = ["Physics", "Chemistry", "Biology", "Music and Dance", "Fine Arts", "Sports and Recreation", "Geography", "French", "Hair Dressing", "Aviation Technology", "Agriculture", "Community Service Learning"];
const JUNIOR = ["Integrated Science", "Creative Arts and Sports", "Social Studies"];
const stem = ["Physics", "Chemistry", "Biology"], social = ["Geography", "French", "Biology"], arts = ["Music and Dance", "Fine Arts", "Geography"];
// name, grade, pathway, track, electives, options
const PROFILES = [
  ["School · lower primary", 2], ["School · upper primary", 5], ["School · junior", 8],
  ["School · junior Grade 9", 9],
  ["Senior STEM · Pure Sciences", 10, "STEM", "Pure Sciences", stem],
  ["Senior STEM · Technical", 11, "STEM", "Technical & Engineering", ["Physics", "Aviation Technology", "Chemistry"]],
  ["Senior STEM · Applied Sciences", 12, "STEM", "Applied Sciences", ["Agriculture", "Biology", "Chemistry"]],
  ["Senior Arts · Music", 10, "Arts & Sports Science", "Music", arts],
  ["Senior Arts · Visual", 11, "Arts & Sports Science", "Fine Arts", arts],
  ["Senior Arts · Sports", 10, "Arts & Sports Science", "Sports Science", ["Sports and Recreation", "Biology", "Geography"]],
  ["Senior Social · Humanities", 10, "Social Sciences", "Humanities", social],
  ["Senior Social · Languages", 11, "Social Sciences", "Languages & Literature", social],
  ["Senior CTS · Culinary", 10, "CTS", "Culinary Arts", ["Hair Dressing", "Biology", "Geography"]],
  ["Senior CTS · Trades", 11, "CTS", "Trades", ["Hair Dressing", "Physics", "Geography"]],
  ["Senior without electives", 10, "STEM", "Pure Sciences", []],
  ["Independent · junior", 8, null, null, [], { independent: true }],
  ["Independent · senior STEM", 10, "STEM", "Pure Sciences", stem, { independent: true }],
  ["Independent · trial", 8, null, null, [], { independent: true, trial: true }],
];
function client() {
  const url = new URL(process.env.DATABASE_URL);
  if (!["127.0.0.1", "localhost"].includes(url.hostname) || !/^\/(?:compat|rehearsal)_\w+$/.test(url.pathname))
    throw Error("Use a disposable local database whose name starts with compat_ or rehearsal_");
  return new (load("@prisma/client").PrismaClient)();
}
async function seed() {
  const db = client();
  if (await db.user.count()) throw Error("The database already has users; use a fresh one");
  const schools = [];
  for (const [name, code] of [["Compatibility School", "COMPAT"], ["Another School", "OTHER"], ["Independent Students", "INDEPENDENT"]])
    schools.push(await db.school.upsert({ where: { code }, create: { name, code, subscriptionStatus: "ACTIVE" }, update: { subscriptionStatus: "ACTIVE" } }));
  const [home, other, independent] = schools;
  const teachers = [];
  for (const s of schools) teachers.push(await db.user.create({ data: { schoolId: s.id, name: `Teacher ${s.code}`, role: "TEACHER", email: `teacher@${s.code.toLowerCase()}.test`, elective_subjects: [] } }));
  const tracks = {};
  for (const [, , pathway, track] of PROFILES) if (pathway) {
    const pkey = `compat-${pathway}`.toLowerCase().replace(/\W+/g, "-"), tkey = track.toLowerCase().replace(/\W+/g, "-");
    const p = await db.pathway.upsert({ where: { key: pkey }, create: { key: pkey, name: pathway, description: "x", icon: "x" }, update: {} });
    tracks[pathway + track] ??= await db.track.create({ data: { pathwayId: p.id, key: tkey, name: track, description: "x", icon: "x", requiredSubjects: [], careers: [], skills: [], universitiesKenya: [], universitiesIntl: [] } });
  }
  const grades = [...new Set(PROFILES.map((p) => p[1]))];
  const category = await db.skillCategory.create({ data: { name: "Compat skills", status: "PUBLISHED" } });
  const provider = await db.skillProvider.create({ data: { name: "Compat provider", status: "PUBLISHED", verified: true } });
  const stemCategory = await db.stemCategory.create({ data: { key: "compat", name: "Compat labs" } });
  for (const grade of grades) {
    const g = `Grade ${grade}`, subjects = [...SHARED, ...(grade >= 10 ? SENIOR : JUNIOR)];
    for (const [i, subject] of subjects.entries()) {
      const slug = `${grade}-${i}`;
      const routes = grade <= 9 ? [[null, null]] : PROFILES.filter((p) => p[1] === grade && (MATHS.includes(subject) || p[4].includes(subject))).map((p) => [p[2], p[3]]);
      if (!["English", "Kiswahili", "Community Service Learning"].includes(subject))
        for (const [pathway, track] of routes)
          await db.curriculumTaxonomy.upsert({ where: { id: `compat-${slug}-${track}` }, update: {}, create: { id: `compat-${slug}-${track}`, level: "x", grade, pathway, track, subject, topics: [`${subject} topic`] } });
      await db.lab.create({ data: { key: `compat-${slug}`, title: `${g} ${subject} lab`, subject, grade: g, categoryId: stemCategory.id } });
      await db.skillCourse.create({ data: { categoryId: category.id, providerId: provider.id, title: `${g} ${subject} skill`, shortDescription: "x", fullDescription: "x", durationWeeks: 1, level: "BEGINNER", costKES: 0, status: "PUBLISHED", courseStructure: { curriculum: { grades: [grade], subject }, modules: [] } } });
      await db.resourceListing.create({ data: { schoolId: home.id, sellerId: teachers[0].id, title: `${g} ${subject} notes`, type: "NOTES", fulfillment: "DIGITAL_DOWNLOAD", status: "PUBLISHED", subject, grade: g, priceKES: 100, platformFeeBps: 0, publishedAt: date } });
      await db.mnemonicCard.create({ data: { title: `${g} ${subject} card`, subject, topic: "t", grade: g, pdfUrl: "/x.pdf", fileName: "x.pdf", isPublished: true } });
      await db.questionBank.create({ data: { createdById: teachers[0].id, subject, grade: g, topic: `${subject} topic`, questionText: `${subject}?`, questionType: "MULTIPLE_CHOICE", options: ["a", "b"], correctAnswer: "a", status: "APPROVED" } });
      for (const [s, school] of schools.entries())
        await db.assignment.create({ data: { schoolId: school.id, title: `${school.code} ${g} ${subject} assignment`, subject, grade: g, createdById: teachers[s].id, createdAt: date } });
      for (const kind of ["ASSIGNMENT", "LAB_3D", "MOCK", "SKILL"]) {
        const lab = { 10: ["STEM_PURE", "SOCIAL_HUMANITIES", "CTS_CULINARY"], 11: ["STEM_TECHNICAL", "ARTS_VISUAL", "SOCIAL_LANGUAGES", "CTS_TRADES"], 12: ["STEM_APPLIED"], 2: ["LOWER_PLAY"], 5: ["LOWER_EXPLORER"] }[grade] ?? [null];
        for (const lab_category of kind === "LAB_3D" ? lab : [null])
          await db.masterModule.create({ data: { id: `compat-${slug}-${kind}-${lab_category}`, level: "x", grade, subject, topic: `${kind} ${subject}`, status: "APPROVED", lab_category, content_json: { content_type: kind, questions: [] }, distributions: { create: { audience: "PUBLIC_STORE" } } } });
      }
    }
    if (grade >= 7) await db.cslActivity.create({ data: { key: `compat-${grade}`, title: `${g} CSL`, grade: g } });
  }
  for (const [i, [name, grade, pathway, track, electives, o = {}]] of PROFILES.entries()) {
    const school = o.independent ? independent : home, g = `Grade ${grade}`;
    const u = await db.user.create({ data: { schoolId: school.id, name, role: "STUDENT", admissionNumber: `COMPAT${i}`, grade: g, elective_subjects: electives ?? [], isIndependentTrial: !!o.trial, subscriptionExpiresAt: o.independent && !o.trial ? new Date("2099-01-01") : null, studentProfile: { create: { grade: g, pathway } } } });
    if (track) await db.studentPathwaySelection.create({ data: { schoolId: school.id, studentId: u.id, trackId: tracks[pathway + track].id } });
    for (const subject of [...MATHS, "English"]) {
      const a = await db.assignment.findFirst({ where: { schoolId: school.id, grade: g, subject } });
      await db.submission.create({ data: { assignmentId: a.id, studentId: u.id, score: 70, status: "GRADED", resultsReleasedAt: date, completedAt: date, createdAt: date } });
      await db.learningCoachPlan.create({ data: { schoolId: school.id, studentId: u.id, subject, grade: g, topic: "t", recommendedTechnique: "x", focusAreas: [], plan: {}, masteryScore: 40 } });
      await db.kjseaMockAttempt.create({ data: { id: `compat-${i}-${subject}`, schoolId: school.id, studentId: u.id, seed: 1, subject, coverage: { grade: g }, questions: [], status: "SUBMITTED", score: 50, completedAt: date, createdAt: date } });
      const lab = await db.lab.findFirst({ where: { grade: g, subject } });
      await db.labSession.create({ data: { schoolId: school.id, studentId: u.id, labKey: lab.key, score: 1, completedAt: date, createdAt: date } });
      const c = await db.skillCourse.findFirst({ where: { title: `${g} ${subject} skill` } });
      await db.skillEnrollment.create({ data: { courseId: c.id, studentId: u.id } });
    }
    await db.music_Studio_Project.create({ data: { id: `00000000-0000-4000-8000-0000000001${String(i).padStart(2, "0")}`, student_id: u.id, title: `Beat ${i}`, tracks_json: [], created_at: date } });
    await db.music_Project.create({ data: { id: `00000000-0000-4000-8000-0000000002${String(i).padStart(2, "0")}`, student_id: u.id, title: `Song ${i}`, tracks_json: [], created_at: date } });
    await db.sports_Lab_Progress.create({ data: { student_id: u.id, simulation: "skeletal", score: 60, completed_at: date } });
    await db.cSL_Logbook.create({ data: { student_id: u.id, school_id: school.id, activity_name: "Tree planting", description: "x", hours_logged: 2, activity_date: date, submission_key: "compat" } });
  }
  console.log(`Seeded ${PROFILES.length} learner profiles`);
  await db.$disconnect();
}
async function capture(base, out) {
  const db = client(), secret = process.env.JWT_SECRET;
  const { JwtService } = load("@nestjs/jwt"), jwt = new JwtService({ secret });
  const users = await db.user.findMany({ where: { role: "STUDENT" }, orderBy: { id: "asc" }, include: { school: true } });
  const result = {};
  // The first request for payment options creates missing defaults and fails if several arrive together (on main too).
  const first = jwt.sign({ sub: users[0].id, schoolId: users[0].schoolId, role: "STUDENT" });
  await fetch(base + "/resources/payment-options", { headers: { Authorization: `Bearer ${first}` } });
  await Promise.all(Array.from({ length: 3 }, async (_, w) => {
    for (const u of users.filter((_, i) => i % 3 === w)) {
      const token = jwt.sign({ sub: u.id, schoolId: u.schoolId, role: u.role });
      const g = u.grade, i = u.admissionNumber.replace("COMPAT", "");
      const call = async (p, method = "GET", body) => {
        for (;;) {
          const r = await fetch(base + p, { method, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
          if (r.status === 429) { await new Promise((f) => setTimeout(f, 2000)); continue; }
          const type = r.headers.get("content-type") ?? "";
          return { status: r.status, body: type.includes("json") ? await r.json() : { bytes: (await r.arrayBuffer()).byteLength > 0, type } };
        }
      };
      // Values that change on every run or are random are masked; everything else must match.
      const mask = (v) => JSON.parse(JSON.stringify(v).replace(/"\d{4}-\d\d-\d\dT[\d:.]+Z"/g, '"<time>"').replace(/"requestId":"[^"]*"/g, '"requestId":"x"'));
      const row = (result[u.name] = {});
      const add = async (key, ...a) => { const r = await call(...a); row[key] = { status: r.status, body: mask(r.body) }; return r.body; };
      for (const p of ["academic-results/me/plan", "assignments", "assignments/kcse", "auth/me", "career/kjsea-results", "career/decision-profile", "cms/learning", "csl-activities", "csl-submissions", "csl/independent-projects", "csl/my-hours", `csl/${u.id}/logbook-pdf`, "early-years/next", "kjsea/subjects", "kjsea/attempts", "lab-sessions", "labs", "learning-coach/catalog", "learning-coach/plans", "learning-coach/lessons/topics", "learning-coach/report-cards", "learning-coach/recovery", "learning-coach/engagement", "mentorship/mentors", "mentorship/requests", "messages/contacts", "messages/unread-count", "mnemonic-cards", "pathways", "pathways/selections", "practice", "report-book/my-reports", `reports/student/${u.id}`, "resources", "resources/payment-options", "resources/my-purchases", "sba-evidence", `schools/${u.schoolId}`, "skills/learning-path", "skills/categories", "skills/providers", "skills/courses", "skills/enrollments/student", "stem/categories", "stem/subjects", "student/lab-config", "student/lab-modules", "music-production/songs", "music-production/projects", "student/music-studio/projects", "student/sports-lab/activities", "student/sports-lab/progress", "student/content-scope", "student/assignments", "student/mocks", "student/skills", "student/labs", "student/library", "library", "student/subjects", "study-hub/timetable", "submissions", "support-needs/institutions", `talents/profile/${u.id}`, `users/${u.id}`, "independent-students/intasend/payment"])
        await add(p.replaceAll(String(u.id), ":me").replace(`schools/${u.schoolId}`, "schools/:mine"), "/" + p);
      await add("student/music-studio/projects/:mine", `/student/music-studio/projects/00000000-0000-4000-8000-0000000001${i.padStart(2, "0")}`);
      await add("music-production/projects/:mine", `/music-production/projects/00000000-0000-4000-8000-0000000002${i.padStart(2, "0")}`);
      await add("student/music-studio/projects/:another learner", `/student/music-studio/projects/00000000-0000-4000-8000-0000000001${i === "0" ? "01" : "00"}`);
      for (const subject of [...MATHS, "English"]) {
        const lab = await db.lab.findFirst({ where: { grade: g, subject } });
        await add(`labs/:id ${subject}`, `/labs/${lab.id}`);
        await add(`lab-sessions POST ${subject}`, "/lab-sessions", "POST", { labKey: lab.key });
        const a = await db.assignment.findFirst({ where: { schoolId: u.schoolId, grade: g, subject } });
        await add(`assignments/:id ${subject}`, `/assignments/${a.id}`);
        const s = await db.submission.findFirst({ where: { studentId: u.id, assignmentId: a.id } });
        await add(`submissions/:id ${subject}`, `/submissions/${s.id}`);
        await add(`submissions/:id/results ${subject}`, `/submissions/${s.id}/results`);
        await add(`kjsea/attempts/:id ${subject}`, `/kjsea/attempts/${encodeURIComponent(`compat-${i}-${subject}`)}`);
        const c = await db.skillCourse.findFirst({ where: { title: `${g} ${subject} skill` } });
        await add(`skills/courses/:id ${subject}`, `/skills/courses/${c.id}`);
      }
      const wrongLab = await db.lab.findFirst({ where: { grade: g === "Grade 8" ? "Grade 12" : "Grade 8", subject: "English" } });
      await add("labs/:id another grade", `/labs/${wrongLab.id}`);
      const foreign = await db.assignment.findFirst({ where: { school: { code: "OTHER" }, grade: g } });
      await add("assignments/:id another school", `/assignments/${foreign.id}`);
      for (const p of ["platform/curriculum/overview", "teacher/subscription/status"]) await add("denied " + p, "/" + p);
    }
  }));
  fs.writeFileSync(out, JSON.stringify(result, null, 1));
  const codes = {};
  for (const r of Object.values(result)) for (const v of Object.values(r)) codes[v.status] = (codes[v.status] ?? 0) + 1;
  console.log(`${Object.keys(result).length} profiles, responses by status ${JSON.stringify(codes)}`);
  await db.$disconnect();
}
function compare(beforeFile, afterFile) {
  const [a, b] = [beforeFile, afterFile].map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
  const diffs = [];
  const label = (x) => x?.title ?? x?.assignment?.title ?? x?.name ?? x?.subject ?? x?.course?.title ?? x?.labKey ?? JSON.stringify(x)?.slice(0, 90);
  const walk = (x, y, at) => {
    if (JSON.stringify(x) === JSON.stringify(y)) return [];
    if (Array.isArray(x) && Array.isArray(y)) {
      const A = x.map((v) => JSON.stringify(v)), B = y.map((v) => JSON.stringify(v));
      const gone = x.filter((_, i) => !B.includes(A[i])).map(label), added = y.filter((_, i) => !A.includes(B[i])).map(label);
      return [`${at}: removed [${gone.join(", ")}] added [${added.join(", ")}]`];
    }
    if (x && y && typeof x === "object" && typeof y === "object")
      return [...new Set([...Object.keys(x), ...Object.keys(y)])].flatMap((k) => walk(x[k], y[k], `${at}.${k}`));
    return [`${at}: ${JSON.stringify(x)} -> ${JSON.stringify(y)}`];
  };
  let same = 0;
  for (const profile of Object.keys(a)) for (const key of Object.keys(a[profile])) {
    const [x, y] = [a[profile][key], b[profile]?.[key]];
    const d = x.status !== y?.status ? [`status ${x.status} -> ${y?.status}`] : walk(x.body, y.body, "body");
    if (d.length) diffs.push({ profile, endpoint: key, changes: d }); else same++;
  }
  console.log(JSON.stringify({ identical: same, different: diffs.length, diffs }, null, 1));
  process.exitCode = diffs.length ? 1 : 0;
}
const [mode, x, y] = process.argv.slice(2);
Promise.resolve(mode === "seed" ? seed() : mode === "capture" ? capture(x, y) : mode === "compare" ? compare(x, y) : Promise.reject(Error("Use seed, capture or compare")))
  .catch((e) => { console.error(e); process.exit(1); });
