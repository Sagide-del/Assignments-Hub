import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { User } from '@prisma/client';
import { OAuth2Client } from 'google-auth-library';
import * as bcrypt from 'bcrypt';
import { Role } from '../common/enums/role.enum';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import { verifyGoogleCredential } from './google-identity';
import { GoogleTeacherAuthDto } from './dto/google-teacher-auth.dto';
import { IndependentTeacherRegistrationService } from './independent-teacher-registration.service';

export interface GoogleIdentity { name: string; email: string; googleSub: string }
/** Only people who own their account may use Google. A school or the platform manages every other account. */
const ownsAccount = (u: Pick<User, 'role' | 'isIndependentTeacher'>) =>
  u.role === Role.TEACHER_TRAINEE || (u.role === Role.TEACHER && u.isIndependentTeacher);

@Injectable()
export class GoogleTeacherAuthService {
  private readonly client = new OAuth2Client();

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly teachers: IndependentTeacherRegistrationService,
    private readonly auth: AuthService,
  ) {}

  authenticate(dto: GoogleTeacherAuthDto, ipAddress?: string) {
    const { registration } = dto;
    return this.signIn(dto, {
      create: registration && ((identity) => this.teachers.registerGoogle(identity, registration)),
      unknown: 'Complete the independent teacher form before creating a Google teacher account.',
    }, ipAddress);
  }

  /**
   * Teachers and trainees share this. The account's own role decides the workspace, never the
   * page the person came from, so signing in cannot change what an account may do.
   */
  async signIn(
    dto: { credential: string; passwordConfirmation?: string },
    account: { create?: (identity: GoogleIdentity) => Promise<User>; unknown: string },
    ipAddress?: string,
  ) {
    const { sub, email, name } = await verifyGoogleCredential(this.client, this.config.get<string>('GOOGLE_CLIENT_ID'), dto.credential);
    const byGoogle = await this.prisma.user.findUnique({ where: { googleSub: sub } });
    if (byGoogle) return this.auth.issueGoogleSession(byGoogle, ipAddress);

    // An email is unique only within a school, so every account that uses it is considered.
    const sameEmail = await this.prisma.user.findMany({ where: { email: { equals: email, mode: 'insensitive' } }, take: 2 });
    if (sameEmail.length) {
      const [existing] = sameEmail;
      if (sameEmail.length > 1 || !ownsAccount(existing)) {
        throw new ConflictException('This Google email is already used by another Assignment Hub account. Sign in using its existing method.');
      }
      if (existing.googleSub) throw new ConflictException('This account is already linked to a different Google account.');
      if (!dto.passwordConfirmation) {
        throw new ConflictException('Confirm your existing Assignment Hub password to link Google sign-in.');
      }
      if (!existing.passwordHash || !(await bcrypt.compare(dto.passwordConfirmation, existing.passwordHash))) {
        throw new UnauthorizedException('Your existing password could not be confirmed.');
      }
      const linked = await this.prisma.user.update({ where: { id: existing.id }, data: { googleSub: sub } });
      return this.auth.issueGoogleSession(linked, ipAddress);
    }

    if (!account.create) throw new ConflictException(account.unknown);
    const created = await account.create({ name: name || email.split('@')[0], email, googleSub: sub });
    return this.auth.issueGoogleSession(created, ipAddress);
  }
}
