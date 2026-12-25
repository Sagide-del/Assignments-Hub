import { BadRequestException, ConflictException, ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Prisma, Role, User } from "@prisma/client";
import * as bcrypt from "bcrypt";
import { OAuth2Client } from "google-auth-library";
import { AuditService } from "../../audit/audit.service";
import { PrismaService } from "../../prisma/prisma.service";
import { AuthService } from "../auth.service";
import { verifyGoogleCredential } from "../google-identity";
import { AuthenticatedUser } from "../interfaces/authenticated-user.interface";
import { AccountMailer } from "./account-mailer.service";
import { AdminSecurityService, Purpose, Visit } from "./admin-security.service";
import { matchTotp, newRecoveryCodes, newTotpSecret, recoveryHash } from "./totp";

const NOT_LINKED = "This Google account cannot sign in here. Sign in with your password, then link Google in Account and Security.";
const SAME_REPLY = "If that address belongs to an administrator account, a reset link is on its way. It works once and expires in 30 minutes.";

/** Google, password, two-step and recovery for the platform administrator. Nothing here creates an account or changes a role. */
@Injectable()
export class AdminAccountService {
  private readonly client = new OAuth2Client();
  constructor(
    private readonly prisma: PrismaService, private readonly config: ConfigService, private readonly auth: AuthService,
    private readonly security: AdminSecurityService, private readonly mailer: AccountMailer, private readonly audit: AuditService,
  ) {}

  private admin(where: Prisma.UserWhereInput) { return this.prisma.user.findFirst({ where: { ...where, role: Role.PLATFORM_ADMIN, isActive: true } }); }
  private async self(user: AuthenticatedUser) {
    const found = await this.admin({ id: user.id });
    if (!found) throw new UnauthorizedException("Sign in again.");
    return found;
  }
  /** The nonce in Google's token must be one this server issued for this purpose, and it works once. */
  private async google(credential: string, purpose: Purpose, sessionId?: string) {
    const identity = await verifyGoogleCredential(this.client, this.config.get<string>("GOOGLE_CLIENT_ID"), credential);
    await this.security.take(purpose, identity.nonce, sessionId);
    return identity;
  }

  // Signing in
  async loginNonce() { return { nonce: await this.security.issue("GOOGLE_LOGIN", 10) }; }
  /** Only the linked Google identity opens an account. The email address is never used to find one. */
  async googleSignIn(credential: string, visit: Visit) {
    const { sub } = await this.google(credential, "GOOGLE_LOGIN"), user = await this.admin({ googleSub: sub });
    if (!user) {
      await this.audit.record({ action: "auth.google.refused", ipAddress: visit.ip, metadata: { where: "administrator", device: visit.device } });
      throw new UnauthorizedException(NOT_LINKED);
    }
    return this.auth.continueAdminSignIn(user, "GOOGLE", visit);
  }
  async twoStepSignIn(challenge: string, code: string, visit: Visit) {
    const step = await this.security.peek("TWO_STEP_LOGIN", challenge), user = step?.userId ? await this.admin({ id: step.userId }) : null;
    if (!step || !user) throw new UnauthorizedException("This sign-in has expired. Please start again.");
    if (!(await this.security.checkCode(user.id, code, visit))) {
      await this.security.attempt(step.id);
      throw new UnauthorizedException("That code is not right. Use the newest code from your app, or a recovery code.");
    }
    await this.security.take("TWO_STEP_LOGIN", challenge);
    return this.auth.openAdminSession(user, (step.data as { method: string }).method, visit);
  }

  // Forgotten password
  requestReset(email: string, visit: Visit) {
    // Not awaited: the reply is the same, and as quick, whether or not the account exists.
    if (this.mailer.enabled) void this.sendReset(email.trim(), visit).catch(() => undefined);
    return { message: SAME_REPLY, email_ready: this.mailer.enabled };
  }
  private async sendReset(email: string, visit: Visit) {
    const user = await this.admin({ email: { equals: email, mode: "insensitive" } });
    if (!user) return;
    const recent = await this.prisma.authChallenge.count({ where: { userId: user.id, purpose: "PASSWORD_RESET", createdAt: { gt: new Date(Date.now() - 3_600_000) } } });
    if (recent >= 3) return;
    await this.security.cancel(user.id, "PASSWORD_RESET");
    const token = await this.security.issue("PASSWORD_RESET", 30, { userId: user.id }), linked = await this.prisma.adminSecurity.findUnique({ where: { userId: user.id } });
    await this.audit.record({ action: "auth.recovery.requested", userId: user.id, schoolId: user.schoolId, ipAddress: visit.ip, metadata: { device: visit.device } });
    const site = this.config.get<string>("FRONTEND_URL")?.replace(/\/$/, "") || "https://assignmenthub.co.ke";
    // After the # so that it stays out of server logs and referrer headers.
    await this.mailer.send([user.email, linked?.googleEmail], "Reset your Assignment Hub password",
      `Choose a new password for your administrator account:\n\n${site}/recover-account?account=admin#token=${token}\n\nThe link works once and expires in 30 minutes. If you did not ask for it, ignore this email: your password has not changed.`);
  }
  async reset(token: string, password: string, visit: Visit) {
    this.checkPassword(password);
    const { userId } = await this.security.take("PASSWORD_RESET", token), user = userId ? await this.admin({ id: userId }) : null;
    if (!user) throw new UnauthorizedException("This step has expired or was already used. Please start again.");
    await this.setPassword(user, password);
    await this.security.endSessions(user.id);
    await this.security.notify(user.id, "password_reset", visit);
    return { message: "Your password was changed. Sign in with the new one." };
  }
  private checkPassword(password: string) {
    const size = Buffer.byteLength(password, "utf8");
    if (size < 12 || size > 72) throw new BadRequestException("Use a password of 12 to 72 characters.");
  }
  private async setPassword(user: User, password: string) {
    if (user.passwordHash && (await bcrypt.compare(password, user.passwordHash))) throw new BadRequestException("Choose a password you are not using now.");
    const passwordHash = await bcrypt.hash(password, 12), now = new Date();
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
      this.prisma.adminSecurity.upsert({ where: { userId: user.id }, create: { userId: user.id, passwordChangedAt: now }, update: { passwordChangedAt: now } }),
      this.prisma.authChallenge.updateMany({ where: { userId: user.id, purpose: { in: ["PASSWORD_RESET", "TWO_STEP_LOGIN"] }, usedAt: null }, data: { usedAt: now } }),
    ]);
  }

  // Account and Security
  async overview(actor: AuthenticatedUser) {
    const user = await this.self(actor), s = await this.prisma.adminSecurity.findUnique({ where: { userId: user.id } }), mine = { userId: user.id };
    const [events, history, sessions, confirmed] = await Promise.all([
      this.prisma.auditLog.findMany({ where: { ...mine, action: { startsWith: "auth.security." } }, orderBy: { createdAt: "desc" }, take: 10 }),
      this.prisma.auditLog.findMany({ where: { OR: [{ ...mine, action: { in: ["auth.login", "auth.google.login"] } }, { action: "auth.login.failed", resource: `User:${user.id}` }] }, orderBy: { createdAt: "desc" }, take: 20 }),
      this.security.sessions(actor), this.security.confirmation(actor),
    ]);
    const device = (m: unknown) => (m as { device?: string } | null)?.device ?? null;
    return {
      profile: { name: user.name, email: user.email, since: user.createdAt },
      password: { set: !!user.passwordHash, changed_at: s?.passwordChangedAt ?? null },
      google: { linked: !!user.googleSub, email: user.googleSub ? s?.googleEmail ?? null : null, linked_at: user.googleSub ? s?.googleLinkedAt ?? null : null, available: !!this.config.get("GOOGLE_CLIENT_ID") },
      two_step: { on: !!s?.totpEnabledAt, since: s?.totpEnabledAt ?? null, recovery_codes_left: s?.recoveryCodes.length ?? 0 },
      confirmed, email_ready: this.mailer.enabled, sessions,
      notices: events.map((e) => ({ id: e.id, text: AdminSecurityService.notice(e.action), at: e.createdAt, ip: e.ipAddress, device: device(e.metadata), unread: !s?.alertsSeenAt || e.createdAt > s.alertsSeenAt })),
      history: history.map((e) => ({ id: e.id, result: e.action === "auth.login.failed" ? "Wrong password" : "Signed in", method: e.action === "auth.google.login" ? "Google" : "Password", at: e.createdAt, ip: e.ipAddress, device: device(e.metadata) })),
    };
  }
  async seen(actor: AuthenticatedUser) {
    const alertsSeenAt = new Date();
    await this.prisma.adminSecurity.upsert({ where: { userId: actor.id }, create: { userId: actor.id, alertsSeenAt }, update: { alertsSeenAt } });
    return { ok: true };
  }

  async nonce(actor: AuthenticatedUser, purpose: "CONFIRM" | "LINK") {
    if (!actor.sessionId) throw new ForbiddenException("Sign in again before changing security settings.");
    if (purpose === "LINK") await this.security.needConfirmed(actor, true);
    return { nonce: await this.security.issue(purpose === "LINK" ? "GOOGLE_LINK" : "GOOGLE_CONFIRM_IDENTITY", 10, { userId: actor.id, sessionId: actor.sessionId }) };
  }
  async confirm(actor: AuthenticatedUser, dto: { password?: string; credential?: string; code?: string }, visit: Visit) {
    const user = await this.self(actor), wrong = () => new ForbiddenException("That could not be confirmed. Check it and try again.");
    if (!actor.sessionId) throw new ForbiddenException("Sign in again before changing security settings.");
    if (dto.credential) {
      const { sub } = await this.google(dto.credential, "GOOGLE_CONFIRM_IDENTITY", actor.sessionId);
      if (!user.googleSub || sub !== user.googleSub) throw wrong();
    } else {
      if (!dto.password || !user.passwordHash || (await this.security.passwordPaused(user.id, visit.ip))) throw wrong();
      if (!(await bcrypt.compare(dto.password, user.passwordHash))) {
        await this.audit.record({ action: "auth.login.failed", schoolId: user.schoolId, resource: `User:${user.id}`, ipAddress: visit.ip, metadata: { device: visit.device } });
        throw wrong();
      }
    }
    if ((await this.security.twoStep(user.id)) && !(await this.security.checkCode(user.id, dto.code, visit))) throw new ForbiddenException("Enter the newest code from your authenticator app, or a recovery code.");
    return this.security.confirm(actor, dto.credential ? "GOOGLE" : "PASSWORD");
  }

  /** Step one: shows which Google account was chosen. Nothing is linked yet. */
  async previewLink(actor: AuthenticatedUser, credential: string) {
    await this.security.needConfirmed(actor, true);
    const { sub, email, name } = await this.google(credential, "GOOGLE_LINK", actor.sessionId), user = await this.self(actor);
    if (user.googleSub) throw new ConflictException("Disconnect the Google account that is linked now first.");
    const other = await this.holder(sub);
    return {
      email, name: name ?? null, closes: other && { type: other.role === Role.TEACHER ? "teacher" : "trainee", name: other.name },
      token: await this.security.issue("GOOGLE_LINK_CONFIRM", 5, { userId: user.id, sessionId: actor.sessionId, data: { sub, email, closes: other?.id ?? null } }),
    };
  }
  /** The personal account this Google identity opens now, if any. Its owner has just proven the identity, so they may close it. Any other account is refused. */
  private async holder(googleSub: string) {
    const other = await this.prisma.user.findUnique({ where: { googleSub } });
    if (other && other.role !== Role.TEACHER_TRAINEE && !(other.role === Role.TEACHER && other.isIndependentTeacher))
      throw new ConflictException("This Google account already signs in to another Assignment Hub account, so it cannot be linked here. Choose a different one.");
    return other;
  }
  /** Step two: the administrator agreed to the account they were shown. */
  async link(actor: AuthenticatedUser, token: string, visit: Visit, closeOther = false) {
    await this.security.needConfirmed(actor, true);
    const chosen = (await this.security.take("GOOGLE_LINK_CONFIRM", token, actor.sessionId)).data as { sub: string; email: string; closes: number | null };
    const other = await this.holder(chosen.sub);
    if (other && (!closeOther || other.id !== chosen.closes)) throw new ConflictException("This Google account already signs in to another Assignment Hub account.");
    const details = { googleEmail: chosen.email, googleLinkedAt: new Date() };
    try {
      await this.prisma.$transaction(async (tx) => {
        if (other) {
          // Closed, not deleted: documents and payments stay. Without its email it cannot confuse the administrator's sign-in.
          await tx.user.update({ where: { id: other.id, googleSub: chosen.sub }, data: { googleSub: null, isActive: false, ...(other.email?.toLowerCase() === chosen.email ? { email: null } : {}) } });
          await tx.refreshToken.updateMany({ where: { userId: other.id, revokedAt: null }, data: { revokedAt: new Date() } });
          await tx.auditLog.create({ data: { action: "auth.google.account_closed", userId: actor.id, schoolId: other.schoolId, resource: `User:${other.id}`, ipAddress: visit.ip, metadata: { email: other.email, reason: "Google account moved to the administrator" } } });
        }
        const { count } = await tx.user.updateMany({ where: { id: actor.id, role: Role.PLATFORM_ADMIN, isActive: true, googleSub: null }, data: { googleSub: chosen.sub } });
        if (!count) throw new ConflictException("Disconnect the Google account that is linked now first.");
        await tx.adminSecurity.upsert({ where: { userId: actor.id }, create: { userId: actor.id, ...details }, update: details });
      });
    } catch (e) {
      if ((e as { code?: string }).code === "P2002") throw new ConflictException("This Google account already signs in to another Assignment Hub account.");
      throw e;
    }
    await this.security.notify(actor.id, "google_linked", visit);
    return { linked: true, email: chosen.email, closed: !!other };
  }
  /** The password has just been confirmed, so a way to sign in always remains. */
  async unlink(actor: AuthenticatedUser, visit: Visit) {
    await this.security.needConfirmed(actor, true);
    const { count } = await this.prisma.user.updateMany({ where: { id: actor.id, role: Role.PLATFORM_ADMIN, googleSub: { not: null }, passwordHash: { not: null } }, data: { googleSub: null } });
    if (!count) throw new ConflictException("No Google account is linked, or it is your only way to sign in.");
    await this.security.cancel(actor.id, "TWO_STEP_LOGIN");
    await this.security.endSessions(actor.id, { except: actor.sessionId, method: "GOOGLE" });
    await this.security.notify(actor.id, "google_unlinked", visit);
    await this.prisma.adminSecurity.updateMany({ where: { userId: actor.id }, data: { googleEmail: null, googleLinkedAt: null } });
    return { linked: false };
  }

  async changePassword(actor: AuthenticatedUser, password: string, visit: Visit) {
    await this.security.needConfirmed(actor);
    this.checkPassword(password);
    await this.setPassword(await this.self(actor), password);
    const ended = await this.security.endSessions(actor.id, { except: actor.sessionId });
    await this.security.notify(actor.id, "password_changed", visit);
    return { changed: true, sessions_ended: ended };
  }

  async startTwoStep(actor: AuthenticatedUser) {
    await this.security.needConfirmed(actor);
    if (await this.security.twoStep(actor.id)) throw new ConflictException("Two-step sign-in is already on.");
    const secret = newTotpSecret(), label = encodeURIComponent(`Assignment Hub:${actor.email ?? actor.name}`);
    const token = await this.security.issue("TWO_STEP_SETUP", 15, { userId: actor.id, sessionId: actor.sessionId, data: { secret: this.security.seal(secret) } });
    return { token, secret, uri: `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent("Assignment Hub")}` };
  }
  async enableTwoStep(actor: AuthenticatedUser, token: string, code: string, visit: Visit) {
    await this.security.needConfirmed(actor);
    const setup = await this.security.peek("TWO_STEP_SETUP", token, actor.sessionId);
    if (!setup) throw new BadRequestException("This setup has expired. Please start again.");
    const sealed = (setup.data as { secret: string }).secret, step = matchTotp(this.security.unseal(sealed), code);
    if (step === null) {
      await this.security.attempt(setup.id);
      throw new BadRequestException("That code is not right. Check that your phone's clock is set automatically.");
    }
    await this.security.take("TWO_STEP_SETUP", token, actor.sessionId);
    const codes = newRecoveryCodes(), data = { totpSecret: sealed, totpEnabledAt: new Date(), totpLastStep: step, recoveryCodes: codes.map(recoveryHash), codeFailures: 0, codePausedUntil: null };
    await this.prisma.adminSecurity.upsert({ where: { userId: actor.id }, create: { userId: actor.id, ...data }, update: data });
    await this.security.notify(actor.id, "two_step_on", visit);
    return { recovery_codes: codes };
  }
  async disableTwoStep(actor: AuthenticatedUser, visit: Visit) {
    await this.security.needConfirmed(actor);
    await this.prisma.adminSecurity.updateMany({ where: { userId: actor.id }, data: { totpSecret: null, totpEnabledAt: null, recoveryCodes: [] } });
    await this.security.notify(actor.id, "two_step_off", visit);
    return { on: false };
  }
  async renewRecoveryCodes(actor: AuthenticatedUser, visit: Visit) {
    await this.security.needConfirmed(actor);
    const codes = newRecoveryCodes(), { count } = await this.prisma.adminSecurity.updateMany({ where: { userId: actor.id, totpEnabledAt: { not: null } }, data: { recoveryCodes: codes.map(recoveryHash) } });
    if (!count) throw new ConflictException("Turn on two-step sign-in first.");
    await this.security.notify(actor.id, "recovery_codes", visit);
    return { recovery_codes: codes };
  }

  async endOthers(actor: AuthenticatedUser, only?: string) {
    if (!actor.sessionId) throw new ForbiddenException("Sign in again before changing security settings.");
    if (only === actor.sessionId) throw new BadRequestException("Use Sign out to end this session.");
    const ended = await this.security.endSessions(actor.id, only ? { only } : { except: actor.sessionId });
    await this.audit.record({ action: "auth.sessions.ended", userId: actor.id, schoolId: actor.schoolId, metadata: { ended } });
    return { ended };
  }
}
