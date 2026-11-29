# Fillable teacher evidence

The Teaching Workspace includes an **Evidence records** tab covering all 18 planning-aid categories. Existing timetables, schemes, plans, notes, work records and scoped conduct records remain available through their original editors. The checklist's **Open record** links lead to those editors or the appropriate supporting record template.

Missing categories now have structured fields and, where appropriate, editable row tables: curriculum references/alignment, assessments, marked-work reviews, co-curricular activities, anonymised conduct reflections, meetings, appraisal preparation, IEPs, professional development, observations, community involvement, ICT integration and teaching-aid design/use.

Drafts can be incomplete. Preparing a record requires required fields, complete table rows, valid dates and assessment mark ranges, and the teacher's factual confirmation. This is a self-prepared record, not an official signature or externally verified approval. Editing resets the confirmation in the UI; the server checks it again. Revisions prevent lost updates. PDFs require an existing active teacher subscription; creating, viewing and editing remain free.

The checklist distinguishes workspace documents, prepared supporting records, incomplete drafts, external references and teacher-marked non-applicability. Drafts are omitted from the compiled portfolio; prepared records include their actual completed content. Regenerate a portfolio after edits to obtain a new snapshot.

Official KICD designs, original marked learner work, genuine meeting/attendance evidence and authenticated reviewer signatures cannot be manufactured by the tool. Curriculum and marked-work templates reference the originals; observation and appraisal records identify the reviewer context and reserve physical signature spaces. Confirm current TSC portal requirements and upload selected PDFs manually. There is no automatic TSC submission or claim of an official mandatory set of 18 documents.

Independent teachers can record their own anonymised supporting evidence without being granted access to any school's learner database. Existing school stream access rules are unchanged. All records are scoped by teacher and tenant. External links are stored as references and never fetched for a PDF.

Migration: `20261129210000_fillable_teacher_evidence` adds nullable `Teacher_Evidence.document_json`; legacy links/notes are retained. Deploy with `prisma migrate deploy`. Frontend publishing requires `fillableTeacherEvidenceVersion:1` and the new-column readiness check.
