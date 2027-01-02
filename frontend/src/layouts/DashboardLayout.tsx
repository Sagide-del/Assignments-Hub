import { teacherApi } from "../api/teacher.api";
import { useLabConfig } from "../hooks/useLabConfig";
import { useStudentContentScope, studentToolAvailable } from '../hooks/useStudentContentScope';
import { activeEntry } from "../features/platform-admin/navigation";
import "../workspace.css";
import { useEffect, useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ClipboardCheck,
  HeartHandshake,
  BarChart3,
  Activity,
  BookMarked,
  BookOpenCheck,
  Bot,
  BrainCircuit,
  BriefcaseBusiness,
  Building2,
  Compass,
  CreditCard,
  FileChartColumn,
  FileText,
  Languages,
  FlaskConical,
  Music2,
  Dumbbell,
  GraduationCap,
  LayoutDashboard,
  LibraryBig,
  LogOut,
  ChevronRight,
  MessageCircle,
  Palette,
  PenSquare,
  School,
  ShieldCheck,
  UserRoundSearch,
  Users,
  Hand,
  Grip,
  Presentation,
  Timer,
  type LucideIcon,
} from "lucide-react";

import { useAuthStore } from "../store/auth.store";
import { schoolsApi } from "../api/schools.api";
import { authApi } from "../api/auth.api";
import { applySchoolTheme } from "../themes/schoolTheme";
import { Logo } from "../components/ui/Logo";
import { Footer } from "../components/ui/Footer";
import { TermsPrompt } from "../components/ui/TermsPrompt";
import {
  endCurrentPresenceSession,
  usePresenceHeartbeat,
} from "../hooks/usePresenceHeartbeat";
import { gradeTier, isEarlyYearsGrade, isKjseaGrade, isPathwayGuidanceGrade } from "../utils/gradeTier";

interface NavItem {
  to: string;
  label: string;
  group?: string;
}

function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        d="M4 7h16M4 12h16M4 17h16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        d="M6 6l12 12M18 6L6 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SidebarSectionLabel({ children }: { children: ReactNode }) {
  return (
    <p className="px-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/45">
      {children}
    </p>
  );
}

function iconForNavigation(path: string): LucideIcon {
  if (path.endsWith("/tactile")) return Hand;
  if (path === "/trainee/braille") return Grip;
  if (path === "/trainee/curriculum") return BookMarked;
  if (path === "/trainee/practice") return Presentation;
  if (path === "/trainee/studio") return Timer;
  if (path === "/trainee/documents") return FileText;
  if (path === "/trainee/coach") return BrainCircuit;
  if (path === "/trainee/career") return BriefcaseBusiness;
  if (path === "/trainee/details") return UserRoundSearch;
  if (path === "/trainee/transition") return GraduationCap;
  if (path.endsWith("/trainee/exams")) return ClipboardCheck;
  if (path.endsWith("/sba")) return ClipboardCheck;
  if (path.endsWith("/csl")) return HeartHandshake;
  if (path.includes("/activity")) return Activity;
  if (path.includes("/platform/cms")) return LibraryBig;
  if (
    path.includes("my-assignments") ||
    path.includes("independent-assignments")
  )
    return PenSquare;
  if (path.includes("kcse-papers") || path.includes("kjsea-mock-test"))
    return FileText;
  if (path.includes("learning-coach")) return BrainCircuit;
  if (path === "/teacher/worksheets") return Palette;
  if (path === "/teacher/music") return Music2;
  if (path.includes("/labs/languages") || path.endsWith("/language-lab")) return Languages;
  if (path.startsWith("/student/labs/music")) return Music2;
  if (path.startsWith("/student/labs/sports")) return Dumbbell;
  if (path.includes("stem") || path.startsWith("/student/labs")) return FlaskConical;
  if (path.includes("learn-skills") || path.includes("skill-studio"))
    return GraduationCap;
  if (path.includes("my-pathway") || path.includes("pathways")) return Compass;
  if (path.includes("messages")) return MessageCircle;
  if (path.includes("question-bank") || path.includes("curriculum-library"))
    return BookMarked;
  if (path.includes("marking") || path.includes("csl-review"))
    return BookOpenCheck;
  if (path.includes("analytics") || path.includes("reports")) return BarChart3;
  if (path.includes("mentorship") || path.includes("private-tutor"))
    return UserRoundSearch;
  if (path.includes("branding")) return Palette;
  if (path.includes("billing") || path.includes("subscription"))
    return CreditCard;
  if (path.includes("activate")) return CreditCard;
  if (path.includes("ai-management") || path.includes("ai-usage")) return Bot;
  if (path.includes("independent-students")) return Users;
  if (path.includes("schools")) return School;
  if (path.includes("resources")) return LibraryBig;
  if (path.includes("users")) return Users;
  if (path.includes("audit") || path.endsWith("/account-security")) return ShieldCheck;
  if (path.includes("financial")) return BriefcaseBusiness;
  if (path.includes("platform")) return Building2;
  if (path.includes("teacher")) return FileChartColumn;
  return LayoutDashboard;
}

export function DashboardLayout({ nav }: { nav: NavItem[] }) {
  const user = useAuthStore((s) => s.user);
  const contentScope = useStudentContentScope();
  const { labConfig } = useLabConfig();
  const musicClasses = useQuery({queryKey:["teaching-classes",user?.id,user?.schoolId],queryFn:teacherApi.classes,enabled:user?.role==="TEACHER"&&!user?.isIndependentTeacher,staleTime:30000});
  const teachesMusic = musicClasses.data?.some(c=>["music","musicanddance"].includes(c.subject.toLowerCase().replace(/&/g,"and").replace(/[^a-z]/g,"")))??false;
  const LANGUAGE_CLASSES=["english","kiswahili","literatureinenglish","fasihiyakiswahili","french","german","arabic","mandarin","mandarinchinese","mandarinechinese","indigenouslanguage","indigenouslanguages","kenyansignlanguage"];
  const teachesLanguages = musicClasses.data?.some(c=>LANGUAGE_CLASSES.includes(c.subject.toLowerCase().replace(/[^a-z]/g,"")))??false;
  const queryCache=useQueryClient();
  const scopeIdentity=contentScope.data ? JSON.stringify([contentScope.data.grade,contentScope.data.pathway,contentScope.data.track]) : '';
  useEffect(()=>{
    if(user?.role==='STUDENT'&&scopeIdentity) void queryCache.resetQueries({predicate:q=>!['student-content-scope','school'].includes(String(q.queryKey[0]))});
  },[scopeIdentity,user?.role,queryCache]);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const clearSession = useAuthStore((s) => s.clearSession);

  const navigate = useNavigate();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  usePresenceHeartbeat(location.pathname);

  const isPlatformAdmin = user?.role === "PLATFORM_ADMIN";
  const isStudent = user?.role === "STUDENT";

  const { data: school } = useQuery({
    queryKey: ["school", user?.schoolId],
    queryFn: () => schoolsApi.findOne(user!.schoolId),
    enabled: !!user && !isPlatformAdmin && !user.isIndependentTeacher && user.role !== "TEACHER_TRAINEE" && !!user.schoolId,
  });

  useEffect(() => {
    applySchoolTheme(school ?? null);
    return () => {
      applySchoolTheme(null);
    };
  }, [school]);

  // Lock body scroll while the mobile nav drawer is open so the page behind
  // it doesn't scroll along with it (390px-wide phones especially).
  useEffect(() => {
    if (!mobileNavOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileNavOpen]);

  async function handleLogout() {
    await endCurrentPresenceSession();
    if (refreshToken) {
      try {
        await authApi.logout(refreshToken);
      } catch {}
    }

    if (user?.role === "STUDENT") queryCache.clear();
    clearSession();
    navigate("/login", { replace: true });
  }

  const studentGrade=contentScope.data?.grade ? `Grade ${contentScope.data.grade}` : user?.grade;
  const independent = school?.name === "Independent Students";
  const brandTitle =
    isPlatformAdmin || independent
      ? "Assignment Hub"
      : (school?.name ?? "Assignment Hub");
  const subtitle = isPlatformAdmin
    ? "Super Admin console"
    : isStudent
      ? "Student workspace"
      : (user?.role === "TEACHER_TRAINEE" ? "Trainee workspace" : user?.isIndependentTeacher ? "Personal teaching workspace" : school?.code ?? "School workspace");
  const logoSrc = isPlatformAdmin || independent ? null : school?.logoUrl;
  const footerMeta = isStudent
    ? (studentGrade ?? "Grade not set")
    : user?.role.replace("_", " ");
  const isStudentPortal = nav.some((item) => item.to.startsWith("/student"));
  const moreLabs: NavItem[] = (labConfig?.more ?? []).map(({ route, label }) => ({ to: route, label }));
  const gradeScopedNav = isStudent
    ? nav.filter((item) => {
        if (item.to === "/student/stem-labs") return !!labConfig;
        if (!studentToolAvailable(item.to, contentScope.data)) return false;
        if (item.to === "/student/reports" && independent) return false;
        if (isEarlyYearsGrade(studentGrade)) return item.to === '/student' || item.to === '/student/reports';
        if (item.to === '/student/csl') return gradeTier(studentGrade) === 'senior';
        if (item.to === '/student/kjsea-mock-test') return isKjseaGrade(studentGrade);
        if (item.to === '/student/my-pathway') return isPathwayGuidanceGrade(studentGrade) || gradeTier(studentGrade) === 'senior';
        return true;
      }).flatMap(item => item.to === "/student/stem-labs" && labConfig ? [{...item, to: labConfig.route, label: labConfig.label}, ...moreLabs] : [item])
      .concat(isEarlyYearsGrade(studentGrade) ? moreLabs : [])
    : nav.filter(item=>user?.isIndependentTeacher ? ["/teacher/productivity","/teacher/curriculum","/teacher/subscribe","/teacher/documents","/teacher/worksheets"].includes(item.to) : item.to!=="/teacher/documents" && (item.to!=="/teacher/music" || teachesMusic) && (item.to!=="/teacher/language-lab" || teachesLanguages));
  const visibleNav =
    isStudent && user?.isIndependentTrial
      ? [
          ...gradeScopedNav.filter((item) => item.to === "/student/my-assignments"),
          { to: "/student/activate", label: "Activate full access" },
        ]
      : gradeScopedNav;

  const current = activeEntry(visibleNav, location.pathname, location.search);
  const navEntry = (item: NavItem) => {
              const Icon = iconForNavigation(item.to);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={
                    ["/student", "/student/dashboard", "/platform", "/teacher", "/school-admin", "/trainee"].includes(item.to)
                  }
                  aria-current={item.group !== undefined && item !== current ? false : "page"}
                  onClick={() => setMobileNavOpen(false)}
                  className={({ isActive: here }) =>
                    [
                      "group flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors duration-150",
                      (item.group !== undefined ? item === current : here)
                        ? "text-white"
                        : "text-white/72 hover:bg-white/7 hover:text-white",
                    ].join(" ")
                  }
                  style={({ isActive: here }) =>
                    (item.group !== undefined ? item === current : here)
                      ? {
                          backgroundColor: "rgba(255,255,255,0.12)",
                        }
                      : undefined
                  }
                >
                  <Icon
                    className="h-[18px] w-[18px] shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.to === '/student/my-pathway' ? (Number(studentGrade?.match(/\d+/)?.[0]) === 9 ? 'Grade 10 Selection Guide' : gradeTier(studentGrade) === 'senior' ? 'Career Compass' : item.label) : item.label}</span>
                </NavLink>
              );
  };

  return (
    <div
      className="platform-workspace min-h-screen md:flex"
      style={{ backgroundColor: "var(--school-background, #F8FAFC)" }}
    >
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-2 backdrop-blur md:hidden">
        <div
          className="flex min-w-0 items-center gap-3"
          title={brandTitle}
          aria-label={brandTitle}
        >
          <Logo
            src={logoSrc}
            name={brandTitle}
            size="sm"
            className="h-9 w-9 shrink-0 rounded-lg shadow-none"
          />
          <span aria-hidden="true" className="truncate text-sm font-semibold text-[#101820]">{brandTitle}</span>
        </div>

        <button
          type="button"
          onClick={() => setMobileNavOpen((open) => !open)}
          className="ml-3 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#101820] transition hover:text-[#101820]"
          style={{
            borderColor: mobileNavOpen
              ? "#64748b"
              : "#e2e8f0",
          }}
          aria-label={mobileNavOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={mobileNavOpen}
        >
          {mobileNavOpen ? <CloseIcon /> : <MenuIcon />}
        </button>
      </div>

      {/* Backdrop behind the mobile drawer — tapping it closes the nav,
          same as tapping a link or the close button. Desktop never renders
          it (md:hidden) since the sidebar there is static, not an overlay. */}
      {mobileNavOpen ? (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      <aside
        className={`workspace-sidebar fixed inset-y-0 left-0 z-40 flex w-80 max-w-[85vw] flex-col text-white transition-transform duration-300 ease-in-out md:sticky md:top-0 md:z-auto md:h-screen md:w-60 md:shrink-0 md:max-w-none md:translate-x-0 md:border-r md:border-white/10 ${
          mobileNavOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        }`}
        style={{ backgroundColor: "var(--school-primary, #101820)" }}
      >
        <div className="border-b border-white/10 px-4 py-4">
          <div className="flex items-center gap-3">
            <Logo
              src={logoSrc}
              name={brandTitle}
              size="sm"
              className="h-9 w-9 rounded-lg shadow-none"
            />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold tracking-tight">
                {brandTitle}
              </h2>
              <p className="mt-1 text-[11px] font-normal text-white/50">
                {subtitle}
              </p>
            </div>
          </div>

          {isStudentPortal ? (
            <div className="mt-3 border-t border-white/10 pt-3">
              <p className="sr-only">Student profile</p>
              <p className="truncate text-sm font-medium">{user?.name}</p>
              <p className="mt-1 text-xs text-white/50">
                {user?.grade ?? "Grade not set"}
              </p>
            </div>
          ) : null}
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-3">
          {!isStudentPortal && (
            <SidebarSectionLabel>Navigation</SidebarSectionLabel>
          )}
          <nav aria-label="Workspace navigation" className="mt-3 space-y-1">
            {visibleNav.filter((item) => !item.group).map(navEntry)}
            {[...new Set(visibleNav.flatMap((item) => item.group || []))].map((group) => (
              <details className="group/nav" key={`${group}:${current?.group === group}`} open={current?.group === group}>
                <summary className="flex min-h-11 cursor-pointer items-center rounded-xl px-3 text-[13px] font-semibold text-white/80 hover:bg-white/7">{group}<ChevronRight className="ml-auto h-4 w-4 transition-transform group-open/nav:rotate-90" aria-hidden="true" /></summary>
                <div className="ml-2 space-y-1 border-l border-white/10 pl-1">{visibleNav.filter((item) => item.group === group).map(navEntry)}</div>
              </details>
            ))}
          </nav>
        </div>

        <div className="border-t border-white/10 p-4">
          {!isStudentPortal ? (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="truncate text-sm font-semibold">{user?.name}</p>
              <p className="mt-1 text-sm text-white/60">{footerMeta}</p>
            </div>
          ) : null}

          <button
            type="button"
            onClick={handleLogout}
            className={`${isStudentPortal ? "" : "mt-4 "}inline-flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-white/70 transition hover:bg-white/10 hover:text-white`}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Log out
          </button>
        </div>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <div className="workspace-topbar hidden min-h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-8 md:flex">
          <div className="flex min-w-0 items-center gap-3 text-xs text-slate-500">
            <span>Workspace</span>
            {location.pathname !== "/student" && location.pathname !== "/student/" && (
              <>
                <ChevronRight className="h-3 w-3" />
                <span className="truncate font-medium text-slate-800">
                  {[...visibleNav]
                    .sort((a, b) => b.to.length - a.to.length)
                    .find(
                      (item) =>
                        location.pathname === item.to ||
                        (item.to !== "/student" &&
                          location.pathname.startsWith(item.to + "/")),
                    )?.label ??
                    (location.pathname.startsWith("/student/study-hub/library")
                      ? "Learning library"
                      : location.pathname.startsWith("/student/study-hub/timetable")
                      ? "Timetable"
                      : location.pathname.startsWith("/student/study-hub/previous-plans")
                        ? "Saved study plans"
                        : location.pathname.startsWith("/student/assignments/")
                      ? "My Assignments"
                      : "Overview")}
                </span>
              </>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="text-xs text-slate-500">
              {user?.grade ?? "Account"}
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700"
              title={user?.name}
            >
              {user?.name
                ?.trim()
                .split(/\s+/)
                .map((n) => n[0])
                .slice(0, 2)
                .join("")}
            </span>
          </div>
        </div>
        <main className="workspace-content min-w-0 flex-1 p-4 md:p-6 lg:px-8">
          <Outlet />
        </main>
        <Footer />
        <TermsPrompt onLogout={() => void handleLogout()} />
      </div>
    </div>
  );
}
