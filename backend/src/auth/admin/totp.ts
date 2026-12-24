import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "crypto";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
export function base32(bytes: Buffer) {
  let bits = "", out = "";
  for (const b of bytes) bits += b.toString(2).padStart(8, "0");
  for (let i = 0; i < bits.length; i += 5) out += ALPHABET[parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)];
  return out;
}
function fromBase32(text: string) {
  const bits = [...text].map((c) => ALPHABET.indexOf(c).toString(2).padStart(5, "0")).join("");
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
}
/** RFC 6238: SHA-1, 30 seconds, six digits, which every authenticator app supports. */
export function totpAt(secret: string, step: number) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", fromBase32(secret)).update(counter).digest(), at = h[19] & 15;
  return String((h.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
/** The step a code belongs to, allowing a clock half a minute out either way, or null. */
export function matchTotp(secret: string, code: string, now = Date.now()) {
  const step = Math.floor(now / 30_000);
  return [step, step - 1, step + 1].find((s) => timingSafeEqual(Buffer.from(totpAt(secret, s)), Buffer.from(code))) ?? null;
}
export const newTotpSecret = () => base32(randomBytes(20));
export const newRecoveryCodes = () => Array.from({ length: 10 }, () => base32(randomBytes(10)).slice(0, 12).replace(/(.{4})(?=.)/g, "$1-"));
export const recoveryHash = (code: string) => sha256(code.toUpperCase().replace(/[^A-Z2-7]/g, ""));

const keyFrom = (secret: string) => Buffer.from(hkdfSync("sha256", secret, "", "assignment-hub two-step secret", 32));
export function seal(text: string, secret: string) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", keyFrom(secret), iv), body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}
export function unseal(sealed: string, secret: string) {
  const raw = Buffer.from(sealed, "base64"), d = createDecipheriv("aes-256-gcm", keyFrom(secret), raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8");
}
