// Imports curriculum designs into the registry. Safe to stop and repeat.
//   npm run build && DATABASE_URL=... node scripts/curriculum-designs.cjs [--level=G10]
const { PrismaClient } = require("@prisma/client");
const { readFileSync, writeFileSync } = require("fs");
const { DesignImportService, DESIGN_SNAPSHOT } = require("../dist/src/curriculum-registry/design-import.service.js");

//   ... --pack=DIR --checklist=FILE.csv   imports tables read from KICD's previews. Run it after the listed designs, and keep that folder outside the repository.
//   ... --supplement=FILE.csv --as=USER_ID [--apply]    adds information to imported sub-strands. Without --apply it only reports. Format: docs/CURRICULUM_SUPPLEMENTS.md
//   ... --review-batches=FILE.csv    writes what is ready for shared review in each subject, and why the rest is not. It approves nothing.
//   ... --covers=FILE.json --as=USER_ID    records what KICD's covers say about a document: draft, year, notes. Run it before any review, or drafts are not recognised.
//   ... --rights=KICD --scope="..." --evidence="..." --as=USER_ID    records a permission on the editions it covers. It approves nothing.
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const level = process.argv.find((a) => a.startsWith("--level="))?.slice(8);
(async () => {
  const db = new PrismaClient();
  try {
    const service = new DesignImportService(db);
    if (arg("review-batches")) {
      const { CurriculumReviewService } = require("../dist/src/curriculum-registry/review.service.js");
      const batches = await new CurriculumReviewService(db).batches(DESIGN_SNAPSHOT), reasons = [...new Set(batches.flatMap((b) => Object.keys(b.excluded)))].sort();
      const cell = (v) => `"${String(v).replace(/"/g, '""')}"`;
      writeFileSync(arg("review-batches"), [["level", "subject", "ready", "waiting", ...reasons], ...batches.map((b) => [b.level, b.subject, b.ready, b.waiting, ...reasons.map((r) => b.excluded[r] ?? 0)])].map((r) => r.map(cell).join(",")).join("\n") + "\n");
      console.log(`${batches.length} subjects, ${batches.filter((b) => b.ready).length} with a batch; ${batches.reduce((n, b) => n + b.ready, 0)} of ${batches.reduce((n, b) => n + b.waiting, 0)} waiting outcomes are ready for a person to check. Nothing was approved.`);
      return;
    }
    if (arg("supplement") || arg("rights") || arg("covers")) {
      const actor = await db.user.findUnique({ where: { id: Number(arg("as")) || 0 }, select: { id: true, name: true, role: true } });
      if (actor?.role !== "PLATFORM_ADMIN") throw Error("Give --as the ID of a platform administrator. Every change is recorded under that name.");
      if (arg("rights")) {
        if ((arg("scope") ?? "").length < 10 || (arg("evidence") ?? "").length < 10) throw Error("Give --scope and --evidence, at least 10 characters each.");
        const { CurriculumReviewService } = require("../dist/src/curriculum-registry/review.service.js");
        const done = await new CurriculumReviewService(db).recordRights({ fingerprint: DESIGN_SNAPSHOT, holder: arg("rights"), scope: arg("scope"), evidence: arg("evidence") }, actor);
        console.log(`Permission recorded on ${done.recorded} editions; ${done.already} had it already; ${done.other_holders} belong to another rights holder.`);
        return;
      }
      if (arg("covers")) {
        const { CurriculumReviewService } = require("../dist/src/curriculum-registry/review.service.js"), review = new CurriculumReviewService(db);
        const rows = JSON.parse(readFileSync(arg("covers"), "utf8")), done = { recorded: 0, kept: 0, missing: 0 };
        for (const { edition: id, reason, ...corrections } of rows) {
          const e = await db.curriculumImportEdition.findFirst({ where: { fingerprint: DESIGN_SNAPSHOT, id }, include: { review: true } });
          // What a person or an earlier run recorded stays.
          const waiting = e && Object.fromEntries(Object.entries(corrections).filter(([k]) => !e.review?.details?.[k]));
          if (!e) done.missing++;
          else if (!Object.keys(waiting).length || (e.review && e.review.status !== "PENDING")) done.kept++;
          else {
            await review.decide({ type: "EDITION", fingerprint: DESIGN_SNAPSHOT, id, action: "CORRECT", expectedVersion: e.review?.version ?? 0, corrections: waiting, reason }, actor);
            done.recorded++;
          }
        }
        console.log(`Cover facts: ${done.recorded} documents recorded, ${done.kept} kept as they were, ${done.missing} not in this registry.`);
        process.exitCode = done.missing ? 1 : 0;
        return;
      }
      const { SupplementService } = require("../dist/src/curriculum-registry/supplement.service.js");
      const apply = process.argv.includes("--apply");
      const { results, faults } = await new SupplementService(db).import(readFileSync(arg("supplement"), "utf8"), actor, apply);
      const sum = (k) => results.reduce((n, r) => n + r[k], 0), states = results.reduce((n, r) => ({ ...n, [r.state]: (n[r.state] ?? 0) + 1 }), {});
      for (const r of results.filter((r) => !["APPLIED", "ADDED", "ALREADY_IMPORTED", "NOTHING_NEW"].includes(r.state) || r.conflicts.length || r.reviewed))
        console.log(`Line ${r.line}, ${r.level} ${r.subject}, ${r.subStrand}: ${r.state}${r.conflicts.length ? `; different text already there for ${r.conflicts.join(", ")}` : ""}${r.reviewed ? `; ${r.reviewed} outcomes already decided by a person` : ""}`);
      for (const f of faults) console.error(f);
      console.log(`${apply ? "Applied" : "Checked only"}: ${Object.entries(states).map(([k, n]) => `${n} ${k}`).join(", ")}. Outcomes: ${sum("reworded")} corrected, ${sum("added")} added, ${sum("removed")} set aside. ${sum("settled")} problems settled.`);
      process.exitCode = faults.length ? 1 : 0;
      return;
    }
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
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  } finally {
    await db.$disconnect();
  }
})();
