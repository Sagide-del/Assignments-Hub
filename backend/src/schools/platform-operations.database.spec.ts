import "reflect-metadata";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "crypto";
import {
  PlatformOperationsService,
  effectiveSubscription,
  verifiedReceipt,
} from "./platform-operations.service";
import { SchoolsService } from "./schools.service";
import { PlatformOperationsController } from "./platform-operations.controller";
import { ROLES_KEY } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";

describe("Operations register policy", () => {
  it("expires stale ACTIVE flags and does not invent receipts", () => {
    expect(effectiveSubscription("ACTIVE", new Date("2020-01-01"))).toBe(
      "EXPIRED",
    );
    expect(effectiveSubscription("ACTIVE", null)).toBe("INACTIVE");
    expect(verifiedReceipt({ invoice: { mpesa_receipt: "TESTRECEIPT" } })).toBe(
      "TESTRECEIPT",
    );
    expect(
      verifiedReceipt({ customer: { phone_number: "0711111111" } }),
    ).toBeNull();
  });
  it("restricts both contact and payment registers to platform administrators", () => {
    expect(
      Reflect.getMetadata(ROLES_KEY, PlatformOperationsController),
    ).toEqual([Role.PLATFORM_ADMIN]);
  });
});
const integration = process.env.TEACHER_SUBSCRIPTION_TEST_DATABASE_URL
  ? describe
  : describe.skip;
integration("Platform register and deletion with PostgreSQL", () => {
  let db: PrismaClient,
    operations: PlatformOperationsService,
    schools: SchoolsService,
    admin: any,
    teacher: any,
    school: any,
    personal: any;
  const ids: number[] = [];
  beforeAll(async () => {
    const url = new URL(process.env.TEACHER_SUBSCRIPTION_TEST_DATABASE_URL!);
    if (
      url.hostname !== "127.0.0.1" ||
      url.pathname !== "/teacher_subscription_test"
    )
      throw Error("Disposable local teacher_subscription_test required");
    db = new PrismaClient({ datasources: { db: { url: url.toString() } } });
    operations = new PlatformOperationsService(db as any);
    schools = new SchoolsService(db as any);
    const suffix = randomUUID().slice(0, 8);
    school = await db.school.create({
      data: { name: `Operations ${suffix}`, code: `OPS${suffix}` },
    });
    ids.push(school.id);
    personal = await db.school.create({
      data: { name: "Personal teaching workspace", code: `TCHR-${suffix}` },
    });
    ids.push(personal.id);
    admin = await db.user.create({
      data: {
        name: "Platform owner",
        role: "PLATFORM_ADMIN",
        schoolId: school.id,
        passwordHash: "NEVER_RETURN_ME",
      },
    });
    teacher = await db.user.create({
      data: {
        name: `Operations teacher ${suffix}`,
        role: "TEACHER",
        schoolId: personal.id,
        isIndependentTeacher: true,
        parentPhone: "+254711111111",
        passwordHash: "NEVER_RETURN_ME",
      },
    });
    await db.teacher_Payment.createMany({
      data: [
        {
          teacher_id: teacher.id,
          amount: 199,
          status: "SUCCESS",
          payer_phone: "254722222222",
          mpesa_receipt: "OPS_RECEIPT",
        },
        { teacher_id: teacher.id, amount: 999999, status: "FAILED" },
      ],
    });
    await db.teacher_Subscription.create({
      data: {
        teacher_id: teacher.id,
        status: "ACTIVE",
        start_date: new Date("2020-01-01"),
        end_date: new Date("2020-02-01"),
      },
    });
  });
  afterAll(async () => {
    if (db) {
      await db.teacher_Payment.deleteMany({
        where: { teacher: { schoolId: { in: ids } } },
      });
      await db.teacher_Subscription.deleteMany({
        where: { teacher: { schoolId: { in: ids } } },
      });
      await db.auditLog.deleteMany({ where: { userId: admin?.id ?? -1 } });
      await db.user.deleteMany({ where: { schoolId: { in: ids } } });
      await db.school.deleteMany({ where: { id: { in: ids } } });
      await db.$disconnect();
    }
  });
  it("keeps payer phones separate and excludes failed collections", async () => {
    const data = await operations.payments("1", "teacher");
    const row: any = data.items.find((p: any) => p.receipt === "OPS_RECEIPT");
    expect(row.payerPhone).toBe("254722222222");
    expect(row.contactPhone).toBe("+254711111111");
    const expected = await db.teacher_Payment.aggregate({
      where: { status: "SUCCESS" },
      _sum: { amount: true },
    });
    expect(data.confirmed.teacher.amountKES).toBe(expected._sum.amount);
    expect(JSON.stringify(data)).not.toContain("raw_payload");
  });
  it("reports expired subscriptions without exposing credential hashes", async () => {
    const data = await operations.accounts("1", teacher.name);
    expect(data.total).toBe(1);
    expect(data.items[0].entitlement).toBe("EXPIRED");
    expect(data.items[0].contactPhone).toBe("+254711111111");
    expect(JSON.stringify(data)).not.toContain("NEVER_RETURN_ME");
  });
  it("validates paging and ledger selectors", async () => {
    await expect(operations.accounts("-1")).rejects.toThrow("Invalid page");
    await expect(operations.payments("1", "invalid")).rejects.toThrow(
      "Invalid payment kind",
    );
  });
  it("excludes private teacher workspaces from school metrics", async () => {
    const rows = await schools.findAll();
    expect(rows.some((s) => s.id === personal.id)).toBe(false);
    expect(rows.some((s) => s.id === school.id)).toBe(true);
  });
  it("requires exact confirmation and deletes a school with its administrator atomically", async () => {
    const target = await db.school.create({
      data: {
        name: "Disposable school",
        code: `DEL${randomUUID().slice(0, 8)}`,
      },
    });
    ids.push(target.id);
    const user = await db.user.create({
      data: { schoolId: target.id, name: "School admin", role: "SCHOOL_ADMIN" },
    });
    await expect(
      schools.permanentlyDelete(target.id, "wrong", admin),
    ).rejects.toThrow("exact school code");
    expect(await db.user.findUnique({ where: { id: user.id } })).not.toBeNull();
    await expect(
      schools.permanentlyDelete(target.id, target.code, teacher),
    ).rejects.toThrow();
    await schools.permanentlyDelete(target.id, target.code, admin);
    expect(await db.school.findUnique({ where: { id: target.id } })).toBeNull();
    expect(await db.user.findUnique({ where: { id: user.id } })).toBeNull();
    expect(
      await db.auditLog.count({
        where: {
          resource: `School:${target.id}`,
          action: "school.permanently_deleted",
        },
      }),
    ).toBe(1);
  });
  it("preserves financial history and system workspaces", async () => {
    await expect(
      schools.permanentlyDelete(personal.id, personal.code, admin),
    ).rejects.toThrow("System workspaces");
    await expect(
      schools.permanentlyDelete(school.id, school.code, admin),
    ).rejects.toThrow("System workspaces");
    const target = await db.school.create({
      data: { name: "Paid school", code: `PAID${randomUUID().slice(0, 8)}` },
    });
    ids.push(target.id);
    const user = await db.user.create({
      data: { schoolId: target.id, name: "Paid teacher", role: "TEACHER" },
    });
    await db.teacher_Payment.create({
      data: { teacher_id: user.id, amount: 199, status: "SUCCESS" },
    });
    await expect(
      schools.permanentlyDelete(target.id, target.code, admin),
    ).rejects.toThrow("financial records");
    expect(
      await db.school.findUnique({ where: { id: target.id } }),
    ).not.toBeNull();
  });
});
