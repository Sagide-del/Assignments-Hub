import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { electiveSources } from "../academic/catalogue";
import { PrismaService } from "../prisma/prisma.service";
import { gradeNumber, pathwayKey, subjectKey, trackKey } from "./student-scope.policy";
import {
  CORE_ASSIGNMENT_SUBJECTS,
  validateElectives,
} from "./assignment-subjects";
const sameThree = (a: string[], b: string[]) => {
  const keys = new Set(a.map(subjectKey));
  return keys.size === b.length && b.every((s) => keys.has(subjectKey(s)));
};
@Injectable()
export class SubjectEnrollmentService {
  constructor(private readonly db: PrismaService) {}
  async capabilities() {
    await this.db.user.findFirst({
      where: { id: -1 },
      select: { elective_subjects: true },
    });
    return { studentElectivesVersion: 1 };
  }
  async options(grade: number) {
    if (!Number.isInteger(grade) || grade < 10 || grade > 12)
      throw new BadRequestException("Choose Grade 10, 11 or 12.");
    const rows = await electiveSources(this.db, grade);
    const tracks = await this.db.track.findMany({
      where: { isPublished: true },
      include: { pathway: true },
      orderBy: { name: "asc" },
    });
    return {
      grade,
      core_subjects: CORE_ASSIGNMENT_SUBJECTS,
      subjects: rows.filter((r, i) => rows.findIndex((x) => subjectKey(x.subject) === subjectKey(r.subject)) === i).map((r) => r.subject),
      recommendations: rows,
      tracks: tracks
        .filter((t) =>
          rows.some(
            (r) =>
              pathwayKey(r.pathway) === pathwayKey(t.pathway.name) &&
              (!r.track || trackKey(r.track) === trackKey(t.name)),
          ),
        )
        .map((t) => ({ id: t.id, name: t.name, pathway: t.pathway.name })),
    };
  }
  async validate(grade: number, electives: unknown) {
    const rows = await electiveSources(this.db, grade);
    try {
      return validateElectives(
        grade,
        electives,
        rows.map((r) => r.subject),
      );
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }
  async resolveTrack(
    grade: number,
    pathway: string | undefined,
    trackName: string | undefined,
  ) {
    if (!pathway || !trackName)
      throw new BadRequestException(
        "Senior enrolment requires Pathway and Track.",
      );
    const rows = await this.db.curriculumTaxonomy.findMany({
      where: { grade },
      select: { pathway: true, track: true },
    });
    if (
      !rows.some(
        (r) =>
          pathwayKey(r.pathway) === pathwayKey(pathway) &&
          trackKey(r.track) === trackKey(trackName),
      )
    )
      throw new BadRequestException("Track is not available for this grade.");
    const tracks = await this.db.track.findMany({ include: { pathway: true } });
    const track = tracks.find(
      (t) =>
        trackKey(t.name) === trackKey(trackName) &&
        pathwayKey(t.pathway.name) === pathwayKey(pathway),
    );
    if (!track)
      throw new BadRequestException(
        "Track is not configured. Contact your school administrator.",
      );
    return track;
  }
  async current(id: number, schoolId: number) {
    const user = await this.db.user.findFirst({
      where: { id, schoolId, role: "STUDENT" },
      include: {
        school: { select: { code: true } },
        pathwaySelections: {
          where: { isActive: true },
          include: { track: { include: { pathway: true } } },
          take: 1,
        },
      },
    });
    if (!user) throw new ForbiddenException("Student profile not found.");
    const track = user.pathwaySelections[0]?.track, independent = user.school.code === "INDEPENDENT";
    const combination = track && user.elective_subjects.length === 3
      ? (await this.db.moE_Combination.findMany({ where: { is_verified: true }, select: { id: true, code: true, pathway: true, subjects: true } }))
          .find((c) => pathwayKey(c.pathway) === pathwayKey(track.pathway.name) && sameThree(c.subjects, user.elective_subjects))
      : null;
    return {
      independent,
      can_change: independent || user.elective_subjects.length !== 3,
      combination: combination ? { id: combination.id, code: combination.code } : null,
      grade: gradeNumber(user.grade),
      elective_subjects: user.elective_subjects,
      track_id: user.pathwaySelections[0]?.trackId ?? null,
      current_track: user.pathwaySelections[0]?.track ? {id:user.pathwaySelections[0].track.id,name:user.pathwaySelections[0].track.name,pathway:user.pathwaySelections[0].track.pathway.name}:null,
    };
  }
  /** A school administrator records a learner's track and electives. */
  async saveForSchool(id: number, actor: { id: number; schoolId: number }, dto: { elective_subjects: string[]; track_id?: number; combination_id?: string }) {
    await this.save(id, actor.schoolId, dto.elective_subjects, dto.track_id, { bySchool: true, combination_id: dto.combination_id });
    await this.db.auditLog.create({ data: { action: "school.learner_subjects_recorded", schoolId: actor.schoolId, userId: actor.id, resource: `User:${id}`, metadata: { electives: dto.elective_subjects, track_id: dto.track_id ?? null } } });
    return this.current(id, actor.schoolId);
  }
  async save(
    id: number,
    schoolId: number,
    electives: unknown,
    track_id?: number,
    options: { bySchool?: boolean; grade?: number; combination_id?: string } = {},
  ) {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "users" WHERE id=${id} AND school_id=${schoolId} FOR UPDATE`;
      const user = await tx.user.findFirst({
        where: { id, schoolId, role: "STUDENT", isActive: true },
        include: {
          studentProfile: true,
          school: { select: { code: true } },
          pathwaySelections: { where: { isActive: true }, take: 1 },
        },
      });
      if (!user) throw new ForbiddenException("Student profile not found.");
      const independent = user.school.code === "INDEPENDENT";
      if (options.grade !== undefined && options.grade !== gradeNumber(user.grade) && !independent)
        throw new ForbiddenException("Your school sets your grade. Ask your school to correct it.");
      const grade = options.grade ?? gradeNumber(user.grade);
      if (!grade) throw new BadRequestException("Set your grade first.");
      const rows = await electiveSources(tx, grade);
      let selected: string[];
      try {
        selected = validateElectives(
          grade,
          electives,
          rows.map((r) => r.subject),
        );
      } catch (e) {
        throw new BadRequestException((e as Error).message);
      }
      if (grade >= 10) {
        const target = track_id ?? user.pathwaySelections[0]?.trackId;
        if (!target)
          throw new BadRequestException("Choose your senior-school track.");
        const track = await tx.track.findUnique({
          where: { id: target },
          include: { pathway: true },
        });
        if (
          !track ||
          (!track.isPublished &&
            target !== user.pathwaySelections[0]?.trackId) ||
          !rows.some(
            (r) =>
              pathwayKey(r.pathway) === pathwayKey(track.pathway.name) &&
              // Where the official source names only the pathway, every track of it is open.
              (!r.track || trackKey(r.track) === trackKey(track.name)),
          )
        )
          throw new BadRequestException(
            "Choose a track available for your grade.",
          );
        if (options.combination_id) {
          const c = await tx.moE_Combination.findFirst({ where: { id: options.combination_id, is_verified: true } });
          if (!c || pathwayKey(c.pathway) !== pathwayKey(track.pathway.name) || !sameThree(c.subjects, selected))
            throw new BadRequestException("These electives are not the chosen ministry combination.");
        }
        // Once a school learner's subjects are recorded, only the school changes them.
        if (!independent && !options.bySchool && user.elective_subjects.length === 3 &&
          (!sameThree(user.elective_subjects, selected) || (user.pathwaySelections[0] && user.pathwaySelections[0].trackId !== target)))
          throw new ForbiddenException("Your school has recorded your subjects. Ask your school to change them.");
        if (user.pathwaySelections[0]?.trackId !== target) {
          await tx.studentPathwaySelection.updateMany({
            where: { studentId: id, schoolId, isActive: true },
            data: { isActive: false },
          });
          await tx.studentPathwaySelection.create({
            data: {
              studentId: id,
              schoolId,
              trackId: target,
              source: "MANUAL",
              notes: "Learner subject enrolment",
            },
          });
        }
        await tx.studentProfile.upsert({
          where: { userId: id },
          create: {
            userId: id,
            grade: `Grade ${grade}`,
            pathway: track.pathway.name,
          },
          update: { pathway: track.pathway.name, grade: `Grade ${grade}` },
        });
      }
      if (grade < 10 && options.grade !== undefined)
        await tx.studentProfile.updateMany({ where: { userId: id }, data: { grade: `Grade ${grade}`, pathway: null } });
      await tx.user.update({
        where: { id },
        data: { elective_subjects: selected, ...(options.grade !== undefined ? { grade: `Grade ${grade}` } : {}) },
      });
      return { elective_subjects: selected };
    });
  }
}
