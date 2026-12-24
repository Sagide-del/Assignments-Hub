// Imports curriculum designs into the registry. Safe to stop and repeat.
//   npm run build && DATABASE_URL=... node scripts/curriculum-designs.cjs [--level=G10]
const { PrismaClient } = require("@prisma/client");
const { DesignImportService } = require("../dist/src/curriculum-registry/design-import.service.js");

//   ... --pack=DIR --checklist=FILE.csv   imports tables read from KICD's previews. Run it after the listed designs, and keep that folder outside the repository.
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const level = process.argv.find((a) => a.startsWith("--level="))?.slice(8);
(async () => {
  const db = new PrismaClient();
  try {
    const service = new DesignImportService(db);
    if (arg("pack")) {
      const waiting = (await service.status()).filter((d) => !d.imported).length;
      if (waiting && !process.argv.includes("--pack-only")) {
        console.error(`${waiting} listed designs are not imported yet. Import them first: they also hold competencies, values and rubrics. Use --pack-only to go on without them.`);
        process.exitCode = 1;
        return;
      }
      const { results, failed } = await service.importPack(arg("pack"), arg("checklist"));
      for (const r of results.filter((r) => r.state !== "SKIPPED"))
        console.log(`${r.level} ${r.subject}: ${r.state === "BLOCKED" ? `preview blocked, ${r.staged} outcomes staged from another copy` : `${r.read} read, ${r.duplicates} already staged, ${r.added} added in ${r.subStrands} sub-strands, ${r.conflicts} conflicts, ${r.flagged} flagged`}`);
      console.log(`${results.length} entries: ${["IMPORTED", "SKIPPED", "BLOCKED"].map((s) => `${results.filter((r) => r.state === s).length} ${s.toLowerCase()}`).join(", ")}; ${failed.length} failed.`);
      for (const f of failed) console.error(`Not imported: ${f.level} ${f.subject}: ${f.reason}`);
      process.exitCode = failed.length ? 1 : 0;
      return;
    }
    let last = Infinity, failed = [];
    for (;;) {
      const run = await service.importNext({ level, limit: 10 });
      for (const d of run.imported)
        console.log(`${d.level} ${d.subject}: ${d.strands} strands, ${d.subStrands} sub-strands, ${d.outcomes} outcomes${d.missing.length ? `; missing ${d.missing.join(", ")}` : ""}${d.incomplete ? `; ${d.incomplete} incomplete` : ""}`);
      failed = run.failed;
      if (!run.remaining || run.remaining === last) break;
      last = run.remaining;
    }
    for (const f of failed) console.error(`Not imported: ${f.level} ${f.subject}: ${f.reason}`);
    process.exitCode = failed.length ? 1 : 0;
  } finally {
    await db.$disconnect();
  }
})();
