import { User } from '@prisma/client';
import { AdminSecurityService, Visit } from './admin/admin-security.service';
import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { SmsType, SubscriptionStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { StaffLoginDto } from './dto/staff-login.dto';
import { StudentLoginDto } from './dto/student-login.dto';
import { UnifiedLoginDto } from './dto/unified-login.dto';
import { IndependentLoginDto } from './dto/independent-login.dto';
import { RegisterIndependentStudentDto } from './dto/register-independent-student.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { AuthenticatedUser } from './interfaces/authenticated-user.interface';
import { Role } from '../common/enums/role.enum';
import { normalizeGrade } from '../common/utils/grade.util';
import { generateIndependentStudentId } from '../common/utils/independent-student-id.util';
import { SmsService } from '../sms/sms.service';
import { ConfirmIndependentPasswordRecoveryDto } from './dto/independent-password-recovery.dto';

// How long a refresh token is valid for if it's never used to refresh
// (i.e. how long a "remember me" session can sit idle before the user has
// to log in again). Each successful refresh issues a new one with a fresh
// window, so an active user is never forced to re-login mid-session.
const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const INDEPENDENT_SCHOOL_CODE = 'INDEPENDENT';

export interface TokenPairResult { accessToken: string; refreshToken: string; expiresIn: number; user: AuthenticatedUser }
/** With two-step sign-in on, a platform administrator gets only `two_step` and `challenge` here. No other account ever does. */
export type SignInResult = TokenPairResult & { two_step?: true; challenge?: string };

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly auditService: AuditService,
    private readonly configService: ConfigService,
    private readonly smsService: SmsService,
    private readonly admins: AdminSecurityService,
  ) {}

  async loginUnified(dto: UnifiedLoginDto, ipAddress?: string, device?: string) {
    const identifier = dto.identifier.trim();
    const submittedCode = dto.schoolCode?.trim().toUpperCase();
    // Personal teacher workspace codes are stored with a lowercase UUID.
    const teacherCode = /^TCHR-([0-9A-F]{8}(?:-[0-9A-F]{4}){3}-[0-9A-F]{12})$/.exec(
      submittedCode ?? "",
    );
    const code = teacherCode ? `TCHR-${teacherCode[1].toLowerCase()}` : submittedCode;
    const invalid = () =>
      new UnauthorizedException(
        "Check your login details. School accounts may also need a school code.",
      );
    if (!identifier) throw invalid();
    // Resolve one account, never guess between tenants or accept a client role.
    const candidates = await this.prisma.user.findMany({
      where: {
        ...(code ? { school: { code } } : {}),
        OR: [
          { email: { equals: identifier, mode: "insensitive" } },
          { admissionNumber: identifier },
          { admissionNumber: identifier.toUpperCase() },
        ],
      },
      select: {
        role: true,
        email: true,
        admissionNumber: true,
        passwordHash: true,
        school: { select: { code: true } },
      },
      take: 2,
    });
    if (candidates.length !== 1) throw invalid();
    try {
      const user = candidates[0];
      if (user.role !== Role.STUDENT) {
        if (!user.email || !dto.password) throw invalid();
        return await this.loginStaff(
          {
            schoolCode: user.school.code,
            email: user.email,
            password: dto.password,
          },
          ipAddress,
          ...(device ? [device] : []),
        );
      }
      if (user.school.code === INDEPENDENT_SCHOOL_CODE && user.passwordHash) {
        if (!dto.password) throw invalid();
        return await this.loginIndependentStudent(
          {
            identifier: user.admissionNumber || user.email!,
            password: dto.password,
          },
          ipAddress,
        );
      }
      if (
        !user.admissionNumber ||
        (dto.password && !/^\d{4,8}$/.test(dto.password))
      )
        throw invalid();
      return await this.loginStudent(
        {
          schoolCode: user.school.code,
          admissionNumber: user.admissionNumber,
          ...(dto.password ? { pin: dto.password } : {}),
        },
        ipAddress,
      );
    } catch (error) {
      if (
        error instanceof UnauthorizedException &&
        error.message === "Invalid credentials"
      )
        throw invalid();
      throw error;
    }
  }

  async loginStaff(dto: StaffLoginDto, ipAddress?: string, device?: string): Promise<SignInResult> {
    const school = await this.prisma.school.findUnique({ where: { code: dto.schoolCode } });

    // Deliberately generic error for unknown school / email / bad password,
    // so responses can't be used to enumerate valid schools or accounts.
    const invalidCredentials = () => new UnauthorizedException('Invalid credentials');

    if (!school) throw invalidCredentials();

    const user = await this.prisma.user.findUnique({
      where: { schoolId_email: { schoolId: school.id, email: dto.email } },
    });

    if (!user || !user.isActive || !user.passwordHash) throw invalidCredentials();
    if (user.role === Role.STUDENT) throw invalidCredentials();
    const isAdmin = user.role === Role.PLATFORM_ADMIN;
    // Looks the same as a wrong password, so guessing reveals nothing.
    if (isAdmin && (await this.admins.passwordPaused(user.id, ipAddress))) throw invalidCredentials();

    const passwordMatches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordMatches) {
      await this.auditService.record({
        action: 'auth.login.failed',
        schoolId: school.id,
        resource: `User:${user.id}`,
        ipAddress,
      });
      throw invalidCredentials();
    }
    if (isAdmin) return this.continueAdminSignIn(user, 'PASSWORD', { ip: ipAddress, device });

    await this.auditService.record({
      action: 'auth.login',
      userId: user.id,
      schoolId: school.id,
      ipAddress,
    });

    return this.issueTokenPair(
      {
        isIndependentTeacher: user.isIndependentTeacher,
        id: user.id,
        schoolId: user.schoolId,
        role: user.role as Role,
        name: user.name,
        email: user.email,
        admissionNumber: user.admissionNumber,
        grade: user.grade,
        isIndependentTrial: user.isIndependentTrial,
      },
      ipAddress,
    );
  }

  /** The password or Google identity has been proven. Two-step sign-in, when it is on, comes before any session. */
  async continueAdminSignIn(user: User, method: 'PASSWORD' | 'GOOGLE', visit: Visit): Promise<SignInResult> {
    if (await this.admins.twoStep(user.id)) return { two_step: true, challenge: await this.admins.issue('TWO_STEP_LOGIN', 5, { userId: user.id, data: { method } }) } as SignInResult;
    return this.openAdminSession(user, method, visit);
  }
  async openAdminSession(user: User, method: string, visit: Visit) {
    if (user.role !== Role.PLATFORM_ADMIN || !user.isActive) throw new UnauthorizedException('Invalid credentials');
    const sessionId = await this.admins.openSession(user.id, method, visit);
    await this.auditService.record({ action: method === 'GOOGLE' ? 'auth.google.login' : 'auth.login', userId: user.id, schoolId: user.schoolId, ipAddress: visit.ip, metadata: { method, device: visit.device } });
    return this.issueTokenPair(this.toAuthenticated(user), visit.ip, sessionId);
  }
  private toAuthenticated(user: User): AuthenticatedUser {
    return {
      isIndependentTeacher: user.isIndependentTeacher, id: user.id, schoolId: user.schoolId, role: user.role as Role, name: user.name, email: user.email,
      admissionNumber: user.admissionNumber, grade: user.grade, isIndependentTrial: user.isIndependentTrial,
    };
  }

  async loginStudent(dto: StudentLoginDto, ipAddress?: string) {
    const schoolCode = dto.schoolCode.trim().toUpperCase();
    const school = await this.prisma.school.findUnique({ where: { code: schoolCode } });
    const invalidCredentials = () => new UnauthorizedException('Invalid credentials');

    if (!school) throw invalidCredentials();

    const user = await this.prisma.user.findUnique({
      where: {
        schoolId_admissionNumber: {
          schoolId: school.id,
          admissionNumber: dto.admissionNumber.trim(),
        },
      },
    });

    if (!user || !user.isActive || user.role !== Role.STUDENT) throw invalidCredentials();

    // Self-registered independent accounts always carry a password and must
    // use the dedicated login endpoint. Legacy admin-created independent
    // accounts have no password and retain their existing admission-number
    // login so this rollout remains backward compatible.
    if (school.code === INDEPENDENT_SCHOOL_CODE && user.passwordHash) {
      throw invalidCredentials();
    }

    // New school accounts store a hashed learner PIN in the existing
    // credential column. Accounts imported before the PIN rollout have no
    // hash and retain admission-number login until their school resets them.
    if (user.passwordHash) {
      const pinMatches = dto.pin
        ? await bcrypt.compare(dto.pin, user.passwordHash)
        : false;
      if (!pinMatches) {
        await this.auditService.record({
          action: 'auth.login.failed',
          schoolId: school.id,
          resource: `User:${user.id}`,
          ipAddress,
        });
        throw invalidCredentials();
      }
    }

    // Independent students (enrolled without a school — see
    // backend/src/independent-students) carry their own paid-through date
    // instead of riding on a school's subscription. Regular
    // school-affiliated students never have this set, so this is a no-op
    // for them. Specific message rather than the generic one above: this
    // is an expected, non-adversarial account state, not a login guess.
    if (user.subscriptionExpiresAt && user.subscriptionExpiresAt < new Date()) {
      throw new UnauthorizedException('Your subscription has expired. Please contact support to renew your access.');
    }

    await this.auditService.record({
      action: 'auth.login',
      userId: user.id,
      schoolId: school.id,
      ipAddress,
    });

    return this.issueTokenPair(
      {
        isIndependentTeacher: user.isIndependentTeacher,
        id: user.id,
        schoolId: user.schoolId,
        role: user.role as Role,
        name: user.name,
        email: user.email,
        admissionNumber: user.admissionNumber,
        grade: user.grade,
        isIndependentTrial: user.isIndependentTrial,
      },
      ipAddress,
    );
  }

  async registerIndependentStudent(
    dto: RegisterIndependentStudentDto,
    ipAddress?: string,
  ) {
    const email = dto.email?.trim().toLowerCase() || undefined;
    const school = await this.prisma.school.upsert({
      where: { code: INDEPENDENT_SCHOOL_CODE },
      create: {
        name: "Independent Students",
        code: INDEPENDENT_SCHOOL_CODE,
        subscriptionStatus: SubscriptionStatus.ACTIVE,
      },
      update: {},
    });

    if (email) {
      const existing = await this.prisma.user.findUnique({
        where: { schoolId_email: { schoolId: school.id, email } },
      });
      if (existing) {
        throw new ConflictException(
          "An individual student account already exists for this email",
        );
      }
    }

    const grade = normalizeGrade(dto.grade) ?? dto.grade.trim();
    const pathway = this.pathwayForGrade(grade, dto.pathway);
    // Independent usernames share the existing per-school unique login column.
    // Preserve uppercase storage so new names and legacy IDs cannot collide by case.
    const admissionNumber = dto.username
      ? dto.username.trim().toUpperCase()
      : await generateIndependentStudentId(this.prisma, school.id);
    if (dto.username) {
      const existing = await this.prisma.user.findUnique({
        where: {
          schoolId_admissionNumber: { schoolId: school.id, admissionNumber },
        },
        select: { id: true },
      });
      if (existing)
        throw new ConflictException(
          "This username is already taken. Try adding a number or your surname.",
        );
    }
    const passwordHash = await bcrypt.hash(dto.password, 12);

    const student = await this.prisma.user
      .create({
        data: {
          schoolId: school.id,
          name: dto.name.trim(),
          email,
          passwordHash,
          admissionNumber,
          grade,
          landing_source: dto.landing_source ?? null,
          parentPhone: dto.parentPhone?.trim() || undefined,
          role: Role.STUDENT,
          // A new learner can enter the restricted starter-assignment trial.
          // Activation payment unlocks the wider workspace and turns this off.
          isActive: true,
          isIndependentTrial: true,
          studentProfile: {
            create: {
              admissionNumber,
              grade,
              pathway,
              parentPhone: dto.parentPhone?.trim() || undefined,
            },
          },
        },
      })
      .catch((error: unknown) => {
        if (
          error &&
          typeof error === "object" &&
          "code" in error &&
          error.code === "P2002"
        )
          throw new ConflictException(
            "This username or email is already in use. Choose another username or sign in to your existing account.",
          );
        throw error;
      });

    await this.auditService.record({
      action: "auth.independent_student.register",
      userId: student.id,
      schoolId: school.id,
      resource: `User:${student.id}`,
      ipAddress,
    });
    return {
      studentId: student.id,
      username: dto.username ? student.admissionNumber?.toLowerCase() : null,
      name: student.name,
      email: student.email,
      admissionNumber: student.admissionNumber,
      grade: student.grade,
      requiresPayment: true,
    };
  }

  private pathwayForGrade(grade: string, pathway?: string) {
    const gradeNumber = /^Grade\s+(\d{1,2})$/i.exec(grade)?.[1];
    if (!pathway?.trim()) return undefined;
    if (!gradeNumber || Number(gradeNumber) < 10 || Number(gradeNumber) > 12) {
      throw new ConflictException('A Senior School pathway can only be selected for Grades 10–12');
    }
    return pathway.trim();
  }

  async loginIndependentStudent(dto: IndependentLoginDto, ipAddress?: string) {
    const invalidCredentials = () => new UnauthorizedException('Invalid credentials');
    const school = await this.prisma.school.findUnique({ where: { code: INDEPENDENT_SCHOOL_CODE } });
    if (!school) throw invalidCredentials();

    const identifier = dto.identifier.trim();
    const user = await this.prisma.user.findFirst({
      where: {
        schoolId: school.id,
        role: Role.STUDENT,
        OR: [
          { admissionNumber: identifier.toUpperCase() },
          { email: identifier.toLowerCase() },
        ],
      },
    });

    if (!user || user.role !== Role.STUDENT || !user.passwordHash) throw invalidCredentials();
    const passwordMatches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordMatches) throw invalidCredentials();

    if (!user.isActive || (!user.isIndependentTrial && !user.subscriptionExpiresAt)) {
      throw new UnauthorizedException('Your payment is awaiting verification');
    }
    if (user.subscriptionExpiresAt && user.subscriptionExpiresAt < new Date()) {
      throw new UnauthorizedException('Your subscription has expired. Please renew your access.');
    }

    await this.auditService.record({
      action: 'auth.login',
      userId: user.id,
      schoolId: school.id,
      ipAddress,
    });

    return this.issueTokenPair(
      {
        isIndependentTeacher: user.isIndependentTeacher,
        id: user.id,
        schoolId: user.schoolId,
        role: user.role as Role,
        name: user.name,
        email: user.email,
        admissionNumber: user.admissionNumber,
        grade: user.grade,
        isIndependentTrial: user.isIndependentTrial,
      },
      ipAddress,
    );
  }

  async requestIndependentPasswordRecovery(identifierRaw: string, ipAddress?: string) {
    // The same response is returned whether the account exists, preventing
    // this endpoint from becoming an account-enumeration oracle.
    const accepted = { message: "If an eligible account and recovery phone exist, we have sent a six-digit code." };
    const school = await this.prisma.school.findUnique({ where: { code: INDEPENDENT_SCHOOL_CODE } });

    const identifier = identifierRaw.trim();
    const student = await this.prisma.user.findFirst({
      where: { AND: [ { OR: [{schoolId: school?.id ?? -1, role: Role.STUDENT}, {role:Role.TEACHER, isIndependentTeacher:true}, {role:Role.TEACHER_TRAINEE}] }, { OR: [
        { admissionNumber: identifier.toUpperCase() },
        { email: identifier.toLowerCase() },
      ] } ] },
      select: { id: true, name: true, parentPhone: true, schoolId: true, passwordHash: true },
    });
    if (!student?.passwordHash || !student.parentPhone) return accepted;

    const code = crypto.randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await this.prisma.independentPasswordReset.upsert({
      where: { studentId: student.id },
      create: { studentId: student.id, codeHash: this.hashRecoveryCode(student.id, code), expiresAt },
      update: { codeHash: this.hashRecoveryCode(student.id, code), expiresAt, attempts: 0, usedAt: null },
    });
    await this.smsService.sendAndLog({
      schoolId: student.schoolId,
      type: SmsType.BROADCAST,
      message: `Assignment Hub recovery code: ${code}. It expires in 10 minutes. Do not share this code.`,
      loggedMessage: "Assignment Hub password recovery code sent.",
      recipients: [{ phone: student.parentPhone, studentId: student.id }],
    });
    await this.auditService.record({ action: 'auth.independent_student.recovery_requested', userId: student.id, schoolId: student.schoolId, resource: `User:${student.id}`, ipAddress });
    return accepted;
  }

  async confirmIndependentPasswordRecovery(dto: ConfirmIndependentPasswordRecoveryDto, ipAddress?: string) {
    const invalid = () => new UnauthorizedException("This recovery code is invalid or has expired. Request a new code and try again.");
    const school = await this.prisma.school.findUnique({ where: { code: INDEPENDENT_SCHOOL_CODE } });

    const identifier = dto.identifier.trim();
    const student = await this.prisma.user.findFirst({
      where: { AND: [ { OR: [{schoolId: school?.id ?? -1, role: Role.STUDENT}, {role:Role.TEACHER, isIndependentTeacher:true}, {role:Role.TEACHER_TRAINEE}] }, { OR: [
        { admissionNumber: identifier.toUpperCase() },
        { email: identifier.toLowerCase() },
      ] } ] },
      select: { id: true, schoolId: true, passwordHash: true },
    });
    if (!student?.passwordHash) throw invalid();
    const challenge = await this.prisma.independentPasswordReset.findUnique({ where: { studentId: student.id } });
    if (!challenge || challenge.usedAt || challenge.expiresAt < new Date() || challenge.attempts >= 5) throw invalid();
    if (this.hashRecoveryCode(student.id, dto.code) !== challenge.codeHash) {
      await this.prisma.independentPasswordReset.update({ where: { studentId: student.id }, data: { attempts: { increment: 1 } } });
      throw invalid();
    }
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: student.id }, data: { passwordHash: await bcrypt.hash(dto.password, 12) } }),
      this.prisma.independentPasswordReset.update({ where: { studentId: student.id }, data: { usedAt: new Date() } }),
      this.prisma.refreshToken.updateMany({ where: { userId: student.id, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
    await this.auditService.record({ action: 'auth.independent_student.password_reset', userId: student.id, schoolId: student.schoolId, resource: `User:${student.id}`, ipAddress });
    return { message: "Password updated. You can now sign in." };
  }

  /**
   * Exchanges a valid, unexpired refresh token for a new access/refresh
   * pair (rotation: the old refresh token is revoked in the same call, so
   * each one is single-use). If the presented token has already been
   * rotated out (replacedByTokenHash is set) — meaning someone is replaying
   * a refresh token that shouldn't exist anymore — that's treated as a
   * possible theft signal and every refresh token for that user is revoked,
   * forcing a fresh login everywhere.
   */
  async refresh(refreshTokenPlain: string, ipAddress?: string, device?: string) {
    const invalid = () => new UnauthorizedException('Invalid or expired session, please log in again');
    const tokenHash = this.hashToken(refreshTokenPlain);

    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!stored) throw invalid();

    const isAdmin = stored.user.role === Role.PLATFORM_ADMIN;
    if (stored.revokedAt && isAdmin) {
      // A session that was signed out simply ends. A token used twice ends its own session, not the others.
      if (stored.replacedByTokenHash && (!stored.sessionId || (await this.admins.sessionLive(stored.userId, stored.sessionId)))) {
        await this.admins.endSessions(stored.userId, stored.sessionId ? { only: stored.sessionId } : {});
        await this.auditService.record({ action: 'auth.refresh_token.reuse_detected', userId: stored.userId, schoolId: stored.user.schoolId, ipAddress });
      }
      throw invalid();
    }
    if (stored.revokedAt) {
      // Reuse of an already-rotated-out (or already-logged-out) token.
      // Assume compromise and kill every session for this user.
      await this.revokeAllForUser(stored.userId);
      await this.auditService.record({
        action: 'auth.refresh_token.reuse_detected',
        userId: stored.userId,
        schoolId: stored.user.schoolId,
        ipAddress,
      });
      throw invalid();
    }

    if (stored.expiresAt.getTime() < Date.now()) throw invalid();
    if (!stored.user.isActive) throw invalid();
    // Same independent-student expiry check as loginStudent — a session
    // shouldn't be able to outlive a lapsed subscription just by refreshing.
    if (stored.user.subscriptionExpiresAt && stored.user.subscriptionExpiresAt < new Date()) throw invalid();

    const user: AuthenticatedUser = {
      isIndependentTeacher: stored.user.isIndependentTeacher,
      id: stored.user.id,
      schoolId: stored.user.schoolId,
      role: stored.user.role as Role,
      name: stored.user.name,
      email: stored.user.email,
      admissionNumber: stored.user.admissionNumber,
      grade: stored.user.grade,
      isIndependentTrial: stored.user.isIndependentTrial,
    };

    let sessionId = stored.sessionId ?? undefined;
    if (isAdmin) {
      if (!(await this.admins.sessionLive(stored.userId, sessionId))) throw invalid();
      // Signed in before sessions were recorded: record this one now.
      if (!sessionId) sessionId = await this.admins.openSession(stored.userId, 'EARLIER', { ip: ipAddress, device });
      else await this.admins.continueSession(stored.userId, sessionId, { ip: ipAddress, device });
    }
    const pair = await this.issueTokenPair(user, ipAddress, sessionId);

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date(), replacedByTokenHash: this.hashToken(pair.refreshToken) },
    });

    return pair;
  }

  /** Used only after Google ID-token verification by GoogleTeacherAuthService. */
  issueGoogleSession(user: Parameters<AuthService['issueIndependentTeacherSession']>[0], ipAddress?: string) {
    return user.role === Role.TEACHER_TRAINEE ? this.issueOwnSession(user, Role.TEACHER_TRAINEE, ipAddress) : this.issueIndependentTeacherSession(user, ipAddress);
  }
  /** For an independent teacher: after Google, or when a finished trainee becomes one. */
  async issueIndependentTeacherSession(user: {
    id: number; schoolId: number; name: string; email: string | null;
    role: Role | string; isIndependentTeacher: boolean; isActive: boolean;
    admissionNumber: string | null; grade: string | null; isIndependentTrial: boolean;
  }, ipAddress?: string) {
    if (!user.isActive || user.role !== Role.TEACHER || !user.isIndependentTeacher) {
      throw new UnauthorizedException('Google sign-in is not available for this account.');
    }
    return this.issueOwnSession(user, Role.TEACHER, ipAddress);
  }
  private async issueOwnSession(user: Parameters<AuthService['issueIndependentTeacherSession']>[0], role: Role, ipAddress?: string) {
    if (!user.isActive) throw new UnauthorizedException('Google sign-in is not available for this account.');
    const authenticated: AuthenticatedUser = {
      id: user.id, schoolId: user.schoolId, role, name: user.name,
      email: user.email, admissionNumber: user.admissionNumber, grade: user.grade,
      isIndependentTeacher: user.isIndependentTeacher, isIndependentTrial: user.isIndependentTrial,
    };
    await this.auditService.record({ action: 'auth.google.login', userId: user.id, schoolId: user.schoolId, ipAddress });
    return this.issueTokenPair(authenticated, ipAddress);
  }

  /** Revokes a single refresh token (normal "Log out on this device"). */
  async logout(refreshTokenPlain: string) {
    const tokenHash = this.hashToken(refreshTokenPlain);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    const ended = await this.prisma.refreshToken.findUnique({ where: { tokenHash }, select: { userId: true, sessionId: true } });
    if (ended?.sessionId) await this.admins.endSessions(ended.userId, { only: ended.sessionId });
  }

  private async revokeAllForUser(userId: number) {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private hashRecoveryCode(studentId: number, code: string): string {
    const secret = this.configService.get<string>('JWT_SECRET') || 'assignment-hub-recovery';
    return crypto.createHash('sha256').update(`${studentId}:${code}:${secret}`).digest('hex');
  }

  private async issueTokenPair(user: AuthenticatedUser, ipAddress?: string, sessionId?: string) {
    const payload: JwtPayload = { sub: user.id, schoolId: user.schoolId, role: user.role, ...(sessionId ? { sid: sessionId } : {}) };
    const accessToken = this.jwtService.sign(payload);

    const refreshTokenPlain = crypto.randomBytes(48).toString('hex');
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: this.hashToken(refreshTokenPlain),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
        createdByIp: ipAddress,
        ...(sessionId ? { sessionId } : {}),
      },
    });

    return {
      accessToken,
      refreshToken: refreshTokenPlain,
      // How long the ACCESS token lives, in seconds — lets the frontend
      // schedule a proactive silent refresh shortly before it expires
      // instead of waiting for a request to 401 first.
      expiresIn: this.accessTokenTtlSeconds(),
      user,
    };
  }

  private accessTokenTtlSeconds(): number {
    const raw = this.configService.get<string>('JWT_EXPIRES_IN') || '15m';
    const match = /^(\d+)([smhd])$/.exec(raw.trim());
    if (!match) return 15 * 60;
    const value = parseInt(match[1], 10);
    const unit = match[2];
    const multiplier = { s: 1, m: 60, h: 3600, d: 86400 }[unit] ?? 60;
    return value * multiplier;
  }
}
