import { UnauthorizedException } from "@nestjs/common";
import { OAuth2Client } from "google-auth-library";

const GOOGLE_ISSUERS = new Set(["accounts.google.com", "https://accounts.google.com"]);
/** Every Google sign-in passes here. The library checks the signature, audience, issuer and expiry; the rest is checked below. */
export async function verifyGoogleCredential(client: OAuth2Client, audience: string | undefined, credential: string) {
  if (!audience) throw new UnauthorizedException("Google sign-in is not configured.");
  const ticket = await client.verifyIdToken({ idToken: credential, audience })
    .catch(() => { throw new UnauthorizedException("Google could not verify this sign-in. Please try again."); });
  const p = ticket.getPayload();
  if (!p?.sub || !p.email || p.email_verified !== true || !GOOGLE_ISSUERS.has(p.iss ?? "")) throw new UnauthorizedException("Use a verified Google email address to continue.");
  return { sub: p.sub, email: p.email.trim().toLowerCase(), name: p.name?.trim(), nonce: p.nonce };
}
