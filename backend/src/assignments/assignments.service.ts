import { schoolPeriod } from "../workspace/school-periods";
import { periodWindow } from "../workspace/publication-schedule";
import { asShown, assignmentStream, chosenLearners, inClass, openToLearner, submissionScope } from "../teacher-scope/scope";
import { BadRequestException, ForbiddenException, Injectable, Optional, Logger, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import { CurriculumGroundingService } from "../curriculum-registry/grounding.service";
import { PrismaService } from '../prisma/prisma.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { UpdateAssignmentDto } from './dto/update-assignment.dto';
import { AssignmentJsonDto, ExamQuestionDto } from './dto/assignment-json.dto';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { Role } from '../common/enums/role.enum';
import {
  AssignmentKind,
  AssignmentType,
  Prisma,
  QuestionType,
  SubscriptionStatus,
} from '@prisma/client';
import { SmsService } from '../sms/sms.service';
import { normalizeGrade } from '../common/utils/grade.util';
import { AssignmentDeliveryService } from '../assignment-delivery/assignment-delivery.service';

@Injectable()
export class AssignmentsService {
  private readonly logger = new Logger(AssignmentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly smsService: SmsService,
    private readonly delivery: AssignmentDeliveryService,
    @Optional() private readonly curriculum?: CurriculumGroundingService,
  ) {}

  async create(dto: CreateAssignmentDto, actor: AuthenticatedUser) {
    return this.createForSchool(dto, actor, actor.schoolId);
  }

  async createIndependent(dto: CreateAssignmentDto, actor: AuthenticatedUser) {
    const school = await this.getIndependentSchool();
    return this.createForSchool(dto, actor, school.id);
  }

  async createPlatformPublished(
    dto: CreateAssignmentDto,
    actor: AuthenticatedUser,
    schoolId: number,
    tx: Prisma.TransactionClient,
  ) {
    if (actor.role !== Role.PLATFORM_ADMIN) {
      throw new ForbiddenException('Only Platform Admin can publish bank content to another school.');
    }
    const school = await tx.school.findUnique({ where: { id: schoolId }, select: { id: true } });
    if (!school) throw new NotFoundException('Publication school not found.');
    return this.createForSchool({ ...dto, notifyParents: false }, actor, schoolId, tx);
  }

  async findIndependent(actor: AuthenticatedUser) {
    const school = await this.getIndependentSchool();
    return this.findAll(actor, school.id);
  }

  private async createForSchool(
    dto: CreateAssignmentDto,
    actor: AuthenticatedUser,
    schoolId: number,
    tx: Prisma.TransactionClient = this.prisma,
  ) {
    if (actor.role === Role.TEACHER) dto = { ...dto, targetStream: (await assignmentStream(this.prisma, actor, dto)) ?? undefined };
    this.validateQuestionConfigs(dto.questions);
    const rubricTotal = dto.rubric?.reduce((sum, c) => sum + (c.points || 0), 0) ?? 0;
    const traced = (dto.questions ?? []).flatMap((q) => q.curriculumReference ?? []);
    if (traced.length) await this.curriculum?.assertNoneOutdated("form_question", traced);
    const setting = await this.setting(dto, actor, schoolId);
    if (setting?.due && !dto.dueDate) dto = { ...dto, dueDate: setting.due };
    // Normalize free-text grade input ("12", "grade12") to the canonical
    // "Grade 12" format that AssignmentsService.findAll's exact-match
    // `grade: actor.grade` filter (and User.grade) use — otherwise a
    // published assignment can silently never show up for any student.
    const grade = normalizeGrade(dto.grade) ?? dto.grade;

    const learners = dto.learnerIds ? await chosenLearners(this.prisma, actor, dto.learnerIds, { ...dto, grade, schoolId }) : null;
    const saved = await tx.assignment.create({
      data: {
        schoolId,
        // Saved together with the assignment, so it is never open to the whole class for a moment.
        ...(setting ? { setting: { create: { purpose: setting.purpose, period_id: setting.period_id, resource_id: dto.libraryResourceId, individual: !!learners, released: !!learners && (dto.isPublished ?? true) } } } : {}),
        ...(learners ? { recipients: { create: learners.map((student_id) => ({ student_id })) } } : {}),
        title: dto.title,
        description: dto.description,
        subject: dto.subject,
        grade,
        targetClass: dto.targetClass?.trim() || undefined,
        targetStream: dto.targetStream?.trim() || undefined,
        type: dto.type,
        kind: dto.kind,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
        maxPoints: dto.maxPoints ?? 100,
        timeAllowedMinutes: dto.timeAllowedMinutes,
        isPublished: !learners && (dto.isPublished ?? true),
        publishDate: dto.publishDate ? new Date(dto.publishDate) : undefined,
        resources: dto.resources && dto.resources.length ? dto.resources : undefined,
        attachments: dto.attachments && dto.attachments.length ? (dto.attachments as any) : undefined,
        createdById: actor.id,
        // Nested create: Prisma writes the assignment + its questions +
        // rubric in a single transaction, so a validation failure on any
        // one of them rolls the whole thing back rather than leaving a
        // half-created assignment.
        questions: dto.questions?.length
          ? {
              create: dto.questions.map((q, index) => ({
                questionText: q.questionText,
                contentHtml: q.contentHtml,
                questionType: q.questionType ?? QuestionType.ESSAY,
                options: q.options && q.options.length ? (q.options as any) : undefined,
                config: q.config ? (q.config as any) : undefined,
                correctAnswer: q.correctAnswer,
                points: q.points ?? 10,
                order: q.order ?? index,
                hint: q.hint,
                explanation: q.explanation,
              })),
            }
          : undefined,
        rubric: dto.rubric?.length
          ? { create: { criteria: dto.rubric as any, totalPoints: rubricTotal } }
          : undefined,
      },
      include: { questions: { orderBy: { order: 'asc' } }, rubric: true },
    });
    const assignment = asShown(saved, learners ? { individual: true, released: dto.isPublished ?? true } : null);
    if (traced.length)
      await this.curriculum?.carry(
        dto.questions!.flatMap((q, index) => {
          const saved = assignment.questions.find((s) => s.order === (q.order ?? index) && s.questionText === q.questionText);
          return q.curriculumReference && saved ? [{ kind: "form_question" as const, id: q.curriculumReference, to: saved.id }] : [];
        }),
        actor.id,
        tx,
      );
    if (dto.libraryResourceId)
      await this.curriculum?.carry(assignment.questions.flatMap((q) => (dto.questions!.some((d, i) => d.curriculumReference && (d.order ?? i) === q.order) ? [] : [{ kind: "document" as const, id: dto.libraryResourceId!, to: q.id }])), actor.id, tx);

    if (dto.notifyParents && assignment.isPublished) {
      this.notifyParentsOfNewAssignment(assignment, actor.id);
    }

    return assignment;
  }

  /** Checks what the work is for, and that a published activity is one this account could have opened. */
  private async setting(dto: CreateAssignmentDto, actor: AuthenticatedUser, schoolId: number) {
    if (dto.libraryResourceId) {
      const now = new Date();
      const found = await this.prisma.personalResource.findFirst({
        where: {
          id: dto.libraryResourceId, review_status: 'APPROVED',
          publications: { some: { publish_at: { lte: now }, OR: [{ expires_at: null }, { expires_at: { gt: now } }], AND: [{ OR: [{ school_id: null }, { school_id: actor.schoolId }] }] } },
        },
        select: { id: true },
      });
      // A teacher may also give a class a document they wrote themselves.
      const own = found ? null : await this.prisma.personalResource.findFirst({ where: { id: dto.libraryResourceId, owner_id: actor.id, review_status: null }, select: { id: true } });
      if (!own && (!found || !this.curriculum?.flag('CURRICULUM_PUBLISHING_ENABLED'))) throw new BadRequestException('This activity is no longer published.');
      await this.curriculum?.assertNoneOutdated('document', [dto.libraryResourceId]);
    }
    if (dto.periodId && dto.purpose !== 'HOLIDAY') throw new BadRequestException('Only holiday work belongs to a holiday.');
    const purpose = dto.purpose ?? (dto.libraryResourceId ? 'PRACTICAL' : undefined);
    if (!purpose) {
      if (dto.learnerIds) throw new BadRequestException('Say what this work for chosen learners is for.');
      return null;
    }
    const period = dto.periodId ? await schoolPeriod(this.prisma, dto.periodId, schoolId) : null;
    if (dto.periodId && period?.kind !== 'HOLIDAY') throw new BadRequestException('Choose a holiday from the academic calendar.');
    // The end of the last day in Kenya.
    return { purpose, period_id: period?.id, due: period ? new Date(periodWindow(period).end.getTime() - 1000).toISOString() : undefined };
  }

  private getIndependentSchool() {
    return this.prisma.school.upsert({
      where: { code: 'INDEPENDENT' },
      create: {
        name: 'Independent Students',
        code: 'INDEPENDENT',
        subscriptionStatus: SubscriptionStatus.ACTIVE,
      },
      update: {},
    });
  }

  private validateQuestionConfigs(questions: CreateAssignmentDto['questions']) {
    for (const [index, question] of (questions ?? []).entries()) {
      const label = `Question ${index + 1}`;
      if (question.questionType === QuestionType.NUMERIC) {
        const numeric = (question.config as { numeric?: Record<string, unknown> } | undefined)?.numeric;
        const acceptedValue = numeric?.acceptedValue;
        const tolerance = numeric?.tolerance;
        const significantFigures = numeric?.significantFigures;
        if (typeof acceptedValue !== 'number' || !Number.isFinite(acceptedValue)) {
          throw new BadRequestException(`${label}: numeric acceptedValue must be a valid number`);
        }
        if (tolerance !== undefined && (typeof tolerance !== 'number' || tolerance < 0)) {
          throw new BadRequestException(`${label}: numeric tolerance must be at least 0`);
        }
        if (
          significantFigures !== undefined &&
          (typeof significantFigures !== 'number' ||
            !Number.isInteger(significantFigures) ||
            significantFigures < 1)
        ) {
          throw new BadRequestException(`${label}: significantFigures must be a positive integer`);
        }
      }

      if (question.questionType === QuestionType.SHORT_ANSWER) {
        const shortAnswer = (question.config as { shortAnswer?: Record<string, unknown> } | undefined)?.shortAnswer;
        const keywords = shortAnswer?.keywords;
        const passThreshold = shortAnswer?.passThreshold;
        if (
          !Array.isArray(keywords) ||
          keywords.length === 0 ||
          keywords.some((keyword) => typeof keyword !== 'string' || !keyword.trim())
        ) {
          throw new BadRequestException(`${label}: short answer keywords are required`);
        }
        if (
          passThreshold !== undefined &&
          (typeof passThreshold !== 'number' || passThreshold <= 0 || passThreshold > 1)
        ) {
          throw new BadRequestException(`${label}: passThreshold must be greater than 0 and at most 1`);
        }
      }
    }
  }

  // Fire-and-forget: SMS every parent (with a phone on file) of a student in
  // this grade that a new assignment was posted. Errors are logged, never
  // thrown — a flaky SMS gateway must never fail or delay assignment
  // creation for the teacher.
  private notifyParentsOfNewAssignment(
    assignment: {
      id: number;
      schoolId: number;
      title: string;
      subject: string;
      grade: string;
      targetClass: string | null;
      targetStream: string | null;
      dueDate: Date | null;
    },
    sentById: number,
  ) {
    this.smsService
      .getStudentRecipients(
        assignment.schoolId,
        assignment.grade,
        assignment.targetClass,
        assignment.targetStream,
        undefined,
        assignment.id,
      )
      .then((recipients) =>
        this.smsService.notifyNewAssignment({
          schoolId: assignment.schoolId,
          assignmentId: assignment.id,
          assignmentTitle: assignment.title,
          subject: assignment.subject,
          grade: assignment.grade,
          dueDate: assignment.dueDate,
          recipients,
          sentById,
        }),
      )
      .catch((err) => this.logger.error('Failed to send new-assignment SMS:', err?.message || err));
  }

  async findAll(actor: AuthenticatedUser, schoolId?: number) {
    return this.findAllForStudentKind(actor, schoolId, AssignmentKind.STANDARD);
  }

  async findKcse(actor: AuthenticatedUser) {
    return this.findAllForStudentKind(actor, undefined, AssignmentKind.KCSE_PAPER);
  }

  private async findAllForStudentKind(
    actor: AuthenticatedUser,
    schoolId: number | undefined,
    studentKind: AssignmentKind,
  ) {
    const targetSchoolId = actor.role === Role.PLATFORM_ADMIN ? schoolId : actor.schoolId;
    const isStudent = actor.role === Role.STUDENT;
    const studentProfile = isStudent
      ? await this.prisma.studentProfile.findUnique({
          where: { userId: actor.id },
          select: { className: true, stream: true },
        })
      : null;

    const assignments = await this.prisma.assignment.findMany({
      where: {
        schoolId: targetSchoolId,
        // A teacher's workspace is intentionally focused on assignments
        // they own. School admins retain the complete school-wide view.
        ...(actor.role === Role.TEACHER ? { createdById: actor.id } : {}),
        // Students only see assignments for their own grade. If a student
        // has no grade on file yet, fall back to showing everything for
        // their school rather than hiding all assignments.
        ...(isStudent && actor.grade ? { grade: actor.grade } : {}),
        ...(isStudent ? { kind: studentKind } : {}),
        // Staff (teacher/admin) see everything they own, including drafts
        // and not-yet-published assignments, so they can manage them.
        // Students only ever see published + already-released assignments.
        ...(isStudent
          ? {
              OR: [{ publishDate: null }, { publishDate: { lte: new Date() } }],
              AND: [
                openToLearner(actor.id),
                inClass(studentProfile?.className ? [studentProfile.className] : []),
                {
                  OR: [
                    { targetStream: null },
                    ...(studentProfile?.stream
                      ? [{ targetStream: studentProfile.stream }]
                      : []),
                  ],
                },
              ],
            }
          : {}),
      },
      include: {
        _count: { select: { questions: true, submissions: actor.role === Role.TEACHER ? { where: await submissionScope(this.prisma, actor) } : true } },
        deliveryConfig: { select: { enabled: true, questionCount: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    // CMS mastery retries are private to their learner. A stream/class match
    // alone must never reveal another learner's retry set in the regular
    // assignment catalogue.
    const scopedAssignments = isStudent
      ? assignments.filter((assignment) => {
          const raw = assignment.rawJson as Record<string, unknown> | null;
          return !raw?.cms_mastery || raw.cms_student_id === actor.id;
        })
      : assignments;
    const visibleAssignments = actor.isIndependentTrial ? scopedAssignments.slice(0, 1) : scopedAssignments;
    const settings = new Map((visibleAssignments.length ? await this.prisma.assignmentSetting.findMany({ where: { assignment_id: { in: visibleAssignments.map((a) => a.id) } }, include: { period: { select: { name: true } }, assignment: { select: { _count: { select: { recipients: true } } } } } }) : [])
      .map((s) => [s.assignment_id, { stored: s, shown: { purpose: s.purpose, ...(s.individual && !isStudent ? { learnerCount: s.assignment._count.recipients } : {}), ...(s.period ? { periodName: s.period.name } : {}) } }]));
    return visibleAssignments.map((assignment) => ({
      ...asShown(assignment, settings.get(assignment.id)?.stored),
      ...settings.get(assignment.id)?.shown,
      _count: {
        ...assignment._count,
        questions:
          isStudent && assignment.deliveryConfig?.enabled
            ? assignment.deliveryConfig.questionCount
            : assignment._count.questions,
      },
    }));
  }

  async findOne(id: number, actor: AuthenticatedUser) {
    const found = await this.prisma.assignment.findUnique({
      where: { id },
      // `sections` is metadata only (id/name/description/order) — NOT a
      // nested `questions` include, deliberately, so there is exactly one
      // place a question (and its correctAnswer) lives in the response:
      // the flat `questions` array below. The frontend groups those by
      // `sectionId` against this `sections` list itself. Two copies of the
      // same question would double the surface area stripAnswersForStudent
      // has to cover — trivial to get right today, easy to get wrong in six
      // months.
      include: {
        questions: { orderBy: { order: 'asc' } },
        sections: { orderBy: { order: 'asc' } },
        rubric: true,
        deliveryConfig: true,
        setting: { select: { individual: true, released: true } },
        recipients: { select: { student: { select: { id: true, name: true } } } },
        _count: { select: { questions: true, submissions: actor.role === Role.TEACHER ? { where: await submissionScope(this.prisma, actor) } : true } },
      },
    });
    if (!found) throw new NotFoundException('Assignment not found');
    const { setting, recipients, ...stored } = found, assignment = asShown(stored, setting);
    this.assertSameTenant(assignment.schoolId, actor);

    if (actor.role === Role.TEACHER && assignment.createdById !== actor.id) {
      throw new NotFoundException('Assignment not found');
    }

    if (actor.role === Role.STUDENT) {
      const studentProfile = await this.prisma.studentProfile.findUnique({
        where: { userId: actor.id },
        select: { className: true, stream: true },
      });
      const unavailable =
        !assignment.isPublished ||
        (assignment.publishDate && assignment.publishDate > new Date()) ||
        (actor.grade && assignment.grade !== actor.grade) ||
        (setting?.individual && !recipients.some((r) => r.student.id === actor.id)) ||
        !this.matchesStudentScope(assignment, studentProfile) ||
        ((assignment.rawJson as Record<string, unknown> | null)?.cms_mastery === true &&
          (assignment.rawJson as Record<string, unknown> | null)?.cms_student_id !== actor.id);
      if (unavailable) throw new NotFoundException('Assignment not found');
      await this.assertIndependentTrialCanAccess(assignment.id, actor);
      const delivered = await this.delivery.questionsForStudent(assignment, actor.id);
      return this.stripAnswersForStudent({
        ...assignment,
        maxPoints: delivered.totalPoints,
        questions: delivered.questions,
        _count: { ...assignment._count, questions: delivered.questions.length },
      });
    }

    return setting?.individual ? { ...assignment, learners: recipients.map((r) => r.student) } : assignment;
  }

  private async assertIndependentTrialCanAccess(assignmentId: number, actor: AuthenticatedUser) {
    if (!actor.isIndependentTrial) return;

    const starterAssignment = await this.prisma.assignment.findFirst({
      where: {
        schoolId: actor.schoolId,
        grade: actor.grade ?? undefined,
        kind: AssignmentKind.STANDARD,
        AND: [openToLearner(actor.id)],
        OR: [{ publishDate: null }, { publishDate: { lte: new Date() } }],
      },
      select: { id: true },
      orderBy: { createdAt: 'desc' },
    });

    if (!starterAssignment || starterAssignment.id !== assignmentId) {
      throw new NotFoundException('This assignment is not included in your starter trial');
    }
  }

  async findQuestions(id: number, actor: AuthenticatedUser) {
    const assignment = await this.findOne(id, actor);
    return assignment.questions;
  }

  // ==========================================================================
  // JSON exam upload (POST /assignments/from-json, POST /assignments/validate)
  // ==========================================================================
  // See dto/assignment-json.dto.ts for the full schema this validates against
  // and assignment_template.json / grade7_mathematics_exam.json for worked
  // examples.

  /**
   * Runs BOTH layers of validation on a raw (untyped, straight from
   * JSON.parse) upload in one pass, so the upload UI can show every problem
   * at once instead of a teacher fixing one typo, re-uploading, hitting the
   * next one, and so on:
   *   1. Basic well-formedness via class-validator (right types, required
   *      fields present, string lengths, enum values) — same rules
   *      @Body() would enforce automatically on a typed DTO, just collected
   *      instead of thrown on the first failure.
   *   2. Structural/semantic rules that depend on `type` (e.g. MULTIPLE_CHOICE
   *      needs options + a correctAnswer that matches one of them) — these
   *      can't be expressed as class-validator decorators because the shape
   *      of `options`/`correctAnswer` is different for every question type.
   * Used by both POST /assignments/validate (preview only) and
   * POST /assignments/from-json (validate-then-create), so the two can never
   * disagree about what's valid.
   */
  async validateExamJsonRaw(raw: unknown): Promise<{
    valid: boolean;
    errors: string[];
    computedTotalMarks: number;
    dto: AssignmentJsonDto;
  }> {
    const dto = plainToInstance(AssignmentJsonDto, raw ?? {});
    const classErrors = await validate(dto, { whitelist: true, forbidNonWhitelisted: false });
    const errors = this.flattenValidationErrors(classErrors);

    let computedTotalMarks = 0;
    // Only attempt the structural walk if `sections` is at least an array —
    // otherwise a malformed top-level payload (e.g. sections: "oops") would
    // throw trying to iterate it, rather than surfacing as a clean error.
    if (Array.isArray(dto.sections)) {
      const structural = this.validateExamStructure(dto);
      errors.push(...structural.errors);
      computedTotalMarks = structural.computedTotalMarks;
    } else {
      errors.push('sections: must be an array of at least one section.');
    }

    return { valid: errors.length === 0, errors, computedTotalMarks, dto };
  }

  private flattenValidationErrors(errors: ValidationError[], pathPrefix = ''): string[] {
    const messages: string[] = [];
    for (const err of errors) {
      const path = pathPrefix ? `${pathPrefix}.${err.property}` : err.property;
      if (err.constraints) {
        messages.push(...Object.values(err.constraints).map((m) => `${path}: ${m}`));
      }
      if (err.children?.length) {
        messages.push(...this.flattenValidationErrors(err.children, path));
      }
    }
    return messages;
  }

  private validateExamStructure(dto: AssignmentJsonDto): { errors: string[]; computedTotalMarks: number } {
    const errors: string[] = [];
    let computedTotalMarks = 0;

    if (!dto.sections || dto.sections.length === 0) {
      errors.push('sections: at least one section is required.');
      return { errors, computedTotalMarks };
    }

    dto.sections.forEach((section, sIndex) => {
      const sLabel = `Section ${sIndex + 1} ("${section?.name ?? 'untitled'}")`;
      if (!section?.questions || section.questions.length === 0) {
        errors.push(`${sLabel}: must contain at least one question.`);
        return;
      }

      section.questions.forEach((q, qIndex) => {
        const qLabel = `${sLabel}, Question ${qIndex + 1}`;
        computedTotalMarks += q?.points || 0;

        if (!q?.questionText?.trim()) {
          errors.push(`${qLabel}: questionText is required.`);
        }
        if (!q?.points || q.points < 1) {
          errors.push(`${qLabel}: points must be at least 1.`);
        }

        switch (q?.type) {
          case QuestionType.MULTIPLE_CHOICE: {
            const options = Array.isArray(q.options) ? (q.options as string[]) : null;
            if (!options || options.length < 2) {
              errors.push(`${qLabel}: MULTIPLE_CHOICE needs an "options" array with at least 2 choices.`);
            } else if (options.length > 8) {
              errors.push(`${qLabel}: MULTIPLE_CHOICE supports at most 8 options.`);
            }
            if (typeof q.correctAnswer !== 'string' || !q.correctAnswer) {
              errors.push(`${qLabel}: needs a "correctAnswer" string.`);
            } else if (options && !options.includes(q.correctAnswer)) {
              errors.push(`${qLabel}: correctAnswer "${q.correctAnswer}" must exactly match one of the options.`);
            }
            break;
          }
          case QuestionType.TRUE_FALSE: {
            const ans = typeof q.correctAnswer === 'string' ? q.correctAnswer.toLowerCase() : '';
            if (ans !== 'true' && ans !== 'false') {
              errors.push(`${qLabel}: TRUE_FALSE needs correctAnswer to be "true" or "false".`);
            }
            break;
          }
          case QuestionType.FILL_BLANK: {
            if (typeof q.correctAnswer !== 'string' || !q.correctAnswer.trim()) {
              errors.push(`${qLabel}: FILL_BLANK needs a non-empty "correctAnswer" string.`);
            }
            break;
          }
          case QuestionType.NUMERIC: {
            const numeric = (q.config as { numeric?: Record<string, unknown> } | undefined)?.numeric;
            const acceptedValue = numeric?.acceptedValue;
            const tolerance = numeric?.tolerance;
            const significantFigures = numeric?.significantFigures;
            if (typeof acceptedValue !== 'number' || !Number.isFinite(acceptedValue)) {
              errors.push(`${qLabel}: NUMERIC needs config.numeric.acceptedValue as a valid number.`);
            }
            if (tolerance !== undefined && (typeof tolerance !== 'number' || tolerance < 0)) {
              errors.push(`${qLabel}: NUMERIC tolerance must be a number greater than or equal to 0.`);
            }
            if (
              significantFigures !== undefined &&
              (typeof significantFigures !== 'number' ||
                !Number.isInteger(significantFigures) ||
                significantFigures < 1)
            ) {
              errors.push(`${qLabel}: NUMERIC significantFigures must be a positive integer.`);
            }
            break;
          }
          case QuestionType.SHORT_ANSWER: {
            const shortAnswer = (q.config as { shortAnswer?: Record<string, unknown> } | undefined)?.shortAnswer;
            const keywords = shortAnswer?.keywords;
            const passThreshold = shortAnswer?.passThreshold;
            if (
              !Array.isArray(keywords) ||
              keywords.length === 0 ||
              keywords.some((keyword) => typeof keyword !== 'string' || !keyword.trim())
            ) {
              errors.push(`${qLabel}: SHORT_ANSWER needs at least one keyword in config.shortAnswer.keywords.`);
            }
            if (
              passThreshold !== undefined &&
              (typeof passThreshold !== 'number' || passThreshold <= 0 || passThreshold > 1)
            ) {
              errors.push(`${qLabel}: SHORT_ANSWER passThreshold must be greater than 0 and at most 1.`);
            }
            break;
          }
          case QuestionType.MATCHING: {
            const opts = q.options as { left?: string[]; right?: string[] } | undefined;
            const leftOk = opts && Array.isArray(opts.left) && opts.left.length > 0;
            const rightOk = opts && Array.isArray(opts.right) && opts.right.length === opts.left?.length;
            if (!leftOk || !rightOk) {
              errors.push(`${qLabel}: MATCHING needs options.left and options.right arrays of equal, non-zero length.`);
            }
            if (!q.correctAnswer || typeof q.correctAnswer !== 'object' || Array.isArray(q.correctAnswer)) {
              errors.push(`${qLabel}: MATCHING needs a correctAnswer object mapping each left index to a right index, e.g. {"0":"2"}.`);
            } else if (leftOk) {
              const map = q.correctAnswer as Record<string, string>;
              opts!.left!.forEach((_, i) => {
                if (!(String(i) in map)) errors.push(`${qLabel}: correctAnswer is missing a mapping for left item ${i}.`);
              });
            }
            break;
          }
          case QuestionType.ORDERING: {
            const opts = Array.isArray(q.options) ? (q.options as string[]) : null;
            const ans = Array.isArray(q.correctAnswer) ? (q.correctAnswer as string[]) : null;
            if (!opts || opts.length < 2) {
              errors.push(`${qLabel}: ORDERING needs an "options" array with at least 2 items.`);
            }
            if (!ans || ans.length === 0) {
              errors.push(`${qLabel}: ORDERING needs a "correctAnswer" array giving the correct order.`);
            } else if (opts && (ans.length !== opts.length || !opts.every((o) => ans.includes(o)))) {
              errors.push(`${qLabel}: correctAnswer must contain exactly the same items as "options", reordered.`);
            }
            break;
          }
          case QuestionType.ESSAY:
          case QuestionType.FILE_UPLOAD:
            // No structural requirements — always manually graded, never
            // auto-gradable, so there's no correctAnswer/options shape to check.
            break;
          default:
            errors.push(`${qLabel}: unknown or missing question "type".`);
        }
      });
    });

    if (dto.totalMarks != null && dto.totalMarks !== computedTotalMarks) {
      errors.push(
        `totalMarks (${dto.totalMarks}) does not match the sum of question points (${computedTotalMarks}). Fix one of them, or omit totalMarks to have it computed automatically.`,
      );
    }

    return { errors, computedTotalMarks };
  }

  // `options`/`correctAnswer` are typed loosely (string | string[] | object)
  // on ExamQuestionDto because their real shape depends on question type —
  // these two helpers are the single place that decides how each shape gets
  // serialized into the Question model's Json/String columns, so
  // SubmissionsService's grading logic (which deserializes them the same
  // way) always agrees with what actually got stored.
  private serializeOptions(q: ExamQuestionDto): unknown {
    if (q.type === QuestionType.MULTIPLE_CHOICE || q.type === QuestionType.ORDERING) {
      return q.options ?? undefined;
    }
    if (q.type === QuestionType.MATCHING) {
      return q.options ?? undefined;
    }
    return undefined;
  }

  private serializeCorrectAnswer(q: ExamQuestionDto): string | undefined {
    if (q.correctAnswer == null) return undefined;
    if (typeof q.correctAnswer === 'string') return q.correctAnswer;
    // MATCHING (object) or ORDERING (array) — persisted as a JSON string in
    // the String correctAnswer column, compared structurally at grading
    // time (see SubmissionsService.isAnswerCorrect), not as raw text.
    return JSON.stringify(q.correctAnswer);
  }

  /**
   * Creates an assignment, its sections, and their questions from an
   * ALREADY-VALIDATED AssignmentJsonDto (see validateExamJsonRaw — the
   * controller is expected to call that first and refuse to reach this
   * method if it reports invalid).
   *
   * This runs as one interactive transaction rather than a single nested
   * Prisma `create` because Question has two independent foreign keys
   * (assignmentId, required; sectionId, optional) and Prisma's nested-write
   * syntax can only auto-populate the FK for the relation path the write
   * actually went through. Nesting questions under `section.create` would
   * set sectionId but leave the required assignmentId unset; nesting them
   * under `assignment.create` instead would set assignmentId but leave
   * sectionId unset (since the matching Section row doesn't exist yet at
   * that point in a single call). Creating the assignment, then each
   * section, then each of its questions — all inside one $transaction — sets
   * both FKs explicitly and still rolls back atomically if anything fails.
   */
  async createFromJson(dto: AssignmentJsonDto, computedTotalMarks: number, actor: AuthenticatedUser) {
    if (actor.role === Role.TEACHER) dto = { ...dto, targetStream: (await assignmentStream(this.prisma, actor, dto)) ?? undefined };
    const assignmentId = await this.prisma.$transaction(async (tx) => {
      const assignment = await tx.assignment.create({
        data: {
          schoolId: actor.schoolId,
          title: dto.title,
          description: dto.description,
          subject: dto.subject,
          grade: normalizeGrade(dto.grade) ?? dto.grade,
          targetClass: dto.targetClass?.trim() || undefined,
          targetStream: dto.targetStream?.trim() || undefined,
          type: dto.type ?? AssignmentType.TEACHER_MARKED,
          kind: dto.kind,
          dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
          maxPoints: dto.totalMarks ?? computedTotalMarks,
          timeAllowedMinutes: dto.timeAllowedMinutes,
          instructions: dto.instructions,
          rawJson: dto as any,
          isPublished: true,
          createdById: actor.id,
        },
      });

      for (let sIndex = 0; sIndex < dto.sections.length; sIndex++) {
        const sectionDto = dto.sections[sIndex];
        const section = await tx.section.create({
          data: {
            assignmentId: assignment.id,
            name: sectionDto.name,
            description: sectionDto.description,
            order: sIndex,
          },
        });

        for (let qIndex = 0; qIndex < sectionDto.questions.length; qIndex++) {
          const q = sectionDto.questions[qIndex];
          await tx.question.create({
            data: {
              assignmentId: assignment.id,
              sectionId: section.id,
              questionText: q.questionText,
              questionType: q.type,
              options: this.serializeOptions(q) as any,
              config: q.config ? (q.config as any) : undefined,
              correctAnswer: this.serializeCorrectAnswer(q),
              points: q.points,
              order: qIndex,
              hint: q.hint,
            },
          });
        }
      }

      return assignment.id;
    });

    return this.prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: {
        questions: { orderBy: { order: 'asc' } },
        sections: { orderBy: { order: 'asc' } },
      },
    });
  }

  async update(id: number, dto: UpdateAssignmentDto, actor: AuthenticatedUser) {
    const assignment = await this.findOne(id, actor);
    if (actor.role === Role.TEACHER) dto = { ...dto, targetStream: (await assignmentStream(this.prisma, actor, { grade: dto.grade ?? assignment.grade, subject: dto.subject ?? assignment.subject, targetStream: dto.targetStream ?? assignment.targetStream })) ?? undefined };
    this.assertCanModify(assignment, actor);
    this.validateQuestionConfigs(dto.questions);

    if (dto.questions !== undefined) {
      return this.replaceAssignmentQuestions(id, dto, actor, 'learners' in assignment);
    }

    // Metadata-only updates preserve the existing question records.
    // `attachments`/`resources`, if
    // provided, replace the array wholesale — the client is expected to
    // send the full desired list, not a delta.
    const { setting, ...saved } = await this.prisma.assignment.update({
      where: { id },
      data: {
        title: dto.title,
        description: dto.description,
        subject: dto.subject,
        grade: dto.grade !== undefined ? (normalizeGrade(dto.grade) ?? dto.grade) : undefined,
        ...this.release('learners' in assignment, dto),
        targetStream: dto.targetStream !== undefined ? (dto.targetStream.trim() || null) : undefined,
        type: dto.type,
        kind: dto.kind,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
        maxPoints: dto.maxPoints,
        timeAllowedMinutes: dto.timeAllowedMinutes,
        publishDate: dto.publishDate ? new Date(dto.publishDate) : undefined,
        resources: dto.resources as any,
        attachments: dto.attachments as any,
      },
      include: { questions: { orderBy: { order: 'asc' } }, rubric: true, setting: { select: { individual: true, released: true } } },
    });
    return asShown(saved, setting);
  }

  /** Publishing work for chosen learners opens it to them; the assignment itself stays closed. */
  private release(chosen: boolean, dto: UpdateAssignmentDto) {
    if (chosen) return dto.isPublished === undefined ? {} : { setting: { update: { released: dto.isPublished } } };
    return { isPublished: dto.isPublished, targetClass: dto.targetClass !== undefined ? (dto.targetClass.trim() || null) : undefined };
  }

  private async replaceAssignmentQuestions(id: number, dto: UpdateAssignmentDto, actor: AuthenticatedUser, chosen: boolean) {
    const questions = dto.questions;
    if (!questions?.length) {
      throw new BadRequestException('An assignment must contain at least one question');
    }

    return this.prisma.$transaction(
      async (tx) => {
        const submissionCount = await tx.submission.count({
          where: { assignmentId: id },
        });
        if (submissionCount > 0) {
          throw new BadRequestException(
            'Questions cannot be changed after a student has started this assignment',
          );
        }

        const before = await tx.question.findMany({ where: { assignmentId: id }, select: { id: true, questionText: true } });
        await tx.question.deleteMany({ where: { assignmentId: id } });
        await tx.section.deleteMany({ where: { assignmentId: id } });

        const { setting, ...saved } = await tx.assignment.update({
          where: { id },
          data: {
            title: dto.title,
            description: dto.description,
            subject: dto.subject,
            grade:
              dto.grade !== undefined
                ? (normalizeGrade(dto.grade) ?? dto.grade)
                : undefined,
            ...this.release(chosen, dto),
            targetStream: dto.targetStream !== undefined ? (dto.targetStream.trim() || null) : undefined,
            type: dto.type,
            kind: dto.kind,
            dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
            maxPoints: dto.maxPoints,
            timeAllowedMinutes: dto.timeAllowedMinutes,
            publishDate: dto.publishDate
              ? new Date(dto.publishDate)
              : undefined,
            resources: dto.resources as any,
            attachments: dto.attachments as any,
            questions: {
              create: questions.map((question, index) => ({
                questionText: question.questionText,
                contentHtml: question.contentHtml,
                questionType:
                  question.questionType ?? QuestionType.ESSAY,
                options:
                  question.options && question.options.length
                    ? (question.options as any)
                    : undefined,
                config: question.config
                  ? (question.config as any)
                  : undefined,
                correctAnswer: question.correctAnswer,
                points: question.points ?? 10,
                order: question.order ?? index,
                hint: question.hint,
              })),
            },
          },
          include: {
            questions: { orderBy: { order: 'asc' } },
            rubric: true,
            setting: { select: { individual: true, released: true } },
            _count: { select: { questions: true, submissions: true } },
          },
        });
        // An unchanged question keeps its learning outcome, and a new drafted one brings its own.
        await this.curriculum?.carry(
          saved.questions.flatMap((q): { kind: 'form_question' | 'assignment_question'; id: string; to: number }[] => {
            const drafted = questions.find((d, i) => (d.order ?? i) === q.order)?.curriculumReference, old = before.find((b) => b.questionText === q.questionText);
            return drafted ? [{ kind: 'form_question', id: drafted, to: q.id }] : old ? [{ kind: 'assignment_question', id: String(old.id), to: q.id }] : [];
          }),
          actor.id,
          tx,
        );
        return asShown(saved, setting);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async remove(id: number, actor: AuthenticatedUser) {
    const assignment = await this.findOne(id, actor);
    this.assertCanModify(assignment, actor);

    return this.prisma.$transaction(
      async (tx) => {
        const submissionCount = await tx.submission.count({
          where: { assignmentId: id },
        });
        if (submissionCount > 0) {
          throw new BadRequestException(
            'Assignments with student submissions cannot be deleted. Unpublish the assignment instead.',
          );
        }

        await tx.assignment.delete({ where: { id } });
        return { id };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  // Removes every answer-key field from student responses. Numeric accepted
  // values and short-answer keywords live in config, so config is as private
  // as correctAnswer and must never reach the assessment client. explanation
  // is just as sensitive — it directly explains the correct answer — so it
  // is stripped here too; SubmissionsService.sanitizeStudentSubmission is
  // the equivalent gate for the post-submission /submissions endpoints.
  private stripAnswersForStudent<
    T extends {
      questions: { correctAnswer: string | null; config: unknown; explanation?: string | null }[];
    },
  >(
    assignment: T,
  ): T {
    return {
      ...assignment,
      questions: assignment.questions.map(
        ({ correctAnswer, config, explanation, ...rest }) => rest,
      ) as any,
    };
  }

  private assertCanModify(
    assignment: { createdById: number | null },
    actor: AuthenticatedUser,
  ) {
    if (actor.role === Role.PLATFORM_ADMIN || actor.role === Role.SCHOOL_ADMIN) return;
    if (actor.role === Role.TEACHER && assignment.createdById === actor.id) return;
    throw new ForbiddenException('You can only modify assignments you created');
  }

  private assertSameTenant(schoolId: number, actor: AuthenticatedUser) {
    if (actor.role === Role.PLATFORM_ADMIN) return;
    if (actor.schoolId !== schoolId) {
      throw new ForbiddenException('You cannot access another school\'s data');
    }
  }

  private matchesStudentScope(
    assignment: { targetClass: string | null; targetStream: string | null },
    profile: { className: string | null; stream: string | null } | null,
  ) {
    const classMatches = !assignment.targetClass || assignment.targetClass === profile?.className;
    const streamMatches = !assignment.targetStream || assignment.targetStream === profile?.stream;
    return classMatches && streamMatches;
  }
}
