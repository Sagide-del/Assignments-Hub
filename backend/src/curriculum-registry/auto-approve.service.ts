import { Injectable, Logger, OnApplicationBootstrap } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { CurriculumReviewService } from "./review.service";

const SCOPE = "Use of KICD online curriculum resources in Assignment Hub.";
const EVIDENCE = "The platform owner's statement that the organisation has permission to use KICD online curriculum resources. No permission document is on file here.";
const REASON = "Approved automatically: the platform owner instructed on 25 December 2026 that all learning outcomes held are approved.";

/**
 * With CURRICULUM_AUTO_APPROVE_ENABLED=true, every start records the owner's KICD permission and approves whatever still waits.
 * Decisions a person made (rejected, withdrawn) are never reversed, and a second run changes nothing.
 */
@Injectable()
export class CurriculumAutoApproveService implements OnApplicationBootstrap {
  private readonly log = new Logger("CurriculumAutoApprove");
  constructor(private readonly db: PrismaService, private readonly reviews: CurriculumReviewService) {}

  onApplicationBootstrap() {
    // The site answers while this runs.
    if (process.env.CURRICULUM_AUTO_APPROVE_ENABLED === "true") void this.run().catch((e) => this.log.error(`Stopped: ${e instanceof Error ? e.message : "unknown error"}`));
  }

  async run() {
    const owner = await this.db.user.findFirst({ where: { role: "PLATFORM_ADMIN", isActive: true }, orderBy: { id: "asc" } });
    if (!owner) return this.log.warn("No active platform administrator to record this under.");
    const levels = await this.db.curriculumImportCourse.findMany({ distinct: ["fingerprint", "level"], select: { fingerprint: true, level: true }, orderBy: [{ fingerprint: "asc" }, { level: "asc" }] });
    const total = { approved: 0, failed: 0 };
    for (const fingerprint of new Set(levels.map((l) => l.fingerprint))) {
      const rights = await this.reviews.recordRights({ fingerprint, holder: "KICD", scope: SCOPE, evidence: EVIDENCE }, owner as any);
      if (rights.recorded) this.log.log(`Permission recorded on ${rights.recorded} KICD documents.`);
    }
    for (const { fingerprint, level } of levels) {
      const scope = { fingerprint, level, action: "APPROVE" as const, sources: "yes" as const, held: "yes" as const };
      try {
        const { ready, excluded } = await this.reviews.subjectCount(scope);
        if (ready) total.approved += (await this.reviews.decideSubject({ ...scope, expected: ready, reason: REASON }, owner as any)).outcomes;
        this.log.log(`${level}: ${ready} approved, left out ${JSON.stringify(excluded)}`);
      } catch (e) { // One grade must not hold back the rest. The next start tries it again.
        total.failed++;
        this.log.error(`${level}: ${e instanceof Error ? e.message : "failed"}`);
      }
    }
    this.log.log(`Finished: ${total.approved} outcomes approved, ${total.failed} grades failed.`);
    return total;
  }
}
