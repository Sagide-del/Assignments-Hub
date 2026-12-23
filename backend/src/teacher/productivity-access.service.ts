import { teacherPairs } from "../teacher-scope/scope";
import { Injectable, ForbiddenException } from "@nestjs/common";
import { randomUUID } from "crypto";
import { PrismaService } from "../prisma/prisma.service";
@Injectable()
export class TeacherProductivityAccess {
  constructor(private readonly prisma: PrismaService) {}
  async teacher(id: number) {
    const teacher = await this.prisma.user.findUnique({
      where: { id },
      include: { school: true, independentTeacherProfile: true },
    });
    if (!teacher || teacher.role !== "TEACHER" || !teacher.schoolId)
      throw new ForbiddenException("School teacher access required.");
    if (!teacher.isActive)
      throw new ForbiddenException("Teacher account inactive.");
    if (teacher.isIndependentTeacher && teacher.independentTeacherProfile?.school_name)
      return {...teacher, school:{...teacher.school, name: teacher.independentTeacherProfile.school_name + " (teacher-provided)"}};
    return teacher;
  }
  async classes(id: number) {
    const teacher = await this.teacher(id);
    if (teacher.isIndependentTeacher) {
      const selections = teacher.independentTeacherProfile
        ?.teaching_subjects as any[] | undefined;
      if (!Array.isArray(selections) || !selections.length)
        throw new ForbiddenException("Choose teaching subjects first.");
      return selections.map((p) => ({
        id: p.id,
        subject: p.subject,
        teacher_id: id,
        school_id: teacher.schoolId,
        stream_id: p.id,
        stream: {
          id: p.id,
          school_id: teacher.schoolId,
          grade: `Grade ${p.grade}`,
          name: "Personal plan",
        },
      }));
    }
    return teacherPairs(this.prisma, teacher as any);
  }

  async profile(id: number) {
    const teacher = await this.teacher(id);
    if (!teacher.isIndependentTeacher)
      throw new ForbiddenException("Independent teacher access required.");
    return {
      school_name: teacher.independentTeacherProfile?.school_name ?? null,
      teaching_subjects:
        (teacher.independentTeacherProfile?.teaching_subjects as any[]) ?? [],
    };
  }

  async updateProfile(id: number, value: unknown) {
    const teacher = await this.teacher(id);
    if (!teacher.isIndependentTeacher || !teacher.independentTeacherProfile)
      throw new ForbiddenException("Independent teacher access required.");
    const subjects = (value as any)?.teaching_subjects;
    if (!Array.isArray(subjects) || subjects.length < 1 || subjects.length > 24)
      throw new ForbiddenException("Add between one and 24 teaching subjects.");
    const selections = [...new Map(subjects.map((item: any) => {
      const grade = Number(item?.grade);
      const subject = typeof item?.subject === "string" ? item.subject.trim() : "";
      if (!Number.isInteger(grade) || grade < 1 || grade > 12 || !subject)
        throw new ForbiddenException("Choose a valid grade and subject.");
      return [`${grade}:${subject}`, { grade, subject }];
    })).values()];
    const catalogue = await this.prisma.curriculumTaxonomy.findMany({
      distinct: ["grade", "subject"],
      select: { grade: true, subject: true },
    });
    if (selections.some((item) => !catalogue.some((entry) => entry.grade === item.grade && entry.subject === item.subject)))
      throw new ForbiddenException("Choose subjects from the available curriculum list.");
    const profile = await this.prisma.independentTeacherProfile.update({
      where: { teacher_id: teacher.id },
      data: { teaching_subjects: selections.map((item) => ({ ...item, id: randomUUID() })) },
      select: { school_name: true, teaching_subjects: true },
    });
    return profile;
  }
}
