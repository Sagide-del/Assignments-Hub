import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { IntaSendService } from "../payments/intasend.service";
import { normalizeMpesaPhone } from "../independent-students/tuma-payment.provider";
export const TEACHER_PRICE_KES = 199;
export const TEACHER_PAYMENT_PREFIX = "TCHR_";
const EVENT_TYPE = "TEACHER_INTASEND";
@Injectable()
export class TeacherSubscriptionService {
  private readonly logger = new Logger(TeacherSubscriptionService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly intasend: IntaSendService,
  ) {}
  private async teacher(teacherId: number) {
    if (!Number.isInteger(teacherId) || teacherId < 1)
      throw new ForbiddenException("Teacher access required.");
    const teacher = await this.prisma.user.findUnique({
      where: { id: teacherId },
      select: { id: true, role: true, name: true, email: true },
    });
    if (!teacher) throw new NotFoundException("Teacher not found.");
    if (teacher.role !== "TEACHER")
      throw new ForbiddenException("Teacher access required.");
    return teacher;
  }
  async getStatus(teacherId: number, recoverPayment = false) {
    await this.teacher(teacherId);
    let payment: any = null;
    let verificationPending = false;
    if (recoverPayment) {
      payment = await this.prisma.teacher_Payment.findFirst({
        where: { teacher_id: teacherId },
        orderBy: { created_at: "desc" },
      });
      if (
        payment &&
        payment.status !== "SUCCESS" &&
        payment.checkout_request_id
      ) {
        try {
          await this.verify(
            TEACHER_PAYMENT_PREFIX + payment.id,
            payment.checkout_request_id,
          );
          payment = await this.prisma.teacher_Payment.findUniqueOrThrow({
            where: { id: payment.id },
          });
        } catch {
          verificationPending = true;
          this.logger.warn(
            `Teacher payment ${payment.id} awaits provider confirmation; no new charge initiated.`,
          );
        }
      }
    }
    const sub = await this.prisma.teacher_Subscription.findUnique({
      where: { teacher_id: teacherId },
    });
    const now = new Date();
    return {
      ...(sub
        ? {
            isActive:
              sub.status === "ACTIVE" &&
              sub.start_date <= now &&
              sub.end_date > now,
            status:
              sub.end_date <= now
                ? "EXPIRED"
                : sub.start_date > now
                  ? "INACTIVE"
                  : sub.status,
            expiresAt: sub.end_date,
          }
        : { isActive: false }),
      ...(payment
        ? {
            payment: {
              id: payment.id,
              paymentId: payment.id,
              status: payment.status,
              amount: payment.amount,
            },
            verificationPending,
          }
        : {}),
    };
  }
  async initiatePayment(teacherId: number, phoneNumber: string) {
    const teacher = await this.teacher(teacherId);
    const phone =
      typeof phoneNumber === "string" ? normalizeMpesaPhone(phoneNumber) : null;
    if (!phone)
      throw new BadRequestException("Enter a valid Kenyan M-Pesa number.");
    this.intasend.assertEnabled();
    const { payment, created } = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id"=${teacherId} FOR UPDATE`;
      const pending = await tx.teacher_Payment.findFirst({
        where: { teacher_id: teacherId, status: "PENDING" },
        orderBy: { created_at: "desc" },
      });
      if (pending) return { payment: pending, created: false };
      return {
        payment: await tx.teacher_Payment.create({
          data: {
            teacher_id: teacherId,
            payer_phone: phone,
            amount: TEACHER_PRICE_KES,
            status: "PENDING",
          },
        }),
        created: true,
      };
    });
    if (!created) {
      if (!payment.checkout_request_id)
        throw new ConflictException({
          message:
            "A payment request is awaiting confirmation. Check your phone before trying again.",
          paymentId: payment.id,
        });
      return {
        paymentId: payment.id,
        checkoutRequestId: payment.checkout_request_id,
      };
    }
    // A timeout can follow an accepted STK request. Retain the pending record;
    // never blindly resend or label an ambiguous charge failed.
    const response = await this.intasend.initiateStkPush({
      amount: TEACHER_PRICE_KES,
      phoneNumber: phone,
      apiRef: TEACHER_PAYMENT_PREFIX + payment.id,
      name: teacher.name,
      email: teacher.email,
    });
    if (
      typeof response.checkoutRequestId !== "string" ||
      !response.checkoutRequestId ||
      response.checkoutRequestId.length > 120
    )
      throw new BadRequestException(
        "IntaSend did not return an invoice identifier.",
      );
    await this.prisma.teacher_Payment.updateMany({
      where: { id: payment.id, checkout_request_id: null },
      data: { checkout_request_id: response.checkoutRequestId },
    });
    return {
      paymentId: payment.id,
      checkoutRequestId: response.checkoutRequestId,
    };
  }
  async getPayment(teacherId: number, paymentId: string) {
    await this.teacher(teacherId);
    const payment = await this.prisma.teacher_Payment.findFirst({
      where: { id: paymentId, teacher_id: teacherId },
    });
    if (!payment) throw new NotFoundException("Payment not found.");
    if (payment.status !== "SUCCESS" && payment.checkout_request_id)
      await this.verify(
        TEACHER_PAYMENT_PREFIX + payment.id,
        payment.checkout_request_id,
      );
    const current = await this.prisma.teacher_Payment.findUniqueOrThrow({
      where: { id: payment.id },
    });
    return {
      id: current.id,
      paymentId: current.id,
      status: current.status,
      amount: current.amount,
      checkoutRequestId: current.checkout_request_id,
      mpesaReceipt: current.mpesa_receipt,
    };
  }
  async handleCallback(checkoutRequestId: string) {
    const payment = await this.prisma.teacher_Payment.findUnique({
      where: { checkout_request_id: checkoutRequestId },
    });
    if (!payment) throw new NotFoundException("Payment not found.");
    return this.verify(TEACHER_PAYMENT_PREFIX + payment.id, checkoutRequestId);
  }
  async verify(reference: string, invoiceId: string) {
    if (
      typeof reference !== "string" ||
      !/^TCHR_[0-9a-f-]{36}$/i.test(reference) ||
      typeof invoiceId !== "string" ||
      !invoiceId ||
      invoiceId.length > 120
    )
      throw new BadRequestException("Invalid teacher payment reference.");
    const payment = await this.prisma.teacher_Payment.findUnique({
      where: { id: reference.slice(TEACHER_PAYMENT_PREFIX.length) },
    });
    if (!payment) throw new NotFoundException("Payment not found.");
    if (
      payment.amount !== TEACHER_PRICE_KES ||
      (payment.checkout_request_id && payment.checkout_request_id !== invoiceId)
    )
      throw new BadRequestException("Payment invoice mismatch.");
    if (payment.status === "SUCCESS") return;
    const raw = await this.intasend.getStatus(invoiceId),
      invoice = raw?.invoice;
    if (
      !invoice ||
      invoice.invoice_id !== invoiceId ||
      invoice.api_ref !== reference ||
      invoice.currency !== "KES" ||
      Number(invoice.value) !== TEACHER_PRICE_KES ||
      !["PENDING", "PROCESSING", "COMPLETE", "FAILED", "CANCELLED"].includes(
        invoice.state,
      )
    )
      throw new BadRequestException(
        "IntaSend verification does not match the teacher payment.",
      );
    // Sandbox verification must never grant a live paid entitlement.
    if (
      invoice.state === "COMPLETE" &&
      (!this.intasend.isLive() || invoice.is_live === false)
    )
      return;
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id"=${payment.teacher_id} FOR UPDATE`;
      const fresh = await tx.teacher_Payment.findUniqueOrThrow({
        where: { id: payment.id },
      });
      if (fresh.checkout_request_id && fresh.checkout_request_id !== invoiceId)
        throw new BadRequestException("Payment invoice mismatch.");
      if (fresh.status === "SUCCESS") return;
      if (invoice.state !== "COMPLETE") {
        if (["FAILED", "CANCELLED"].includes(invoice.state))
          await tx.teacher_Payment.update({
            where: { id: fresh.id },
            data: { status: "FAILED", checkout_request_id: invoiceId },
          });
        else
          await tx.teacher_Payment.update({
            where: { id: fresh.id },
            data: { checkout_request_id: invoiceId },
          });
        return;
      }
      const user = await tx.user.findUniqueOrThrow({
        where: { id: fresh.teacher_id },
        select: { role: true },
      });
      if (user.role !== "TEACHER")
        throw new BadRequestException("The payment owner is not a teacher.");
      const existing = await tx.teacher_Subscription.findUnique({
          where: { teacher_id: fresh.teacher_id },
        }),
        now = new Date();
      const active =
        existing?.status === "ACTIVE" &&
        existing.start_date <= now &&
        existing.end_date > now;
      const base = active ? existing!.end_date : now,
        end = new Date(base.getTime() + 30 * 24 * 60 * 60 * 1000);
      const receipt =
        typeof invoice.mpesa_receipt === "string"
          ? invoice.mpesa_receipt.slice(0, 120)
          : null;
      const data = {
        status: "ACTIVE",
        start_date: active ? existing!.start_date : now,
        end_date: end,
        amount_paid: TEACHER_PRICE_KES,
        mpesa_receipt: receipt,
      };
      await tx.teacher_Subscription.upsert({
        where: { teacher_id: fresh.teacher_id },
        create: { teacher_id: fresh.teacher_id, ...data },
        update: data,
      });
      await tx.teacher_Payment.update({
        where: { id: fresh.id },
        data: {
          status: "SUCCESS",
          checkout_request_id: invoiceId,
          mpesa_receipt: receipt,
        },
      });
    });
  }
  async acceptCallback(payload: unknown, raw: string) {
    if (!this.intasend.validChallenge(payload))
      throw new ForbiddenException("Invalid IntaSend webhook challenge.");
    const body = payload as Record<string, unknown>;
    if (
      typeof body.invoice_id !== "string" ||
      body.invoice_id.length > 120 ||
      typeof body.api_ref !== "string" ||
      !/^TCHR_[0-9a-f-]{36}$/i.test(body.api_ref)
    )
      throw new BadRequestException(
        "Missing teacher invoice or payment reference.",
      );
    const event = await this.prisma.paymentWebhookEvent.create({
      data: {
        method: "INTASEND",
        eventType: EVENT_TYPE,
        providerReference: body.invoice_id,
        payload: { body: payload, raw } as Prisma.InputJsonValue,
      },
    });
    void this.processEvent(event.id).catch(() =>
      this.logger.warn(
        `Teacher payment event ${event.id} remains queued for verification.`,
      ),
    );
    return { received: true };
  }
  async processEvent(id: number) {
    const event = await this.prisma.paymentWebhookEvent.findUnique({
      where: { id },
    });
    if (!event || event.processedAt || event.eventType !== EVENT_TYPE) return;
    const body = (event.payload as any).body;
    try {
      await this.verify(body.api_ref, body.invoice_id);
    } catch (error) {
      if (
        error instanceof HttpException &&
        [400, 404].includes(error.getStatus())
      ) {
        await this.prisma.paymentWebhookEvent.update({
          where: { id },
          data: {
            processedAt: new Date(),
            processingNotes:
              "Rejected: teacher invoice/order verification mismatch",
          },
        });
        return;
      }
      throw error;
    }
    await this.prisma.paymentWebhookEvent.update({
      where: { id },
      data: {
        processedAt: new Date(),
        processingNotes: "Teacher payment verified against IntaSend status API",
      },
    });
  }
  @Cron("0 * * * * *") async retryCallbacks() {
    if (!this.intasend.isConfigured()) return;
    const events = await this.prisma.paymentWebhookEvent.findMany({
      where: { method: "INTASEND", eventType: EVENT_TYPE, processedAt: null },
      orderBy: { id: "asc" },
      take: 50,
    });
    for (const event of events)
      try {
        await this.processEvent(event.id);
      } catch {
        this.logger.warn(`Teacher event ${event.id} awaits verification.`);
      }
  }
  @Cron("0 */15 * * * *") async reconcile() {
    if (!this.intasend.isConfigured()) return;
    const payments = await this.prisma.teacher_Payment.findMany({
      where: {
        status: "PENDING",
        checkout_request_id: { not: null },
        created_at: { lt: new Date(Date.now() - 15 * 60 * 1000) },
      },
      orderBy: { created_at: "asc" },
      take: 50,
    });
    for (const payment of payments)
      try {
        await this.verify(
          TEACHER_PAYMENT_PREFIX + payment.id,
          payment.checkout_request_id!,
        );
      } catch {
        this.logger.warn(
          `Teacher payment ${payment.id} awaits status reconciliation.`,
        );
      }
  }
}
