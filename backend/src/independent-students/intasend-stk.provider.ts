import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import axios from "axios";
import { timingSafeEqual } from "crypto";

// API contract: IntaSend's official intasend-python collections.py/client.py.
@Injectable()
export class IntasendStkProvider {
  private readonly logger = new Logger(IntasendStkProvider.name);

  constructor(private readonly config: ConfigService) {}

  isLive() {
    return this.config.get("INTASEND_TEST_MODE") === "false";
  }

  isConfigured() {
    const live = this.isLive();
    const suffix = live ? "live_" : "test_";

    return (
      this.config.get("INTASEND_ENABLED") === "true" &&
      !!this.config.get("INTASEND_WEBHOOK_SECRET") &&
      String(this.config.get("INTASEND_PUBLISHABLE_KEY") || "").startsWith(
        "ISPubKey_" + suffix,
      ) &&
      String(this.config.get("INTASEND_SECRET_KEY") || "").startsWith(
        "ISSecretKey_" + suffix,
      ) &&
      (this.config.get("NODE_ENV") !== "production" || live)
    );
  }

  private url() {
    return this.isLive()
      ? "https://payment.intasend.com/api/v1"
      : "https://sandbox.intasend.com/api/v1";
  }

  private headers() {
    return {
      Authorization: `Bearer ${this.config.get("INTASEND_SECRET_KEY")}`,
      INTASEND_PUBLIC_API_KEY: this.config.get("INTASEND_PUBLISHABLE_KEY"),
      "Content-Type": "application/json",
    };
  }

  assertEnabled() {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException(
        "IntaSend payments are not configured. Contact support before paying.",
      );
    }
  }

  validChallenge(payload: unknown) {
    const secret = String(this.config.get("INTASEND_WEBHOOK_SECRET") || "");
    const event = payload as { challenge?: unknown };

    if (!secret || typeof event?.challenge !== "string") return false;

    const expected = Buffer.from(secret);
    const received = Buffer.from(event.challenge);
    return (
      expected.length === received.length && timingSafeEqual(expected, received)
    );
  }

  async initiate(input: {
    amount: number;
    phone: string;
    reference: string;
    name: string;
    email?: string | null;
  }) {
    this.assertEnabled();

    if (!Number.isInteger(input.amount) || input.amount <= 0) {
      throw new BadGatewayException("Invalid payment amount.");
    }

    try {
      const response = await axios.post(
        `${this.url()}/payment/mpesa-stk-push/`,
        {
          public_key: this.config.get("INTASEND_PUBLISHABLE_KEY"),
          currency: "KES",
          method: "M-PESA",
          amount: input.amount,
          phone_number: input.phone,
          api_ref: input.reference,
          name: input.name,
          ...(input.email ? { email: input.email } : {}),
          narrative: "AssignmentHub",
        },
        { headers: this.headers(), timeout: 20000 },
      );

      const invoiceId = response.data?.invoice?.invoice_id;
      if (
        typeof invoiceId === "string" &&
        invoiceId &&
        invoiceId.length <= 120
      ) {
        return { invoiceId };
      }

      this.logger.warn({
        reference: input.reference,
        reason: "missing_or_invalid_invoice_id",
        httpStatus: response.status,
      });
    } catch (error) {
      const requestError = axios.isAxiosError(error) ? error : undefined;
      const httpStatus = requestError?.response?.status;
      const timedOut =
        requestError?.code === "ECONNABORTED" ||
        requestError?.code === "ETIMEDOUT";

      let reason = "unexpected_error";
      if (httpStatus !== undefined) reason = "provider_http_error";
      else if (timedOut) reason = "provider_timeout";
      else if (requestError) reason = "provider_no_response";

      this.logger.warn({ reference: input.reference, reason, httpStatus });
    }

    throw new BadGatewayException(
      "The M-Pesa request could not be confirmed. Check your phone and payment status before trying again.",
    );
  }

  async status(invoiceId: string) {
    this.assertEnabled();

    try {
      const response = await axios.post(
        `${this.url()}/payment/status/`,
        {
          invoice_id: invoiceId,
          public_key: this.config.get("INTASEND_PUBLISHABLE_KEY"),
        },
        { headers: this.headers(), timeout: 15000 },
      );

      return response.data;
    } catch {
      throw new BadGatewayException(
        "IntaSend payment status is temporarily unavailable.",
      );
    }
  }
}
