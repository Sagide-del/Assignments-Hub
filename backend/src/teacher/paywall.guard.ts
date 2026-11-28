import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { TeacherSubscriptionService } from "./subscription.service";
@Injectable()
export class PaywallGuard implements CanActivate {
  constructor(private readonly subscriptions: TeacherSubscriptionService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const actor = context.switchToHttp().getRequest().user;
    if (!actor) throw new UnauthorizedException("Sign in to continue.");
    if (actor.role !== "TEACHER")
      throw new ForbiddenException("Teacher access required.");
    const status = await this.subscriptions.getStatus(actor.id);
    if (!status.isActive)
      throw new ForbiddenException({
        message: "Subscription required.",
        upgradeUrl: "/teacher/subscribe",
      });
    return true;
  }
}
