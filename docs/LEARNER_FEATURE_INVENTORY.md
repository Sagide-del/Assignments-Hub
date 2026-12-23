# Learner feature inventory

Taken from the code on 2026-12-23, comparing this branch with `main` (`aeb6398`). Nothing here was removed, renamed, hidden or redesigned. The two marked additions are the only changes to learner screens.

## Pages

| Feature | Route | Main records |
| --- | --- | --- |
| Student Dashboard (Practice Assignments, early-years home) | `/student` | `Assignment`, `Submission` |
| My Assignments (weekly, holiday and practice work) | `/student/my-assignments`, `/student/assignments/:id`, `/student/assignments/practice/:id` | `Assignment`, `Submission` |
| KCSE papers | `/student/kcse-papers` (redirect) | `Assignment` |
| KJSEA Mock Tests | `/student/kjsea-mock-test`, `/:id` | `KjseaMockAttempt` |
| Learning Coach, loop-based revision, Learning Recovery, engagement report | `/student/coach`, `/student/learning-coach` | `LearningCoachPlan`, `LearningCoachSession`, `LessonContent`, `StudentLessonProgress` |
| Old lesson links | `/student/learn`, `/:subject`, `/:subject/:topic` (redirects) | – |
| Labs | `/student/labs`, `/student/labs/:kind`, `/student/stem-labs/:id` | `Lab`, `LabSession` |
| Music Studio | `/student/labs/music`, `/student/labs/music/:activity` | `Music_Studio_Project`, `Music_Project`, `Music_Song` |
| Sports Lab | `/student/labs/sports`, `/student/labs/sports/:activity` | `Sports_Lab_Progress` |
| Learn Skills, Skill Workspace | `/student/learn-skills`, `/:id`, `/:id/workspace` | `SkillCourse`, `SkillEnrollment`, `SkillLessonProgress` |
| Future Skills | `/student/future-skills` (redirect) | – |
| Career Compass / My Pathway / Grade 10 Selection Guide | `/student/career`, `/student/career/navigator`, `/student/my-pathway` | `StudentPathwaySelection`, `Student_KJSEA_Result` |
| CSL Journey | `/student/csl` | `CslActivity`, `CslSubmission`, `CSL_Logbook` |
| My Library | `/student/study-hub/library` | `MasterModule` |
| Study Timetables, recall blocks | `/student/study-hub/timetable`, `/:id/recall/:blockId` | `Study_Timetable`, `MnemonicCard` |
| Previous Study Plans | `/student/study-hub/previous-plans` | `StudentStudyPlan` |
| My Resources, Marketplace | `/student/resources` | `ResourceListing`, `ResourcePurchase` |
| School reports | `/student/reports` | `Report_Card` |
| Messages | `/student/messages` | `Message` |
| Support Needs | `/student/support-needs` | `StudentSupportAssessment` |
| Trial Activation | `/student/activate` | payment records |

Other old addresses still redirect: `/student/stem-labs`, `/student/my-future`, `/student/my-activities`, `/student/pathways`, `/student/study-hub`.

Added: the recorded Mathematics subject inside the existing subject box on My Assignments, for Grades 10–12 only. Independent learners can choose it there. Work already started now stays listed there after a change of mathematics subject.

## Labs

The lab depends on grade, pathway and track (`backend/src/student/lab-config.policy.ts`, unchanged).

| Lab | Shown to | Route |
| --- | --- | --- |
| Play Lab | Up to Grade 3 | `/student/labs/play` |
| Explorer Lab | Grades 4–6 | `/student/labs/explorer` |
| Junior Science Lab | Grades 7–9 | `/student/labs` |
| Pure Sciences Lab | STEM, Pure Sciences | `/student/labs/pure` |
| Technical Lab | STEM, Technical & Engineering | `/student/labs/technical` |
| Applied Sciences Lab | STEM, Applied Sciences | `/student/labs/applied` |
| Music Studio | Arts, Music or Performing Arts | `/student/labs/music` |
| Design Canvas | Arts, Visual Arts | `/student/labs/visual` |
| Sports Lab | Arts, Sports Science | `/student/labs/sports` |
| Humanities Lab | Social Sciences, Humanities | `/student/labs/humanities` |
| Language Lab | Social Sciences, Languages | `/student/labs/languages` |
| Virtual Kitchen | CTS, Culinary Arts | `/student/labs/culinary` |
| Skills Lab | CTS, Trades | `/student/labs/trades` |

Music Studio keeps Beat Maker, Production, Piano Roll, instrument workspaces with the MIDI keyboard, vocal tools, mastering, notation, Projects, Play Along and Library. No lab or music code differs from `main`.

## Access rules in force

| Rule | Where | Changed? |
| --- | --- | --- |
| Sign-in, role and school isolation | `JwtAuthGuard`, `RolesGuard`, `TenantGuard` | No |
| Trial learners get one starter assignment and activation | `IndependentTrialGuard`, `DashboardLayout` | One read/write route for the mathematics choice is allowed |
| Independent teachers limited to their tools | `IndependentTeacherGuard` | Personal documents (`/workspace`) allowed |
| Teacher trainees limited to their workspace | `TraineeGuard` | New; affects trainees only |
| Learners see content for their grade, pathway and subjects | `StudentCurriculumGuard`, interceptor, `StudentScopeService` | Senior mathematics only |
| Early years see dashboard and reports; CSL senior only; KJSEA mocks in their grades | `DashboardLayout` | No |
| Paid skills and resources need a purchase or subscription | existing payment services | No |

The curriculum registry is not one of these rules. No learner feature reads it; `isolation.spec.ts` fails if one starts to.
