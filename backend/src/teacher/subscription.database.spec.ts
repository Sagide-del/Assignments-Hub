import { IntasendPaymentsService } from "../independent-students/intasend-payments.service";
import "reflect-metadata";
import {
  Controller,
  Get,
  INestApplication,
  UseGuards,
  ValidationPipe,
} from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { ThrottlerModule } from "@nestjs/throttler";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "crypto";
import { TeacherModule } from "./teacher.module";
import {
  TeacherSubscriptionService,
  TEACHER_PAYMENT_PREFIX,
} from "./subscription.service";
import { PaywallGuard } from "./paywall.guard";
import { IntaSendService } from "../payments/intasend.service";
import { PrismaService } from "../prisma/prisma.service";
import { JwtStrategy } from "../auth/strategies/jwt.strategy";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { TenantGuard } from "../common/guards/tenant.guard";
@Controller("teacher-test")
class ProtectedPdfFixture {
  @Get("document.pdf") @UseGuards(PaywallGuard) pdf() {
    return "%PDF-1.4 test fixture";
  }
}
const integration = process.env.TEACHER_SUBSCRIPTION_TEST_DATABASE_URL
  ? describe
  : describe.skip;
integration(
  "Teacher subscription API and atomic verification — provider mocked",
  () => {
    let db: PrismaClient,
      service: TeacherSubscriptionService,
      app: INestApplication,
      base: string,
      teacher: any,
      other: any,
      student: any;
    const remote = new Map<string, any>();
    const provider = {
      assertEnabled: jest.fn(),
      isLive: jest.fn(() => true),
      isConfigured: () => true,
      validChallenge: (b: any) => b?.challenge === "fixture-challenge",
      initiateStkPush: jest.fn(),
      getStatus: jest.fn(),
    };
    const jwt = new JwtService({ secret: "teacher-subscription-test-only" });
    const headers = (user = teacher) => ({
      Authorization: `Bearer ${jwt.sign({ sub: user.id, schoolId: user.schoolId, role: user.role })}`,
      "Content-Type": "application/json",
    });
    const api = (path: string, user = teacher, init: RequestInit = {}) =>
      fetch(base + path, {
        ...init,
        headers: { ...headers(user), ...init.headers },
      });
    async function start(user = teacher) {
      return service.initiatePayment(user.id, "0712345678");
    }
    function invoice(payment: any, state = "COMPLETE") {
      const value: any = {
        invoice: {
          invoice_id: payment.checkoutRequestId,
          api_ref: TEACHER_PAYMENT_PREFIX + payment.paymentId,
          currency: "KES",
          value: 199,
          state,
          mpesa_receipt: "TESTRECEIPT",
          is_live: true,
        },
      };
      remote.set(payment.checkoutRequestId, value);
      return value;
    }
    async function settled(id: number) {
      for (let i = 0; i < 100; i++) {
        if (
          (await db.paymentWebhookEvent.findUnique({ where: { id } }))
            ?.processedAt
        )
          return;
        await new Promise((r) => setTimeout(r, 10));
      }
      throw Error("Webhook did not settle");
    }
    async function cleanup() {
      await db.paymentWebhookEvent.deleteMany({
        where: { eventType: "TEACHER_INTASEND" },
      });
      await db.teacher_Payment.deleteMany({
        where: {
          teacher: {
            school: {
              code: { in: ["TEACHER_SUB_TEST_A", "TEACHER_SUB_TEST_B"] },
            },
          },
        },
      });
      await db.teacher_Subscription.deleteMany({
        where: {
          teacher: {
            school: {
              code: { in: ["TEACHER_SUB_TEST_A", "TEACHER_SUB_TEST_B"] },
            },
          },
        },
      });
      await db.school.deleteMany({
        where: { code: { in: ["TEACHER_SUB_TEST_A", "TEACHER_SUB_TEST_B"] } },
      });
    }
    beforeAll(async () => {
      const url = new URL(process.env.TEACHER_SUBSCRIPTION_TEST_DATABASE_URL!);
      if (
        url.hostname !== "127.0.0.1" ||
        url.pathname !== "/teacher_subscription_test"
      )
        throw Error("Disposable localhost teacher_subscription_test only");
      db = new PrismaClient({ datasources: { db: { url: url.toString() } } });
      await cleanup();
      const a = await db.school.create({
          data: { name: "Teacher fixture A", code: "TEACHER_SUB_TEST_A" },
        }),
        b = await db.school.create({
          data: { name: "Teacher fixture B", code: "TEACHER_SUB_TEST_B" },
        });
      teacher = await db.user.create({
        data: { name: "Teacher A", role: "TEACHER", schoolId: a.id },
      });
      other = await db.user.create({
        data: { name: "Teacher B", role: "TEACHER", schoolId: b.id },
      });
      student = await db.user.create({
        data: { name: "Student fixture", role: "STUDENT", schoolId: a.id },
      });
      const module = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({ isGlobal: true }),
          ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
          TeacherModule,
        ],
        controllers: [ProtectedPdfFixture],
        providers: [JwtStrategy],
      })
        .overrideProvider(PrismaService)
        .useValue(db)
        .overrideProvider(ConfigService)
        .useValue(
          new ConfigService({ JWT_SECRET: "teacher-subscription-test-only" }),
        )
        .overrideProvider(IntaSendService)
        .useValue(provider)
        .compile();
      app = module.createNestApplication({ rawBody: true, logger: false });
      const reflector = app.get(Reflector);
      app.useGlobalGuards(
        new JwtAuthGuard(reflector),
        new RolesGuard(reflector),
        new TenantGuard(),
      );
      app.useGlobalPipes(
        new ValidationPipe({ whitelist: true, transform: true }),
      );
      await app.listen(0, "127.0.0.1");
      base = await app.getUrl();
      service = app.get(TeacherSubscriptionService);
    }, 30000);
    beforeEach(async () => {
      await db.teacher_Payment.deleteMany();
      await db.teacher_Subscription.deleteMany();
      await db.paymentWebhookEvent.deleteMany();
      remote.clear();
      provider.assertEnabled.mockReset();
      provider.isLive.mockReset().mockReturnValue(true);
      provider.initiateStkPush
        .mockReset()
        .mockImplementation(async (input: any) => {
          const id = randomUUID();
          remote.set(id, {
            invoice: {
              invoice_id: id,
              api_ref: input.apiRef,
              currency: "KES",
              value: 199,
              state: "PENDING",
            },
          });
          return { checkoutRequestId: id };
        });
      provider.getStatus
        .mockReset()
        .mockImplementation(async (id: string) => remote.get(id));
    });
    afterAll(async () => {
      await app?.close();
      if (db) {
        await cleanup();
        await db.$disconnect();
      }
    });
    it("requires JWT and teacher role; a new teacher is inactive and cannot download a PDF", async () => {
      expect((await fetch(base + "/teacher/subscription/status")).status).toBe(
        401,
      );
      expect((await api("/teacher/subscription/status", student)).status).toBe(
        403,
      );
      const r = await api("/teacher/subscription/status");
      expect(r.status).toBe(200);
      expect(await r.json()).toEqual({ isActive: false });
      const denied = await api("/teacher-test/document.pdf");
      expect(denied.status).toBe(403);
      expect((await denied.json()).upgradeUrl).toBe("/teacher/subscribe");
    });
    it("initiates a fixed KES199 charge, normalizes phone and enforces rate limits", async () => {
      const statuses = [];
      for (let i = 0; i < 4; i++)
        statuses.push(
          (
            await api("/teacher/subscription/initiate", teacher, {
              method: "POST",
              body: JSON.stringify({
                phone: "0712345678",
                amount: 1,
                teacher_id: other.id,
              }),
            })
          ).status,
        );
      expect(statuses).toEqual([201, 201, 201, 429]);
      expect(await db.teacher_Payment.count()).toBe(1);
      expect((await db.teacher_Payment.findFirstOrThrow()).payer_phone).toBe("254712345678");
      expect(provider.initiateStkPush).toHaveBeenCalledTimes(1);
      expect(provider.initiateStkPush).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: 199,
          phoneNumber: "254712345678",
          apiRef: expect.stringMatching(/^TCHR_/),
        }),
      );
    });
    it("prevents two concurrent initiation calls from sending duplicate prompts", async () => {
      const r = await Promise.allSettled([start(), start()]);
      expect(r.some((x) => x.status === "fulfilled")).toBe(true);
      expect(provider.initiateStkPush).toHaveBeenCalledTimes(1);
      expect(await db.teacher_Payment.count()).toBe(1);
    });
    it("rejects malformed numbers before writing; leaves an ambiguous request pending", async () => {
      await expect(service.initiatePayment(teacher.id, "123")).rejects.toThrow(
        "valid Kenyan",
      );
      expect(await db.teacher_Payment.count()).toBe(0);
      provider.initiateStkPush.mockRejectedValue(new Error("provider timeout"));
      await expect(start()).rejects.toThrow("timeout");
      await expect(start()).rejects.toThrow("awaiting confirmation");
      expect(provider.initiateStkPush).toHaveBeenCalledTimes(1);
      expect((await db.teacher_Payment.findFirstOrThrow()).status).toBe(
        "PENDING",
      );
    });
    it("activates once under concurrent duplicate confirmations and unlocks the PDF", async () => {
      const p = await start();
      invoice(p);
      const before = Date.now();
      await Promise.all([
        service.handleCallback(p.checkoutRequestId),
        service.handleCallback(p.checkoutRequestId),
      ]);
      const sub = await db.teacher_Subscription.findUniqueOrThrow({
        where: { teacher_id: teacher.id },
      });
      expect(sub.end_date.getTime() - before).toBeGreaterThanOrEqual(
        30 * 86400000,
      );
      expect(sub.end_date.getTime() - before).toBeLessThan(
        30 * 86400000 + 5000,
      );
      expect(
        (
          await db.teacher_Payment.findUniqueOrThrow({
            where: { id: p.paymentId },
          })
        ).status,
      ).toBe("SUCCESS");
      expect((await api("/teacher-test/document.pdf")).status).toBe(200);
      expect(await db.teacher_Subscription.count()).toBe(1);
    });
    it("recovers a completed payment after reload without another STK request", async()=>{
      const p=await start();
      const pending=await (await api("/teacher/subscription/status")).json();
      expect(pending.isActive).toBe(false);
      expect(pending.payment).toMatchObject({id:p.paymentId,status:"PENDING"});
      invoice(p);
      const recovered=await (await api("/teacher/subscription/status")).json();
      expect(recovered.isActive).toBe(true);
      expect(recovered.payment).toMatchObject({id:p.paymentId,status:"SUCCESS"});
      expect((await api("/teacher-test/document.pdf")).status).toBe(200);
      expect(provider.initiateStkPush).toHaveBeenCalledTimes(1);
      const expires=recovered.expiresAt;
      expect((await (await api("/teacher/subscription/status")).json()).expiresAt).toBe(expires);
      const peer=await (await api("/teacher/subscription/status",other)).json();
      expect(peer).toEqual({isActive:false});
    });
    it("keeps the payment reference and does not charge again if provider verification is temporarily unavailable",async()=>{
      const p=await start();provider.getStatus.mockRejectedValueOnce(new Error("temporary outage"));
      const snapshot=await (await api("/teacher/subscription/status")).json();
      expect(snapshot.isActive).toBe(false);expect(snapshot.verificationPending).toBe(true);
      expect(snapshot.payment.id).toBe(p.paymentId);
      expect(provider.initiateStkPush).toHaveBeenCalledTimes(1);
      const response=await service.getPayment(teacher.id,p.paymentId);
      expect(response.id).toBe(p.paymentId);expect(response.paymentId).toBe(p.paymentId);
    });
    it("adds a renewal after the existing expiry instead of losing paid days", async () => {
      const a = await start();
      invoice(a);
      await service.handleCallback(a.checkoutRequestId);
      const first = await db.teacher_Subscription.findUniqueOrThrow({
        where: { teacher_id: teacher.id },
      });
      const b = await start();
      invoice(b);
      await Promise.all([
        service.handleCallback(b.checkoutRequestId),
        service.handleCallback(b.checkoutRequestId),
      ]);
      const next = await db.teacher_Subscription.findUniqueOrThrow({
        where: { teacher_id: teacher.id },
      });
      expect(next.end_date.getTime() - first.end_date.getTime()).toBe(
        30 * 86400000,
      );
      expect(next.start_date).toEqual(first.start_date);
    });
    it("returns expired/future subscriptions as inactive", async () => {
      await db.teacher_Subscription.create({
        data: {
          teacher_id: teacher.id,
          status: "ACTIVE",
          start_date: new Date(Date.now() - 60 * 86400000),
          end_date: new Date(Date.now() - 86400000),
        },
      });
      expect(await service.getStatus(teacher.id)).toMatchObject({
        isActive: false,
        status: "EXPIRED",
      });
      await db.teacher_Subscription.update({
        where: { teacher_id: teacher.id },
        data: {
          start_date: new Date(Date.now() + 86400000),
          end_date: new Date(Date.now() + 31 * 86400000),
        },
      });
      expect(await service.getStatus(teacher.id)).toMatchObject({
        isActive: false,
        status: "INACTIVE",
      });
    });
    it.each(["value", "currency", "api_ref", "invoice_id"])(
      "refuses an invoice with mismatched %s",
      async (field) => {
        const p = await start(),
          raw = invoice(p);
        raw.invoice[field] = field === "value" ? 1 : "WRONG";
        await expect(
          service.handleCallback(p.checkoutRequestId),
        ).rejects.toThrow("does not match");
        expect(await db.teacher_Subscription.count()).toBe(0);
      },
    );
    it("fails declined payments without activating and never activates sandbox payments", async () => {
      const p = await start();
      invoice(p, "CANCELLED");
      await service.handleCallback(p.checkoutRequestId);
      expect(
        (
          await db.teacher_Payment.findUniqueOrThrow({
            where: { id: p.paymentId },
          })
        ).status,
      ).toBe("FAILED");
      const next = await start();
      invoice(next);
      provider.isLive.mockReturnValue(false);
      await service.handleCallback(next.checkoutRequestId);
      expect(await db.teacher_Subscription.count()).toBe(0);
      expect(
        (
          await db.teacher_Payment.findUniqueOrThrow({
            where: { id: next.paymentId },
          })
        ).status,
      ).toBe("PENDING");
    });
    it("does not trust a callback's COMPLETE claim or an invalid challenge", async () => {
      const p = await start();
      const payload = {
        challenge: "bad",
        invoice_id: p.checkoutRequestId,
        api_ref: TEACHER_PAYMENT_PREFIX + p.paymentId,
        state: "COMPLETE",
      };
      expect(
        (
          await fetch(base + "/payments/teacher-callback", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        ).status,
      ).toBe(403);
      expect(await db.paymentWebhookEvent.count()).toBe(0);
      await service.acceptCallback(
        { ...payload, challenge: "fixture-challenge" },
        "exact raw body",
      );
      const event = await db.paymentWebhookEvent.findFirstOrThrow();
      await settled(event.id);
      expect(await db.teacher_Subscription.count()).toBe(0);
    });
    it("durably stores exact raw JSON and acknowledges before slow provider verification", async () => {
      const p = await start();
      const rawInvoice = invoice(p);
      let release!: (v: any) => void;
      provider.getStatus.mockImplementation(
        () =>
          new Promise((resolve) => {
            release = resolve;
          }),
      );
      const raw =
        ' {\n"challenge":"fixture-challenge","invoice_id":"' +
        p.checkoutRequestId +
        '","api_ref":"' +
        TEACHER_PAYMENT_PREFIX +
        p.paymentId +
        '","state":"COMPLETE"\n}';
      const response = await fetch(base + "/payments/teacher-callback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: raw,
      });
      expect(response.status).toBe(200);
      const event = await db.paymentWebhookEvent.findFirstOrThrow();
      expect((event.payload as any).raw).toBe(raw);
      for (let i = 0; i < 50 && !release; i++)
        await new Promise((r) => setTimeout(r, 10));
      release(rawInvoice);
      await settled(event.id);
      expect((await service.getStatus(teacher.id)).isActive).toBe(true);
    });
    it("dispatches teacher references arriving through the existing shared webhook inbox", async () => {
      const p = await start();
      invoice(p);
      const event = await db.paymentWebhookEvent.create({
        data: {
          method: "INTASEND",
          eventType: "INDEPENDENT_INTASEND",
          providerReference: p.checkoutRequestId,
          payload: {
            body: {
              api_ref: TEACHER_PAYMENT_PREFIX + p.paymentId,
              invoice_id: p.checkoutRequestId,
            },
            raw: "shared webhook fixture",
          },
        },
      });
      const shared = new IntasendPaymentsService(
        db as any,
        {} as any,
        {} as any,
        undefined,
        service,
      );
      await shared.processEvent(event.id);
      expect((await service.getStatus(teacher.id)).isActive).toBe(true);
      expect(
        (
          await db.paymentWebhookEvent.findUniqueOrThrow({
            where: { id: event.id },
          })
        ).processedAt,
      ).not.toBeNull();
    });
    it("prevents one teacher from querying another teacher's payment", async () => {
      const p = await start();
      expect(
        (await api("/teacher/subscription/payment/" + p.paymentId, other))
          .status,
      ).toBe(404);
    });
    it("rolls subscription changes back when recording success fails", async () => {
      const collision = randomUUID();
      await db.teacher_Payment.create({
        data: {
          teacher_id: other.id,
          status: "SUCCESS",
          checkout_request_id: collision,
        },
      });
      const p = await db.teacher_Payment.create({
        data: { teacher_id: teacher.id, status: "PENDING" },
      });
      invoice({ paymentId: p.id, checkoutRequestId: collision });
      await expect(
        service.verify(TEACHER_PAYMENT_PREFIX + p.id, collision),
      ).rejects.toThrow();
      expect(await db.teacher_Subscription.count()).toBe(0);
      expect(
        (await db.teacher_Payment.findUniqueOrThrow({ where: { id: p.id } }))
          .status,
      ).toBe("PENDING");
    });
    it("reconciles an old pending invoice through the same verifier", async () => {
      const p = await start();
      invoice(p);
      await db.teacher_Payment.update({
        where: { id: p.paymentId },
        data: { created_at: new Date(Date.now() - 16 * 60000) },
      });
      await service.reconcile();
      expect((await service.getStatus(teacher.id)).isActive).toBe(true);
    });
  },
);
