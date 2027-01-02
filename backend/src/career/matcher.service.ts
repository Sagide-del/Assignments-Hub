import { schoolDetail } from "./school-directory";
import suppliedCombinations from "./data/owner-supplied-combinations-20261113.json";
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from "@nestjs/common";
import { evidenceFor, PathwayEvidence, PathwayEvidenceService } from "./pathway-evidence.service";
import { PrismaService } from "../prisma/prisma.service";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import {
  checkedCatalog,
  normalized,
  preparation,
  pathwayKey,
  relatedTrackNames,
} from "./matcher.engine";
import { buildGuide, CAREERS, INTEREST_ITEMS, TYPE_INFO } from "./guide.engine";
import {
  ImportCombinationsDto,
  JuniorScoreDto,
  KjseaResultEntryDto,
  SaveKjseaResultsDto,
  kjseaLevels,
  MatchCombinationsDto,
  SaveCombinationDto,
} from "./matcher.dto";
@Injectable()
export class MatcherService {
  constructor(private readonly prisma: PrismaService, @Optional() private readonly evidence?: PathwayEvidenceService) {}
  async assertStudent(actor: AuthenticatedUser) {
    const student = await this.prisma.user.findUnique({
      where: { id: actor.id },
      select: { id: true, name: true, schoolId: true, grade: true },
    });
    if (
      actor.role !== "STUDENT" ||
      !student ||
      student.schoolId !== actor.schoolId ||
      !/^(?:grade\s*)?9$/i.test(student.grade?.trim() ?? "")
    )
      throw new ForbiddenException(
        "The Grade 10 selection guide is for your own Grade 9 profile.",
      );
    return student;
  }
  async capabilities() {
    await this.prisma.grade10CombinationChoice.count();
    await this.prisma.student_KJSEA_Result.count();
    return {
      ready: true,
      version: 4,
      catalogue_revision: "2026-list-511",
      catalogue_combinations: await this.prisma.moE_Combination.count(),
      provided_combinations: await this.prisma.moE_Combination.count({
        where: { code: { in: suppliedCombinations.map((c) => c.code) } },
      }),
      results_storage: true,
      verified_combinations: await this.prisma.moE_Combination.count({
        where: { is_verified: true },
      }),
    };
  }
  cleanResults(value: unknown): KjseaResultEntryDto[] {
    const raw = Array.isArray(value)
      ? value
      : value && typeof value === "object"
        ? Object.entries(value).map(([subject, v]) =>
            typeof v === "number"
              ? { subject, percentage: v }
              : { subject, performance_level: v },
          )
        : [];
    return raw.flatMap((r: any) => {
      if (
        typeof r?.subject !== "string" ||
        r.subject.trim().length < 2 ||
        r.subject.length > 100
      )
        return [];
      const percentage =
        typeof r.percentage === "number" &&
        Number.isFinite(r.percentage) &&
        r.percentage >= 0 &&
        r.percentage <= 100
          ? r.percentage
          : undefined;
      const performance_level = kjseaLevels.includes(r.performance_level)
        ? r.performance_level
        : undefined;
      if ((percentage !== undefined) === (performance_level !== undefined))
        return [];
      return [
        {
          subject: r.subject.trim(),
          ...(percentage !== undefined
            ? { percentage }
            : { performance_level }),
        },
      ];
    });
  }
  async results(actor: AuthenticatedUser) {
    const student = await this.assertStudent(actor);
    const record = await this.prisma.student_KJSEA_Result.findUnique({
      where: {
        student_id_school_id: {
          student_id: student.id,
          school_id: student.schoolId,
        },
      },
    });
    return {
      results: this.cleanResults(record?.scores_json),
      source: record?.source ?? null,
      updated_at: record?.updated_at ?? null,
    };
  }
  async profile(actor: AuthenticatedUser) {
    const student = await this.assertStudent(actor);
    const record = await this.prisma.grade10CombinationChoice.findUnique({ where: { student_id: student.id } });
    return this.profilePayload(record);
  }
  async saveProfile(actor: AuthenticatedUser, dto: import("./matcher.dto").SaveDecisionProfileDto) {
    const student = await this.assertStudent(actor);
    const cleanList = (items?: string[]) => (items ?? []).map((item) => item.trim()).filter(Boolean);
    const record = await this.prisma.grade10CombinationChoice.upsert({
      where: { student_id: student.id },
      create: {
        student_id: student.id, school_id: student.schoolId,
        learner_interests: cleanList(dto.learner_interests), learner_aspiration: dto.learner_aspiration?.trim() || null,
        learner_confidence: dto.learner_confidence?.trim() || null, family_hopes: dto.family_hopes?.trim() || null,
        family_questions: dto.family_questions?.trim() || null, support_needs: cleanList(dto.support_needs),
        exploration_actions: cleanList(dto.exploration_actions), decision_status: dto.decision_status ?? "EXPLORING",
        review_date: dto.review_date ? new Date(`${dto.review_date}T00:00:00.000Z`) : null,
      },
      update: {
        learner_interests: cleanList(dto.learner_interests), learner_aspiration: dto.learner_aspiration?.trim() || null,
        learner_confidence: dto.learner_confidence?.trim() || null, family_hopes: dto.family_hopes?.trim() || null,
        family_questions: dto.family_questions?.trim() || null, support_needs: cleanList(dto.support_needs),
        exploration_actions: cleanList(dto.exploration_actions), decision_status: dto.decision_status ?? "EXPLORING",
        review_date: dto.review_date ? new Date(`${dto.review_date}T00:00:00.000Z`) : null,
      },
    });
    return this.profilePayload(record);
  }
  private profilePayload(record: any) {
    return {
      learner_interests: record?.learner_interests ?? [], learner_aspiration: record?.learner_aspiration ?? "",
      learner_confidence: record?.learner_confidence ?? "", family_hopes: record?.family_hopes ?? "",
      family_questions: record?.family_questions ?? "", support_needs: record?.support_needs ?? [],
      exploration_actions: record?.exploration_actions ?? [], decision_status: record?.decision_status ?? "EXPLORING",
      review_date: record?.review_date ? record.review_date.toISOString().slice(0, 10) : "",
      updated_at: record?.updated_at ?? null,
    };
  }
  /** Everything the Grade 10 selection guide shows, worked out from the learner's own saved record. */
  async guide(actor: AuthenticatedUser) {
    const student = await this.assertStudent(actor);
    const [rows, record, saved] = await Promise.all([
      this.catalog(),
      this.prisma.grade10CombinationChoice.findUnique({ where: { student_id: student.id } }),
      this.prisma.student_KJSEA_Result.findUnique({ where: { student_id_school_id: { student_id: student.id, school_id: student.schoolId } } }),
    ]);
    const state = this.guideState(record?.guide_state), results = this.cleanResults(saved?.scores_json);
    const known = new Set(rows.map((r) => r.code));
    // A combination saved in the earlier guide carries over as the first choice.
    const earlier = record?.guide_state ? undefined : rows.find((r) => r.id === record?.combination_id)?.code;
    if (earlier) state.shortlist = [earlier];
    return {
      student: { name: student.name, grade: student.grade },
      items: INTEREST_ITEMS.map((i) => i.text), types: TYPE_INFO, results, ...buildGuide(rows, results, state.answers, state.careers),
      saved: { ...state, shortlist: state.shortlist.filter((c) => known.has(c)), ...this.planText(record) }, updated_at: record?.updated_at ?? null,
    };
  }
  private planText(record: any) {
    const { learner_aspiration, family_hopes, family_questions, review_date } = this.profilePayload(record);
    return { learner_aspiration, family_hopes, family_questions, review_date };
  }
  private guideState(value: unknown) {
    const v = (value && typeof value === "object" ? value : {}) as Record<string, any>, list = (x: unknown) => (Array.isArray(x) ? x : []);
    return {
      answers: list(v.answers) as number[], careers: list(v.careers).filter((id) => CAREERS.some((c) => c.id === id)) as string[], shortlist: list(v.shortlist) as string[],
      schools: list(v.schools) as { slot: number; name: string; code: string; confirmed: boolean; school_id?: string }[], steps_done: list(v.steps_done) as number[],
    };
  }
  async saveGuide(actor: AuthenticatedUser, dto: import("./matcher.dto").SaveGuideDto) {
    const student = await this.assertStudent(actor);
    const record = await this.prisma.grade10CombinationChoice.findUnique({ where: { student_id: student.id } });
    const state = this.guideState(record?.guide_state);
    if (!record?.guide_state && record?.combination_id) {
      const earlier = await this.prisma.moE_Combination.findFirst({ where: { id: record.combination_id }, select: { code: true } });
      if (earlier) state.shortlist = [earlier.code];
    }
    if (dto.schools?.some((s) => s.school_id && !schoolDetail(s.school_id))) throw new BadRequestException("Choose a school from the list, or type its name.");
    if (dto.careers?.some((id) => !CAREERS.some((c) => c.id === id))) throw new BadRequestException("Choose careers from the list.");
    let choice = {};
    if (dto.shortlist) {
      const found = await this.prisma.moE_Combination.findMany({ where: { code: { in: dto.shortlist }, is_verified: true }, select: { id: true, code: true } });
      if (found.length !== dto.shortlist.length) throw new BadRequestException("Choose combinations from the list.");
      // First on the shortlist is the learner's first choice elsewhere in the app. It never changes enrolment.
      choice = { combination_id: found.find((f) => f.code === dto.shortlist![0])?.id ?? null, track_id: null, decision_status: found.length ? "SHORTLISTED" : "EXPLORING" };
    }
    const guide_state = {
      answers: dto.answers ?? state.answers, careers: dto.careers ?? state.careers, shortlist: dto.shortlist ?? state.shortlist, steps_done: dto.steps_done ?? state.steps_done,
      schools: (dto.schools ?? state.schools).map((s) => ({ slot: s.slot, name: (s.school_id && schoolDetail(s.school_id)?.name) || s.name.trim(), code: s.code, confirmed: s.confirmed, ...(s.school_id ? { school_id: s.school_id } : {}) })).filter((s) => s.name || s.code),
    };
    const text = (value?: string) => (value === undefined ? undefined : value.trim() || null);
    const data = {
      school_id: student.schoolId, guide_state, ...choice, learner_aspiration: text(dto.learner_aspiration), family_hopes: text(dto.family_hopes), family_questions: text(dto.family_questions),
      review_date: dto.review_date === undefined ? undefined : dto.review_date ? new Date(`${dto.review_date}T00:00:00.000Z`) : null,
    };
    await this.prisma.grade10CombinationChoice.upsert({ where: { student_id: student.id }, create: { student_id: student.id, ...data }, update: data });
    return this.guide(actor);
  }
  async saveResults(actor: AuthenticatedUser, dto: SaveKjseaResultsDto) {
    const student = await this.assertStudent(actor),
      results = this.cleanResults(dto.results);
    if (
      results.length !== dto.results.length ||
      new Set(results.map((r) => normalized(r.subject))).size !== results.length
    )
      throw new BadRequestException(
        "Enter each subject once, with either a percentage or a reported performance level.",
      );
    const data = {
      school_id: student.schoolId,
      scores_json: results as any,
      source: "SELF_REPORTED",
    };
    const record = await this.prisma.student_KJSEA_Result.upsert({
      where: { student_id: student.id },
      create: { student_id: student.id, ...data },
      update: data,
    });
    return { results, source: record.source, updated_at: record.updated_at };
  }
  async catalog() {
    return this.prisma.moE_Combination.findMany({
      where: { is_verified: true },
      orderBy: { code: "asc" },
    });
  }
  async archive(id: string) {
    const result = await this.prisma.moE_Combination.updateMany({
      where: { id },
      data: { is_verified: false },
    });
    if (!result.count) throw new NotFoundException("Combination not found.");
    return { unpublished: true };
  }
  async importCatalog(dto: ImportCombinationsDto) {
    const rows = checkedCatalog(dto);
    if (dto.dry_run === false && dto.reviewed !== true)
      throw new BadRequestException(
        "Review the official source before publishing its catalogue.",
      );
    if (dto.dry_run !== false)
      return {
        dry_run: true,
        records: rows.length,
        codes: rows.map((r) => r.code),
      };
    await this.prisma.$transaction(
      rows.map((row) =>
        this.prisma.moE_Combination.upsert({
          where: { code: row.code },
          create: row,
          update: row,
        }),
      ),
    );
    return { dry_run: false, imported: rows.length };
  }
  async recommend(actor: AuthenticatedUser, dto: MatchCombinationsDto) {
    const student = await this.assertStudent(actor);
    const [catalog, tracks, report, choice, savedResult] = await Promise.all([
      this.catalog(),
      this.prisma.track.findMany({
        where: { isPublished: true },
        include: { pathway: true },
      }),
      this.prisma.learningCoachReportCard.findFirst({
        where: {
          studentId: student.id,
          schoolId: student.schoolId,
          status: "ANALYZED",
        },
        orderBy: { createdAt: "desc" },
        select: { extractedScores: true },
      }),
      this.prisma.grade10CombinationChoice.findUnique({
        where: { student_id: student.id },
        include: { combination: true, track: { include: { pathway: true } } },
      }),
      this.prisma.student_KJSEA_Result.findUnique({
        where: {
          student_id_school_id: {
            student_id: student.id,
            school_id: student.schoolId,
          },
        },
      }),
    ]);
    const extracted = Array.isArray(report?.extractedScores)
      ? report!.extractedScores
      : [];
    const existing = extracted.flatMap((r: any) =>
      typeof r?.subject === "string" &&
      typeof r?.percentage === "number" &&
      Number.isFinite(r.percentage) &&
      r.percentage >= 0 &&
      r.percentage <= 100
        ? [{ subject: r.subject, percentage: r.percentage }]
        : [],
    );
    const stored = this.cleanResults(savedResult?.scores_json);
    const savedNames = new Set(stored.map((r) => normalized(r.subject)));
    const scores: KjseaResultEntryDto[] = dto.scores ?? [
      ...stored,
      ...existing.filter((r) => !savedNames.has(normalized(r.subject))),
    ];
    if (
      new Set(scores.map((s) => normalized(s.subject))).size !== scores.length
    )
      throw new BadRequestException("Enter each subject once.");
    const target = dto.target_score ?? 60,
      interests = (dto.interests ?? []).map(normalized).filter(Boolean),
      career = normalized(dto.desired_career ?? "");
    const careerTitles = (track: any): string[] =>
      Array.isArray(track?.careers)
        ? track.careers.flatMap((c: any) =>
            typeof c?.title === "string" ? [c.title] : [],
          )
        : [];
    const rank = (
      item: { subjects: string[]; track: string; pathway: string },
      titles: string[],
    ) => {
      const text = normalized(
        [...item.subjects, item.track, item.pathway, ...titles].join(" "),
      );
      return (
        interests.filter((i) => text.includes(i)).length * 100 +
        (career && titles.some((c) => normalized(c).includes(career)) ? 100 : 0)
      );
    };
    const own = await this.evidence?.load(actor, catalog.flatMap((c) => c.subjects)).catch(() => null);
    const strength = (m: { curriculum?: PathwayEvidence }) => m.curriculum?.practice?.percent ?? -1, shared = (m: { curriculum?: PathwayEvidence }) => m.curriculum?.competencies.length ?? 0;
    const matches = catalog
      .map((item) => {
        const related = tracks.filter(
          (t) =>
            pathwayKey(t.pathway.name) === pathwayKey(item.pathway) &&
            relatedTrackNames(item.track).includes(normalized(t.name)),
        );
        const allCareers = [...new Set(related.flatMap(careerTitles))];
        const careers = allCareers
            .sort(
              (a, b) =>
                Number(!!career && normalized(b).includes(career)) -
                Number(!!career && normalized(a).includes(career)),
            )
            .slice(0, 3),
          prep = preparation(item.subjects, scores, target);
        const context = normalized(
            [...item.subjects, item.track, item.pathway, ...careers].join(" "),
          ),
          hits = (dto.interests ?? []).filter(
            (i) => normalized(i) && context.includes(normalized(i)),
          );
        const reason = hits.length
          ? `Connects with your stated interests: ${hits.join(", ")}.`
          : "Explore this reviewed subject set against your interests and school advice.";
        const curriculum = own ? evidenceFor(item.subjects, prep.indicators.map((i) => i.area), own) : null;
        return {
          ...item,
          ...(curriculum ? { curriculum } : {}),
          careers,
          preparation: prep,
          interest_matches: rank(item, careers),
          why_it_matches:
            reason +
            (prep.average === null
              ? " Add junior results to see preparation indicators."
              : ` Available junior preparation indicators average ${prep.average}%.`) +
            (curriculum?.strengths.length ? ` Your marked work is strong in ${curriculum.strengths.join(", ")}.` : ""),
        };
      })
      .sort(
        (a, b) =>
          b.interest_matches - a.interest_matches ||
          (b.preparation.average ?? -1) - (a.preparation.average ?? -1) ||
          strength(b) - strength(a) ||
          shared(b) - shared(a) ||
          a.code.localeCompare(b.code),
      );
    const pathways = tracks
      .map((t) => ({
        id: t.id,
        name: t.name,
        pathway: t.pathway.name,
        description: t.description,
        careers: careerTitles(t).slice(0, 3),
        preparation: preparation(
          Array.isArray(t.requiredSubjects)
            ? t.requiredSubjects.flatMap((r: any) =>
                typeof r?.subject === "string" ? [r.subject] : [],
              )
            : [],
          scores,
          target,
        ),
        interest_matches: rank(
          { subjects: [], track: t.name, pathway: t.pathway.name },
          careerTitles(t),
        ),
      }))
      .sort(
        (a, b) =>
          b.interest_matches - a.interest_matches ||
          (b.preparation.average ?? -1) - (a.preparation.average ?? -1) ||
          a.name.localeCompare(b.name),
      );
    return {
      catalog_count: catalog.length,
      matches: matches.slice(0, 3),
      catalog: matches,
      pathways,
      scores,
      score_source: dto.scores
        ? "manual"
        : stored.length
          ? "saved_kjsea"
          : existing.length
            ? "confirmed_report"
            : "none",
      target_score: target,
      choice,
      advisory:
        "Preparation uses junior subject indicators and your personal target. No universal pass mark, official eligibility or school availability is inferred.",
    };
  }
  async save(actor: AuthenticatedUser, dto: SaveCombinationDto) {
    const student = await this.assertStudent(actor);
    if (Boolean(dto.combination_id) === Boolean(dto.track_id))
      throw new BadRequestException(
        "Select exactly one combination or exploration track.",
      );
    if (
      dto.combination_id &&
      !(await this.prisma.moE_Combination.findFirst({
        where: { id: dto.combination_id, is_verified: true },
      }))
    )
      throw new NotFoundException("Source-reviewed combination not found.");
    if (
      dto.track_id &&
      !(await this.prisma.track.findFirst({
        where: { id: dto.track_id, isPublished: true },
      }))
    )
      throw new NotFoundException("Published exploration track not found.");
    const data = {
      school_id: student.schoolId,
      combination_id: dto.combination_id ?? null,
      track_id: dto.track_id ?? null,
    };
    // A planning shortlist never changes enrolled electives, grade or placement.
    return this.prisma.grade10CombinationChoice.upsert({
      where: { student_id: student.id },
      create: { student_id: student.id, ...data },
      update: data,
      include: { combination: true, track: true },
    });
  }
}
