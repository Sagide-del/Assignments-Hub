import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma, Role } from "@prisma/client";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { PrismaService } from "../prisma/prisma.service";
import { gradeNumber, MathematicsSelection } from "./student-scope.policy";

export const RECONCILIATION_ISSUES = ["UNRESOLVED", "STEM_WITH_ESSENTIAL", "NOT_CONFIRMED", "NONE"] as const;
export interface ReconciliationQuery {
  page: number;
  schoolId?: number;
  issue?: (typeof RECONCILIATION_ISSUES)[number];
  search?: string;
}
const INDEPENDENT_SCHOOL = "INDEPENDENT";
export interface BulkItem { student_id: number; expectedVersion: number }

/**
 * Records which mathematics subject a senior learner takes. Schools record it for
 * their learners; independent learners choose their own. Nothing is inferred from
 * pathway. STEM learners with Essential are reported for checking, not refused:
 * no published KICD or ministry rule has been verified (docs/MATHEMATICS_SELECTION.md).
 */
@Injectable()
export class MathematicsService {
  constructor(private readonly db: PrismaService) {}

  async current(actor: AuthenticatedUser) {
    const user = await this.db.user.findFirst({
      where: { id: actor.id, schoolId: actor.schoolId, role: Role.STUDENT },
      include: { mathematicsSelection: true, school: { select: { code: true } } },
    });
    const grade = gradeNumber(user?.grade);
    if (!user) throw new ForbiddenException("Student profile not found.");
    const row = user.mathematicsSelection;
    return {
      required: !!grade && grade >= 10,
      selection: row?.selection ?? "PENDING_SELECTION",
      set_by_school: !!row?.verified,
      can_choose: user.school.code === INDEPENDENT_SCHOOL,
      version: row?.version ?? 0,
      options: ["CORE_MATHEMATICS", "ESSENTIAL_MATHEMATICS"],
    };
  }

  async choose(actor: AuthenticatedUser, selection: MathematicsSelection, expectedVersion: number) {
    await this.save(actor.id, actor, selection, expectedVersion);
    return this.current(actor);
  }

  async correct(studentId: number, actor: AuthenticatedUser, selection: MathematicsSelection, expectedVersion: number, reason: string) {
    if (reason.trim().length < 5) throw new BadRequestException("Give a reason for this change.");
    const row = await this.save(studentId, actor, selection, expectedVersion, reason.trim());
    return { student_id: studentId, selection: row.selection, version: row.version };
  }

  /** One reason for many learners. Each is saved or skipped on its own, and every skip is reported. */
  async correctMany(items: BulkItem[], actor: AuthenticatedUser, selection: MathematicsSelection, reason: string) {
    if (reason.trim().length < 5) throw new BadRequestException("Give a reason for this change.");
    if (new Set(items.map((i) => i.student_id)).size !== items.length)
      throw new BadRequestException("A learner is listed more than once.");
    const updated: number[] = [], skipped: { student_id: number; reason: string }[] = [];
    for (const item of items)
      try {
        await this.save(item.student_id, actor, selection, item.expectedVersion, reason.trim());
        updated.push(item.student_id);
      } catch (e) {
        if (!(e instanceof HttpException) || e instanceof ForbiddenException) throw e;
        skipped.push({ student_id: item.student_id, reason: e.message });
      }
    return { selection, updated, skipped };
  }

  private save(studentId: number, actor: AuthenticatedUser, selection: MathematicsSelection, expectedVersion: number, reason?: string) {
    const learner = actor.role === Role.STUDENT;
    if (!learner && actor.role !== Role.SCHOOL_ADMIN && actor.role !== Role.PLATFORM_ADMIN)
      throw new ForbiddenException("Only school or platform administrators can correct this.");
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "users" WHERE id = ${studentId} FOR UPDATE`;
      const user = await tx.user.findFirst({
        where: {
          id: studentId, role: Role.STUDENT, isActive: true,
          ...(actor.role === Role.PLATFORM_ADMIN ? {} : { schoolId: actor.schoolId }),
        },
        include: { mathematicsSelection: true, school: { select: { code: true } } },
      });
      if (!user) throw new NotFoundException("Learner not found.");
      const before = user.mathematicsSelection;
      if ((gradeNumber(user.grade) ?? 0) < 10)
        throw new BadRequestException("Mathematics is chosen only in Grades 10–12.");
      if (learner && user.school.code !== INDEPENDENT_SCHOOL)
        throw new ForbiddenException("Your school records your mathematics subject. Ask your school to set or change it.");
      if ((before?.version ?? 0) !== expectedVersion)
        throw new ConflictException("This record changed. Reload it and try again.");
      if (learner && selection === "PENDING_SELECTION")
        throw new BadRequestException("Choose Core or Essential Mathematics.");
      const source = actor.role as "SCHOOL_ADMIN" | "PLATFORM_ADMIN" | "STUDENT";
      const by = source === "STUDENT" ? "LEARNER" : source;
      const data = { selection, source: by, verified: !learner } as const;
      const saved = await tx.seniorMathematicsSelection.upsert({
        where: { student_id: studentId },
        create: { student_id: studentId, ...data },
        update: { ...data, version: { increment: 1 } },
      });
      await tx.seniorMathematicsEvent.create({
        data: {
          student_id: studentId, from_selection: before?.selection ?? "PENDING_SELECTION",
          to_selection: selection, source: by, reason, actor_id: actor.id,
        },
      });
      return saved;
    });
  }

  /** Read-only. It lists what needs a decision; it changes no learner record. */
  async reconciliation(q: ReconciliationQuery, actor: AuthenticatedUser) {
    const schoolId = actor.role === Role.PLATFORM_ADMIN ? q.schoolId : actor.schoolId;
    const rows = Prisma.sql`
      -- Pathway follows StudentScopeService: profile first, then the active track.
      SELECT u.id AS student_id, u.name, u.admission_number AS admission_number, u.school_id, s.name AS school,
        'Grade ' || g.n AS grade, p.pathway, coalesce(m.selection::text, 'PENDING_SELECTION') AS selection,
        m.source::text AS source, coalesce(m.version, 0) AS version,
        CASE
          WHEN coalesce(m.selection::text, 'PENDING_SELECTION') = 'PENDING_SELECTION' THEN 'UNRESOLVED'
          WHEN m.selection = 'ESSENTIAL_MATHEMATICS' AND lower(btrim(p.pathway)) = 'stem' THEN 'STEM_WITH_ESSENTIAL'
          WHEN NOT m.verified AND s.code <> 'INDEPENDENT' THEN 'NOT_CONFIRMED'
          ELSE 'NONE' END AS issue
      FROM users u
      JOIN schools s ON s.id = u.school_id
      CROSS JOIN LATERAL (SELECT substring(btrim(u.grade) FROM '^(?:[Gg][Rr][Aa][Dd][Ee]\\s*)?(1[0-2])$') AS n) g
      LEFT JOIN senior_mathematics_selection m ON m.student_id = u.id
      LEFT JOIN LATERAL (SELECT coalesce(
        (SELECT nullif(btrim(sp.pathway), '') FROM student_profiles sp WHERE sp.user_id = u.id),
        (SELECT pw.name FROM student_pathway_selections x JOIN tracks t ON t.id = x.track_id JOIN pathways pw ON pw.id = t.pathway_id
          WHERE x.student_id = u.id AND x.is_active ORDER BY x."createdAt" DESC LIMIT 1)) AS pathway) p ON TRUE
      WHERE u.role = 'STUDENT' AND u.is_active AND g.n IS NOT NULL
        AND ${schoolId ? Prisma.sql`u.school_id = ${schoolId}` : Prisma.sql`TRUE`}`;
    const term = q.search?.trim();
    const filtered = Prisma.sql`SELECT * FROM (${rows}) r WHERE ${q.issue ? Prisma.sql`issue = ${q.issue}` : Prisma.sql`TRUE`}
      AND ${term ? Prisma.sql`(position(lower(${term}) IN lower(name)) > 0 OR position(lower(${term}) IN lower(coalesce(admission_number, ''))) > 0)` : Prisma.sql`TRUE`}`;
    const pageSize = 50;
    const [summary, [count], items, unlabelled] = await Promise.all([
      this.db.$queryRaw<{ selection: string; issue: string; learners: number }[]>`
        SELECT selection, issue, count(*)::integer AS learners FROM (${rows}) r GROUP BY 1, 2 ORDER BY 1, 2`,
      this.db.$queryRaw<{ total: number }[]>`SELECT count(*)::integer AS total FROM (${filtered}) f`,
      this.db.$queryRaw<unknown[]>`${filtered} ORDER BY school_id, grade, name, student_id LIMIT ${pageSize} OFFSET ${(q.page - 1) * pageSize}`,
      // Existing senior assignments that never said which mathematics they are. Reported, never relabelled.
      this.db.$queryRaw<{ form: string; assignments: number }[]>`
        SELECT CASE WHEN lower(subject) LIKE 'core%' THEN 'CORE' WHEN lower(subject) LIKE 'essential%' THEN 'ESSENTIAL' ELSE 'UNSPECIFIED' END AS form,
          count(*)::integer AS assignments
        FROM assignments WHERE lower(subject) ~ '^\\s*(core |essential )?math' AND grade ~* '^\\s*(grade\\s*)?1[0-2]\\s*$'
          AND ${schoolId ? Prisma.sql`school_id = ${schoolId}` : Prisma.sql`TRUE`} GROUP BY 1 ORDER BY 1`,
    ]);
    return { page: q.page, pageSize, total: count.total, summary, assignments: unlabelled, items };
  }

  async history(studentId: number, actor: AuthenticatedUser) {
    const learner = await this.db.user.findFirst({
      where: { id: studentId, role: Role.STUDENT, ...(actor.role === Role.PLATFORM_ADMIN ? {} : { schoolId: actor.schoolId }) },
      select: { id: true },
    });
    if (!learner) throw new NotFoundException("Learner not found.");
    return this.db.seniorMathematicsEvent.findMany({ where: { student_id: studentId }, orderBy: { id: "desc" }, take: 100 });
  }
}
