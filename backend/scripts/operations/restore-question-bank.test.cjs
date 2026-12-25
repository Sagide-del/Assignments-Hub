/* Synthetic rows only. Creates two new local databases per run and leaves them; it deletes nothing.
 * ADMIN_URL=postgresql://postgres@127.0.0.1:5432 TEMPLATE=<migrated database with no users> node --test scripts/operations/restore-question-bank.test.cjs */
const { test, before } = require("node:test");
const assert = require("node:assert");
const { execFileSync, spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const U = process.env.ADMIN_URL ?? "";
const T = process.env.TEMPLATE;
if (!/@(127\.0\.0\.1|localhost):/.test(U) || !T) throw new Error("a local ADMIN_URL and a TEMPLATE are needed");
const tag = `${Date.now()}`;
const OLD = `${U}/qrestore_old_${tag}`;
const NEW = `${U}/qrestore_new_${tag}`;
const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "q-")), "m.json");
const tool = path.join(__dirname, "restore-question-bank.cjs");

const sql = (db, input) => execFileSync("psql", ["-X", "-At", "-v", "ON_ERROR_STOP=1", "-d", db], { input, encoding: "utf8" }).trim();
const run = (args, target = NEW) => {
  const r = spawnSync("node", [tool, ...args], { encoding: "utf8", env: { ...process.env, SOURCE_DATABASE_URL: OLD, TARGET_DATABASE_URL: target } });
  return { code: r.status, out: r.stdout + r.stderr };
};
const schools = `INSERT INTO schools(id,name,code,"updatedAt") VALUES (9001,'A','A-T',now()),(9002,'B','B-T',now());`;
const user = (id) => `INSERT INTO users(id,school_id,name,role,is_active,"updatedAt") VALUES (${id},9001,'Admin','PLATFORM_ADMIN',true,now());`;
const q = (by, text, ans, o = {}) => `INSERT INTO question_bank(created_by_id,grade,subject,topic,question_text,correct_answer,explanation,question_type,options,status,school_id,source,is_global,curriculum_source_ids,published_assignment_id,diagram_url,"updatedAt")
  VALUES (${by},'${o.grade ?? "Grade 7"}','Mathematics','T','${text}',${ans === null ? "NULL" : `'${ans}'`},'why','MULTIPLE_CHOICE','["1","2","3","4"]','${o.status ?? "APPROVED"}',${o.school ?? "NULL"},'${o.school ? "SCHOOL" : "PLATFORM"}',${!o.school},${o.cur ? "'[1]'" : "NULL"},${o.pub ?? "NULL"},${o.pic ? "'/uploads/x.png'" : "NULL"},now());`;
const work = (by, id) => `INSERT INTO assignments(id,school_id,title,subject,grade,created_by_id,"updatedAt") VALUES (${id},9002,'W','Mathematics','Grade 7',${by},now());
  INSERT INTO questions(assignment_id,question_text,correct_answer,"updatedAt") VALUES (${id},'SECRET-SCHOOL-TEXT','1',now());`;
const seal = (db, where = "true") => sql(db, `SELECT md5(string_agg(t::text,'' ORDER BY id)) FROM question_bank t WHERE ${where}`);
const total = () => sql(NEW, "SELECT count(*) FROM question_bank");
const restored = "generation_batch_id LIKE 'restore-%'";

before(() => {
  sql(`${U}/postgres`, `CREATE DATABASE qrestore_old_${tag} TEMPLATE "${T}";`);
  sql(`${U}/postgres`, `CREATE DATABASE qrestore_new_${tag} TEMPLATE "${T}";`);
  sql(OLD, schools + user(501) + work(501, 700)
    + q(501, "2+3 = ?", "1", { cur: 1, pub: 700 }) + q(501, "2-3 = ?", "2", { pic: 1 }) + q(501, "2-3  = ?", "2")
    + q(501, "rejected one", "1", { status: "REJECTED" }) + q(501, "SECRET-SCHOOL-BANK", "1", { school: 9002 })
    + q(501, "no answer", null) + q(501, "already here", "1") + q(501, "conflict", "1"));
  sql(NEW, schools + user(777) + work(777, 800) + q(777, "Already  HERE", "1", { grade: "7" }) + q(777, "conflict", "3"));
});

test("a dry run changes nothing and shows counts only", () => {
  const r = run([]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /left out: 1 school-owned, 1 without wording or answer, 1 already here, 1 repeated in the old copy, 1 same wording/);
  assert.match(r.out, /to add: 3; of these 1 lose an old curriculum link, 1 were published before, 1 use an uploaded/);
  assert.doesNotMatch(r.out, /SECRET|2\+3|\/uploads\//);
  assert.equal(total(), "2");
});
test("an apply without the approved number or a rollback list is refused", () => {
  for (const args of [["--apply"], ["--apply", "--expect=9"], ["--apply", "--expect=3"]]) assert.equal(run(args).code, 1);
  assert.equal(total(), "2");
});
test("an apply adds platform-owned rows that wait for review, and leaves the rest identical", () => {
  const kept = seal(NEW), source = seal(OLD), r = run(["--apply", "--expect=3", `--manifest=${file}`]);
  assert.equal(r.code, 0, r.out);
  assert.equal(total(), "5");
  assert.equal(sql(NEW, `SELECT string_agg(DISTINCT concat_ws(',',source,is_global,school_id,created_by_id,published_assignment_id,curriculum_source_ids),';') FROM question_bank WHERE ${restored}`), "PLATFORM,t,777");
  assert.equal(sql(NEW, `SELECT string_agg(status::text,',' ORDER BY id) FROM question_bank WHERE ${restored}`), "GENERATED,GENERATED,REJECTED");
  assert.equal(sql(NEW, "SELECT count(*) FROM question_bank WHERE question_text LIKE 'SECRET%'"), "0");
  assert.equal(seal(NEW, "generation_batch_id IS NULL"), kept);
  assert.equal(seal(OLD), source);
  assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  assert.equal(JSON.parse(fs.readFileSync(file)).added.length, 3);
});
test("a second run finds nothing to add", () => assert.match(run([]).out, /to add: 0/));
test("the same database twice is refused", () => assert.match(run([], OLD).out, /same database/));
test("the inventory is read-only and shows no content", () => {
  const r = spawnSync("psql", ["-X", "-v", "ON_ERROR_STOP=1", "-f", path.join(__dirname, "question-inventory.sql"), OLD], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  if (process.env.SHOW) console.log(r.stdout);
  assert.match(r.stdout, /\n\s*on\n/);
  assert.doesNotMatch(r.stdout, /SECRET|2\+3|\/uploads\/x/);
});
