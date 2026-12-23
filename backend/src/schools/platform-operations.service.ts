import { BadRequestException, Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

const size = 25;
export function verifiedReceipt(
  payload: Prisma.JsonValue | null,
): string | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload))
    return null;
  const invoice = payload.invoice;
  if (!invoice || typeof invoice !== "object" || Array.isArray(invoice))
    return null;
  return typeof invoice.mpesa_receipt === "string"
    ? invoice.mpesa_receipt.slice(0, 120)
    : null;
}
function pageNumber(value?: string) {
  if (value !== undefined && !/^[1-9]\d{0,5}$/.test(value))
    throw new BadRequestException("Invalid page");
  return Number(value ?? 1);
}
const identity = {
  id: true,
  name: true,
  email: true,
  parentPhone: true,
  subscriptionExpiresAt: true,
} as const;
export function effectiveSubscription(
  status: string | null,
  end: Date | null,
  now = new Date(),
  start: Date | null = null,
) {
  if (start && start > now) return "INACTIVE";
  if (status === "TRIAL" && (!end || end > now)) return "TRIAL";
  return status === "ACTIVE" && end && end > now
    ? "ACTIVE"
    : end && end <= now
      ? "EXPIRED"
      : "INACTIVE";
}

@Injectable()
export class PlatformOperationsService {
  constructor(private readonly prisma: PrismaService) {}

  async capabilities() {
    await this.prisma.teacher_Payment.findFirst({
      select: { payer_phone: true },
    });
    return { platformOperationsVersion: 1, ready: true };
  }

  async accounts(page?: string, search?: string) {
    const current = pageNumber(page);
    if ((search?.length ?? 0) > 120)
      throw new BadRequestException("Search is too long");
    const term = search?.trim();
    const where: Prisma.UserWhereInput = term
      ? {
          OR: [
            { name: { contains: term, mode: "insensitive" } },
            { email: { contains: term, mode: "insensitive" } },
            { admissionNumber: { contains: term, mode: "insensitive" } },
            { parentPhone: { contains: term } },
          ],
        }
      : {};
    return this.prisma.$transaction(
      async (tx) => {
        const total = await tx.user.count({ where });
        const users = await tx.user.findMany({
          where,
          skip: (current - 1) * size,
          take: size,
          orderBy: { id: "desc" },
          select: {
            ...identity,
            role: true,
            admissionNumber: true,
            isActive: true,
            isIndependentTeacher: true,
            school: {
              select: {
                id: true,
                name: true,
                code: true,
                subscriptions: {
                  orderBy: { id: "desc" },
                  take: 1,
                  select: {
                    status: true,
                    expiresAt: true,
                    currentPeriodEnd: true,
                    currentPeriodStart: true,
                    startedAt: true,
                  },
                },
              },
            },
            teacher_subscription: {
              select: { status: true, end_date: true, start_date: true },
            },
          },
        });
        return {
          page: current,
          pageSize: size,
          total,
          items: users.map((u) => {
            const schoolSub = u.school.subscriptions[0];
            const independent =
              u.school.code === "INDEPENDENT" ||
              u.school.name === "Independent Students";
            const expiresAt =
              u.role === "TEACHER"
                ? (u.teacher_subscription?.end_date ?? null)
                : independent
                  ? u.subscriptionExpiresAt
                  : (schoolSub?.currentPeriodEnd ??
                    schoolSub?.expiresAt ??
                    null);
            const status =
              u.role === "TEACHER"
                ? (u.teacher_subscription?.status ?? null)
                : independent
                  ? u.subscriptionExpiresAt
                    ? "ACTIVE"
                    : null
                  : (schoolSub?.status ?? null);
            return {
              id: u.id,
              name: u.name,
              email: u.email,
              admissionNumber: u.admissionNumber,
              role: u.role,
              isActive: u.isActive,
              accountType: u.role === "TEACHER_TRAINEE"
                ? "Teacher trainee"
                : u.isIndependentTeacher
                ? "Personal teacher"
                : independent
                  ? "Independent learner"
                  : "School account",
              subscriptionScope:
                u.role === "PLATFORM_ADMIN"
                  ? "Platform administration"
                  : u.role === "TEACHER"
                    ? "Teacher downloads"
                    : independent
                      ? "Learner subscription"
                      : "School subscription",
              contactPhone: u.parentPhone,
              phoneVerification: "NOT_VERIFIED_BY_THIS_REGISTER",
              expiresAt,
              entitlement:
                u.role === "PLATFORM_ADMIN"
                  ? "PLATFORM_ACCESS"
                  : effectiveSubscription(
                      status,
                      expiresAt,
                      new Date(),
                      u.role === "TEACHER"
                        ? (u.teacher_subscription?.start_date ?? null)
                        : independent
                          ? null
                          : (schoolSub?.currentPeriodStart ??
                            schoolSub?.startedAt ??
                            null),
                    ),
              school: {
                id: u.school.id,
                name: u.school.name,
                code: u.school.code,
              },
            };
          }),
        };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }

  async payments(page?: string, kind = "learner") {
    const current = pageNumber(page);
    if (!["learner", "teacher", "school", "legacy"].includes(kind))
      throw new BadRequestException("Invalid payment kind");
    return this.prisma.$transaction(
      async (tx) => {
        const [learners, teachers, schools, legacy] = await Promise.all([
          tx.independentIntasendPayment.aggregate({
            where: { status: "CONFIRMED" },
            _sum: { amountKES: true },
            _count: true,
          }),
          tx.teacher_Payment.aggregate({
            where: { status: "SUCCESS" },
            _sum: { amount: true },
            _count: true,
          }),
          tx.paymentTransaction.aggregate({
            where: { status: "CONFIRMED", currency: "KES" },
            _sum: { amountKES: true },
            _count: true,
          }),
          tx.payment.aggregate({
            where: { status: "SUCCESS" },
            _sum: { amount: true },
            _count: true,
          }),
        ]);
        const paging = { skip: (current - 1) * size, take: size };
        let total: number;
        let items: unknown[];
        if (kind === "teacher") {
          total = await tx.teacher_Payment.count();
          items = (
            await tx.teacher_Payment.findMany({
              ...paging,
              orderBy: { created_at: "desc" },
              select: {
                id: true,
                amount: true,
                status: true,
                created_at: true,
                mpesa_receipt: true,
                checkout_request_id: true,
                payer_phone: true,
                teacher: {
                  select: {
                    ...identity,
                    teacher_subscription: { select: { end_date: true } },
                  },
                },
              },
            })
          ).map((p) => ({
            id: p.id,
            user: p.teacher.name,
            email: p.teacher.email,
            amount: p.amount,
            status: p.status,
            createdAt: p.created_at,
            receipt: p.mpesa_receipt,
            reference: p.checkout_request_id,
            payerPhone: p.payer_phone,
            contactPhone: p.teacher.parentPhone,
            expiresAt: p.teacher.teacher_subscription?.end_date ?? null,
          }));
        } else if (kind === "school") {
          total = await tx.paymentTransaction.count();
          items = (
            await tx.paymentTransaction.findMany({
              ...paging,
              orderBy: { createdAt: "desc" },
              select: {
                id: true,
                amountKES: true,
                currency: true,
                status: true,
                createdAt: true,
                payerPhone: true,
                paymentReference: true,
                providerReference: true,
                school: {
                  select: { name: true, contactEmail: true, phone: true },
                },
                subscription: {
                  select: { expiresAt: true, currentPeriodEnd: true },
                },
              },
            })
          ).map((p) => ({
            id: String(p.id),
            user: p.school.name,
            email: p.school.contactEmail,
            amount: p.amountKES,
            currency: p.currency,
            status: p.status,
            createdAt: p.createdAt,
            receipt: p.paymentReference,
            reference: p.providerReference,
            payerPhone: p.payerPhone,
            contactPhone: p.school.phone,
            expiresAt:
              p.subscription?.currentPeriodEnd ??
              p.subscription?.expiresAt ??
              null,
          }));
        } else if (kind === "legacy") {
          total = await tx.payment.count();
          items = (
            await tx.payment.findMany({
              ...paging,
              orderBy: { created_at: "desc" },
              select: {
                id: true,
                amount: true,
                status: true,
                created_at: true,
                phone: true,
                mpesa_receipt: true,
                checkout_request_id: true,
                user: { select: identity },
              },
            })
          ).map((p) => ({
            id: p.id,
            user: p.user.name,
            email: p.user.email,
            amount: p.amount,
            status: p.status,
            createdAt: p.created_at,
            receipt: p.mpesa_receipt,
            reference: p.checkout_request_id,
            payerPhone: p.phone,
            contactPhone: p.user.parentPhone,
            expiresAt: p.user.subscriptionExpiresAt,
          }));
        } else {
          total = await tx.independentIntasendPayment.count();
          items = (
            await tx.independentIntasendPayment.findMany({
              ...paging,
              orderBy: { createdAt: "desc" },
              select: {
                id: true,
                amountKES: true,
                status: true,
                createdAt: true,
                phone: true,
                reference: true,
                providerReference: true,
                verifiedPayload: true,
                student: { select: identity },
              },
            })
          ).map((p) => ({
            id: String(p.id),
            user: p.student.name,
            email: p.student.email,
            amount: p.amountKES,
            status: p.status,
            createdAt: p.createdAt,
            receipt: verifiedReceipt(p.verifiedPayload),
            reference: p.providerReference ?? p.reference,
            payerPhone: p.phone,
            contactPhone: p.student.parentPhone,
            expiresAt: p.student.subscriptionExpiresAt,
          }));
        }
        return {
          page: current,
          pageSize: size,
          kind,
          total,
          items,
          recordedAt: new Date(),
          confirmed: {
            learner: {
              amountKES: learners._sum.amountKES ?? 0,
              count: learners._count,
            },
            teacher: {
              amountKES: teachers._sum.amount ?? 0,
              count: teachers._count,
            },
            school: {
              amountKES: schools._sum.amountKES ?? 0,
              count: schools._count,
            },
            legacy: {
              amountKES: legacy._sum.amount ?? 0,
              count: legacy._count,
            },
          },
          source:
            "Local verified payment ledgers. Provider settlement balances and fees are not included. Legacy totals are separate to avoid double counting.",
        };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }
}
