import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { PaywallGuard } from "./paywall.guard";
@Injectable()
export class IndependentGenerationGuard implements CanActivate {
  constructor(private readonly paywall: PaywallGuard) {}
  canActivate(context: ExecutionContext) {
    return context.switchToHttp().getRequest().user?.isIndependentTeacher
      ? this.paywall.canActivate(context)
      : true;
  }
}
