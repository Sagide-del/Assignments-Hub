import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { CreateSchoolDto } from "./dto/create-school.dto";
import { UpdateSchoolDto } from "./dto/update-school.dto";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { Role } from "../common/enums/role.enum";

@Injectable()
export class SchoolsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateSchoolDto) {
    const suppliedCode = dto.code?.trim().toUpperCase();

    for (let attempt = 0; attempt < 20; attempt++) {
      const code = suppliedCode ?? this.generateSchoolCode(dto.name);
      try {
        return await this.prisma.school.create({ data: { ...dto, code } });
      } catch (error) {
        if (!this.isUniqueConstraintError(error)) throw error;
        if (suppliedCode)
          throw new ConflictException("A school with this code already exists");
      }
    }

    throw new ConflictException("Could not generate a unique school code");
  }

  /** Platform admins only — used for the platform-wide schools directory. */
  findAll() {
    return this.prisma.school.findMany({
      where: {
        NOT: {
          OR: [
            { code: { startsWith: "TCHR-" } },
            { code: "INDEPENDENT" },
            { name: "Independent Students" },
            { users: { some: { isIndependentTeacher: true } } },
          ],
        },
      },
      orderBy: { name: "asc" },
    });
  }

  async findOne(id: number, user: AuthenticatedUser) {
    this.assertCanAccess(id, user);

    const school = await this.prisma.school.findUnique({ where: { id } });
    if (!school) throw new NotFoundException("School not found");
    return school;
  }

  async update(id: number, dto: UpdateSchoolDto, user: AuthenticatedUser) {
    this.assertCanAccess(id, user);

    const school = await this.prisma.school.findUnique({ where: { id } });
    if (!school) throw new NotFoundException("School not found");

    return this.prisma.school.update({ where: { id }, data: dto });
  }

  async permanentlyDelete(
    id: number,
    confirmation: string,
    actor: AuthenticatedUser,
  ) {
    if (actor.role !== Role.PLATFORM_ADMIN) throw new ForbiddenException();
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT id FROM schools WHERE id = ${id} FOR UPDATE`;
          const school = await tx.school.findUnique({
            where: { id },
            select: { id: true, code: true, name: true },
          });
          if (!school) throw new NotFoundException("School not found");
          if (confirmation !== school.code)
            throw new BadRequestException(
              "Type the exact school code to confirm permanent deletion",
            );
          if (
            id === actor.schoolId ||
            school.code.startsWith("TCHR-") ||
            school.code === "INDEPENDENT" ||
            school.name === "Independent Students" ||
            (await tx.user.count({
              where: {
                schoolId: id,
                OR: [
                  { role: "PLATFORM_ADMIN" },
                  { isIndependentTeacher: true },
                ],
              },
            }))
          ) {
            throw new ForbiddenException(
              "System workspaces and platform administrator accounts cannot be deleted here",
            );
          }
          const financial = await Promise.all([
            tx.paymentTransaction.count({ where: { schoolId: id } }),
            tx.invoice.count({ where: { schoolId: id } }),
            tx.payment.count({ where: { school_id: id } }),
            tx.independentIntasendPayment.count({
              where: { student: { schoolId: id } },
            }),
            tx.teacher_Payment.count({ where: { teacher: { schoolId: id } } }),
            tx.independentStudentInvoice.count({
              where: { student: { schoolId: id } },
            }),
            tx.resourcePurchase.count({ where: { schoolId: id } }),
          ]);
          if (financial.some(Boolean))
            throw new ConflictException(
              "This school has financial records. Permanent deletion is blocked to preserve the payment register.",
            );
          await tx.school.delete({ where: { id } });
          await tx.auditLog.create({
            data: {
              userId: actor.id,
              action: "school.permanently_deleted",
              resource: `School:${id}`,
              metadata: { code: school.code, name: school.name },
            },
          });
          return { deleted: true, id };
        },
        { isolationLevel: "Serializable" },
      );
    } catch (error) {
      if (
        typeof error === "object" &&
        error &&
        "code" in error &&
        error.code === "P2003"
      ) {
        throw new ConflictException(
          "This school has protected linked records. Nothing was deleted. Review these records before retrying.",
        );
      }
      throw error;
    }
  }

  private assertCanAccess(schoolId: number, user: AuthenticatedUser) {
    if (user.role === Role.PLATFORM_ADMIN) return;
    if (user.schoolId !== schoolId) {
      throw new ForbiddenException("You cannot access another school's data");
    }
  }

  private generateSchoolCode(name: string) {
    const words = name
      .toUpperCase()
      .replace(/[^A-Z0-9 ]/g, "")
      .split(/\s+/)
      .filter(Boolean);
    const initials = words.map((word) => word[0]).join("");
    const fallback = words.join("").slice(0, 4);
    const prefix = (initials.length >= 2 ? initials : fallback)
      .slice(0, 6)
      .padEnd(2, "S");
    const suffix = Math.floor(1000 + Math.random() * 9000);
    return `${prefix}${suffix}`;
  }

  private isUniqueConstraintError(error: unknown) {
    return (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    );
  }
}
