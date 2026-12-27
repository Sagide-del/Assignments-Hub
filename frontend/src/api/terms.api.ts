import { api } from "./axios";

/** The date of the terms a person agrees to. It matches LEGAL_VERSION in scripts/legal-content.mjs. */
export const LEGAL_VERSION = "2026-12-27";
export const acceptTerms = () => api.post("/auth/terms", { version: LEGAL_VERSION });
let saving: Promise<unknown> = Promise.resolve();
/** Records which version a new account agreed to. The account already exists, so a failure must not stop the person. */
export const recordTerms = () => { saving = acceptTerms().catch(() => undefined); };
/** Waits for a sign-up that is still saving, so that a new account is not asked twice. */
export const termsAccepted = async () => { await saving; return (await api.get<{ accepted: boolean }>("/auth/terms", { params: { version: LEGAL_VERSION } })).data.accepted; };
