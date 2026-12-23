import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';
import * as bcrypt from 'bcrypt';
import { Role } from '../common/enums/role.enum';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import { GoogleTeacherAuthDto } from './dto/google-teacher-auth.dto';
import { IndependentTeacherRegistrationService } from './independent-teacher-registration.service';

const GOOGLE_ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);

@Injectable()
export class GoogleTeacherAuthService {
  private readonly client = new OAuth2Client();

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly teachers: IndependentTeacherRegistrationService,
    private readonly auth: AuthService,
  ) {}

  async authenticate(dto: GoogleTeacherAuthDto, ipAddress?: string) {
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID');
    if (!clientId) throw new UnauthorizedException('Google sign-in is not configured.');

    const ticket = await this.client.verifyIdToken({ idToken: dto.credential, audience: clientId })
      .catch(() => { throw new UnauthorizedException('Google could not verify this sign-in. Please try again.'); });
    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email || payload.email_verified !== true || !GOOGLE_ISSUERS.has(payload.iss ?? '')) {
      throw new UnauthorizedException('Use a verified Google email address to continue.');
    }

    const email = payload.email.trim().toLowerCase();
    const byGoogle = await this.prisma.user.findUnique({ where: { googleSub: payload.sub } });
    if (byGoogle) return this.auth.issueIndependentTeacherSession(byGoogle, ipAddress);

    const emailAccount = await this.prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
    });
    if (emailAccount) {
      if (emailAccount.role !== Role.TEACHER || !emailAccount.isIndependentTeacher) {
        throw new ConflictException('This Google email is already used by another Assignment Hub account. Sign in using its existing method.');
      }
      if (!dto.passwordConfirmation) {
        throw new ConflictException('Confirm your existing Assignment Hub password to link Google sign-in.');
      }
      if (!emailAccount.passwordHash || !(await bcrypt.compare(dto.passwordConfirmation, emailAccount.passwordHash))) {
        throw new UnauthorizedException('Your existing password could not be confirmed.');
      }
      const linked = await this.prisma.user.update({
        where: { id: emailAccount.id },
        data: { googleSub: payload.sub },
      });
      return this.auth.issueIndependentTeacherSession(linked, ipAddress);
    }

    if (!dto.registration) {
      throw new ConflictException('Complete the independent teacher form before creating a Google teacher account.');
    }
    const teacher = await this.teachers.registerGoogle(
      { name: payload.name?.trim() || email.split('@')[0], email, googleSub: payload.sub },
      dto.registration,
    );
    return this.auth.issueIndependentTeacherSession(teacher, ipAddress);
  }
}
