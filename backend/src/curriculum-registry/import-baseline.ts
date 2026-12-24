import { DESIGN_SNAPSHOT } from "./design-import.service";

/** Counts of the master package, confirmed independently against the original file. */
export const VALIDATED_PACKAGE = {
  fingerprint: "6ec39270d34a3b9fb1fdda332a71a06ccaf628c3fe2d2bf529ba48e4881b09b8",
  package_sha256: "efb3e353392026d2a43f7cd544ee7c198c0972d6097f56953d0e490a47626e2d",
  counts: {
    level: 15, subject: 80, course: 280, listing: 250, document: 249, edition: 249, page: 18710,
    candidate: 23366, practice_link: 1151, issue: 8,
  } as Record<string, number>,
};

/** Compares one import run with the validated package. A match says nothing about academic review. */
export function validateRun(run: { fingerprint: string; package_sha256: string | null; counts: Record<string, number> }) {
  // Designs arrive in steps, each checked against its own checksum, so there is no single package to compare.
  if (run.fingerprint === DESIGN_SNAPSHOT) return { result: "DESIGNS" as const, differences: [] };
  if (run.fingerprint !== VALIDATED_PACKAGE.fingerprint) return { result: "UNKNOWN_PACKAGE" as const, differences: [] };
  const differences = Object.entries(VALIDATED_PACKAGE.counts)
    .filter(([name, count]) => run.counts?.[name] !== count)
    .map(([name, count]) => `${name}: expected ${count}, found ${run.counts?.[name] ?? "none"}`);
  if (run.package_sha256 !== VALIDATED_PACKAGE.package_sha256) differences.push("package file differs from the validated file");
  return { result: differences.length ? ("DIFFERENT" as const) : ("MATCHES" as const), differences };
}
