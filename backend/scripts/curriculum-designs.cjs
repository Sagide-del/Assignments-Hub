// Imports curriculum designs into the registry. Safe to stop and repeat.
//   npm run build && DATABASE_URL=... node scripts/curriculum-designs.cjs [--level=G10]
const { PrismaClient } = require("@prisma/client");
const { DesignImportService } = require("../dist/src/curriculum-registry/design-import.service.js");

const level = process.argv.find((a) => a.startsWith("--level="))?.slice(8);
(async () => {
  const db = new PrismaClient();
  try {
    const service = new DesignImportService(db);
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
