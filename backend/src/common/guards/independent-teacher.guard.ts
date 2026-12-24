import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
// Personal teaching accounts have no school operations, even via direct URLs.
@Injectable()
export class IndependentTeacherGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    if (!req.user?.isIndependentTeacher) return true;
    const path = String(req.originalUrl || req.url)
      .split("?")[0]
      .replace(/^\/api\/v1/, "");
    // Prefixes below still run their existing owner and subscription checks.
    if (
      /^\/auth\/(me|logout|refresh)$/.test(path) ||
      /^\/workspace(\/|$)/.test(path) ||
      /^\/academic\/(levels|subjects|outline)$/.test(path) ||
      /^\/teacher\/(productivity|timetable|sow|tpad|subscription|lesson-plan|lesson-note|records)(\/|$)/.test(
        path,
      )
    )
      return true;
    throw new ForbiddenException(
      "This feature requires a school-linked teacher account.",
    );
  }
}
