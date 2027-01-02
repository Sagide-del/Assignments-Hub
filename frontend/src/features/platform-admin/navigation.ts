/** The platform administrator's menu and tools. Every entry opens a working screen. */
export interface NavLinkItem { to: string; label: string; group?: string }
const registry = (tab: string, extra = "") => `/platform/curriculum-registry?tab=${tab}${extra}`;
const groups: [string, [string, string][]][] = [
  ["Customers", [
    ["Schools", "/platform/schools"], ["School administrators", "/platform/accounts?type=school-admins"], ["School learners", "/platform/accounts?type=school-learners"],
    ["Independent learners", "/platform/independent-students"], ["School teachers", "/platform/accounts?type=school-teachers"], ["Independent teachers", "/platform/accounts?type=independent-teachers"],
    ["Teacher trainees", "/platform/accounts?type=trainees"], ["Users & access", "/platform/accounts"], ["Messages", "/platform/messages"], ["Live activity", "/platform/activity"],
  ]],
  ["Academic", [
    ["Levels, pathways & tracks", "/platform/academic"], ["Subject combinations", "/platform/subject-combinations"], ["Subject tracks", registry("placements")], ["Academic calendar", registry("calendar")],
    ["Mathematics choices", registry("mathematics")], ["Curriculum registry", registry("coverage")], ["Curriculum review", registry("together")], ["Curriculum status", registry("status")], ["Curriculum exceptions", registry("gaps")],
  ]],
  ["AI content", [
    ["AI Content Generator", registry("generate")], ["AI provider status", "/platform/ai-status"], ["AI spending", registry("spending")], ["Quality review", registry("documents", "&stage=AWAITING_REVIEW")], ["School AI controls", "/platform/ai-management"],
  ]],
  ["Content repository", [
    ["Question bank", "/platform/question-bank"], ["All documents", registry("documents", "&stage=")],
    ["Study notes", registry("documents", "&stage=&type=LEARNER_NOTES")], ["Revision exercises", registry("documents", "&stage=&type=REVISION_LOOPS")], ["Examinations", registry("documents", "&stage=&type=EXAMINATIONS")],
    ["Marking schemes", registry("documents", "&stage=&type=MARKING_GUIDES")], ["Lesson plans", registry("documents", "&stage=&type=LESSON_PLANS")], ["Schemes of work", registry("documents", "&stage=&type=SCHEMES_OF_WORK")],
    ["Assignments", "/platform/independent-assignments"], ["Laboratory activities", "/platform/stem-content"], ["Skills activities", "/platform/skill-studio"], ["Language Lab", "/platform/language-lab"], ["Early years", "/platform/early-years"],
    ["Trainee topics", "/platform/trainee-topics"], ["Trainee exams", "/platform/trainee-exams"], ["Teacher education", registry("documents", "&stage=&level=DTE")], ["Articles & lessons", "/platform/cms"], ["Resource marketplace", "/platform/resources"],
  ]],
  ["Publishing", [
    ["Publishing schedule", registry("schedule")], ["Ready to publish", registry("documents", "&stage=APPROVED")], ["Scheduled", registry("documents", "&stage=SCHEDULED")], ["Published", registry("documents", "&stage=PUBLISHED")], ["Withdrawn", registry("documents", "&stage=WITHDRAWN")],
  ]],
  ["Business", [["Payments & subscriptions", "/platform/billing"], ["Content analytics", "/platform/analytics"], ["Workspace tools", "/platform/tools"]]],
];
/** Every tool, grouped. The page "All tools" lists them, so the menu itself can stay short. */
export const allTools = groups;
export const platformAdminNav: NavLinkItem[] = ([
  ["Overview", "/platform"], ["Create & publish", "/platform/create"], ["Content library", registry("documents", "&stage=")], ["Question bank", "/platform/question-bank"], ["Curriculum", "/platform/curriculum-registry"],
  ["Schools", "/platform/schools"], ["Users", "/platform/accounts"], ["Payments", "/platform/billing"], ["Messages", "/platform/messages"], ["All tools", "/platform/all-tools"], ["Account & Security", "/platform/account-security"],
] as const).map(([label, to]) => ({ to, label, ...(to === "/platform" ? {} : { group: "" }) }));
/** The entry for the page being shown: the most specific one whose address and choices all match. */
export function activeEntry(nav: NavLinkItem[], pathname: string, search: string) {
  const now = new URLSearchParams(search);
  return nav.map((item) => {
    const [path, query = ""] = item.to.split("?"), wanted = [...new URLSearchParams(query)].filter(([, v]) => v);
    const here = path === pathname || (path !== "/platform" && pathname.startsWith(path + "/"));
    return { item, score: here && wanted.every(([k, v]) => (now.get(k) ?? "") === v) ? path.length * 10 + wanted.length : -1 };
  }).reduce((a, b) => (b.score > a.score ? b : a), { item: undefined as NavLinkItem | undefined, score: -1 }).item;
}
