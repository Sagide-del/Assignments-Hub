# Curriculum integration inventory

Status: this is the original inventory and mapping. See `CURRICULUM_IMPLEMENTATION_STATUS.md` for current progress. No curriculum record has been approved.

## Sources

The official KICD regular curriculum catalogue is https://kicd.ac.ke/cbc-materials/curriculum-designs/regular-curriculum-designs/. The supplied Curriculum.zip contains an offline SQLite snapshot and PostgreSQL seed for a standalone schema. Do not execute its installer on an existing application database.

The snapshot's integrity_check returned ok and foreign_key_check returned no violations. It has 280 courses (250 school grade-subject entries and 30 DTE areas), 250 listings, 249 documents, 18,710 page index records, 23,366 outcome candidates, 1,151 suggested practice links, five access segments and 22 resource types. All 248 unblocked editions are pending with rights_ok=0; one edition is blocked. There are no reviewed outcomes or published items, and all 80 rotation records are disabled. These counts describe the snapshot, not current online availability.

## Existing application mapping

| Package | Existing application | Integration decision |
| --- | --- | --- |
| level, subject, course | CurriculumTaxonomy (grade, subject, level, pathway and topics) | Map explicitly; retain stable external course IDs and preserve existing taxonomy records. Existing integer grade does not represent PP or DTE. |
| document, listing, edition, source_range, page_index | CurriculumScope authority and CurriculumOutcome sourceDocumentId provide partial provenance | Additional versioned source and page metadata are needed; do not infer that existing IDs identify the supplied documents. |
| outcome_candidate | CurriculumOutcome | Stage as unverified leads, never insert as approved outcomes or substitute hints for complete outcomes. |
| reviewed_outcome | CurriculumScope and CurriculumOutcome | Map only after source, edition, content and appropriate use have been reviewed. Existing verified flags do not encode the full requested review lifecycle. |
| practice_link | No mapping established | Store as suggested, reviewable relationships; not teaching permissions or an official equivalence. |
| segment, membership, access_map, entitlement | Existing User, roles, school membership and subscriptions | Treat as a design reference only. Never import sample authorizations or grant school access based on a client-provided segment. |
| rotation, batch, item, release_target | Existing question bank and content publishing structures require further investigation | Do not create active workers, overwrite resources, or publish content as part of import. |

## Known risks

- student-scope.policy.ts mapped Core and Essential Mathematics to the same key; senior learners now have a recorded choice (see the handover). Historical ambiguous records require review; do not silently remap them.
- Grade 9 Arabic is blocked and Grade 9 CRE was not found as a separate listing in the supplied review. Resolve against KICD; do not infer an alternate document.
- KICD's catalogue supports curriculum implementation, but public availability alone does not establish rights for every form of reproduction, redistribution or commercial use. Track rights status and review intended use before copying or publishing content.
- The package's source hashes fingerprint preview extraction, not original signed documents. Treat source availability and edition status as snapshot observations.

## Next implementation steps

1. Review existing source, question-bank, authorization and publishing models and produce explicit stable-ID crosswalks.
2. Design additive staging and provenance structures with a dry-run, idempotent import that does not update approved app data.
3. Test on an isolated PostgreSQL database, including repeat imports, access restrictions, source discrepancies and regression coverage.
4. Plan review workflows and subject reconciliation before enabling generation or any production migration.
