import { BadRequestException, Injectable, Optional } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { aiPrices } from "../ai/ai-cost";
import { AcademicService } from "../academic/academic.service";
import { PrismaService } from "../prisma/prisma.service";

const size = 25;
const ACCOUNT_TYPES: Record<string, Prisma.UserWhereInput> = {
  "school-admins": { role: "SCHOOL_ADMIN" },
  "school-learners": { role: "STUDENT", school: { code: { not: "INDEPENDENT" } } },
  "independent-learners": { role: "STUDENT", school: { code: "INDEPENDENT" } },
  "school-teachers": { role: "TEACHER", isIndependentTeacher: false },
  "independent-teachers": { role: "TEACHER", isIndependentTeacher: true },
  trainees: { role: "TEACHER_TRAINEE" },
};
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
  constructor(private readonly prisma: PrismaService, @Optional() private readonly academic?: AcademicService) {}

  async capabilities() {
    await this.prisma.teacher_Payment.findFirst({
      select: { payer_phone: true },
    });
    return { platformOperationsVersion: 1, ready: true };
  }

  async overview() {
    const [n] = await this.prisma.$queryRaw<Record<string, number>[]>`
      SELECT
        (SELECT count(*) FROM users)::int AS users,
        (SELECT count(*) FROM users WHERE role = 'STUDENT' AND is_active)::int AS active_learners,
        (SELECT count(*) FROM schools s WHERE s.code <> 'INDEPENDENT' AND s.code NOT LIKE 'TCHR-%')::int AS schools,
        (SELECT count(*) FROM users u JOIN schools s ON s.id = u.school_id WHERE u.role = 'STUDENT' AND s.code = 'INDEPENDENT')::int AS independent_learners,
        (SELECT count(*) FROM users WHERE role = 'TEACHER')::int AS teachers,
        (SELECT count(*) FROM users WHERE role = 'TEACHER_TRAINEE')::int AS trainees,
        (SELECT count(DISTINCT school_id) FROM subscriptions WHERE status = 'ACTIVE' AND (current_period_end IS NULL OR current_period_end > now()))::int AS school_subscriptions,
        (SELECT count(*) FROM "Teacher_Subscription" WHERE status = 'ACTIVE' AND end_date > now())::int AS teacher_subscriptions,
        (SELECT count(*) FROM users u JOIN schools s ON s.id = u.school_id WHERE u.role = 'STUDENT' AND s.code = 'INDEPENDENT' AND u.subscription_expires_at > now())::int AS learner_subscriptions,
        (SELECT count(*) FROM question_bank WHERE is_global)::int AS questions,
        (SELECT count(*) FROM question_bank WHERE is_global AND status = 'GENERATED')::int AS questions_waiting,
        (SELECT count(*) FROM personal_resource WHERE review_status IS NOT NULL)::int AS documents,
        (SELECT count(*) FROM personal_resource WHERE review_status = 'DRAFT')::int AS documents_waiting,
        (SELECT count(DISTINCT resource_id) FROM personal_resource_publication WHERE publish_at <= now() AND (expires_at IS NULL OR expires_at > now()))::int AS published,
        (SELECT count(*) FROM personal_resource_publication WHERE publish_at > now())::int AS scheduled,
        (SELECT coalesce(sum(actual_usd), 0) FROM ai_generation_cost WHERE created_at >= date_trunc('month', now()))::float8 AS ai_month_usd,
        (SELECT coalesce(sum(estimated_usd), 0) FROM ai_generation_cost WHERE actual_usd IS NULL)::float8 AS ai_held_usd`;
    const [{ confirmed }, curriculum] = await Promise.all([this.payments(), this.academic!.totals()]);
    return { ...n, ...curriculum, confirmed };
  }

  /** What the AI provider is set to. It never says what the key is, only whether there is one. */
  aiStatus() {
    const on = (name: string) => process.env[name] === "true", key = !!process.env.DEEPSEEK_API_KEY?.trim();
    const switches = [
      ["AI_FEATURES_ENABLED", "AI features"], ["CURRICULUM_CONTEXT_ENABLED", "Use approved curriculum"], ["CURRICULUM_GENERATION_ENABLED", "Administrator and teacher generation"],
      ["CURRICULUM_PUBLISHING_ENABLED", "Publish curriculum content"], ["AI_PRICES_CONFIRMED", "Prices checked with the provider"],
    ].map(([name, label]) => ({ name, label, on: on(name) }));
    const needed = switches.filter((s) => s.name !== "CURRICULUM_PUBLISHING_ENABLED" && !s.on).map((s) => s.name);
    return {
      provider: process.env.AI_SIMULATED_PROVIDER_URL ? "Simulated (testing only)" : "DeepSeek",
      model: process.env.DEEPSEEK_MODEL?.trim() || "deepseek-v4-pro",
      key_present: key, prices: aiPrices(), switches,
      ready: key && !needed.length, missing: [...(key ? [] : ["DEEPSEEK_API_KEY"]), ...needed],
    };
  }

  async accounts(page?: string, search?: string, type?: string) {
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
    if (type && !ACCOUNT_TYPES[type]) throw new BadRequestException("Unknown account type");
    if (type) where.AND = [ACCOUNT_TYPES[type]];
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
