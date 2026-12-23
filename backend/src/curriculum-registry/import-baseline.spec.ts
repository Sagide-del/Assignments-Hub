import { VALIDATED_PACKAGE, validateRun } from "./import-baseline";

describe("Import run validation", () => {
  const { fingerprint, package_sha256, counts } = VALIDATED_PACKAGE;
  it("matches only the validated files with every count intact", () => {
    expect(validateRun({ fingerprint, package_sha256, counts }).result).toBe("MATCHES");
    expect(validateRun({ fingerprint, package_sha256, counts: { ...counts, candidate: 1 } })).toEqual({ result: "DIFFERENT", differences: ["candidate: expected 23366, found 1"] });
    expect(validateRun({ fingerprint, package_sha256: null, counts }).result).toBe("DIFFERENT");
    expect(validateRun({ fingerprint: "x", package_sha256, counts }).result).toBe("UNKNOWN_PACKAGE");
  });
});
