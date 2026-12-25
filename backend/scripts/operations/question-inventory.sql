-- Counts of the questions a database holds. Read-only. Prints no question text, answers, names or school names.
-- psql -X -v ON_ERROR_STOP=1 -f question-inventory.sql "$DATABASE_URL"
-- Optional columns are read through to_jsonb, so an older copy with fewer columns also works.
\set QUIET on
\pset footer off
\pset null (none)
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '60s';
SET LOCAL lock_timeout = '5s';
\echo == Session read-only
SHOW transaction_read_only;

\echo == Exact totals
SELECT (SELECT count(*) FROM question_bank) AS bank_questions, (SELECT count(*) FROM questions) AS assignment_questions,
       (SELECT count(*) FROM assignments) AS assignments;

\echo == Question bank: source, owner, grade, subject, status
SELECT source, CASE WHEN school_id IS NULL AND is_global THEN 'platform' ELSE 'school' END AS owner, grade, subject, status, count(*) AS questions,
       count(*) FILTER (WHERE published_assignment_id IS NOT NULL) AS published,
       count(*) FILTER (WHERE coalesce(btrim(correct_answer), '') = '') AS no_answer,
       count(*) FILTER (WHERE coalesce(btrim(explanation), '') = '') AS no_explanation,
       count(*) FILTER (WHERE coalesce(to_jsonb(q)->>'curriculum_unit_id', to_jsonb(q)->>'curriculum_source_ids') IS NULL) AS no_curriculum_ref,
       count(*) FILTER (WHERE coalesce(btrim(topic), '') = '') AS no_topic,
       count(*) FILTER (WHERE question_type = 'MULTIPLE_CHOICE' AND coalesce(jsonb_typeof(options), '') <> 'array') AS no_options,
       count(*) FILTER (WHERE coalesce(to_jsonb(q)->>'diagram_url', '') LIKE '%/uploads/%') AS uploaded_diagram
FROM question_bank q GROUP BY 1, 2, 3, 4, 5 ORDER BY 1, 2, 3, 4, 5;

\echo == Assignment questions: owner, grade, subject, assignment status
SELECT CASE WHEN s.code = 'INDEPENDENT' THEN 'platform (independent learners)' ELSE 'school' END AS owner, a.grade, a.subject,
       CASE WHEN a.is_published THEN 'published' ELSE 'draft' END AS status, count(*) AS questions, count(DISTINCT a.id) AS assignments, count(DISTINCT a.school_id) AS schools,
       count(*) FILTER (WHERE coalesce(btrim(q.correct_answer), '') = '') AS no_answer,
       count(*) FILTER (WHERE coalesce(btrim(to_jsonb(q)->>'explanation'), '') = '') AS no_explanation
FROM questions q JOIN assignments a ON a.id = q.assignment_id JOIN schools s ON s.id = a.school_id GROUP BY 1, 2, 3, 4 ORDER BY 1, 2, 3, 4;

\echo == Repeated questions (same grade, subject and wording)
WITH everything AS (
  SELECT 'bank' AS place, grade, subject, question_text, correct_answer, options FROM question_bank
  UNION ALL SELECT 'assignment', a.grade, a.subject, q.question_text, q.correct_answer, q.options FROM questions q JOIN assignments a ON a.id = q.assignment_id),
keyed AS (SELECT place, md5(lower(regexp_replace(btrim(grade), '^grade\s*', '', 'i')) || '|' || lower(btrim(subject)) || '|' || lower(regexp_replace(btrim(question_text), '\s+', ' ', 'g'))) AS k,
                 md5(coalesce(lower(btrim(correct_answer)), '') || '|' || coalesce(options::text, '')) AS a FROM everything),
grouped AS (SELECT k, count(*) FILTER (WHERE place = 'bank') AS b, count(*) FILTER (WHERE place = 'assignment') AS q, count(DISTINCT a) AS answers FROM keyed GROUP BY k)
SELECT coalesce(sum(b - 1) FILTER (WHERE b > 1), 0) AS extra_copies_in_bank, coalesce(sum(q - 1) FILTER (WHERE q > 1), 0) AS extra_copies_in_assignments,
       count(*) FILTER (WHERE b > 0 AND q > 0) AS in_both, count(*) FILTER (WHERE b + q > 1 AND answers > 1) AS same_wording_different_answer FROM grouped;

\echo == Other places that can hold questions
SELECT t AS "table", CASE WHEN to_regclass('public.' || quote_ident(t)) IS NULL THEN 'absent'
  ELSE (xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM public.%I', t), false, true, '')))[1]::text END AS records
FROM unnest(ARRAY['question_bank_usages', 'question_generation_batches', 'ai_content_artifacts', 'lab_questions', 'question_bank_source_documents', 'content_library_jobs', 'curriculum_resource_provenance']) t;
ROLLBACK;
