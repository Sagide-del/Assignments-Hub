import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { validate } from "class-validator";
import { plainToInstance } from "class-transformer";
import rows from "../career/data/senior-combinations-2026.json";
import owner from "../career/data/owner-supplied-combinations-20261113.json";
import { buildGuide, CAREERS, INTEREST_ITEMS, TYPES, TYPE_INFO, correlation, fitBand, foundation, mappedSubjects, scoreInterests, careersOpened, displaySubject } from "../career/guide.engine";
import { CareerDecisionBriefService } from "../career/career-decision-brief.service";
import { schoolDetail, schoolPlaces, searchSchools } from "../career/school-directory";
import schools from "../career/data/senior-schools.json";
import details from "../career/data/senior-school-details.json";
import { NEXT_STEPS, SCHOOL_SLOTS } from "../career/guide.content";
import { SaveGuideDto } from "../career/matcher.dto";
import { MatcherService } from "../career/matcher.service";

const catalog = rows.map((r) => ({ ...r, id: r.code }));
const likes = (high: string) => INTEREST_ITEMS.map((i) => (high.includes(i.type) ? 4 : 0));
const pages = (pdf: Buffer) => (pdf.toString("latin1").match(/\/Type \/Page\b(?!s)/g) ?? []).length;
const guideFor = (o: { answers?: number[]; results?: any[]; careers?: string[]; saved?: any; name?: string } = {}) => ({
  student: { name: o.name ?? "Test Learner", grade: "Grade 9" }, types: TYPE_INFO, results: o.results ?? [], ...buildGuide(catalog, o.results ?? [], o.answers ?? [], o.careers ?? []),
  saved: { careers: o.careers ?? [], shortlist: [], schools: [], steps_done: [], learner_aspiration: "", family_hopes: "", family_questions: "", review_date: "", ...o.saved },
});

test("the 2026 list is complete, unique and agrees with the owner's portal copy", () => {
  expect(rows).toHaveLength(511);
  expect(new Set(rows.map((r) => r.code)).size).toBe(511);
  for (const r of rows) expect(new Set(r.subjects).size).toBe(3);
  const byCode = new Map(rows.map((r) => [r.code, r]));
  for (const o of owner) expect([...byCode.get(o.code)!.subjects].sort()).toEqual([...o.subjects].sort());
  const sql = readFileSync(resolve(__dirname, "../../prisma/migrations/20270104010000_grade10_guide_2026/migration.sql"), "utf8");
  expect(sql.match(/^INSERT/gm)).toHaveLength(451);
  expect(sql).not.toMatch(/DROP (?!CONSTRAINT)|DELETE|TRUNCATE|DO UPDATE|UPDATE "/);
});
test("interest questions are the published 60, ten for each type", () => {
  expect(INTEREST_ITEMS).toHaveLength(60);
  for (const t of TYPES) expect(INTEREST_ITEMS.filter((i) => i.type === t)).toHaveLength(10);
});
test("every subject leads to at least one career and has a junior foundation rule", () => {
  for (const s of new Set(rows.flatMap((r) => r.subjects.map(displaySubject)))) { expect(CAREERS.some((c) => c.subjects.includes(s))).toBe(true); expect(mappedSubjects()).toContain(s); }
  expect(careersOpened(["Biology", "Chemistry", "Physics"]).map((c) => c.name)).toEqual(expect.arrayContaining(["Doctor", "Nurse"]));
  for (const c of CAREERS) for (const s of c.subjects) expect(mappedSubjects()).toContain(s);
});
test("matching uses the published cut-offs and stays silent without a clear profile", () => {
  expect(correlation([1, 2, 3], [2, 4, 6])).toBeCloseTo(1);
  expect(correlation([1, 1, 1], [2, 4, 6])).toBeNull();
  expect([0.73, 0.61, 0.2, -0.1, null].map(fitBand)).toEqual(["BEST", "GREAT", "GOOD", "LOW", null]);
  expect(scoreInterests(likes("IS").slice(0, 59)).clear).toBe(false);
  const flat = buildGuide(catalog, [], INTEREST_ITEMS.map(() => 2), []);
  expect(flat.interests).toMatchObject({ complete: true, clear: false });
  expect(flat.suggested).toEqual([]);
  expect(flat.combinations.every((c) => c.fit === null)).toBe(true);
  expect(flat.careers.every((c) => c.fit === null)).toBe(true);
});
test("different learners get sensible and different directions", () => {
  const health = buildGuide(catalog, [], likes("IS"), ["29-1216.00"]), artist = buildGuide(catalog, [], likes("A"), []), maker = buildGuide(catalog, [], likes("R"), []);
  expect(health.combinations[0].subjects).toEqual(expect.arrayContaining(["Biology", "Chemistry"]));
  expect(health.combinations[0].fit).toBe("BEST");
  expect(health.careers.slice(0, 15).map((c) => c.name)).toContain("Doctor");
  expect(artist.pathways[0].name).toBe("Arts & Sports Science");
  expect(maker.pathways[0].name).toBe("STEM");
  for (const g of [health, artist, maker]) {
    expect(g.suggested).toHaveLength(3);
    const sets = g.suggested.map((code) => g.combinations.find((c) => c.code === code)!.subjects);
    expect(sets.flat().some((s) => s.endsWith("Religious Education"))).toBe(false);
    expect(sets[0].filter((s) => sets[1].includes(s)).length).toBeLessThan(2);
  }
});
test("results use KNEC levels, count a shared area once and never invent a missing one", () => {
  const f = foundation(["Biology", "Chemistry", "French"], [{ subject: "Integrated Science", performance_level: "EE2" }]);
  expect(f).toMatchObject({ points: 7, band: "EXCEEDING" });
  expect(f.parts[2]).toMatchObject({ area: null, points: null });
  expect(foundation(["French", "German", "Arabic"], [])).toMatchObject({ points: null, band: null });
  expect(foundation(["Core Mathematics"], [{ subject: "Mathematics", percentage: 58 }]).points).toBe(6);
});
test("the report is always exactly two pages", async () => {
  const pdf = new CareerDecisionBriefService(), long = "Very long answer with Wambũi and many words ".repeat(40);
  const all = ["Mathematics", "English", "Kiswahili", "Integrated Science", "Pre-Technical Studies", "Agriculture and Nutrition", "Social Studies", "Creative Arts and Sports", "Religious Education"].map((subject) => ({ subject, performance_level: "ME1" }));
  const cases = [
    guideFor(), guideFor({ answers: INTEREST_ITEMS.map(() => 2) }), guideFor({ answers: likes("IS"), results: all }),
    guideFor({ name: long, answers: likes("AES"), results: all, careers: CAREERS.slice(0, 3).map((c) => c.id), saved: { shortlist: ["SS1001", "AS1002", "ST1048"], schools: Array.from({ length: 8 }, (_, slot) => ({ slot, name: long.slice(0, 100), code: "ST1048", confirmed: true })), steps_done: [0, 1, 2, 3, 4, 5], learner_aspiration: long, family_hopes: long, family_questions: long, review_date: "2027-03-01" } }),
  ];
  for (const g of cases) expect(pages(await pdf.render(g))).toBe(2);
});
test("saving keeps untouched parts, rejects unknown codes and only uses the learner's own record", async () => {
  let record: any = { combination_id: "ST1004" };
  const answered = { guide_state: { answers: likes("IS"), careers: ["29-1216.00"] } };
  const prisma: any = {
    user: { findUnique: jest.fn().mockResolvedValue({ id: 10, name: "Test", schoolId: 2, grade: "Grade 9" }) },
    moE_Combination: { findFirst: jest.fn(async ({ where }: any) => catalog.find((c) => c.id === where.id) ?? null), findMany: jest.fn(async ({ where }: any) => (where.code ? catalog.filter((c) => where.code.in.includes(c.code)) : catalog)) },
    student_KJSEA_Result: { findUnique: jest.fn().mockResolvedValue(null) },
    grade10CombinationChoice: { findUnique: jest.fn(async () => record), upsert: jest.fn(async ({ update }: any) => (record = { ...record, ...update })) },
  };
  const service = new MatcherService(prisma), actor: any = { id: 10, schoolId: 2, role: "STUDENT" };
  expect((await service.guide(actor)).saved.shortlist).toEqual(["ST1004"]);
  expect((await service.saveGuide(actor, { steps_done: [1] })).saved.shortlist).toEqual(["ST1004"]);
  prisma.grade10CombinationChoice.upsert.mockClear();
  record = answered;
  const saved = await service.saveGuide(actor, { shortlist: ["ST1048"] });
  expect(saved.saved).toMatchObject({ shortlist: ["ST1048"], careers: ["29-1216.00"] });
  expect(saved.interests.complete).toBe(true);
  expect(record.combination_id).toBe("ST1048");
  expect(prisma.grade10CombinationChoice.upsert.mock.calls[0][0].where).toEqual({ student_id: 10 });
  await expect(service.saveGuide(actor, { shortlist: ["ST9999"] })).rejects.toThrow("from the list");
  await expect(service.saveGuide(actor, { careers: ["99-9999.99"] })).rejects.toThrow("from the list");
  await expect(service.guide({ ...actor, schoolId: 3 })).rejects.toThrow("Grade 9 profile");
});
test("the save request is checked", async () => {
  const bad = async (v: object) => (await validate(plainToInstance(SaveGuideDto, v))).length;
  expect(await bad({ answers: likes("R") })).toBe(0);
  expect(await bad({ answers: [1, 2] })).toBe(1);
  expect(await bad({ answers: likes("R").map(() => 7) })).toBe(1);
  expect(await bad({ schools: [{ slot: 9, name: "x", code: "", confirmed: false }] })).toBe(1);
  expect(await bad({ shortlist: ["ST1048", "ST1048"] })).toBe(1);
});
test("the screen and the report list the same next steps", () => {
  const screen = readFileSync(resolve(__dirname, "../../../frontend/src/features/student/my-pathway/guide/PlanStep.tsx"), "utf8");
  for (const step of NEXT_STEPS) expect(screen).toContain(step);
  expect(SCHOOL_SLOTS).toHaveLength(8);
});

test("the school list is complete, unique and searchable by cluster, place, name and combination", () => {
  expect(schools.length).toBeGreaterThanOrEqual(9570);
  expect(searchSchools({ cluster: "C1" }).total).toBe(295);
  expect(new Set(schools.map((s) => s[0])).size).toBe(schools.length);
  expect(new Set(schools.map((s) => s[2])).size).toBe(47);
  for (const s of schools) expect(s[4]).toMatch(/^C[1-4]$/);
  const { places } = schoolPlaces();
  expect(Object.keys(places.C1)).toHaveLength(47);
  expect(places.C4.Baringo).toContain("Marigat");
  expect(searchSchools({ cluster: "C1", county: "Baringo" }).schools.map((s) => s.name)).toEqual(["Baringo Boys High School", "Kabarnet High School", "Kapropita Girls High School", "Ossen Secondary School"]);
  expect(searchSchools({ q: "33517201" }).schools[0].name).toBe("Kabarnet High School");
  expect(searchSchools({ q: "st. mary's" }).total).toBe(searchSchools({ q: "st marys" }).total);
  expect(searchSchools({ cluster: "C2", q: "kabarnet" }).schools.every((s) => s.cluster === "C2")).toBe(true);
  expect(searchSchools({}).schools).toHaveLength(40);
  const teaches = searchSchools({ cluster: "C1", teaches: "ST1048" }).schools;
  expect(teaches.length).toBeGreaterThan(0);
  for (const s of teaches) expect(schoolDetail(s.id)!.offered.map((o) => o.code)).toContain("ST1048");
});

test("every school with details is on the list and every combination has its three subjects", () => {
  for (const id of Object.keys(details)) for (const o of schoolDetail(id)!.offered) expect([id, o.code, o.subjects.length]).toEqual([id, o.code, 3]);
  // Nothing is filled in for a school we have no details for.
  const bare = searchSchools({ cluster: "C4" }).schools.find((s) => !(s.id in details))!;
  expect(schoolDetail(bare.id)).toMatchObject({ offered: [], postal: null, location: null, page: null });
  expect(schoolDetail("nope")).toBeNull();
  expect(schoolDetail("sz-lenana-sch")).toMatchObject({ id: "20400001", sub_county: "Dagoretti" });
  expect(schools.every((s) => s[3])).toBe(true);
});

test("a picked school keeps its official name, an unknown one is refused, and the report stays two pages", async () => {
  const entry = (school_id: string) => plainToInstance(SaveGuideDto, { schools: [{ slot: 0, name: "x", code: "", confirmed: false, school_id }] });
  expect(await validate(entry("33517201"))).toHaveLength(0);
  expect(await validate(entry("../etc"))).toHaveLength(1);
  const longest = [...schools].sort((a, b) => b[1].length - a[1].length).slice(0, 8);
  const pdf = await new CareerDecisionBriefService().render(guideFor({ results: [], saved: { shortlist: ["ST1048"], schools: longest.map((s, slot) => ({ slot, name: s[1], code: "ST1048", confirmed: true, school_id: s[0] })) } }) as any);
  expect(pages(pdf)).toBe(2);
});
