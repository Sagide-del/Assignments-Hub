import { BadRequestException } from "@nestjs/common";
import { ROLES_KEY } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import { CurriculumRegistryController } from "./registry.controller";

describe("Curriculum registry review endpoints", () => {
  it("restricts the controller to platform administrators", () => {
    expect(Reflect.getMetadata(ROLES_KEY, CurriculumRegistryController)).toEqual([Role.PLATFORM_ADMIN]);
  });

  it("bounds and validates review pagination before querying", async () => {
    const db = { $queryRaw: jest.fn().mockResolvedValue([]) };
    const controller = new CurriculumRegistryController(db as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any);
    await expect(controller.documents("2")).resolves.toEqual({ page: 2, pageSize: 50, items: [] });
    await expect(controller.issues("0")).rejects.toBeInstanceOf(BadRequestException);
    await expect(controller.documents("1; DROP TABLE users")).rejects.toBeInstanceOf(BadRequestException);
    expect(db.$queryRaw).toHaveBeenCalledTimes(1);
  });
});
