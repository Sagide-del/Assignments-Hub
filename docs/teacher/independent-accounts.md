# Independent teacher accounts

Teachers can register at `/register?account=teacher` with their name, email, Kenyan phone number, password (12–72 characters) and grade/subject selections from the curriculum catalogue. School name is optional display text for document headings, labelled teacher-provided; it never resolves or joins a school.

Each account has a unique private tenant, `isIndependentTeacher=true`, and an `IndependentTeacherProfile`. No real streams or TeacherAssignment rows are created. Personal planning selections are consumed only by productivity services. School-linked teacher scope code remains unchanged.

One `/login` resolves roles. Personal teachers enter email/password without a school code and land at `/teacher/productivity`. The teacher type survives `/auth/me` and token refresh. Existing SMS password recovery also accepts personal teacher accounts using the registration phone. Delivery requires the existing SMS provider to be configured.

Personal teachers can create/edit timetables, notes and work records. AI scheme/lesson-plan generation, preview and editing are free. Only PDF/Word downloads require the existing KES 199, 30-day subscription. Signup never initiates STK Push; payment requires explicit confirmation in `/teacher/subscribe`. School-linked teacher generation behaviour remains unchanged.

A global independent-teacher boundary blocks school APIs; document ownership and subscription guards still run on allowed personal routes. Conduct records and school navigation are not available. TPAD preparation contains actual personal documents and honest missing-evidence status, not verified school activity or official approval.

Migration: `20261129160000_independent_teacher_accounts`. Apply with `prisma migrate deploy`; no taxonomy seed or data reset is needed. Frontend readiness requires `independentTeacherRegistrationVersion:1`, which checks the new profile and user fields before publishing.

## School linking

Self-service linking is deliberately unavailable in this release. A teacher cannot claim school membership by typing its name. A subsequent invitation-and-acceptance flow must preserve the private document tenant, grant school access only after an authenticated administrator invitation and explicitly distinguish personal evidence from school records. Do not manually change `User.schoolId`: existing personal documents are tenant-scoped.
