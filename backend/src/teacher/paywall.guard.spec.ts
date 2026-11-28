import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { PaywallGuard } from "./paywall.guard";
const context = (user?: unknown) =>
  ({ switchToHttp: () => ({ getRequest: () => ({ user }) }) }) as any;
describe("Teacher PDF paywall", () => {
  it("requires authentication and the teacher role", async () => {
    const service = { getStatus: jest.fn() };
    const guard = new PaywallGuard(service as any);
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(
      guard.canActivate(context({ id: 1, role: "STUDENT" })),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(service.getStatus).not.toHaveBeenCalled();
  });
  it("blocks unpaid and expired teachers with an upgrade destination", async () => {
    const guard = new PaywallGuard({
      getStatus: async () => ({ isActive: false }),
    } as any);
    try {
      await guard.canActivate(context({ id: 1, role: "TEACHER" }));
      throw Error("Expected rejection");
    } catch (error) {
      expect(error).toBeInstanceOf(ForbiddenException);
      expect((error as ForbiddenException).getResponse()).toEqual({
        message: "Subscription required.",
        upgradeUrl: "/teacher/subscribe",
      });
    }
  });
  it("allows an active paid teacher", async () => {
    const getStatus = jest.fn().mockResolvedValue({ isActive: true });
    expect(
      await new PaywallGuard({ getStatus } as any).canActivate(
        context({ id: 7, role: "TEACHER" }),
      ),
    ).toBe(true);
    expect(getStatus).toHaveBeenCalledWith(7);
  });
});
