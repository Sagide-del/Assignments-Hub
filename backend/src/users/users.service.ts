import { SubjectEnrollmentService } from "../student/subject-enrollment.service";
import { gradeNumber } from "../student/student-scope.policy";
import { studentScope, assertStudentScope } from "../teacher-scope/scope";
import { BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { Role } from '../common/enums/role.enum';
import { normalizeGrade } from '../common/utils/grade.util';

const SAFE_SELECT = {
  id: true,
  schoolId: true,
  name: true,
  role: true,
  email: true,
  admissionNumber: true,
  grade: true,
  elective_subjects: true,
  parentPhone: true,
  subject: true,
  assignedClass: true,
  studentProfile: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateUserDto, actor: AuthenticatedUser) {
    const targetSchoolId = this.resolveTargetSchoolId(dto, actor);
    this.assertCanAssignRole(dto.role, actor);

    if (dto.role === Role.STUDENT) {
      const existing = await this.prisma.user.findUnique({
        where: {
          schoolId_admissionNumber: {
            schoolId: targetSchoolId,
            admissionNumber: dto.admissionNumber!,
          },
        },
      });
      if (existing) throw new ConflictException('Admission number already in use at this school');

      const grade = normalizeGrade(dto.grade);
      const gradeValue=gradeNumber(grade);
      const electives=gradeValue && gradeValue>=10 ? await new SubjectEnrollmentService(this.prisma).validate(gradeValue,dto.elective_subjects) : [];
      let selectedTrack: {id:number}|null=null;
      if(gradeValue && gradeValue>=10)selectedTrack=await new SubjectEnrollmentService(this.prisma).resolveTrack(gradeValue,dto.pathway,dto.track);
      const passwordHash = dto.studentPin
        ? await bcrypt.hash(dto.studentPin, 12)
        : undefined;

      return this.prisma.user.create({
        data: {
          schoolId: targetSchoolId,
          name: dto.name,
          role: dto.role,
          admissionNumber: dto.admissionNumber,
          passwordHash,
          grade,
          elective_subjects: electives,
          ...(selectedTrack ? {pathwaySelections:{create:{schoolId:targetSchoolId,trackId:selectedTrack.id,source:"MANUAL" as const,notes:"School learner enrolment"}}}:{}),
          parentPhone: dto.parentPhone,
          studentProfile: {
            create: {
              admissionNumber: dto.admissionNumber,
              grade,
              className: dto.studentClass,
              stream: dto.stream,
              pathway: dto.pathway,
              parentName: dto.parentName,
              parentPhone: dto.parentPhone,
              parentEmail: dto.parentEmail,
            },
          },
        },
        select: SAFE_SELECT,
      });
    }

    const existing = await this.prisma.user.findUnique({
      where: { schoolId_email: { schoolId: targetSchoolId, email: dto.email! } },
    });
    if (existing) throw new ConflictException('Email already in use at this school');

    const passwordHash = await bcrypt.hash(dto.password!, 12);

    return this.prisma.user.create({
      data: {
        schoolId: targetSchoolId,
        name: dto.name,
        role: dto.role,
        email: dto.email,
        passwordHash,
        subject: dto.role === Role.TEACHER ? dto.subject : undefined,
        assignedClass: dto.role === Role.TEACHER ? dto.assignedClass : undefined,
      },
      select: SAFE_SELECT,
    });
  }

  async findAll(actor: AuthenticatedUser, schoolId?: number) {
    const targetSchoolId = actor.role === Role.PLATFORM_ADMIN ? schoolId : actor.schoolId;

    return this.prisma.user.findMany({
      where: actor.role === Role.TEACHER ? await studentScope(this.prisma, actor) : targetSchoolId ? { schoolId: targetSchoolId } : undefined,
      select: SAFE_SELECT,
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: number, actor: AuthenticatedUser) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: SAFE_SELECT });
    if (!user) throw new NotFoundException('User not found');
    this.assertSameTenant(user.schoolId, actor);
    if (actor.role === Role.TEACHER && actor.id !== id) await assertStudentScope(this.prisma, actor, id);

    // Students may only view their own profile, not classmates'.
    if (actor.role === Role.STUDENT && actor.id !== id) {
      throw new ForbiddenException('You can only view your own profile');
    }

    return user;
  }

  async update(id: number, dto: UpdateUserDto, actor: AuthenticatedUser) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    this.assertSameTenant(user.schoolId, actor);
    // How an administrator signs in changes only in Account and Security, after they confirm who they are.
    if (user.role === Role.PLATFORM_ADMIN && (dto.password !== undefined || dto.isActive === false))
      throw new ForbiddenException('Use Account and Security to change how an administrator signs in');

    // Only PLATFORM_ADMIN and SCHOOL_ADMIN may edit other accounts;
    // everyone else may only edit themselves (e.g. change own password).
    if (actor.role === Role.TEACHER || actor.role === Role.STUDENT) {
      if (actor.id !== id) {
        throw new ForbiddenException('You can only update your own account');
      }
      if (dto.isActive !== undefined) {
        throw new ForbiddenException('You cannot change your own active status');
      }
      // A school decides its learners' grade, class and pathway.
      if (actor.role === Role.STUDENT && [dto.grade, dto.pathway, dto.studentClass, dto.stream].some((v) => v !== undefined)) {
        const school = await this.prisma.school.findUnique({ where: { id: user.schoolId }, select: { code: true } });
        if (school?.code !== 'INDEPENDENT') throw new ForbiddenException('Your school sets your grade, class and pathway.');
      }
    }

    // Normalized once so every place that persists a grade this request
    // (User.grade and StudentProfile.grade below) agrees on the same
    // "Grade N" format that lab/assignment catalogs match against exactly.
    const normalizedGrade = dto.grade !== undefined ? normalizeGrade(dto.grade) : undefined;

    const data: {
      name?: string;
      isActive?: boolean;
      passwordHash?: string;
      grade?: string;
      parentPhone?: string;
      subject?: string;
      assignedClass?: string;
    } = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.isActive !== undefined) data.isActive = dto.isActive;
    if (dto.password !== undefined) data.passwordHash = await bcrypt.hash(dto.password, 12);
    if (dto.studentPin !== undefined && user.role === Role.STUDENT) {
      data.passwordHash = await bcrypt.hash(dto.studentPin, 12);
    }
    if (dto.grade !== undefined && user.role === Role.STUDENT) data.grade = normalizedGrade;
    if (dto.parentPhone !== undefined && user.role === Role.STUDENT) data.parentPhone = dto.parentPhone;
    if (dto.subject !== undefined && user.role === Role.TEACHER) data.subject = dto.subject;
    if (dto.assignedClass !== undefined && user.role === Role.TEACHER) data.assignedClass = dto.assignedClass;

    const profileChanged =
      dto.grade !== undefined ||
      dto.parentPhone !== undefined ||
      dto.studentClass !== undefined ||
      dto.stream !== undefined ||
      dto.pathway !== undefined ||
      dto.parentName !== undefined ||
      dto.parentEmail !== undefined;

    if (user.role === Role.STUDENT && profileChanged) {
      return this.prisma.$transaction(async (transaction) => {
        await transaction.studentProfile.upsert({
          where: { userId: id },
          create: {
            userId: id,
            admissionNumber: user.admissionNumber,
            grade: normalizedGrade ?? user.grade,
            className: dto.studentClass,
            stream: dto.stream,
            pathway: dto.pathway,
            parentName: dto.parentName,
            parentPhone: dto.parentPhone ?? user.parentPhone,
            parentEmail: dto.parentEmail,
          },
          update: {
            grade: normalizedGrade,
            className: dto.studentClass,
            stream: dto.stream,
            pathway: dto.pathway,
            parentName: dto.parentName,
            parentPhone: dto.parentPhone,
            parentEmail: dto.parentEmail,
          },
        });

        return transaction.user.update({ where: { id }, data, select: SAFE_SELECT });
      });
    }

    return this.prisma.user.update({ where: { id }, data, select: SAFE_SELECT });
  }

  private resolveTargetSchoolId(dto: CreateUserDto, actor: AuthenticatedUser): number {
    if (actor.role === Role.PLATFORM_ADMIN) {
      return dto.schoolId ?? actor.schoolId;
    }
    // Non-platform-admins can only ever create users in their own school,
    // regardless of what schoolId they pass in the body.
    return actor.schoolId;
  }

  private assertCanAssignRole(role: Role, actor: AuthenticatedUser) {
    // Trainees own a private workspace and register themselves; a school never holds one.
    if (role === Role.TEACHER_TRAINEE)
      throw new BadRequestException('Teacher trainees create their own account');
    if (actor.role === Role.PLATFORM_ADMIN) return;

    if (actor.role === Role.SCHOOL_ADMIN) {
      if (role === Role.TEACHER || role === Role.STUDENT) return;
      throw new ForbiddenException('School admins can only create teachers and students');
    }

    throw new ForbiddenException('You do not have permission to create users');
  }

  private assertSameTenant(schoolId: number, actor: AuthenticatedUser) {
    if (actor.role === Role.PLATFORM_ADMIN) return;
    if (actor.schoolId !== schoolId) {
      throw new ForbiddenException('You cannot access another school\'s data');
    }
  }
}
