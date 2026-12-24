import { IndependentTeacherRegistrationService } from './independent-teacher-registration.service';
import { RegisterIndependentTeacherDto } from './dto/register-independent-teacher.dto';
import { GoogleTeacherAuthDto } from './dto/google-teacher-auth.dto';
import { GoogleTeacherAuthService } from './google-teacher-auth.service';
import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { UnifiedLoginDto } from './dto/unified-login.dto';
import { StaffLoginDto } from './dto/staff-login.dto';
import { StudentLoginDto } from './dto/student-login.dto';
import { IndependentLoginDto } from './dto/independent-login.dto';
import { RegisterIndependentStudentDto } from './dto/register-independent-student.dto';
import { ConfirmIndependentPasswordRecoveryDto, RequestIndependentPasswordRecoveryDto } from './dto/independent-password-recovery.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { clientAddress, deviceName } from '../common/http/client-address';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from './interfaces/authenticated-user.interface';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService, private readonly teachers: IndependentTeacherRegistrationService, private readonly googleTeachers: GoogleTeacherAuthService) {}

  @Public()
  @Get('teacher/subjects')
  teacherSubjects() { return this.teachers.subjects(); }

  @Public()
  @Throttle({ default: { limit: 3, ttl: 900000 } })
  @Post('teacher/register')
  registerTeacher(@Body() dto: RegisterIndependentTeacherDto) { return this.teachers.register(dto); }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('teacher/google')
  googleTeacher(@Body() dto: GoogleTeacherAuthDto, @Req() req: Request) {
    return this.googleTeachers.authenticate(dto, req.ip);
  }

  @Public()
  @Get("independent/capabilities")
  independentCapabilities() {
    return {
      usernameRegistrationVersion: 1,
      unifiedLoginVersion: 1,
      personalTeacherCodeLogin: true,
    };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('login')
  login(@Body() dto: UnifiedLoginDto, @Req() req: Request) {
    return this.authService.loginUnified(dto, clientAddress(req), deviceName(req.headers['user-agent']));
  }

  // Tighter limit than the global default to slow down credential stuffing.
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('staff/login')
  loginStaff(@Body() dto: StaffLoginDto, @Req() req: Request) {
    return this.authService.loginStaff(dto, clientAddress(req), deviceName(req.headers['user-agent']));
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('student/login')
  loginStudent(@Body() dto: StudentLoginDto, @Req() req: Request) {
    return this.authService.loginStudent(dto, req.ip);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('independent/register')
  registerIndependentStudent(@Body() dto: RegisterIndependentStudentDto, @Req() req: Request) {
    return this.authService.registerIndependentStudent(dto, req.ip);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('independent/login')
  loginIndependentStudent(@Body() dto: IndependentLoginDto, @Req() req: Request) {
    return this.authService.loginIndependentStudent(dto, req.ip);
  }

  @Public()
  @Throttle({ default: { limit: 3, ttl: 900000 } })
  @Post('independent/recovery/request')
  requestIndependentRecovery(@Body() dto: RequestIndependentPasswordRecoveryDto, @Req() req: Request) {
    return this.authService.requestIndependentPasswordRecovery(dto.identifier, req.ip);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 900000 } })
  @Post('independent/recovery/confirm')
  confirmIndependentRecovery(@Body() dto: ConfirmIndependentPasswordRecoveryDto, @Req() req: Request) {
    return this.authService.confirmIndependentPasswordRecovery(dto, req.ip);
  }

  // Public: the access token is expired (that's the whole point of calling
  // this), so it can't be used to authenticate the request — the refresh
  // token in the body is what's actually validated, against the DB.
  @Public()
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Post('refresh')
  refresh(@Body() dto: RefreshTokenDto, @Req() req: Request) {
    return this.authService.refresh(dto.refreshToken, clientAddress(req), deviceName(req.headers['user-agent']));
  }

  // Public for the same reason as refresh — logging out shouldn't require
  // a still-valid access token, only the refresh token being revoked.
  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout')
  async logout(@Body() dto: RefreshTokenDto) {
    await this.authService.logout(dto.refreshToken);
  }

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return user;
  }
}
