const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { mkdirSync } = require("node:fs");
const base = process.env.AUTH_UI_BASE_URL || "http://127.0.0.1:4206",
  dir = process.env.AUTH_UI_ARTIFACT_DIR || "/tmp/grade10-guide";
mkdirSync(dir, { recursive: true });
// The guide's own engine and report, so this check fails if the page and the service disagree. Built earlier by the backend step.
const career = require("node:path").resolve(__dirname, "../../backend/dist/src/career"),
  engine = require(career + "/guide.engine"),
  { CareerDecisionBriefService } = require(career + "/career-decision-brief.service"),
  directory = require(career + "/school-directory"),
  rows = require("../../backend/src/career/data/senior-combinations-2026.json").map((r) => ({ ...r, id: r.code }));
const id = "eaf37372-651b-4cb7-8668-ad479c9c9fa2";
// Synthetic browser fixture; this file never publishes a real official code.
const combination = {
  id,
  code: "ST0000",
  pathway: "STEM",
  track: "Pure Sciences",
  subjects: ["Biology", "Chemistry", "Physics"],
  source_url: "https://education.go.ke/catalog",
  verified_at: "2026-11-13",
  careers: ["Scientist"],
  preparation: {
    average: 20,
    indicators: [
      {
        area: "integratedscience",
        subject: "Integrated Science",
        percentage: 20,
        gap: 40,
      },
    ],
  },
};
(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox"],
    ...(process.env.AUTH_CHROMIUM_EXECUTABLE
      ? { executablePath: process.env.AUTH_CHROMIUM_EXECUTABLE }
      : {}),
  });
  async function context(grade, role = "STUDENT", empty = false) {
    const ctx = await browser.newContext({
        viewport: { width: 1440, height: 1000 },
      }),
      writes = [];
    let saved = { answers: [], careers: [], shortlist: [], schools: [], steps_done: [], learner_aspiration: "", family_hopes: "", family_questions: "", review_date: "" },
      failNext = false;
    const full = () => ({
      student: { name: "Demo learner", grade: "Grade 9" },
      items: engine.INTEREST_ITEMS.map((i) => i.text),
      types: engine.TYPE_INFO,
      results: savedResults,
      ...engine.buildGuide(empty ? [] : rows, savedResults, saved.answers, saved.careers),
      saved,
    });
    let imported = [],
      savedResults = [];
    await ctx.addInitScript(
      ({ grade, role }) =>
        localStorage.setItem(
          "assignments-hub-auth",
          JSON.stringify({
            state: {
              accessToken: "test-token",
              refreshToken: "test-refresh",
              accessTokenExpiresAt: Date.now() + 3600000,
              user: {
                id: 10,
                schoolId: 2,
                role,
                name: "Demo learner",
                grade: `Grade ${grade}`,
                isIndependentTrial: false,
              },
            },
            version: 0,
          }),
        ),
      { grade, role },
    );
    await ctx.route("**/api/v1/**", async (route) => {
      const req = route.request(),
        path = new URL(req.url()).pathname,
        body = req.postData() ? JSON.parse(req.postData()) : null;
      let json = [];
      if (path.endsWith("/student/lab-config")) json = {label: grade <= 9 ? "Junior Science Lab" : "Labs", route: "/student/labs", category: null};
      else if (path.endsWith("/career/kjsea-results")) {
        if (req.method() === "PUT") {
          writes.push({ path, body });
          savedResults = body.results;
        }
        json = {
          results: savedResults,
          source: "SELF_REPORTED",
          updated_at: "2026-11-13",
        };
      } else if (path.endsWith("/student/content-scope"))
        json = {
          grade,
          pathway: null,
          track: null,
          subjects: [],
          availability: { labs: 0, skills: 0, csl: false },
          setup_required: false,
        };
      else if (path.endsWith("/schools/2"))
        json = { id: 2, name: "Demo school", code: "DEMO" };
      else if (path.endsWith("/career/schools/places")) json = directory.schoolPlaces();
      else if (path.endsWith("/career/schools")) json = directory.searchSchools(Object.fromEntries(new URL(req.url()).searchParams));
      else if (path.includes("/career/schools/")) json = directory.schoolDetail(path.split("/").at(-1));
      else if (path.endsWith("/career/guide")) {
        if (req.method() === "PUT") {
          if (failNext) { failNext = false; return route.fulfill({ status: 503, json: { message: "Service unavailable" } }); }
          writes.push({ path, body });
          saved = { ...saved, ...body };
        }
        json = engine.guideView(full());
      } else if (path.endsWith("/career/combinations/import")) {
        writes.push({ path, body });
        json = body.dry_run ? { records: 1 } : { imported: 1 };
        if (!body.dry_run) imported = [combination];
      } else if (path.endsWith("/career/decision-brief.pdf")) {
        return route.fulfill({ contentType: "application/pdf", body: await new CareerDecisionBriefService().render(full()) });
      } else if (path.endsWith("/career/combinations")) json = imported;
      await route.fulfill({ json });
    });
    return { ctx, writes, failSave: () => { failNext = true; } };
  }
  try {
    const s = await context(9),
      p = await s.ctx.newPage();
    const last = (k) => s.writes.filter((w) => w.path.endsWith("/career/guide") && k in w.body).at(-1).body[k];
    await p.goto(base + "/student/career/navigator");
    // Interests: a page cannot be skipped, and the result appears only after all 60 answers.
    await p.getByRole("heading", { name: "What do you enjoy?" }).waitFor();
    await p.getByRole("button", { name: "Next page" }).click();
    await p.getByRole("alert").filter({ hasText: "12 activities" }).waitFor();
    const likes = { R: "Dislike", I: "Strongly like", A: "Unsure", S: "Like", E: "Dislike", C: "Unsure" };
    for (let page = 0; page < 5; page++) {
      assert.equal(await p.getByText("Your scores out of 40").count(), 0);
      for (const item of engine.INTEREST_ITEMS.slice(page * 12, page * 12 + 12))
        await p.getByRole("group", { name: item.text }).getByText(likes[item.type], { exact: true }).click();
      await p.getByRole("button", { name: page < 4 ? "Next page" : "See my result" }).click();
      if (page < 4) await p.getByText(`Page ${page + 2} of 5`).waitFor();
    }
    await p.getByText("Your scores out of 40").waitFor();
    assert.equal(last("answers").length, 60);
    await p.getByRole("button", { name: "Next: my results" }).click();
    for (const [subject, level] of [["Mathematics", "ME1"], ["Integrated Science", "EE2"]])
      await p.getByRole("group", { name: subject }).getByText(level, { exact: true }).click();
    await p.getByRole("button", { name: "Save and continue" }).click();
    await p.getByRole("heading", { name: "Careers to explore" }).waitFor();
    const recorded = s.writes.find((w) => w.path.endsWith("/kjsea-results")).body.results;
    assert.deepEqual(recorded.map((r) => [r.subject, r.performance_level]).sort(), [["Integrated Science", "EE2"], ["Mathematics", "ME1"]]);
    await p.getByRole("searchbox").fill("doctor");
    await p.getByRole("checkbox", { name: /Doctor/ }).first().click();
    await p.getByText("1 of 3 chosen").waitFor();
    assert.equal(last("careers").length, 1);
    await p.getByRole("button", { name: "Next: my combinations" }).click();
    await p.getByText("Three combinations to start from").waitFor();
    await p.getByRole("searchbox").fill("ST1048");
    // A failed save is reported and nothing is shown as shortlisted.
    s.failSave();
    await p.getByRole("button", { name: "Shortlist ST1048" }).click();
    await p.getByRole("alert").waitFor();
    assert.equal(await p.getByText("First choice", { exact: true }).count(), 0);
    await p.getByRole("button", { name: "Shortlist ST1048" }).click();
    await p.getByText("First choice", { exact: true }).waitFor();
    assert.deepEqual(last("shortlist"), ["ST1048"]);
    await p.getByRole("button", { name: "Next: my plan" }).click();
    // Pick a real school: county, then name. Only the slot's own cluster is offered.
    await p.getByRole("button", { name: "Choose school 1, C1" }).click();
    await p.getByLabel("County", { exact: true }).selectOption("Baringo");
    assert(!(await p.getByLabel("Sub-county").isDisabled()));
    await p.getByLabel("School name or KNEC code").fill("kabarnet");
    await p.getByRole("button", { name: /^Ossen Secondary School/ }).waitFor({ state: "detached" });
    await p.getByRole("button", { name: /^Kabarnet High School/ }).click();
    await p.getByText("Baringo Central, Baringo County · Boys · Boarding").waitFor();
    await p.getByLabel("School 1 combination").selectOption("ST1048");
    await p.getByText("On this school's 2026 list").waitFor();
    await p.getByRole("button", { name: "Details and combinations" }).click();
    await p.getByText("combinations listed for this school").waitFor();
    await p.screenshot({ path: dir + "/school-details.png", fullPage: true });
    // The same school cannot be chosen twice, and a school that is not listed can still be typed.
    await p.getByRole("button", { name: "Choose school 2, C1" }).click();
    assert(await p.getByRole("button", { name: /^Kabarnet High School/ }).isDisabled());
    await p.screenshot({ path: dir + "/school-picker.png", fullPage: true });
    await p.getByText("My school is not on the list").click();
    await p.getByLabel("Type its name").fill("Demo Senior School");
    await p.getByRole("button", { name: "Use this name" }).click();
    await p.getByText("Name typed in. Not checked against the list.").waitFor();
    await p.getByLabel("What our family hopes for").fill("A school close to home.");
    const pdf = p.waitForEvent("download");
    await p.getByRole("button", { name: "Save and download report" }).click();
    const file = await pdf;
    assert.equal(file.suggestedFilename(), "grade-10-selection-report.pdf");
    const bytes = require("node:fs").readFileSync(await file.path(), "latin1");
    assert(bytes.startsWith("%PDF-") && bytes.match(/\/Type \/Page\b/g).length === 2, "the report is a two-page PDF");
    assert.deepEqual(last("schools").map((x) => [x.slot, x.name, x.code, x.school_id]), [[0, "Kabarnet High School", "ST1048", "33517201"], [1, "Demo Senior School", "", undefined]]);
    assert.equal(last("family_hopes"), "A school close to home.");
    assert(s.writes.every((w) => !("student_id" in w.body) && !("user_id" in w.body)));
    await p.reload();
    await p.getByText("1 shortlisted").waitFor();
    await p.screenshot({
      path: dir + "/grade9-guide-desktop.png",
      fullPage: true,
    });
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForFunction(
      () =>
        document.querySelector(".workspace-sidebar").getBoundingClientRect()
          .right <= 1,
    );
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    await p.screenshot({
      path: dir + "/grade9-guide-mobile.png",
      fullPage: true,
    });
    await p.goto(base + "/student/my-pathway?step=plan");
    await p.getByRole("button", { name: "Choose school 4, C2" }).click();
    await p.getByText(/Showing 40 of/).waitFor();
    // On a phone the picker fills the screen, and the main button is always in reach.
    const box = await p.getByRole("dialog", { name: "Choose school 4" }).boundingBox();
    assert(box.x === 0 && box.y === 0 && box.width === 390 && box.height === 844, "the picker fills a phone screen");
    await p.getByLabel("County", { exact: true }).selectOption("Nairobi");
    await p.getByLabel("School name or KNEC code").fill("upper hill");
    const before = s.writes.length;
    await p.getByRole("button", { name: /^Upper Hill Secondary/ }).click();
    await p.getByRole("dialog").waitFor({ state: "detached" });
    // The plan saves without pressing anything.
    for (let t = 0; t < 40 && s.writes.length === before; t++) await p.waitForTimeout(100);
    assert(last("schools").some((x) => x.slot === 3 && x.school_id === "20410002"), "a choice is saved by itself");
    const save = await p.getByRole("button", { name: "Save plan" }).boundingBox();
    assert(save.y + save.height <= 844 && save.y > 700, "the main buttons stay on screen");
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await p.screenshot({ path: dir + "/school-picker-mobile.png", fullPage: true });
    await s.ctx.close();
    const senior = await context(10),
      q = await senior.ctx.newPage();
    await q.goto(base + "/student/career/navigator");
    await q
      .getByText("This guide is for Grade 9 learners choosing senior school subjects.", {
        exact: true,
      })
      .waitFor();
    assert.equal(senior.writes.length, 0);
    assert.equal(await q.getByRole("button", { name: /^Shortlist/ }).count(), 0);
    await senior.ctx.close();
    const fallback = await context(9, "STUDENT", true),
      r = await fallback.ctx.newPage();
    await r.goto(base + "/student/my-pathway?step=combinations");
    await r.getByText("No combination has all of these. Remove a filter to see more.", { exact: true }).waitFor();
    assert.equal(await r.getByRole("button", { name: /^Shortlist/ }).count(), 0);
    assert.equal(fallback.writes.length, 0);
    await fallback.ctx.close();
    const admin = await context(11, "PLATFORM_ADMIN"),
      a = await admin.ctx.newPage();
    await a.goto(base + "/platform/subject-combinations");
    await a
      .getByRole("heading", {
        name: "Grade 10 subject combinations",
        exact: true,
      })
      .waitFor();
    await a
      .getByLabel("Official source page")
      .fill("https://education.go.ke/catalog");
    await a.getByLabel("Catalogue JSON file").setInputFiles({
      name: "synthetic-test.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify([
          {
            code: "ST0000",
            pathway: "STEM",
            track: "Pure Sciences",
            subjects: ["Biology", "Chemistry", "Physics"],
          },
        ]),
      ),
    });
    await a
      .getByRole("button", { name: "Validate without publishing" })
      .click();
    await a
      .getByRole("status")
      .filter({ hasText: "records validated" })
      .waitFor();
    assert(
      await a.getByRole("button", { name: "Publish catalogue" }).isDisabled(),
    );
    await a.getByRole("checkbox").check();
    await a.getByRole("button", { name: "Publish catalogue" }).click();
    await a
      .getByRole("status")
      .filter({ hasText: "1 combinations published" })
      .waitFor();
    assert.deepEqual(
      admin.writes.map((w) => w.body.dry_run),
      [true, false],
    );
    await admin.ctx.close();
    console.log(
"PASS: 60-item interest test with no skipping, results, careers, shortlist, honest failed save, school search and details, two-page report, self-only writes, Grade 10 gating, empty catalogue, responsive UI and reviewed admin import.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
