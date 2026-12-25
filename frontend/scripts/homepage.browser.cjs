const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { mkdirSync } = require("node:fs");
const { join } = require("node:path");
const { tmpdir } = require("node:os");
const base = process.env.AUTH_UI_BASE_URL || "http://127.0.0.1:4198";
const artifacts =
  process.env.AUTH_UI_ARTIFACT_DIR || join(tmpdir(), "assignmenthub-homepage");
mkdirSync(artifacts, { recursive: true });
(async () => {
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.AUTH_CHROMIUM_EXECUTABLE
      ? { executablePath: process.env.AUTH_CHROMIUM_EXECUTABLE }
      : {}),
    args: ["--no-sandbox"],
  });
  try {
    const nojs = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 1440, height: 1000 },
    });
    const staticPage = await nojs.newPage();
    const response = await staticPage.goto(base + "/");
    assert((await response.text()).includes('data-prerendered="homepage"'));
    const heading = staticPage.getByRole("heading", { level: 1 });
    assert((await heading.textContent()).includes("Revise, teach and train with confidence."));
    await staticPage
      .getByRole("heading", {
        name: "Start in three steps",
        exact: true,
      })
      .waitFor();
    await staticPage
      .getByRole("heading", {
        name: "What would you like to do?",
        exact: true,
      })
      .waitFor();
    await staticPage.getByRole('link', { name: 'Talk to us on WhatsApp', exact: true }).waitFor();
    assert.equal(await staticPage.locator('footer nav[aria-label="Popular Guides"] a').count(), 5);
    assert.equal(await staticPage.locator('footer svg').count(), 0);
    assert.equal(await staticPage.locator('footer a[href="/blog/career-path-selection-guide/"]').count(),1);
    assert(!(await staticPage.locator('body').innerText()).includes('0748 519 923'));
    assert.equal(await staticPage.locator('.early-pricing').count(), 0);
    assert.equal(await staticPage.getByRole('navigation', { name: 'Footer navigation' }).count(), 0);
    const hero = staticPage.locator("main>section").first();
    const h = await heading.boundingBox(),
      image = await hero.locator("#home-product-image").boundingBox();
    assert(
      image.x > h.x + h.width - 1,
      "Lung preview must remain on the right at desktop widths",
    );
    await staticPage.screenshot({
      path: join(artifacts, "homepage-without-javascript.png"),
    });
    await hero
      .getByRole("link", { name: "Try Free CBC Revision", exact: true })
      .click();
    await staticPage.waitForURL(/\/free-revision\/?$/);
    await staticPage
      .getByRole("heading", { name: /Free CBC revision questions/ })
      .waitFor();
    await staticPage.locator('a.subject.available[href="/revision/grade-7/mathematics/"]').click();
    await staticPage.waitForURL("**/revision/grade-7/mathematics/");
    assert((await staticPage.locator('fieldset').count()) >= 3);
    await staticPage.getByRole('heading', { name: 'Answers and explanations' }).waitFor();
    await staticPage.screenshot({ path: join(artifacts, 'public-mathematics-without-javascript.png'), fullPage: true });
    const context = await browser.newContext();
    await context.route("**/api/v1/**", (r) => r.fulfill({ json: [] }));
    const page = await context.newPage(),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base + "/");
    await page.getByRole("heading", { level: 1 }).waitFor();
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 1000 });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      );
      await page.screenshot({
        path: join(artifacts, `homepage-${width}.png`),
        fullPage: true,
      });
    }
    const sections = page.getByRole('group', { name: 'Choose your section' });
    for (const [name, href] of [['Students', '/free-revision/'], ['Teachers', '/teachers/'], ['Trainees', '/trainees/'], ['Guides', '/blog/']]) assert.equal(await sections.getByRole('link', { name, exact: true }).getAttribute('href'), href);
    for (const [name, account] of [['learner', 'independent'], ['teacher', 'teacher'], ['trainee', 'trainee']]) assert.equal(await page.locator('#products').getByRole('link', { name: `Create ${name} account`, exact: true }).getAttribute('href'), `/register?account=${account}`);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => document.fonts.ready);
    // Off-screen sections use content-visibility placeholders; measure their real layout.
    await page.addStyleTag({ content: '.home-page > section { content-visibility: visible !important; }' });
    const mobile = await page.evaluate(() => ({
      height: document.documentElement.scrollHeight,
      lungs: document.querySelector('#home-product-image').getBoundingClientRect().top + scrollY,
      practice: document.querySelector('[aria-labelledby="revision-heading"]').getBoundingClientRect().top + scrollY,
      actions: document.querySelector('.hero-actions').getBoundingClientRect().bottom + scrollY,
      workflow: document.querySelector('[aria-labelledby="workflow-heading"]').getBoundingClientRect().top + scrollY,
    }));
    assert(mobile.height <= 844 * 8, JSON.stringify(mobile));
    assert(mobile.lungs < 844, 'Lungs must appear on the first mobile screen');
    assert(mobile.actions < 844, 'Main actions must fit on the first mobile screen');
    assert(mobile.practice < mobile.workflow, 'Free samples must appear before the steps');
    await page.getByRole('button', { name: 'Explore STEM Labs' }).click();
    await page.getByRole('dialog').waitFor();
    assert.equal(new URL(page.url()).pathname, '/');
    await page.getByRole('link', { name: 'Sign in to interact with the full 3D model.' }).waitFor();
    await page.getByRole('button', { name: 'Close product screenshot', exact: true }).click();
    console.log('Mobile layout measurements:', JSON.stringify(mobile));
    await page
      .getByRole("button", { name: "Enlarge product screenshot", exact: true })
      .click();
    await page
      .getByRole("dialog", { name: "Product screenshot", exact: true })
      .waitFor();
    await page
      .getByRole("button", { name: "Close product screenshot", exact: true })
      .click();
    const graph = await page
      .locator('script[type="application/ld+json"]')
      .evaluate((e) => JSON.parse(e.textContent)["@graph"]);
    assert.equal(
      graph.find((x) => x["@type"] === "EducationalOrganization").address
        .postOfficeBoxNumber,
      "14069",
    );
    await page.goto(base + "/login?account=staff");
    await page
      .getByRole("heading", { name: "Sign in", exact: true })
      .waitFor();
    assert.equal(
      await page.locator('#root [id="workflow-heading"]').count(),
      0,
    );
    assert.equal(await page.locator('script[type="application/ld+json"]').count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      "PASS: homepage content without JavaScript, split lung hero, products and steps sections, free-practice navigation, organisation schema, responsive interaction and clean staff deep links.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
