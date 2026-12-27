import { TermsController } from "./terms.controller";
import { IndependentTeacherRegistrationService } from './independent-teacher-registration.service';
import { GoogleTeacherAuthService } from './google-teacher-auth.service';
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { AccountMailer } from './admin/account-mailer.service';
import { AdminAccountService } from './admin/admin-account.service';
import { AdminAccountController, AdminSignInController } from './admin/admin-account.controller';
import { AdminSecurityService } from './admin/admin-security.service';
import { SmsModule } from '../sms/sms.module';

@Module({
  imports: [
    PassportModule,
    SmsModule,
    // Access tokens are now deliberately short-lived (default 15 minutes) —
    // they're meant to be silently refreshed via POST /auth/refresh using
    // the long-lived refresh token (see AuthService), not to carry a whole
    // session on their own the way the old 8h token did. A stolen access
    // token is only useful for ~15 minutes; a stolen refresh token is
    // revocable server-side (unlike a bare JWT) and rotates on every use.
    JwtModule.registerAsync({
      useFactory: (configService: ConfigService) => ({
        secret: configService.get('JWT_SECRET'),
        signOptions: { expiresIn: configService.get('JWT_EXPIRES_IN') || '15m' },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [AuthController, TermsController, AdminSignInController, AdminAccountController],
  // JwtStrategy is what actually populates req.user (re-fetches the user
  // from the DB, rejects deactivated accounts) — it must be a provider here
  // for Passport's 'jwt' strategy, used by JwtAuthGuard, to exist at all.
  providers: [AccountMailer, AdminSecurityService, AdminAccountService, AuthService, JwtStrategy, IndependentTeacherRegistrationService, GoogleTeacherAuthService],
  exports: [GoogleTeacherAuthService, AuthService, JwtModule],
})
export class AuthModule {}
