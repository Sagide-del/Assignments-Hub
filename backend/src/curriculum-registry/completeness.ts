import { Prisma } from "@prisma/client";
import { CORE_GUIDANCE, GUIDANCE_FIELDS } from "./alignment.policy";
import { effectiveDetails, TEACHER_EDUCATION_LEVEL } from "./eligibility.service";

const entered = (field: string) => Prisma.sql`nullif(btrim(v.details->>${field}), '') IS NOT NULL`;
/**
 * One row per course: what the source index holds, what reviewers have entered, and what is
 * approved. Extraction hints are counted apart and never as outcomes. Read-only.
 */
export const COMPLETENESS = Prisma.sql`
  SELECT q.*, CASE
      WHEN sources = 0 THEN 'NO_SOURCE'
      WHEN entered = 0 THEN 'HINTS_ONLY'
      WHEN usable = 0 THEN 'ENTERED_NOT_USABLE'
      WHEN usable < hints OR guided < usable OR NOT context_complete THEN 'PARTLY_COMPLETE'
      ELSE 'COMPLETE' END AS state
  FROM (
    SELECT c.fingerprint, c.id, c.level, l.sort_order, s.label AS subject, c.level = ${TEACHER_EDUCATION_LEVEL} AS teacher_education,
      coalesce(kr.details->>'pathway', c.pathway) AS pathway, coalesce(kr.details->>'track', c.track) AS track,
      (SELECT count(*)::integer FROM curriculum_import_source_range x WHERE x.fingerprint = c.fingerprint AND x.course = c.id) AS sources,
      -- Senior subjects also need a pathway; every subject needs a recorded edition version or year.
      (c.level NOT IN ('G10', 'G11', 'G12') OR nullif(btrim(coalesce(kr.details->>'pathway', c.pathway)), '') IS NOT NULL) AND EXISTS (
        SELECT 1 FROM curriculum_import_source_range x JOIN curriculum_import_edition e ON e.fingerprint = x.fingerprint AND e.id = x.edition
        LEFT JOIN curriculum_review er ON er.fingerprint = x.fingerprint AND er.edition_id = x.edition
        WHERE x.fingerprint = c.fingerprint AND x.course = c.id AND coalesce(er.details->>'version', er.details->>'year', e.version) IS NOT NULL) AS context_complete,
      t.*
    FROM curriculum_import_course c
    JOIN curriculum_import_subject s ON s.fingerprint = c.fingerprint AND s.id = c.subject
    JOIN curriculum_import_level l ON l.fingerprint = c.fingerprint AND l.code = c.level
    LEFT JOIN curriculum_review kr ON kr.fingerprint = c.fingerprint AND kr.course_id = c.id
    CROSS JOIN LATERAL (
      SELECT count(*)::integer AS hints, count(k.sub_strand)::integer AS structured,
        count(DISTINCT v.details->>'strand')::integer AS strands,
        count(DISTINCT (v.details->>'strand', v.details->>'subStrand')) FILTER (WHERE ${entered("subStrand")})::integer AS sub_strands,
        count(*) FILTER (WHERE ${entered("outcome")})::integer AS outcomes,
        count(*) FILTER (WHERE ${entered("strand")} AND ${entered("subStrand")} AND ${entered("outcome")})::integer AS entered,
        count(*) FILTER (WHERE r.status = 'APPROVED' AND kr.status = 'APPROVED' AND er.status = 'APPROVED' AND er.rights_confirmed)::integer AS usable,
        ${Prisma.join(GUIDANCE_FIELDS.map((f) => Prisma.sql`count(*) FILTER (WHERE ${entered(f)})::integer AS ${Prisma.raw(`"${f}"`)}`))},
        count(*) FILTER (WHERE r.status = 'APPROVED' AND ${Prisma.join(CORE_GUIDANCE.map(entered), " AND ")})::integer AS guided
      FROM curriculum_import_candidate k
      LEFT JOIN curriculum_review r ON r.fingerprint = k.fingerprint AND r.candidate_id = k.id
      LEFT JOIN curriculum_review er ON er.fingerprint = k.fingerprint AND er.edition_id = k.edition
      LEFT JOIN curriculum_import_sub_strand n ON n.fingerprint = k.fingerprint AND n.id = k.sub_strand
      CROSS JOIN LATERAL (SELECT ${effectiveDetails("r", "k")} AS details) v
      WHERE k.fingerprint = c.fingerprint AND k.course = c.id) t
  ) q`;
/** Totals per import, including how short the extracted hints are. */
export const COMPLETENESS_TOTALS = Prisma.sql`
  SELECT n.fingerprint, n.imported_at,
    (SELECT json_object_agg(state, courses) FROM (SELECT state, count(*)::integer AS courses FROM (${COMPLETENESS}) a WHERE a.fingerprint = n.fingerprint GROUP BY 1) b) AS courses,
    (SELECT json_build_object('hints', count(*)::integer, 'longest_hint', max(length(action_hint)), 'average_hint', round(avg(length(action_hint)), 1))
      FROM curriculum_import_candidate k WHERE k.fingerprint = n.fingerprint AND k.sub_strand IS NULL) AS extraction,
    (SELECT json_build_object('sub_strands', (SELECT count(*)::integer FROM curriculum_import_sub_strand x WHERE x.fingerprint = n.fingerprint),
      'outcomes', count(*)::integer) FROM curriculum_import_candidate k WHERE k.fingerprint = n.fingerprint AND k.sub_strand IS NOT NULL) AS structured,
    (SELECT json_build_object('editions', count(*)::integer, 'without_pages_or_hash', count(*) FILTER (WHERE pages IS NULL OR preview_hash IS NULL)::integer)
      FROM curriculum_import_edition e WHERE e.fingerprint = n.fingerprint) AS sources
  FROM curriculum_import_snapshot n ORDER BY n.imported_at DESC`;
