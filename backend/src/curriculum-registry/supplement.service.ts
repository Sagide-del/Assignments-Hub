import { BadRequestException, Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { createHash, randomUUID } from "crypto";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { PrismaService } from "../prisma/prisma.service";
import { outcomeKey } from "./design-pack";
import { courseId, DESIGN_SNAPSHOT } from "./design-import.service";
import { rightsHolder } from "./review.service";
import { bareNumber, compareOutcomes, findSubStrand, HEADINGS, sameSubStrand, settledProblems, SupplementEntry, supplementEntries } from "./supplement.policy";

const sha = (v: string) => createHash("sha256").update(v).digest("hex");
type Tx = Prisma.TransactionClient;
type State = "APPLIED" | "ADDED" | "ALREADY_IMPORTED" | "NOTHING_NEW" | "NO_SUBJECT" | "NO_EDITION" | "NOT_FOUND" | "AMBIGUOUS" | "TITLE_DIFFERS" | "APPROVED_ALREADY";
export interface SupplementResult {
  line: number; level: string; subject: string; subStrand: string; state: State;
  fields: string[]; same: string[]; conflicts: string[]; reworded: number; added: number; removed: number; settled: number; reviewed: number;
}

/**
 * Adds supplementary curriculum information to sub-strands already imported. Imported rows are never
 * edited: guidance goes to an append-only table, and a corrected outcome becomes an ordinary, audited
 * correction that still waits for academic review. Nothing here approves anything.
 */
@Injectable()
export class SupplementService {
  constructor(private readonly db: PrismaService) {}

  async import(csv: string, actor: Pick<AuthenticatedUser, "id" | "name">, apply: boolean) {
    const { entries, faults } = supplementEntries(csv);
    if (!entries.length && !faults.length) throw new BadRequestException("The file has no lines to import.");
    const results: SupplementResult[] = [];
    for (const e of entries)
      results.push(await this.db.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('curriculum-designs'))`;
        return this.entry(tx, e, actor, apply);
      }, { timeout: 30_000 }));
    if (apply && results.some((r) => r.state === "APPLIED" || r.state === "ADDED"))
      await this.db.auditLog.create({ data: { action: "curriculum.supplement", userId: actor.id, resource: `Curriculum:${DESIGN_SNAPSHOT}`, metadata: { file: sha(csv), entries: results.length } } });
    return { applied: apply, results, faults };
  }

  private async entry(tx: Tx, e: SupplementEntry, actor: Pick<AuthenticatedUser, "id" | "name">, apply: boolean): Promise<SupplementResult> {
    const f = { fingerprint: DESIGN_SNAPSHOT }, course = courseId(e.level, e.subject), hash = sha(JSON.stringify({ ...e, line: 0 }));
    const result: SupplementResult = { line: e.line, level: e.level, subject: e.subject, subStrand: e.title || e.number || e.record || "", state: "NOT_FOUND", fields: [], same: [], conflicts: [], reworded: 0, added: 0, removed: 0, settled: 0, reviewed: 0 };
    const end = (state: State) => ({ ...result, state });

    const ranges = await tx.curriculumImportSourceRange.findMany({ where: { ...f, course }, include: { edition_ref: { include: { document_ref: true, review: true } } } });
    if (!ranges.length) return end("NO_SUBJECT");
    const editions = ranges.map((r) => r.edition_ref).filter((x) => {
      const facts = (x.review?.details ?? {}) as Record<string, string>;
      return !e.version || [facts.version, facts.year, x.version].includes(e.version);
    });
    if (!editions.length) return end("NO_EDITION");
    const subs = await tx.curriculumImportSubStrand.findMany({ where: { ...f, course, edition: { in: editions.map((x) => x.id) } }, include: { supplements: { orderBy: { id: "asc" } } } });
    if (subs.some((s) => s.supplements.some((x) => x.content_hash === hash))) return end("ALREADY_IMPORTED");
    const latest = (s: (typeof subs)[number]) => Object.assign({}, ...s.supplements.map((x) => x.fields)) as Record<string, string>;
    const named = subs.map((s) => ({ ...s, name: latest(s).subStrand ?? s.name }));
    // A complete entry from KICD's own document belongs in that document's copy, whatever a transcription already holds.
    const own = editions.filter((x) => e.origin === "KICD" && !!e.url && x.document_ref.preview_url === e.url && rightsHolder(x.source_state) === "KICD");
    const complete = !e.record && !!e.outcomes && !!e.fields.strand && !!e.fields.subStrand;
    const official = own.length === 1 ? findSubStrand(named.filter((s) => s.edition === own[0].id), e) : "NOT_FOUND";
    let target = typeof official !== "string" || (own.length === 1 && complete) ? official : findSubStrand(named, e);
    const [first, last = first] = (e.pages.match(/\d+/g) ?? []).map(Number);
    // KICD sometimes prints one number or title twice. The outcomes and pages then say which sub-strand is meant, or that it is a further one.
    if (own.length === 1 && complete && target !== "NOT_FOUND") {
      const found = target, printed = new Set(e.outcomes!.map(outcomeKey));
      const rivals = typeof found !== "string" ? [found] : named.filter((s) => s.edition === own[0].id && (!e.number || bareNumber(s.number) === bareNumber(e.number)));
      const held = await tx.curriculumImportCandidate.findMany({ where: { ...f, sub_strand: { in: rivals.map((s) => s.id) } }, include: { review: true } });
      const shared = (id: string) => held.filter((c) => c.sub_strand === id && c.review?.status !== "REJECTED" && printed.has(outcomeKey(((c.review?.details ?? {}) as Record<string, string>).outcome ?? c.action_hint))).length;
      const alike = rivals.filter((s) => shared(s.id) * 2 >= printed.size);
      if (typeof found !== "string") {
        // The same heading over another list on other pages is not a correction of this one.
        if (!alike.length && found.edition === own[0].id && found.first_page && first && Math.abs(found.first_page - first) > 1) target = "NOT_FOUND";
      } else if (!alike.length) target = "NOT_FOUND";
      else if (alike.length === 1 && found === "AMBIGUOUS") target = alike[0];
    }
    const text = Object.fromEntries(Object.entries(e.fields).map(([k, v]) => [k, v.text]));

    if (typeof target === "string") {
      // A sub-strand the import missed: added only when its heading and complete list are supplied.
      if (target !== "NOT_FOUND" || e.record || !e.outcomes || !text.strand || !text.subStrand) return end(target);
      const same = own.length ? own : editions.filter((x) => x.document_ref.preview_url === e.url), edition = same.length === 1 ? same[0] : editions.length === 1 ? editions[0] : null;
      if (!edition) return end("AMBIGUOUS");
      const { strand, subStrand, ...guidance } = text, id = `${course}-${edition.id}-add-${hash.slice(0, 12)}`, page = first || 1;
      if (apply) {
        await tx.curriculumImportPage.createMany({ data: [{ ...f, edition: edition.id, page_no: page, kind: "TABLE", text_hash: hash }], skipDuplicates: true });
        const ordinal = Math.max(0, ...subs.filter((s) => s.edition === edition.id).map((s) => s.ordinal)) + 1;
        await tx.curriculumImportSubStrand.create({ data: { ...f, id, course, edition: edition.id, ordinal, number: e.number, strand, name: subStrand, guidance, first_page: first ?? null, last_page: first ? Math.max(first, last) : null } });
        await this.addOutcomes(tx, { id, course, edition: edition.id }, page, ordinal * 100, e.outcomes);
        await this.save(tx, e, id, {}, e.settles, hash, actor);
      }
      return { ...result, state: "ADDED", fields: Object.keys(guidance), added: e.outcomes.length, settled: e.settles.length };
    }

    result.subStrand = target.name;
    const candidates = await tx.curriculumImportCandidate.findMany({ where: { ...f, sub_strand: target.id }, include: { review: true }, orderBy: { ordinal: "asc" } });
    if (candidates.some((c) => c.review?.status === "APPROVED")) return end("APPROVED_ALREADY");

    const now: Record<string, string> = { ...(target.guidance as Record<string, string>), strand: target.strand, subStrand: target.name, ...latest(target) }, fields: Record<string, string> = {};
    for (const [k, v] of Object.entries(e.fields)) {
      const heading = (HEADINGS as readonly string[]).includes(k);
      if (now[k]?.trim() === v.text) result.same.push(k);
      else if (now[k]?.trim() && !heading && !v.replace) result.conflicts.push(k);
      else { fields[k] = v.text; result.fields.push(k); }
    }
    const read = target.first_page ? (target.last_page! > target.first_page ? `${target.first_page}-${target.last_page}` : `${target.first_page}`) : null;
    if (Object.keys(fields).length) fields.guidancePages = [...new Set([now.guidancePages ?? read, e.pages].filter(Boolean))].join("; ");

    let untouched = true;
    if (e.outcomes) {
      const live = candidates.filter((c) => c.review?.status !== "REJECTED");
      const said = (c: (typeof live)[number]) => ((c.review?.details ?? {}) as Record<string, string>).outcome ?? c.action_hint;
      const own = new Set(live.map((c) => outcomeKey(said(c))));
      const elsewhere = await this.heldElsewhere(tx, target, text.subStrand ?? now.subStrand, editions.find((x) => x.id === target.edition)!, ranges.map((r) => r.edition_ref));
      const printed = e.outcomes.filter((x) => own.has(outcomeKey(x)) || !elsewhere.has(outcomeKey(x)));
      const changes = compareOutcomes(live.map((c) => ({ id: c.id, text: said(c) })), printed);
      // A person's own decision is never overwritten; it is reported instead.
      const decided = new Set(live.filter((c) => c.review).map((c) => c.id));
      const [reworded, surplus] = [changes.reworded.filter((x) => !decided.has(x.id)), changes.surplus.filter((x) => !decided.has(x.id))];
      const refused = new Set(candidates.filter((c) => c.review?.status === "REJECTED").map((c) => outcomeKey(said(c))));
      const wanted = changes.added.length;
      changes.added = changes.added.filter((x) => !refused.has(outcomeKey(x)));
      result.reviewed = changes.reworded.length + changes.surplus.length - reworded.length - surplus.length + wanted - changes.added.length;
      untouched = !result.reviewed;
      Object.assign(result, { reworded: reworded.length, added: changes.added.length, removed: surplus.length });
      if (apply) {
        const where = `${e.source}, ${/^\d/.test(e.pages) ? "page " : ""}${e.pages}`;
        for (const x of reworded) await this.decide(tx, x.id, "CORRECT", `Corrected from ${where}.`, x.to, x.from, actor);
        for (const x of surplus) await this.decide(tx, x.id, "REJECT", `Not a further outcome of this sub-strand in ${where}: a misread, or already held in the other copy.`, null, x.text, actor);
        const top = Math.max(0, ...candidates.map((c) => c.ordinal)) + 1;
        if (changes.added.length) await this.addOutcomes(tx, target, candidates[0]?.page_no ?? first ?? 1, top, changes.added);
      }
    }
    const settled = [...(untouched ? settledProblems(target.problems, e) : []), ...e.settles];
    const known = new Set(target.supplements.flatMap((x) => x.resolved)), fresh = settled.filter((p) => !known.has(p));
    result.settled = fresh.length;
    const something = Object.keys(fields).length + fresh.length + result.reworded + result.added + result.removed;
    if (something && apply) await this.save(tx, e, target.id, fields, fresh, hash, actor);
    return end(something ? "APPLIED" : "NOTHING_NEW");
  }

  /** Outcomes the same sub-strand already has in another copy of the same edition, so they are not added twice. */
  private async heldElsewhere(tx: Tx, s: { course: string; edition: string; number: string | null }, title: string, own: { version: string | null }, editions: { id: string; version: string | null; source_state: string }[]) {
    // An official copy must stand on its own: what only a transcription holds cannot be used without its author's permission.
    const mine = rightsHolder(editions.find((x) => x.id === s.edition)!.source_state);
    const copies = editions.filter((x) => x.id !== s.edition && (mine !== "KICD" || rightsHolder(x.source_state) === "KICD") && (!x.version || !own.version || x.version === own.version)).map((x) => x.id);
    if (!copies.length) return new Set<string>();
    const f = { fingerprint: DESIGN_SNAPSHOT };
    const others = await tx.curriculumImportSubStrand.findMany({ where: { ...f, course: s.course, edition: { in: copies } }, include: { supplements: { orderBy: { id: "asc" } } } });
    const same = others.filter((o) => sameSubStrand({ number: o.number, name: (Object.assign({}, ...o.supplements.map((x) => x.fields)) as Record<string, string>).subStrand ?? o.name }, { number: s.number, name: title }));
    const held = await tx.curriculumImportCandidate.findMany({ where: { ...f, sub_strand: { in: same.map((o) => o.id) } }, include: { review: true } });
    return new Set(held.filter((c) => c.review?.status !== "REJECTED").map((c) => outcomeKey(((c.review?.details ?? {}) as Record<string, string>).outcome ?? c.action_hint)));
  }

  private async addOutcomes(tx: Tx, s: { id: string; course: string; edition: string }, page_no: number, from: number, outcomes: string[]) {
    await tx.curriculumImportCandidate.createMany({
      data: outcomes.map((outcome, i) => ({
        fingerprint: DESIGN_SNAPSHOT, id: `${s.id}-a${from + i}-${sha(outcomeKey(outcome)).slice(0, 8)}`, course: s.course, edition: s.edition, sub_strand: s.id,
        page_no, ordinal: from + i, action_hint: outcome, source_fingerprint: sha(outcome),
      })),
    });
  }

  private save(tx: Tx, e: SupplementEntry, sub_strand: string, fields: Record<string, string>, resolved: string[], content_hash: string, actor: { id: number; name: string }) {
    return tx.curriculumSupplement.create({
      data: { fingerprint: DESIGN_SNAPSHOT, sub_strand, fields, resolved, source_title: e.source, source_url: e.url, pages: e.pages, origin: e.origin, note: e.note, content_hash, actor_id: actor.id, actor_name: actor.name },
    });
  }

  /** The same record the review screen writes, so every change shows in the outcome's history. */
  private async decide(tx: Tx, candidate_id: string, action: "CORRECT" | "REJECT", reason: string, outcome: string | null, before: string, actor: { id: number; name: string }) {
    const status = action === "REJECT" ? ("REJECTED" as const) : ("PENDING" as const);
    const review = await tx.curriculumReview.create({
      data: { id: randomUUID(), fingerprint: DESIGN_SNAPSHOT, entity_type: "CANDIDATE", candidate_id, status, details: outcome ? { outcome } : {}, reason, version: 1, reviewed_by: actor.id, reviewed_at: new Date() },
    });
    await tx.curriculumReviewEvent.create({
      data: { review_id: review.id, action, from_status: "PENDING", to_status: status, reason, changes: outcome ? { outcome: { from: before, to: outcome } } : {}, actor_id: actor.id, actor_name: actor.name },
    });
  }
}
