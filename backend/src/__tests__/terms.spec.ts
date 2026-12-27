import { validate } from "class-validator";
import { AcceptTermsDto, TermsController } from "../auth/terms.controller";

describe("terms record", () => {
  const actor = { id: 5, schoolId: 2 } as any;
  it("writes one record for each version", async () => {
    const saved: any[] = [];
    const auditLog = { findFirst: jest.fn(async ({ where }) => saved.find((s) => s.userId === where.userId && s.resource === where.resource) ?? null), create: jest.fn(async ({ data }) => saved.push(data)) };
    const c = new TermsController({ auditLog } as any);
    expect(await c.status({ version: "2026-12-27" }, actor)).toEqual({ accepted: false });
    await c.accept({ version: "2026-12-27" }, actor);
    expect(await c.status({ version: "2026-12-27" }, actor)).toEqual({ accepted: true });
    expect(await c.status({ version: "2026-12-27" }, { ...actor, id: 6 })).toEqual({ accepted: false });
    await c.accept({ version: "2026-12-27" }, actor);
    await c.accept({ version: "2027-02-01" }, actor);
    expect(saved).toEqual([
      { action: "account.terms_accepted", userId: 5, schoolId: 2, resource: "terms:2026-12-27" },
      { action: "account.terms_accepted", userId: 5, schoolId: 2, resource: "terms:2027-02-01" },
    ]);
  });
  it("accepts only a date as the version", async () => {
    expect(await validate(Object.assign(new AcceptTermsDto(), { version: "2026-12-27" }))).toHaveLength(0);
    expect(await validate(Object.assign(new AcceptTermsDto(), { version: "<b>x</b>" }))).toHaveLength(1);
  });
});
