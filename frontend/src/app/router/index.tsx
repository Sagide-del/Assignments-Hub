import { PlatformAccounts, PlatformTools } from '../../features/platform-admin/Operations';
import CombinationCatalog from '../../pages/admin/cms/combinations';
import { Grade10SelectionGuide } from '../../features/student/my-pathway/Grade10SelectionGuide';
import NotFound from "../../pages/404";
import SchoolSbaDashboard from "../../pages/admin/school/sba";
import TeacherSba from "../../pages/teacher/sba";
import { TeacherAssignments } from "../../features/school-admin/TeacherAssignments";
import { lazy } from 'react';
const TeacherProductivity = lazy(() => import('../../pages/teacher/productivity'));
const TeacherSubscribe = lazy(() => import('../../pages/teacher/subscribe'));

function LegacyLessonRedirect(){const {subject,topic}=useParams();const p=new URLSearchParams();if(subject)p.set('focus',subject);if(topic){p.set('topic',topic);p.set('lesson','1');}return <Navigate replace to={'/student/learning-coach'+(p.size?'?'+p:'')}/>;}
const TeacherLanguageLab = lazy(() => import("../../pages/teacher/language-lab"));
const LanguageLabStudio = lazy(() => import("../../features/platform-admin/LanguageLabStudio").then(m=>({default:m.LanguageLabStudio})));
const MusicAssessment = lazy(() => import("../../pages/teacher/MusicAssessment"));
const StudentLabRouter = lazy(() => import("../../features/student/StudentLabRouter"));

const StudentLibrary = lazy(() => import('../../pages/study-hub/library'));
import { createBrowserRouter, Link, Navigate, useLocation, useParams } from 'react-router-dom';

import { DashboardLayout } from '../../layouts/DashboardLayout';
import { ProtectedRoute } from './ProtectedRoute';
import { useAuthStore } from '../../store/auth.store';
import { dashboardPathForRole } from '../../services/authService';

import Login from '../../pages/Login';
import Home from '../../pages/Home';
import FreeRevision from '../../pages/FreeRevision';
import IndependentRegister from '../../pages/IndependentRegister';
import IndependentRecovery from '../../pages/IndependentRecovery';

import { MyAssignmentsPage } from '../../features/student/MyAssignments';
import { LearnSkillsPage } from '../../features/student/LearnSkills';
import { SkillDetailPage } from '../../features/student/SkillDetail';
import { MyPathwayPage } from '../../features/student/my-pathway/MyPathwayPage';
import { MessagesPage } from '../../features/student/Messages';
import { StudentHome } from '../../features/student/StudentHome';
import { SupportNeedsPage } from '../../features/student/SupportNeeds';
const SchoolReportCards = lazy(() => import('../../features/report-book/ReportBook').then(m=>({default:m.SchoolReportCards})));
const ReportBook = lazy(() => import('../../features/report-book/ReportBook'));
import { MyResourcesPage } from '../../features/student/MyResources';
import { TrialActivationPage } from '../../features/student/TrialActivation';
import { LearningCoachPage } from '../../features/student/LearningCoach';



import { TeacherDashboard } from '../../features/teacher/Dashboard';
import QuestionBankBrowser from '../../features/teacher/QuestionBankBrowser';
import { AnalyticsDashboard } from '../../features/teacher/AnalyticsDashboard';
import { Marking } from '../../features/teacher/Marking';
import { CslReview } from '../../features/teacher/CslReview';
import { PathwaysStats } from '../../features/teacher/PathwaysStats';
import { MentorshipInboxPage } from '../../features/teacher/MentorshipInbox';
import { TeacherMessagesPage } from '../../features/teacher/Messages';
import { ResourceStudioPage } from '../../features/teacher/ResourceStudio';
import { AcademicReports } from '../../features/teacher/AcademicReports';

import { SchoolAdminDashboard } from '../../features/school-admin/Dashboard';
import { BrandingSettings } from '../../features/school-admin/Branding';
import { SchoolAdminBilling } from '../../features/school-admin/Billing';
import { SchoolAdminReports } from '../../features/school-admin/Reports';
import { AiUsage } from '../../features/school-admin/AiUsage';
import { SchoolCalendar } from '../../features/calendar/AcademicCalendar';
import { MessagesOversight } from '../../features/school-admin/MessagesOversight';
import { MathematicsPage } from '../../features/mathematics/MathematicsReconciliation';
import { PersonalDocumentsPage } from '../../features/trainee/PersonalDocuments';
import { TraineeTransition } from '../../features/trainee/TraineeWorkspace';
import { AcademicResults } from '../../features/school-admin/AcademicResults';

import { platformAdminNav } from '../../features/platform-admin/navigation';
import { AcademicStructure } from '../../features/platform-admin/AcademicStructure';
import { AccountSecurity } from '../../features/platform-admin/AccountSecurity';
import { AllTools } from '../../features/platform-admin/AllTools';
import { CreateContent } from '../../features/platform-admin/CreateContent';
import { AiStatus } from '../../features/platform-admin/AiStatus';
import { PlatformOverview } from '../../features/platform-admin/Overview';
import { PlatformAdminDashboard } from '../../features/platform-admin/Dashboard';
import { CurriculumRegistry } from '../../features/platform-admin/CurriculumRegistry';
import {CurriculumLibrary} from '../../features/platform-admin/CurriculumLibrary';
import { AiManagement } from '../../features/platform-admin/AiManagement';
import { SchoolActivation } from '../../features/platform-admin/SchoolActivation';
import { IndependentStudentsPage } from '../../features/platform-admin/IndependentStudents';
import { IndependentAssignmentsPage } from '../../features/platform-admin/IndependentAssignments';
import { PrivateTutorPage } from '../../features/platform-admin/PrivateTutor';
import { TutorMessagesPage } from '../../features/platform-admin/TutorMessages';
import { ResourceMarketplaceAdminPage } from '../../features/platform-admin/ResourceMarketplace';
import { LiveActivity } from '../../features/platform-admin/LiveActivity';
import { EarlyYearsStudio } from '../../features/platform-admin/EarlyYearsStudio';


function CmsLegacyRedirect() {
  const location = useLocation();
  return <Navigate to={location.pathname.replace(/^\/admin\/cms/, '/platform/cms') + location.search} replace />;
}

const CmsDashboard = lazy(() => import('../../pages/admin/cms'));
const CmsCreatePage = lazy(() => import('../../pages/admin/cms/create'));
const CmsReviewPage = lazy(() => import('../../pages/admin/cms/review/[id]'));
const CmsAnalyticsPage = lazy(() => import('../../pages/admin/cms/analytics'));

const ExamPlayer = lazy(() =>
  import('../../features/student/ExamPlayer').then((module) => ({ default: module.ExamPlayer })),
);
const KjseaMockTestPage = lazy(() => import('../../features/student/kjsea/KjseaMockTest').then(m=>({default:m.KjseaMockTestPage})));
const KjseaMockPlayerPage = lazy(() => import('../../features/student/kjsea/KjseaMockPlayer').then(m=>({default:m.KjseaMockPlayerPage})));
const StemLabPlayerPage = lazy(() =>
  import('../../features/student/StemLabPlayer').then((module) => ({ default: module.StemLabPlayerPage })),
);
const SkillWorkspacePage = lazy(() =>
  import('../../features/student/skill-workspace/SkillWorkspace').then((module) => ({ default: module.SkillWorkspacePage })),
);
const CreateAssignmentRich = lazy(() =>
  import('../../features/teacher/CreateAssignmentRich').then((module) => ({ default: module.CreateAssignmentRich })),
);
const EditAssignmentRich = lazy(() =>
  import('../../features/teacher/CreateAssignmentRich').then((module) => ({ default: module.EditAssignmentRich })),
);
const QuestionBankManagement = lazy(() =>
  import('../../features/platform-admin/QuestionBankManagement').then((module) => ({ default: module.QuestionBankManagement })),
);
const StemContentStudio = lazy(() =>
  import('../../features/platform-admin/StemContentStudio').then((module) => ({ default: module.StemContentStudio })),
);
const PlatformBilling = lazy(() =>
  import('../../features/platform-admin/Billing').then((module) => ({ default: module.PlatformBilling })),
);
const SkillStudio = lazy(() =>
  import('../../features/platform-admin/SkillStudio').then((module) => ({ default: module.SkillStudio })),
);

const TeacherWorksheets = lazy(() => import("../../features/student/worksheets/Worksheets").then(m=>({default:m.TeacherWorksheetsPage})));
const WeeklyTimetable = lazy(() => import("../../pages/study-hub/timetable"));
const TimetableRecall = lazy(() => import("../../pages/study-hub/recall"));
const PreviousStudyPlans = lazy(() => import("../../features/student/StudentStudyPlan").then(m=>({default:m.StudentStudyPlan})));

const StudentCsl = lazy(() => import("../../pages/student/csl"));
const Exams = lazy(() => import('../../features/trainee/exams/Exams').then((m) => ({ default: m.Exams })));
const TraineeHomePage = lazy(() => import('../../features/trainee/workspace/Home').then((m) => ({ default: m.TraineeHomePage })));
const TopicPage = lazy(() => import('../../features/trainee/workspace/Topic').then((m) => ({ default: m.TopicPage })));
const ToolPage = lazy(() => import('../../features/trainee/workspace/Tools').then((m) => ({ default: m.ToolPage })));
const TraineePage = lazy(() => import('../../features/trainee/workspace/Pages').then((m) => ({ default: m.TraineePage })));
const BrailleStudio = lazy(() => import('../../features/sne/BrailleStudio').then((m) => ({ default: m.BrailleStudio })));
const TraineeTopicBank = lazy(() => import('../../features/platform-admin/TraineeTopicBank').then((m) => ({ default: m.TraineeTopicBank })));
const TraineeExamBank = lazy(() => import('../../features/platform-admin/TraineeExamBank').then((m) => ({ default: m.TraineeExamBank })));
const TactileStudio = lazy(() => import('../../features/sne/TactileStudio').then((m) => ({ default: m.TactileStudio })));
const CurriculumExplorer = lazy(() => import('../../features/trainee/CurriculumExplorer').then((m) => ({ default: m.CurriculumExplorer })));
const TeacherCsl = lazy(() => import("../../pages/teacher/csl"));

const studentNav = [
  {
    to: '/student',
    label: 'Dashboard',
  },
  {
    to: '/student/my-assignments',
    label: 'My Assignments',
  },
  {
    to: '/student/kjsea-mock-test',
    label: 'KJSEA Mock Test',
  },
  {
    to: '/student/learning-coach',
    label: 'Learning Coach',
  },
  {
    to: '/student/stem-labs',
    label: 'STEM Labs',
  },
  {
    to: '/student/learn-skills',
    label: 'Learn a Skill',
  },
  {
    to: '/student/my-pathway',
    label: 'My Pathway',
  },
  { to: '/student/csl', label: 'Community Service' },
  { to: '/student/reports', label: 'School reports' },
  {
    to: '/student/resources',
    label: 'My Study Hub',
  },
];


const traineeNav = [
  { to: "/trainee", label: "My workspace" },
  { to: "/trainee/exams", label: "Examinations" },
  { to: "/trainee/braille", label: "Braille Studio" },
  { to: "/trainee/tactile", label: "Tactile Graphics Lab" },
  { to: "/trainee/curriculum", label: "Curriculum" },
  { to: "/trainee/practice", label: "Teaching practice" },
  { to: "/trainee/studio", label: "Microteaching Studio" },
  { to: "/trainee/documents", label: "My documents" },
  { to: "/trainee/coach", label: "Learning coach" },
  { to: "/trainee/resources", label: "Study resources" },
  { to: "/trainee/career", label: "Interview and career" },
  { to: "/trainee/details", label: "My details" },
  { to: "/trainee/transition", label: "Become a teacher" },
];

const teacherNav = [
  {to:"/teacher/productivity",label:"Teaching workspace"},
  { to: "/teacher/curriculum", label: "Curriculum" },
  { to: "/teacher/documents", label: "My documents" },
  { to: "/teacher/report-book", label: "Report Book" },
  {to:"/teacher/worksheets",label:"Worksheets"},
  {to:"/teacher/music",label:"Music submissions"},
  {to:"/teacher/language-lab",label:"Language Lab"},
  { to: "/teacher/sba", label: "SBA scorebook" },
  {
    to: '/teacher',
    label: 'Dashboard',
  },
  {
    to: '/teacher/assignments/new',
    label: 'New Assignment',
  },
  {
    to: '/teacher/question-bank',
    label: 'Question Bank',
  },
  {
    to: '/teacher/analytics',
    label: 'Analytics',
  },
  {
    to: '/teacher/marking',
    label: 'Marking',
  },
  {
    to: '/teacher/csl',
    label: 'Community Service',
  },
  {
    to: '/teacher/pathways-stats',
    label: 'Career Pathways',
  },
  {
    to: '/teacher/mentorship',
    label: 'Mentorship',
  },
  {
    to: '/teacher/messages',
    label: 'Messages',
  },
  {
    to: '/teacher/resources',
    label: 'Resource Studio',
  },
  {
    to: '/teacher/academic-reports',
    label: 'Academic Reports',
  },
];


const schoolAdminNav = [
  { to: "/school-admin/report-book", label: "Report Book" },
  { to: "/school-admin/sba", label: "School assessments" },
  { to: "/school-admin/teaching-assignments", label: "Teaching assignments" },
  { to: "/school-admin/mathematics", label: "Senior subjects" },
  {
    to: '/school-admin',
    label: 'Dashboard',
  },
  { to: '/school-admin/calendar', label: 'School calendar' },
  {
    to: '/school-admin/branding',
    label: 'Branding',
  },
  {
    to: '/school-admin/billing',
    label: 'Subscription',
  },
  {
    to: '/school-admin/reports',
    label: 'Reports',
  },
  {
    to: '/school-admin/academic-results',
    label: 'Academic Results',
  },
  {
    to: '/school-admin/ai-usage',
    label: 'AI Usage',
  },
  {
    to: '/school-admin/messages',
    label: 'Messages',
  },
];




export const router = createBrowserRouter([
  {path:'/free-revision',element:<FreeRevision/>},

  {
    path: '/login',
    element: <Login />,
  },

  {
    path: '/school/:schoolCode/login',
    element: <Login />,
  },

  {path:'/library',element:<Navigate to="/student/study-hub/library" replace/>},
  {
    path: '/register',
    element: <IndependentRegister />,
  },
  {
    path: '/recover-account',
    element: <IndependentRecovery />,
  },

  {
    path: '/login/staff',
    element: <Navigate to="/login?account=staff" replace />,
  },

  {
    path: '/platform-console',
    element: <Navigate to="/login?account=admin" replace />,
  },

  {
    element: <ProtectedRoute allow={['STUDENT']} />,
    children: [
      {
        element: <DashboardLayout nav={studentNav} />,
        children: [
          {
            path: '/student',
            element: <StudentHome />,
          },
          {
            path: '/student/my-assignments',
            element: <MyAssignmentsPage />,
          },
          {
            path: '/student/kcse-papers',
            element: <Navigate to="/student/kjsea-mock-test" replace />,
          },
          {path:'/student/kjsea-mock-test',element:<KjseaMockTestPage/>},
          {path:'/student/kjsea-mock-test/:id',element:<KjseaMockPlayerPage/>},
          {path:'/student/assignments/practice/:id',element:<KjseaMockPlayerPage/>},
          {
            path: '/student/coach',
            element: <LearningCoachPage />,
          },
          {
            path: '/student/learning-coach',
            element: <LearningCoachPage />,
          },
          {
            path: '/student/learn',
            element: <LegacyLessonRedirect />,
          },
          {
            path: '/student/learn/:subject',
            element: <LegacyLessonRedirect />,
          },
          {
            path: '/student/learn/:subject/:topic',
            element: <LegacyLessonRedirect />,
          },
          {
            path: '/student/assignments/:id',
            element: <ExamPlayer />,
          },
          { path: '/student/labs', element: <StudentLabRouter /> },
          { path: '/student/labs/:kind', element: <StudentLabRouter /> },
          { path: '/student/labs/music/:activity', element: <StudentLabRouter /> },
          { path: '/student/labs/sports/:activity', element: <StudentLabRouter /> },
          {
            path: '/student/stem-labs',
            element: <Navigate to="/student/labs" replace />,
          },
          {
            path: '/student/stem-labs/:id',
            element: <StemLabPlayerPage />,
          },
          {
            path: '/student/future-skills',
            element: <Navigate to="/student/learn-skills" replace />,
          },
          {
            path: '/student/learn-skills',
            element: <LearnSkillsPage />,
          },
          {
            path: '/student/learn-skills/:id',
            element: <SkillDetailPage />,
          },
          {
            path: '/student/learn-skills/:id/workspace',
            element: <SkillWorkspacePage />,
          },
          {
            // "My Future" was renamed to "My Pathway" — redirect old
            // bookmarks/links rather than break them.
            path: '/student/my-future',
            element: <Navigate to="/student/my-pathway" replace />,
          },
          { path: '/student/career', element: <MyPathwayPage /> },
          { path: '/student/career/navigator', element: <Grade10SelectionGuide /> },
          {
            path: '/student/my-pathway',
            element: <MyPathwayPage />,
          },
          {
            // Keep the retired activity URL working while the learner's
            // Study Hub now brings together review, timetable and resources.
            // redirect old bookmarks/links rather than break them.
            path: '/student/my-activities',
            element: <Navigate to="/student/resources" replace />,
          },
          {
            path: '/student/csl',
            element: <StudentCsl />,
          },
          {
            path: '/student/resources',
            element: <MyResourcesPage />,
          },
          { path: '/student/study-hub/library', element: <StudentLibrary /> },
          { path: '/student/study-hub/timetable', element: <WeeklyTimetable /> },
          { path: '/student/study-hub/timetable/:id/recall/:blockId', element: <TimetableRecall /> },
          { path: '/student/study-hub/previous-plans', element: <PreviousStudyPlans /> },
          {
            // Friendly route for new links while preserving existing library bookmarks.
            path: '/student/study-hub',
            element: <Navigate to="/student/resources" replace />,
          },
          {
            path: '/student/activate',
            element: <TrialActivationPage />,
          },
          {
            path: '/student/messages',
            element: <MessagesPage />,
          },
          {
            // Career Pathways is now a tab inside My Pathway rather than its
            // own page — redirect old bookmarks/links.
            path: '/student/pathways',
            element: <Navigate to="/student/my-pathway" replace />,
          },
          {
            path: '/student/support-needs',
            element: <SupportNeedsPage />,
          },
          {
            path: '/student/reports',
            element: <SchoolReportCards />,
          },
        ],
      },
    ],
  },


  {
    element: <ProtectedRoute allow={['TEACHER_TRAINEE']} />,
    children: [
      {
        element: <DashboardLayout nav={traineeNav} />,
        children: [
          { path: '/trainee', element: <TraineeHomePage /> },
          { path: '/trainee/topics/:id', element: <TopicPage /> },
          { path: '/trainee/tools/:tool', element: <ToolPage /> },
          { path: '/trainee/braille', element: <BrailleStudio /> },
          ...(['practice', 'studio', 'documents', 'resources', 'coach', 'career', 'details'] as const).map((page) => ({ path: `/trainee/${page}`, element: <TraineePage key={page} page={page} /> })),
          { path: '/trainee/exams', element: <Exams /> },
          { path: '/trainee/tactile', element: <TactileStudio /> },
          { path: '/trainee/curriculum', element: <CurriculumExplorer /> },
          { path: '/trainee/transition', element: <TraineeTransition /> },
        ],
      },
    ],
  },


  {
    element: <ProtectedRoute allow={['TEACHER']} />,
    children: [
      {
        element: <DashboardLayout nav={teacherNav} />,
        children: [
          {path:'/teacher/productivity',element:<TeacherProductivity/>},
          { path: '/teacher/documents', element: <PersonalDocumentsPage /> },
          { path: '/teacher/curriculum', element: <CurriculumExplorer /> },
          {path:'/teacher/subscribe',element:<TeacherSubscribe/>},
          {path:'/teacher/report-book',element:<ReportBook/>},
          {path:'/teacher/worksheets',element:<TeacherWorksheets/>},
          {path:'/teacher/music',element:<MusicAssessment/>},
          {path:'/teacher/language-lab',element:<TeacherLanguageLab/>},
          {
            path: '/teacher',
            element: <TeacherDashboard />,
          },
          {
            path: '/teacher/assignments/new',
            element: <CreateAssignmentRich />,
          },
          {
            path: '/teacher/assignments/:id/edit',
            element: <EditAssignmentRich />,
          },
          {
            path: '/teacher/assignments/new-rich',
            element: <Navigate to="/teacher/assignments/new" replace />,
          },
          {
            path: '/teacher/question-bank',
            element: <QuestionBankBrowser />,
          },
          {
            path: '/teacher/analytics',
            element: <AnalyticsDashboard />,
          },
          {
            // AI generation moved to Platform Admin (Question Bank) —
            // redirect old bookmarks/links rather than break them.
            path: '/teacher/assignments/generate',
            element: <Navigate to="/teacher/question-bank" replace />,
          },
          {
            path: '/teacher/sba',
            element: <TeacherSba />,
          },
          {
            path: '/teacher/marking',
            element: <Marking />,
          },
          {
            path: '/teacher/csl',
            element: <TeacherCsl />,
          },
          {
            path: '/teacher/csl-review',
            element: <CslReview />,
          },
          {
            path: '/teacher/pathways-stats',
            element: <PathwaysStats />,
          },
          {
            path: '/teacher/mentorship',
            element: <MentorshipInboxPage />,
          },
          {
            path: '/teacher/messages',
            element: <TeacherMessagesPage />,
          },
          {
            path: '/teacher/resources',
            element: <ResourceStudioPage />,
          },
          {
            path: '/teacher/academic-reports',
            element: <AcademicReports />,
          },
        ],
      },
    ],
  },


  {
    element: <ProtectedRoute allow={['SCHOOL_ADMIN']} />,
    children: [
      {
        element: <DashboardLayout nav={schoolAdminNav} />,
        children: [
          {
            path: '/school-admin',
            element: <SchoolAdminDashboard />,
          },
          {
            path: '/school-admin/sba',
            element: <SchoolSbaDashboard />,
          },
          { path: '/school-admin/mathematics', element: <MathematicsPage /> },
          {
            path: '/school-admin/teaching-assignments',
            element: <TeacherAssignments />,
          },
          { path: '/school-admin/calendar', element: <SchoolCalendar /> },
          {
            path: '/school-admin/branding',
            element: <BrandingSettings />,
          },
          {
            path: '/school-admin/subscription',
            element: <Navigate to="/school-admin/billing" replace />,
          },
          {
            path: '/school-admin/billing',
            element: <SchoolAdminBilling />,
          },
          {
            path: '/school-admin/report-book',
            element: <ReportBook />,
          },
          {
            path: '/school-admin/reports',
            element: <SchoolAdminReports />,
          },
          {
            path: '/school-admin/academic-results',
            element: <AcademicResults />,
          },
          {
            path: '/school-admin/ai-usage',
            element: <AiUsage />,
          },
          {
            path: '/school-admin/messages',
            element: <MessagesOversight />,
          },
        ],
      },
    ],
  },


  {
    element:
      <ProtectedRoute
        allow={['PLATFORM_ADMIN']}
        redirectTo="/platform-console"
      />,
    children: [
      {
        element: <DashboardLayout nav={platformAdminNav} />,
        children: [
          {
            path: '/platform',
            element: <PlatformOverview />,
          },
          { path: '/platform/accounts', element: <PlatformAccounts /> },
          { path: '/platform/create', element: <CreateContent /> },
          { path: '/platform/all-tools', element: <AllTools /> },
          { path: '/platform/academic', element: <AcademicStructure /> },
          { path: '/platform/ai-status', element: <AiStatus /> },
          { path: '/platform/account-security', element: <AccountSecurity /> },
          { path: '/platform/tools', element: <PlatformTools /> },
          { path: '/platform/cms', element: <CmsDashboard /> },
          { path: '/platform/cms/create', element: <CmsCreatePage /> },
          { path: '/platform/cms/review/:id', element: <CmsReviewPage /> },
          { path: '/admin/cms/*', element: <CmsLegacyRedirect /> },
          { path: '/platform/subject-combinations', element: <CombinationCatalog /> },
          { path: '/platform/analytics', element: <CmsAnalyticsPage /> },

          {
            path: '/platform/activity',
            element: <LiveActivity />,
          },
          {
            path: '/platform/schools',
            element: <PlatformAdminDashboard />,
          },
          {
            path: '/platform/independent-students',
            element: <IndependentStudentsPage />,
          },
          {
            path: '/platform/private-tutor',
            element: <PrivateTutorPage />,
          },
          {
            path: '/platform/messages',
            element: <TutorMessagesPage />,
          },
          {
            path: '/platform/independent-assignments',
            element: <IndependentAssignmentsPage />,
          },
          {
            path: '/platform/independent-assignments/new',
            element: (
              <CreateAssignmentRich
                target="independent"
                returnTo="/platform/independent-assignments"
              />
            ),
          },
          {
            path: '/platform/independent-assignments/:id/edit',
            element: (
              <EditAssignmentRich
                target="independent"
                returnTo="/platform/independent-assignments"
              />
            ),
          },
          {
            path: '/platform/stem-content',
            element: <StemContentStudio />,
          },
          {
            path: '/platform/skill-studio',
            element: <SkillStudio />,
          },
          {
            path: '/platform/resources',
            element: <ResourceMarketplaceAdminPage />,
          },
          {
            path: '/platform/billing',
            element: <PlatformBilling />,
          },
          { path: '/platform/curriculum-registry', element: <CurriculumRegistry /> },
          {
            path: '/platform/curriculum-library',
            element: <CurriculumLibrary />,
          },
          {
            path: '/platform/ai-management',
            element: <AiManagement />,
          },
          {
            path: '/platform/ai-analytics',
            element: <Navigate to="/platform/ai-management" replace />,
          },
          {
            path: '/platform/question-bank',
            element: <QuestionBankManagement />,
          },
          { path: '/platform/trainee-topics', element: <TraineeTopicBank /> },
          { path: '/platform/trainee-exams', element: <TraineeExamBank /> },
          { path: '/platform/language-lab', element: <LanguageLabStudio /> },
          {
            path: '/platform/early-years',
            element: <EarlyYearsStudio />,
          },
          {
            path: '/platform/question-bank/schools',
            element: <SchoolActivation />,
          },
        ],
      },
    ],
  },


  {
    path: '/unauthorized',
    element: <UnauthorizedPage />,
  },

  {
    path: '/',
    element: <Home />,
  },

  {
    path: '*',
    element: <NotFound />,
  },

]);


function UnauthorizedPage() {
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const requestedPath = (location.state as { from?: string } | null)?.from;
  const home = user ? dashboardPathForRole(user.role) : '/login';
  return (
    <div className="grid min-h-screen place-items-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-sm">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#607D00]">Assignments Hub</p>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[#101820]">This page belongs to another workspace.</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">{requestedPath ? `“${requestedPath}”` : 'The page'} is not available for your current account. Your account is still active.</p>
        <Link to={home} className="mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#B5E61D] px-4 text-sm font-bold text-[#101820]">Go to my workspace</Link>
        <Link to="/login" className="mt-3 inline-flex min-h-10 items-center justify-center text-sm font-semibold text-slate-600 hover:text-[#101820]">Use a different account</Link>
      </div>
    </div>
  );
}
