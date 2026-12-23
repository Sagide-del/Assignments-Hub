import {
  BadRequestException,
  ConflictException,
  Injectable,
} from "@nestjs/common";
import { randomUUID } from "crypto";
import * as bcrypt from "bcrypt";
import { PrismaService } from "../prisma/prisma.service";
import { RegisterIndependentTeacherDto } from "./dto/register-independent-teacher.dto";
import { GoogleTeacherRegistrationDto } from "./dto/google-teacher-auth.dto";
@Injectable()
export class IndependentTeacherRegistrationService {
  constructor(private readonly db: PrismaService) {}
  async subjects() {
    return this.db.curriculumTaxonomy.findMany({
      distinct: ["grade", "subject"],
      select: { grade: true, subject: true },
      orderBy: [{ grade: "asc" }, { subject: "asc" }],
    });
  }
  async register(dto: RegisterIndependentTeacherDto) {
    if (!dto.password) throw new BadRequestException("Create a password to register this account.");
    const teacher = await this.createTeacher(dto, await bcrypt.hash(dto.password, 12));
    return {
      email: teacher.email,
      requiresPayment: false,
      workspace: "/teacher/productivity",
    };
  }

  async registerGoogle(
    identity: { name: string; email: string; googleSub: string },
    dto: GoogleTeacherRegistrationDto,
  ) {
    const teacher = await this.createTeacher(
      {
        name: identity.name,
        email: identity.email,
        phone: dto.phone,
        school_name: dto.school_name,
        teaching_subjects: dto.teaching_subjects ?? [],
      },
      null,
      identity.googleSub,
    );
    return teacher;
  }

  private async createTeacher(
    dto: Omit<RegisterIndependentTeacherDto, "password">,
    passwordHash: string | null,
    googleSub?: string,
  ) {
    const email = dto.email.trim().toLowerCase();
    if (dto.name.trim().length < 2)
      throw new BadRequestException("Enter your full name.");
    const selections = [
      ...new Map(
        dto.teaching_subjects.map((p) => [
          `${p.grade}:${p.subject.trim()}`,
          { grade: p.grade, subject: p.subject.trim() },
        ]),
      ).values(),
    ];
    const catalogue = await this.subjects();
    if (
      selections.some(
        (p) =>
          !catalogue.some(
            (c) => c.grade === p.grade && c.subject === p.subject,
          ),
      )
    )
      throw new BadRequestException(
        "Choose subjects from the available curriculum list.",
      );
    if (
      await this.db.user.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
        select: { id: true },
      })
    )
      throw new ConflictException(
        "An account already uses this email. Sign in instead.",
      );
    try {
      return await this.db.$transaction(async (tx) => {
        // A private tenant per teacher, never a caller-supplied school ID/code.
        const school = await tx.school.create({
          data: {
            name: "Personal teaching workspace",
            code: `TCHR-${randomUUID()}`,
          },
        });
        return tx.user.create({
          data: {
            schoolId: school.id,
            name: dto.name.trim(),
            email,
            passwordHash,
            googleSub,
            role: "TEACHER",
            isActive: true,
            isIndependentTeacher: true,
            parentPhone: dto.phone,
            independentTeacherProfile: {
              create: {
                email,
                phone: dto.phone,
                school_name: dto.school_name?.trim() || null,
                teaching_subjects: selections.map((p) => ({
                  ...p,
                  id: randomUUID(),
                })),
              },
            },
          },
        });
      });
    } catch (e: any) {
      if (e.code === "P2002")
        throw new ConflictException(
          "An account already uses this email. Sign in instead.",
        );
      throw e;
    }
  }
}
