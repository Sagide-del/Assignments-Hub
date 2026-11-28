import { Injectable } from "@nestjs/common";
import { IntasendStkProvider } from "../independent-students/intasend-stk.provider";
/** Teacher adapter for the existing, documented IntaSend collection contract. */
@Injectable()
export class IntaSendService {
  constructor(private readonly provider: IntasendStkProvider) {}
  assertEnabled() {
    this.provider.assertEnabled();
  }
  isConfigured() {
    return this.provider.isConfigured();
  }
  isLive() {
    return this.provider.isLive();
  }
  validChallenge(body: unknown) {
    return this.provider.validChallenge(body);
  }
  async initiateStkPush(input: {
    amount: number;
    phoneNumber: string;
    apiRef: string;
    name: string;
    email?: string | null;
  }) {
    const response = await this.provider.initiate({
      amount: input.amount,
      phone: input.phoneNumber,
      reference: input.apiRef,
      name: input.name,
      email: input.email,
    });
    return { checkoutRequestId: response.invoiceId };
  }
  getStatus(invoiceId: string) {
    return this.provider.status(invoiceId);
  }
}
