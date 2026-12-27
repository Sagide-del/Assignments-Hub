import { api } from "./axios";

/** The date of the terms a person agrees to. It matches LEGAL_VERSION in scripts/legal-content.mjs. */
export const LEGAL_VERSION = "2026-12-27";
/** Records which version a new account agreed to. The account already exists, so a failure must not stop the person. */
export const recordTerms = () => void api.post("/auth/terms", { version: LEGAL_VERSION }).catch(() => undefined);
