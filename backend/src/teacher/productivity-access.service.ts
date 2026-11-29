import { teacherPairs } from "../teacher-scope/scope";
import { Injectable, ForbiddenException } from "@nestjs/common";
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
}
