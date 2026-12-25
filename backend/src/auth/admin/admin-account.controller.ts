import { Body, Controller, ExecutionContext, Get, HttpCode, Injectable, Post, Req, UseGuards } from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from "class-validator";
import { Request } from "express";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Public } from "../../common/decorators/public.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { Role } from "../../common/enums/role.enum";
import { clientAddress, deviceName } from "../../common/http/client-address";
import { AuthenticatedUser } from "../interfaces/authenticated-user.interface";
import { AdminAccountService } from "./admin-account.service";

class CredentialDto { @IsString() @MinLength(20) @MaxLength(5000) credential: string; }
class TokenDto { @IsString() @MinLength(20) @MaxLength(200) token: string; }
class LinkDto extends TokenDto { @IsOptional() @IsBoolean() close_other?: boolean; }
class TwoStepDto { @IsString() @MinLength(20) @MaxLength(200) challenge: string; @IsString() @MaxLength(40) code: string; }
class EnableDto extends TokenDto { @IsString() @MinLength(6) @MaxLength(6) code: string; }
class RecoveryDto { @IsEmail() @MaxLength(254) email: string; }
class PasswordDto { @IsString() @MaxLength(200) password: string; }
class ResetDto extends TokenDto { @IsString() @MaxLength(200) password: string; }
class NonceDto { @IsIn(["CONFIRM", "LINK"]) purpose: "CONFIRM" | "LINK"; }
class ConfirmDto {
  @IsOptional() @IsString() @MaxLength(200) password?: string;
  @IsOptional() @IsString() @MaxLength(5000) credential?: string;
  @IsOptional() @IsString() @MaxLength(40) code?: string;
}
class EndDto { @IsOptional() @IsUUID() session_id?: string; }

/** Counts each visitor by their own address. */
@Injectable()
export class VisitorThrottle extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>) { return clientAddress(req as Request) ?? "unknown"; }
  canActivate(context: ExecutionContext) { return super.canActivate(context); }
}
const visit = (req: Request) => ({ ip: clientAddress(req), device: deviceName(req.headers["user-agent"]) });
const limit = (n: number, minutes: number) => Throttle({ default: { limit: n, ttl: minutes * 60_000 } });

@Public()
@UseGuards(VisitorThrottle)
@Controller("auth/admin")
export class AdminSignInController {
  constructor(private readonly account: AdminAccountService) {}
  @limit(30, 1) @HttpCode(200) @Post("google/nonce") nonce() { return this.account.loginNonce(); }
  @limit(10, 1) @HttpCode(200) @Post("google") google(@Body() dto: CredentialDto, @Req() req: Request) { return this.account.googleSignIn(dto.credential, visit(req)); }
  @limit(10, 1) @HttpCode(200) @Post("two-step") twoStep(@Body() dto: TwoStepDto, @Req() req: Request) { return this.account.twoStepSignIn(dto.challenge, dto.code, visit(req)); }
  @limit(3, 15) @HttpCode(200) @Post("recovery/request") request(@Body() dto: RecoveryDto, @Req() req: Request) { return this.account.requestReset(dto.email, visit(req)); }
  @limit(5, 15) @HttpCode(200) @Post("recovery/confirm") reset(@Body() dto: ResetDto, @Req() req: Request) { return this.account.reset(dto.token, dto.password, visit(req)); }
}

@Roles(Role.PLATFORM_ADMIN)
@UseGuards(VisitorThrottle)
@limit(30, 1)
@Controller("platform/account-security")
export class AdminAccountController {
  constructor(private readonly account: AdminAccountService) {}
  @limit(120, 1) @Get() overview(@CurrentUser() user: AuthenticatedUser) { return this.account.overview(user); }
  @HttpCode(200) @Post("notices/seen") seen(@CurrentUser() user: AuthenticatedUser) { return this.account.seen(user); }
  @HttpCode(200) @Post("confirm") confirm(@Body() dto: ConfirmDto, @CurrentUser() user: AuthenticatedUser, @Req() req: Request) { return this.account.confirm(user, dto, visit(req)); }
  @HttpCode(200) @Post("google/nonce") nonce(@Body() dto: NonceDto, @CurrentUser() user: AuthenticatedUser) { return this.account.nonce(user, dto.purpose); }
  @HttpCode(200) @Post("google/preview") preview(@Body() dto: CredentialDto, @CurrentUser() user: AuthenticatedUser) { return this.account.previewLink(user, dto.credential); }
  @HttpCode(200) @Post("google/link") link(@Body() dto: LinkDto, @CurrentUser() user: AuthenticatedUser, @Req() req: Request) { return this.account.link(user, dto.token, visit(req), dto.close_other); }
  @HttpCode(200) @Post("google/disconnect") unlink(@CurrentUser() user: AuthenticatedUser, @Req() req: Request) { return this.account.unlink(user, visit(req)); }
  @HttpCode(200) @Post("password") password(@Body() dto: PasswordDto, @CurrentUser() user: AuthenticatedUser, @Req() req: Request) { return this.account.changePassword(user, dto.password, visit(req)); }
  @HttpCode(200) @Post("two-step/start") start(@CurrentUser() user: AuthenticatedUser) { return this.account.startTwoStep(user); }
  @HttpCode(200) @Post("two-step/enable") enable(@Body() dto: EnableDto, @CurrentUser() user: AuthenticatedUser, @Req() req: Request) { return this.account.enableTwoStep(user, dto.token, dto.code, visit(req)); }
  @HttpCode(200) @Post("two-step/disable") disable(@CurrentUser() user: AuthenticatedUser, @Req() req: Request) { return this.account.disableTwoStep(user, visit(req)); }
  @HttpCode(200) @Post("two-step/recovery-codes") codes(@CurrentUser() user: AuthenticatedUser, @Req() req: Request) { return this.account.renewRecoveryCodes(user, visit(req)); }
  @HttpCode(200) @Post("sessions/end") end(@Body() dto: EndDto, @CurrentUser() user: AuthenticatedUser) { return this.account.endOthers(user, dto.session_id); }
}
