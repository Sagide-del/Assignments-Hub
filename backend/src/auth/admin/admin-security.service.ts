import { ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Prisma } from "@prisma/client";
import { randomBytes, randomUUID } from "crypto";
import { AuditService } from "../../audit/audit.service";
import { PrismaService } from "../../prisma/prisma.service";
import { AuthenticatedUser } from "../interfaces/authenticated-user.interface";
import { AccountMailer } from "./account-mailer.service";
import { matchTotp, recoveryHash, seal, sha256, unseal } from "./totp";

export type Purpose = "GOOGLE_LOGIN" | "GOOGLE_CONFIRM_IDENTITY" | "GOOGLE_LINK" | "GOOGLE_LINK_CONFIRM" | "TWO_STEP_LOGIN" | "TWO_STEP_SETUP" | "PASSWORD_RESET";
export interface Visit { ip?: string; device?: string }
const MINUTE = 60_000, TRIES = 8, PAUSE = 15 * MINUTE, CONFIRMED_FOR = 10 * MINUTE;
const NOTICES: Record<string, string> = {
  google_linked: "A Google account was linked", google_unlinked: "The linked Google account was disconnected", password_changed: "The password was changed", password_reset: "The password was reset with a recovery link",
  two_step_on: "Two-step sign-in was turned on", two_step_off: "Two-step sign-in was turned off", recovery_codes: "New recovery codes were created", recovery_code_used: "A recovery code was used", paused: "Two-step codes were paused after repeated wrong attempts",
};

/** A token from before sessions were recorded works only until this administrator has a recorded one. */
export async function adminSessionLive(prisma: PrismaService, userId: number, id?: string | null) {
  if (id) return !!(await prisma.adminSession.findFirst({ where: { id, userId, revokedAt: null }, select: { id: true } }));
  return !(await prisma.adminSession.findFirst({ where: { userId }, select: { id: true } }));
}

/** Sessions, single-use tokens, two-step codes and attempt limits for platform administrators. */
@Injectable()
export class AdminSecurityService {
  constructor(private readonly prisma: PrismaService, private readonly config: ConfigService, private readonly audit: AuditService, private readonly mailer: AccountMailer) {}

  // Sessions
  async openSession(userId: number, method: string, visit: Visit) {
    const { id } = await this.prisma.adminSession.create({ data: { id: randomUUID(), userId, method, device: visit.device, ipAddress: visit.ip } });
    return id;
  }
  sessionLive(userId: number, id?: string | null) { return adminSessionLive(this.prisma, userId, id); }
  async continueSession(userId: number, id: string, visit: Visit) {
    const { count } = await this.prisma.adminSession.updateMany({ where: { id, userId, revokedAt: null }, data: { lastSeenAt: new Date(), ...(visit.ip ? { ipAddress: visit.ip } : {}) } });
    return count === 1;
  }
  /** Ends sessions at once: the next request with their access token is refused too. */
  async endSessions(userId: number, which: { only?: string; except?: string; method?: string } = {}) {
    const now = new Date(), rows = await this.prisma.adminSession.findMany({ where: { userId, revokedAt: null, ...(which.method ? { method: which.method } : {}), ...(which.only ? { id: which.only } : which.except ? { id: { not: which.except } } : {}) }, select: { id: true } });
    const ids = rows.map((r) => r.id), everything = !which.only && !which.method;
    await this.prisma.$transaction([
      this.prisma.adminSession.updateMany({ where: { id: { in: ids } }, data: { revokedAt: now } }),
      this.prisma.refreshToken.updateMany({ where: { userId, revokedAt: null, OR: [{ sessionId: { in: ids } }, ...(everything ? [{ sessionId: null }] : [])] }, data: { revokedAt: now } }),
    ]);
    return ids.length;
  }
  async sessions(user: AuthenticatedUser) {
    const live = await this.prisma.refreshToken.findMany({ where: { userId: user.id, revokedAt: null, expiresAt: { gt: new Date() }, sessionId: { not: null } }, select: { sessionId: true } });
    const rows = await this.prisma.adminSession.findMany({ where: { userId: user.id, revokedAt: null, id: { in: live.map((t) => t.sessionId!) } }, orderBy: { lastSeenAt: "desc" } });
    return rows.map((s) => ({ id: s.id, current: s.id === user.sessionId, method: s.method, device: s.device, ip: s.ipAddress, started_at: s.createdAt, last_seen_at: s.lastSeenAt }));
  }

  // Confirming it is really them
  async confirm(user: AuthenticatedUser, method: "PASSWORD" | "GOOGLE") {
    const { count } = await this.prisma.adminSession.updateMany({ where: { id: user.sessionId ?? "", userId: user.id, revokedAt: null }, data: { confirmedAt: new Date(), confirmedWith: method } });
    if (!count) throw new ForbiddenException("Sign in again before changing security settings.");
    return this.confirmation(user);
  }
  async confirmation(user: AuthenticatedUser) {
    const s = user.sessionId ? await this.prisma.adminSession.findFirst({ where: { id: user.sessionId, userId: user.id, revokedAt: null } }) : null;
    const until = s?.confirmedAt ? new Date(s.confirmedAt.getTime() + CONFIRMED_FOR) : null;
    return until && until > new Date() ? { until, with: s!.confirmedWith } : null;
  }
  async needConfirmed(user: AuthenticatedUser, password = false) {
    const c = await this.confirmation(user);
    if (!c) throw new ForbiddenException("Confirm it is you first.");
    if (password && c.with !== "PASSWORD") throw new ForbiddenException("Confirm with your password for this change.");
  }

  // Single-use tokens
  async issue(purpose: Purpose, minutes: number, about: { userId?: number; sessionId?: string; data?: Prisma.InputJsonObject } = {}) {
    const token = randomBytes(32).toString("base64url");
    await this.prisma.authChallenge.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 24 * 60 * MINUTE) } } });
    await this.prisma.authChallenge.create({ data: { tokenHash: sha256(token), purpose, expiresAt: new Date(Date.now() + minutes * MINUTE), ...about } });
    return token;
  }
  private open(purpose: Purpose, token: string | undefined, sessionId?: string): Prisma.AuthChallengeWhereInput {
    return { tokenHash: sha256(token || "none"), purpose, usedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: 5 }, ...(sessionId ? { sessionId } : {}) };
  }
  peek(purpose: Purpose, token: string | undefined, sessionId?: string) { return this.prisma.authChallenge.findFirst({ where: this.open(purpose, token, sessionId) }); }
  attempt(id: number) { return this.prisma.authChallenge.update({ where: { id }, data: { attempts: { increment: 1 } } }); }
  /** Uses the token up. Of two requests at the same moment, one succeeds. */
  async take(purpose: Purpose, token: string | undefined, sessionId?: string) {
    const { count } = await this.prisma.authChallenge.updateMany({ where: this.open(purpose, token, sessionId), data: { usedAt: new Date() } });
    if (count !== 1) throw new UnauthorizedException("This step has expired or was already used. Please start again.");
    return this.prisma.authChallenge.findUniqueOrThrow({ where: { tokenHash: sha256(token!) } });
  }
  cancel(userId: number, purpose: Purpose) { return this.prisma.authChallenge.updateMany({ where: { userId, purpose, usedAt: null }, data: { usedAt: new Date() } }); }

  // Attempt limits
  /**
   * Eight wrong passwords from one address pause that address for 15 minutes. Forty from anywhere pause every address
   * the administrator has not signed in from, so a stranger cannot lock the administrator out by guessing.
   */
  async passwordPaused(userId: number, ip?: string) {
    const since = new Date(Date.now() - PAUSE), wrong = { action: "auth.login.failed", resource: `User:${userId}` };
    const good = await this.prisma.auditLog.findFirst({ where: { userId, action: "auth.login", ipAddress: ip ?? null, createdAt: { gt: since } }, orderBy: { createdAt: "desc" } });
    if ((await this.prisma.auditLog.count({ where: { ...wrong, ipAddress: ip ?? null, createdAt: { gt: good?.createdAt ?? since } } })) >= TRIES) return true;
    if ((await this.prisma.auditLog.count({ where: { ...wrong, createdAt: { gt: since } } })) < TRIES * 5) return false;
    return !ip || !(await this.prisma.adminSession.findFirst({ where: { userId, ipAddress: ip }, select: { id: true } }));
  }
  private async codeFailed(userId: number, visit: Visit) {
    const { codeFailures } = await this.prisma.adminSecurity.update({ where: { userId }, data: { codeFailures: { increment: 1 } } });
    if (codeFailures < TRIES) return;
    await this.prisma.adminSecurity.update({ where: { userId }, data: { codeFailures: 0, codePausedUntil: new Date(Date.now() + PAUSE) } });
    await this.notify(userId, "paused", visit);
  }

  // Two-step sign-in
  private get secret() {
    const s = this.config.get<string>("JWT_SECRET");
    if (!s) throw new ForbiddenException("Two-step sign-in needs JWT_SECRET on the server.");
    return s;
  }
  seal(text: string) { return seal(text, this.secret); }
  unseal(text: string) { return unseal(text, this.secret); }
  async twoStep(userId: number) { return !!(await this.prisma.adminSecurity.findUnique({ where: { userId } }))?.totpEnabledAt; }
  /** Accepts each app code once, and each recovery code once. */
  async checkCode(userId: number, raw: string | undefined, visit: Visit) {
    const code = (raw ?? "").replace(/\s/g, ""), s = await this.prisma.adminSecurity.findUnique({ where: { userId } });
    if (!code || !s?.totpEnabledAt || !s.totpSecret || (s.codePausedUntil && s.codePausedUntil > new Date())) return false;
    let good = false;
    if (/^\d{6}$/.test(code)) {
      let step: number | null = null;
      try { step = matchTotp(this.unseal(s.totpSecret), code); } catch { /* the server's secret changed: a recovery code still works */ }
      good = step !== null && (await this.prisma.adminSecurity.updateMany({ where: { userId, totpLastStep: { lt: step } }, data: { totpLastStep: step } })).count === 1;
    } else {
      const hash = recoveryHash(code);
      good = (await this.prisma.$executeRaw`UPDATE "admin_security" SET "recovery_codes" = array_remove("recovery_codes", ${hash}) WHERE "user_id" = ${userId} AND ${hash} = ANY("recovery_codes")`) === 1;
      if (good) await this.notify(userId, "recovery_code_used", visit);
    }
    if (good) await this.prisma.adminSecurity.update({ where: { userId }, data: { codeFailures: 0 } });
    else await this.codeFailed(userId, visit);
    return good;
  }

  // Notices
  async notify(userId: number, what: string, visit: Visit) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, include: { adminSecurity: true } });
    if (!user) return;
    await this.audit.record({ action: `auth.security.${what}`, userId, schoolId: user.schoolId, resource: `User:${userId}`, ipAddress: visit.ip, metadata: { device: visit.device } });
    void this.mailer.send([user.email, user.adminSecurity?.googleEmail], "Assignment Hub security notice",
      `${NOTICES[what]} for your administrator account.\n\nWhen: ${new Date().toUTCString()}\nDevice: ${visit.device ?? "unknown"}\n\nIf this was not you, sign in, change your password and sign out other sessions.`);
  }
  static notice(action: string) { return NOTICES[action.replace("auth.security.", "")] ?? action; }
}
