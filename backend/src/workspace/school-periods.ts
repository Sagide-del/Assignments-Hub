import { AcademicPeriod } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

/** What a school follows: its own dates, and every platform period it has not given its own dates for. */
export async function schoolPeriods(db: Pick<PrismaService, "academicPeriod">, schoolId: number | null): Promise<AcademicPeriod[]> {
  const rows = await db.academicPeriod.findMany({ where: { OR: [{ school_id: null }, ...(schoolId ? [{ school_id: schoolId }] : [])] }, orderBy: [{ starts_on: "asc" }, { id: "asc" }] });
  const replaced = new Set(rows.map((r) => r.replaces_id));
  return rows.filter((r) => r.school_id || !replaced.has(r.id));
}
/** One period as a school follows it. A platform period gives the school's own dates when it has them. */
export async function schoolPeriod(db: Pick<PrismaService, "academicPeriod">, id: number, schoolId: number | null) {
  return (await schoolPeriods(db, schoolId)).find((p) => p.id === id || p.replaces_id === id) ?? null;
}
