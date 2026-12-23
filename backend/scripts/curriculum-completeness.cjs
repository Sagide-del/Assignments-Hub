// Read-only report on what the curriculum registry really holds. Prints counts, never source text.
// Build the backend first, then: DATABASE_URL=... node scripts/curriculum-completeness.cjs [level]
const { PrismaClient, Prisma } = require('@prisma/client');
const { COMPLETENESS, COMPLETENESS_TOTALS } = require('../dist/src/curriculum-registry/completeness');
(async () => {
  const db = new PrismaClient(), level = process.argv[2];
  try {
    const report = await db.$transaction(async (tx) => {
      await tx.$executeRaw`SET TRANSACTION READ ONLY`;
      return {
        totals: await tx.$queryRaw(COMPLETENESS_TOTALS),
        courses: await tx.$queryRaw`SELECT * FROM (${COMPLETENESS}) c WHERE ${level ? Prisma.sql`level = ${level}` : Prisma.sql`TRUE`} ORDER BY fingerprint, sort_order, subject`,
      };
    }, { timeout: 60000 });
    console.log(JSON.stringify(report, null, 1));
  } finally { await db.$disconnect(); }
})().catch((e) => { console.error(e.message); process.exit(1); });
