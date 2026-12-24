// A private copy of the application for reading and deciding curriculum on one computer. Safe to stop and run again.
//   npm run build && DATABASE_URL=postgresql://postgres:PASSWORD@localhost:5432/assignments_staging ADMIN_PASSWORD=... node scripts/staging-review.cjs --package=DIR
// It accepts only a local database with "staging" in its name, ignores every value in backend/.env, holds no AI key and keeps generation and publishing off.
// It approves nothing. --prepare-only loads the data without starting the application.
// --paid-pilot, with DEEPSEEK_API_KEY set for this one command, lets the administrator start batches that cost money. Nothing starts by itself, each batch
// needs its own budget and click, and publishing stays off. Use it only once the spending is authorised.
const { createHash, randomBytes } = require("crypto"), { existsSync, readFileSync } = require("fs"), { join, resolve } = require("path");
const { spawn, spawnSync } = require("child_process"), { gunzipSync } = require("zlib");
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const root = resolve(__dirname, ".."), frontend = resolve(root, "../frontend"), PORT = process.env.PORT || "3000", EMAIL = "reviewer@staging.local";
const SNAPSHOT = "d499933fb8478e168fc4ffd68b8aade6901ea7baafdbcbc852de8d67dbb2f774";
const stop = (why) => { throw Error(why); };

const url = process.env.DATABASE_URL ?? "";
const paid = process.argv.includes("--paid-pilot"), key = process.env.DEEPSEEK_API_KEY ?? "";
const env = { ...process.env };
// Whatever a real settings file holds must not reach this copy.
for (const file of [join(root, ".env"), join(root, "prisma/.env")])
  if (existsSync(file)) for (const [, key] of readFileSync(file, "utf8").matchAll(/^\s*(?:export\s+)?([A-Za-z_]\w*)\s*=/gm)) env[key] = "";
for (const key of Object.keys(env)) if (/API_KEY|SECRET|TOKEN|_FLAG|_ENABLED|MPESA|INTASEND|SMTP|SMS|AWS_|S3_|SENTRY/i.test(key)) env[key] = "";
Object.assign(env, {
  DATABASE_URL: url, DIRECT_URL: url, PORT, NODE_ENV: "staging", JWT_SECRET: randomBytes(32).toString("hex"), CORS_ORIGIN: "http://localhost:5173", DEEPSEEK_API_KEY: "", OPENAI_API_KEY: "",
  CURRICULUM_GENERATION_ENABLED: "false", CURRICULUM_PUBLISHING_ENABLED: "false", CURRICULUM_CONTEXT_ENABLED: "false", CURRICULUM_PROVISIONAL_TESTING_ENABLED: "false", AI_FEATURES_ENABLED: "false", VITE_API_URL: "",
});
if (paid) Object.assign(env, { DEEPSEEK_API_KEY: key, DEEPSEEK_MODEL: "deepseek-v4-pro", AI_PRICE_INPUT_USD_PER_MILLION: "1.32", AI_PRICE_OUTPUT_USD_PER_MILLION: "3.96", CURRICULUM_GENERATION_ENABLED: "true" });
const run = (what, command, args, input) => {
  const r = spawnSync(command, args, { cwd: root, env, input, encoding: "utf8", maxBuffer: 1 << 28 });
  if (r.error || r.status !== 0) stop(`${what} failed. ${(r.error?.message ?? r.stderr ?? "").slice(-600)}`);
  return r.stdout.trim().split("\n").pop();
};

(async () => {
  let at;
  try { at = new URL(url); } catch { stop("Set DATABASE_URL to an empty local database, such as assignments_staging."); }
  if (!["localhost", "127.0.0.1"].includes(at.hostname) || !/staging/i.test(at.pathname)) stop("Refused: the database must be on this computer and have \"staging\" in its name.");
  if (paid && !key) stop("--paid-pilot needs DEEPSEEK_API_KEY.");
  if (!existsSync(join(root, "dist/src/main.js"))) stop("Build the backend first: npm run build");
  run("Preparing the tables", process.execPath, [require.resolve("prisma/build/index.js"), "migrate", "deploy"]);
  const { PrismaClient } = require("@prisma/client"), db = new PrismaClient({ datasources: { db: { url } } });
  try {
    if (await db.user.count({ where: { NOT: { email: EMAIL } } })) stop("Refused: this database already has other accounts.");
    const password = process.env.ADMIN_PASSWORD ?? "", old = await db.user.findFirst({ where: { email: EMAIL } });
    if (!old && password.length < 10) stop("Set ADMIN_PASSWORD, at least 10 characters. You will sign in with it.");
    const passwordHash = password ? await require("bcrypt").hash(password, 10) : undefined;
    const admin = old
      ? await db.user.update({ where: { id: old.id }, data: { ...(passwordHash ? { passwordHash } : {}) } })
      : await db.user.create({ data: { name: process.env.REVIEWER_NAME || "Curriculum reviewer", email: EMAIL, role: "PLATFORM_ADMIN", passwordHash, school: { create: { name: "Staging", code: "STAGING" } } } });

    const dir = arg("package") && resolve(arg("package"));
    const ready = async () => (await db.curriculumImportSubStrand.count({ where: { fingerprint: SNAPSHOT } })) > 0;
    if (!(await ready())) {
      if (!dir || !existsSync(join(dir, "SHA256SUMS"))) stop("Give --package, the unzipped Curriculum-Import-Package folder.");
      for (const line of readFileSync(join(dir, "SHA256SUMS"), "utf8").trim().split(/\r?\n/)) {
        const [, sum, name] = /^([0-9a-f]{64}) [ *](.+)$/.exec(line) ?? stop("SHA256SUMS is not readable.");
        if (createHash("sha256").update(readFileSync(join(dir, name))).digest("hex") !== sum) stop(`${name} is damaged. Unzip the package again.`);
      }
      console.log("Loading the curriculum. This takes a few minutes the first time.");
      run("Loading the curriculum", process.env.PSQL || "psql", [url, "-X", "-q", "-v", "ON_ERROR_STOP=1", "--single-transaction", "-f", "-"], gunzipSync(readFileSync(join(dir, "1-kicd-base.sql.gz"))));
    }
    if (dir) { // Each of these keeps what an earlier run or a person already recorded.
      const designs = (...args) => run("Adding curriculum details", process.execPath, [join(__dirname, "curriculum-designs.cjs"), ...args, `--as=${admin.id}`]);
      designs(`--supplement=${join(dir, "2-curriculum-supplement.csv")}`, "--apply");
      designs(`--covers=${join(dir, "3-cover-facts.json")}`);
      designs("--rights=KICD", `--scope=${arg("scope") ?? "Reading and review of KICD online curriculum resources on this staging copy."}`,
        `--evidence=${arg("evidence") ?? "The platform owner's statement of 24 December 2026. No permission document has been supplied yet."}`);
    }
    const scope = { where: { fingerprint: SNAPSHOT } }, [outcomes, sub_strands, additions, decided] = await Promise.all([
      db.curriculumImportCandidate.count(scope), db.curriculumImportSubStrand.count(scope), db.curriculumSupplement.count(scope), db.curriculumReview.count({ where: { fingerprint: SNAPSHOT, status: "APPROVED" } })]);
    console.log(`${outcomes} outcomes, ${sub_strands} sub-strands, ${additions} additions, ${decided} approved.`);
    if (outcomes !== 25953 || sub_strands !== 6246 || additions !== 6025) stop("These are not the expected 25953, 6246 and 6025. Drop this staging database and start again.");
  } finally { await db.$disconnect(); }
  if (process.argv.includes("--prepare-only")) return;

  const vite = join(frontend, "node_modules/vite/bin/vite.js");
  if (!existsSync(vite)) stop("Install the frontend first: npm ci in the frontend folder.");
  const started = [spawn(process.execPath, [join(root, "dist/src/main.js")], { cwd: root, env, stdio: ["ignore", "ignore", "inherit"] }), spawn(process.execPath, [vite, "--port", "5173", "--strictPort"], { cwd: frontend, env, stdio: ["ignore", "ignore", "inherit"] })];
  const end = () => started.forEach((p) => p.kill());
  for (const p of started) p.on("exit", (code) => { end(); process.exitCode ||= code ?? 0; });
  process.on("SIGINT", end); process.on("SIGTERM", end);
  if (paid) console.log("Paid generation is available. Starting a batch spends money on your DeepSeek account.");
  console.log(`Open http://localhost:5173/login and sign in as ${EMAIL}. Then Curriculum registry, Review together. Press Ctrl+C here to stop.`);
})().catch((e) => { console.error(e.message.replaceAll(url || "\0", "the database")); process.exitCode = 1; });
