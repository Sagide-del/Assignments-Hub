import { PrismaClient, Role } from "@prisma/client";
import * as bcrypt from "bcrypt";

async function main() {
  if (process.env.ALLOW_PLATFORM_ADMIN_RECOVERY !== "true") return;

  const email = process.env.PLATFORM_ADMIN_RECOVERY_EMAIL?.trim().toLowerCase();
  const password = process.env.PLATFORM_ADMIN_RECOVERY_PASSWORD;
  if (!email || !password) {
    throw Error("Platform admin recovery requires an email and a password.");
  }
  if (Buffer.byteLength(password, "utf8") < 12 || Buffer.byteLength(password, "utf8") > 72) {
    throw Error("Platform admin recovery password must be 12-72 UTF-8 bytes.");
  }

  const db = new PrismaClient();
  try {
    const school = await db.school.findUnique({ where: { code: "PLATFORM" } });
    if (!school) throw Error("The PLATFORM school record does not exist.");

    const admin = await db.user.findUnique({
      where: { schoolId_email: { schoolId: school.id, email } },
      select: { id: true, role: true },
    });
    if (!admin || admin.role !== Role.PLATFORM_ADMIN) {
      throw Error("The requested account is not the platform administrator.");
    }

    await db.user.update({
      where: { id: admin.id },
      data: { passwordHash: await bcrypt.hash(password, 12), isActive: true },
    });
    // Only when it is asked for as well: the phone and the recovery codes are both lost.
    if (process.env.PLATFORM_ADMIN_RECOVERY_CLEAR_TWO_STEP === "true")
      await db.adminSecurity.updateMany({ where: { userId: admin.id }, data: { totpSecret: null, totpEnabledAt: null, recoveryCodes: [], codeFailures: 0, codePausedUntil: null } });
    console.log(JSON.stringify({ recovered: true, email }));
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
