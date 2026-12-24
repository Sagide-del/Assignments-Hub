// Writes the evaluation sheet for the pilot: one row for each resource, filled in as far as a program can, with empty columns for the reviewer.
//   npm run build && DATABASE_URL=... node scripts/pilot-evaluation.cjs --out=FILE.csv
// It uses no AI and changes nothing. Before anything is generated it lists what the pilot will make. Keep the file private: it quotes the curriculum.
const { PrismaClient } = require("@prisma/client"), { writeFileSync } = require("fs");
const from = (p) => require(`../dist/src/${p}.js`);
const { PILOT } = from("question-bank/curriculum-pilot"), { checkWritten } = from("curriculum-registry/quality"), { CurriculumGroundingService } = from("curriculum-registry/grounding.service"), { QuestionQualityService } = from("question-bank/quality.service");
const { CurriculumAlignmentService } = from("curriculum-registry/alignment.service"), { CurriculumEligibilityService } = from("curriculum-registry/eligibility.service");
const out = process.argv.find((a) => a.startsWith("--out="))?.slice(6);
const HUMAN = ["Academic accuracy", "Curriculum alignment", "Grade appropriateness", "Answer correctness", "Difficulty", "Kenyan context", "Assessment quality", "Duplication", "Practical feasibility", "Formatting"].map((c) => `${c} (1 to 4)`);
const HEAD = ["Pilot item", "Resource", "Title or question", "Sub-strand", "Outcomes", "Source", "Goes to", "Status", "Automatic checks", "Cost US$", "Seconds", ...HUMAN, "Decision", "Notes"];
// A leading = + - or @ would run as a formula in a spreadsheet.
const cell = (v) => { const t = String(v ?? ""); return `"${(/^[=+\-@\t]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`; };
(async () => {
  if (!out) throw Error("Give --out=FILE.csv");
  const db = new PrismaClient();
  try {
    const grounding = new CurriculumGroundingService(db, new CurriculumAlignmentService(db, new CurriculumEligibilityService(db)), { get: () => "false" }), checks = new QuestionQualityService(db, grounding);
    const jobs = await db.contentLibraryJob.findMany({ where: { kind: "CURRICULUM_RESOURCE", status: "COMPLETED" }, orderBy: { createdAt: "asc" } }), rows = [], failed = await db.contentLibraryJob.count({ where: { kind: "CURRICULUM_RESOURCE", status: "FAILED" } });
    const said = (findings) => findings.map((f) => `${f.severity === "PROBLEM" ? "Must fix" : "Check"}, ${f.area.toLowerCase().replace(/_/g, " ")}: ${f.message}`).join(" | ") || "Nothing found";
    let cost = 0, seconds = 0;
    for (const { key, label, ...item } of PILOT) {
      const mine = jobs.filter(({ input: i }) => i.level === item.level && i.subject === item.subject && i.resourceType === item.resourceType && i.profile === item.profile && i.destination?.component === item.component && (i.format ?? null) === (item.format ?? null));
      let made = 0;
      for (const job of mine) {
        const ids = (job.result?.questionIds ?? job.result?.documentIds ?? []).map(String); if (!ids.length) continue;
        const ledger = await db.aiGenerationCost.findMany({ where: { item_key: { startsWith: `${job.id}:` } } });
        // A request whose real cost is unknown counts at its highest.
        const spent = ledger.reduce((n, r) => n + (r.actual_usd ?? r.estimated_usd), 0), took = ledger.reduce((n, r) => n + (r.settled_at ? (r.settled_at - r.created_at) / 1000 : 0), 0);
        cost += spent; seconds += took;
        const question = !!job.result.questionIds, traces = await grounding.traces(question ? "question" : "document", ids);
        const quality = question ? await checks.check({ ids: ids.map(Number) }) : null;
        for (const id of ids) {
          const row = question ? await db.questionBank.findUnique({ where: { id: Number(id) } }) : await db.personalResource.findUnique({ where: { id } });
          if (!row) continue;
          const p = await grounding.provenanceOf(question ? "question" : "document", id);
          rows.push([label, `${question ? "Question" : "Document"} ${id}`, question ? row.questionText : row.title, [...new Set(p.outcomes.map((o) => o.sub_strand))].join("; "), (traces.get(id)?.outcomes ?? []).map((o) => o.text).join("; "),
p.sources.map((x) => `${x.title}, pages ${x.pages}`).join("; "), [p.destination?.component, p.destination?.lab].filter(Boolean).join(", "),
            question ? row.status : row.review_status, said(question ? quality.items.find((q) => q.id === row.id)?.findings ?? [] : checkWritten(row, traces.get(id))), (spent / ids.length).toFixed(5), (took / ids.length).toFixed(1), ...HUMAN.map(() => ""), "", ""]);
          made++;
        }
      }
      for (; made < item.total; made++) rows.push([label, "Not generated yet", "", "", "", "", [item.component, item.lab].filter(Boolean).join(", "), "", "", "", "", ...HUMAN.map(() => ""), "", ""]);
    }
    writeFileSync(out, `\ufeff${[HEAD, ...rows].map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`);
    const real = rows.filter((r) => r[1] !== "Not generated yet");
    console.log(`${real.length} of ${rows.length} rows generated; ${real.filter((r) => r[8].includes("Must fix")).length} must be fixed; $${cost.toFixed(4)}; ${Math.round(seconds)} seconds; ${failed} failed jobs.`);
  } finally { await db.$disconnect(); }
})().catch((e) => { console.error(e.message); process.exitCode = 1; });
