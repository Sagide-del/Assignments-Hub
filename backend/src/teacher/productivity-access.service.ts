import { Injectable, ForbiddenException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
@Injectable()
export class TeacherProductivityAccess {
  constructor(private readonly prisma: PrismaService) {}
  async teacher(id: number) {
    const teacher = await this.prisma.user.findUnique({
      where: { id },
      include: { school: true },
    });
    if (!teacher || teacher.role !== "TEACHER" || !teacher.schoolId)
      throw new ForbiddenException("School teacher access required.");
    return teacher;
  }
}
