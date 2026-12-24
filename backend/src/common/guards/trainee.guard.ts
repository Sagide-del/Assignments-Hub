import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Role } from "../enums/role.enum";

/**
 * Diploma teacher trainees may use only their own workspace. Several older
 * routes accept any signed-in account, so this lists what is allowed rather
 * than what is refused; a new route is closed to trainees until added here.
 */
@Injectable()
export class TraineeGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    if (req.user?.role !== Role.TEACHER_TRAINEE) return true;
    const path = String(req.originalUrl || req.url).split("?")[0].replace(/^\/api\/v1/, "").replace(/\/+$/, "");
    if (/^\/auth\/(me|logout|refresh)$/.test(path) || /^\/(trainee|workspace)(\/|$)/.test(path) || /^\/academic\/(levels|subjects|outline)$/.test(path)) return true;
    throw new ForbiddenException("This feature is not part of a teacher trainee account.");
  }
}
