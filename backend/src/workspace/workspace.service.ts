import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma, Role } from "@prisma/client";
import * as bcrypt from "bcrypt";
import { randomUUID } from "crypto";
import { named, teachingCatalogue } from "../academic/catalogue";
import { AuthService } from "../auth/auth.service";
import { GoogleTeacherAuthService } from "../auth/google-teacher-auth.service";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { PrismaService } from "../prisma/prisma.service";
import { GoogleTraineeDto, PersonalResourceDto, RegisterTraineeDto, TraineeProfileDto, TransitionDto, UpdatePersonalResourceDto } from "./workspace.dto";
import { PROFILE_LABELS, workspaceProfile } from "./workspace.policy";

const MAX_PERSONAL_RESOURCES = 500;
const OWN = { id: true, owner_id: true, type_code: true, title: true, body: true, created_at: true, updated_at: true } as const;

@Injectable()
export class WorkspaceService {
  constructor(private readonly db: PrismaService, private readonly auth: AuthService, private readonly google: GoogleTeacherAuthService) {}

  async profile(actor: AuthenticatedUser) {
    const school = await this.db.school.findUniqueOrThrow({ where: { id: actor.schoolId }, select: { code: true } });
    return workspaceProfile({ role: actor.role, isIndependentTeacher: actor.isIndependentTeacher, schoolCode: school.code });
  }

  async current(actor: AuthenticatedUser) {
    const profile = await this.profile(actor);
    return { profile, label: profile && PROFILE_LABELS[profile] };
  }

  /**
   * Which curriculum content types suit this profile. This is not a permission
   * list: enrolment, subscription and publication are decided elsewhere, and no
   * application feature reads it.
   */
  async resourceTypes(actor: AuthenticatedUser) {
    const profile = await this.profile(actor);
    if (!profile) return [];
    return this.db.curriculumResourceType.findMany({
      where: { status: "ACTIVE", profiles: { some: { profile } } },
      select: { code: true, label: true, category: true, curriculum_scope: true },
      orderBy: { sort_order: "asc" },
    });
  }

  listPersonal(actor: AuthenticatedUser) {
    return this.db.personalResource.findMany({
      where: { owner_id: actor.id, review_status: null },
      select: { id: true, type_code: true, title: true, created_at: true, updated_at: true, type: { select: { label: true } } },
      orderBy: { updated_at: "desc" },
    });
  }
  async getPersonal(id: string, actor: AuthenticatedUser) {
    const row = await this.db.personalResource.findFirst({
      where: { id, owner_id: actor.id, review_status: null },
      select: OWN,
    });
    if (!row) throw new NotFoundException("Document not found.");
    return row;
  }
  async createPersonal(dto: PersonalResourceDto, actor: AuthenticatedUser) {
    if (!(await this.resourceTypes(actor)).some((t) => t.code === dto.type_code))
      throw new BadRequestException("Choose a document type available in your workspace.");
    if ((await this.db.personalResource.count({ where: { owner_id: actor.id, review_status: null } })) >= MAX_PERSONAL_RESOURCES)
      throw new BadRequestException("Your workspace is full. Delete documents you no longer need.");
    return this.db.personalResource.create({ data: { owner_id: actor.id, type_code: dto.type_code, title: dto.title, body: dto.body }, select: OWN });
  }
  /** Own documents stay editable after a change of account type, whatever their type. */
  async updatePersonal(id: string, dto: UpdatePersonalResourceDto, actor: AuthenticatedUser) {
    await this.getPersonal(id, actor);
    return this.db.personalResource.update({ where: { id }, data: { title: dto.title, body: dto.body }, select: OWN });
  }
  async deletePersonal(id: string, actor: AuthenticatedUser) {
    await this.getPersonal(id, actor);
    await this.db.personalResource.delete({ where: { id } });
    return { deleted: true };
  }

  async registerTrainee({ password, ...dto }: RegisterTraineeDto) {
    const user = await this.createTrainee(dto, { passwordHash: await bcrypt.hash(password, 12) });
    return { email: user.email, workspace: "/trainee" };
  }

  /** Signs a trainee in with Google, or creates the account when their details are given. */
  googleTrainee(dto: GoogleTraineeDto, ip?: string) {
    const { registration } = dto;
    return this.google.signIn(dto, {
      create: registration && (({ googleSub, ...identity }) => this.createTrainee({ ...identity, ...registration }, { googleSub })),
      unknown: "There is no trainee account for this Google email yet. Create your trainee account first.",
    }, ip);
  }

  private async createTrainee(dto: Omit<RegisterTraineeDto, "password">, secret: { passwordHash: string } | { googleSub: string }) {
    const taken = () => new ConflictException("An account already uses this email. Sign in instead.");
    if (await this.db.user.findFirst({ where: { email: { equals: dto.email, mode: "insensitive" } }, select: { id: true } })) throw taken();
    try {
      return await this.db.$transaction(async (tx) => {
        // A private tenant, as for independent teachers, so the account belongs to no school.
        const school = await tx.school.create({ data: { name: "Personal teaching workspace", code: `TCHR-${randomUUID()}` } });
        return tx.user.create({
          data: {
            schoolId: school.id, name: dto.name, email: dto.email, ...secret, role: Role.TEACHER_TRAINEE, parentPhone: dto.phone,
            traineeProfile: { create: { phone: dto.phone, institution: dto.institution || null, year_of_study: dto.year_of_study } },
          },
        });
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw taken();
      throw e;
    }
  }

  async trainee(actor: AuthenticatedUser) {
    const row = await this.db.teacherTraineeProfile.findUniqueOrThrow({ where: { user_id: actor.id } });
    const user = await this.db.user.findUniqueOrThrow({ where: { id: actor.id }, select: { name: true, googleSub: true, passwordHash: true } });
    return {
      name: user.name, email: actor.email, institution: row.institution, year_of_study: row.year_of_study,
      signs_in_with: { google: !!user.googleSub, password: !!user.passwordHash },
      onboarded: row.learning_areas.length > 0,
    };
  }
  async updateTrainee(dto: TraineeProfileDto, actor: AuthenticatedUser) {
    await this.db.user.update({ where: { id: actor.id }, data: { name: dto.name, traineeProfile: { update: { institution: dto.institution || null, year_of_study: dto.year_of_study ?? null } } } });
    return this.trainee(actor);
  }

  /**
   * Turns a finished trainee into an independent teacher. The person, their
   * private tenant and their documents stay the same; only the role changes.
   * It gives no subscription and no school access.
   */
  async transition(dto: TransitionDto, actor: AuthenticatedUser, ip?: string) {
    const chosen = named(await teachingCatalogue(this.db), dto.teaching_subjects);
    if (!chosen)
      throw new BadRequestException("Choose subjects from the available curriculum list.");
    const teacher = await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "users" WHERE id = ${actor.id} FOR UPDATE`;
      const user = await tx.user.findUniqueOrThrow({ where: { id: actor.id }, include: { traineeProfile: true, school: true } });
      if (user.role !== Role.TEACHER_TRAINEE || !user.isActive || !user.traineeProfile || !user.school.code.startsWith("TCHR-"))
        throw new ForbiddenException("Only an active trainee account can become an independent teacher.");
      const updated = await tx.user.update({
        where: { id: user.id },
        data: {
          role: Role.TEACHER, isIndependentTeacher: true,
          independentTeacherProfile: {
            create: {
              email: user.email!, phone: user.traineeProfile.phone, school_name: dto.school_name || null,
              teaching_subjects: chosen.map((p) => ({ ...p, id: randomUUID() })),
            },
          },
          traineeProfile: { update: { transitioned_at: new Date() } },
        },
      });
      await tx.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.auditLog.create({
        data: { action: "trainee.became_independent_teacher", userId: user.id, schoolId: user.schoolId, resource: `User:${user.id}`, ipAddress: ip },
      });
      return updated;
    });
    return this.auth.issueIndependentTeacherSession(teacher, ip);
  }
}
