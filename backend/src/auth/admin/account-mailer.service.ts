import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { SendEmailCommand, SESv2Client } from "@aws-sdk/client-sesv2";

/** Security email through Amazon SES, with the AWS access the server already has. Off until SECURITY_EMAIL_FROM names a verified sender. */
@Injectable()
export class AccountMailer {
  private readonly log = new Logger(AccountMailer.name);
  constructor(private readonly config: ConfigService) {}
  get enabled() { return !!this.config.get<string>("SECURITY_EMAIL_FROM")?.trim(); }
  /** Never throws, and never logs an address or what was sent. */
  async send(to: (string | null | undefined)[], subject: string, text: string) {
    const ToAddresses = [...new Set(to.filter((t): t is string => !!t))];
    if (!this.enabled || !ToAddresses.length) return false;
    try {
      const client = new SESv2Client({ region: this.config.get<string>("SECURITY_EMAIL_REGION") || this.config.get<string>("AWS_REGION") || "eu-west-2" });
      await client.send(new SendEmailCommand({ FromEmailAddress: this.config.get<string>("SECURITY_EMAIL_FROM")!.trim(), Destination: { ToAddresses }, Content: { Simple: { Subject: { Data: subject }, Body: { Text: { Data: text } } } } }));
      return true;
    } catch (e) {
      this.log.error(`A security email was not sent (${(e as Error).name}).`);
      return false;
    }
  }
}
