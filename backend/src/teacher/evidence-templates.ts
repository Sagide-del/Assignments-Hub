import { BadRequestException } from "@nestjs/common";
import { isoDate } from "./editable-validation";
export type EvidenceField = {
  key: string;
  label: string;
  type: "text" | "date" | "long";
  required: boolean;
};
export type EvidenceTemplate = {
  kind: string;
  title: string;
  purpose: string;
  fields: EvidenceField[];
  columns: string[];
};
const field = (
  key: string,
  label: string,
  type: EvidenceField["type"] = "text",
  required = true,
): EvidenceField => ({ key, label, type, required });
const subject = [field("subject", "Subject"), field("grade", "Grade / class")];
const dated = [field("date", "Record date", "date")];
const template = (
  kind: string,
  title: string,
  purpose: string,
  fields: EvidenceField[],
  columns: string[] = [],
): EvidenceTemplate => ({ kind, title, purpose, fields, columns });
export const EVIDENCE_TEMPLATES: EvidenceTemplate[] = [
  template(
    "TIMETABLE",
    "Personal timetable",
    "Record your planned weekly teaching periods. The timetable tab also provides an interactive editor.",
    [
      field("coverage", "Weeks covered"),
      field("arrangements", "Breaks, duties and planning time", "long"),
    ],
    ["Day", "Start–end time", "Subject / class", "Room / duty"],
  ),
  template(
    "CURRICULUM",
    "Curriculum design reference & alignment",
    "Reference the actual curriculum design. This record does not replace or reproduce an official KICD design.",
    [
      ...subject,
      field("design", "Official design title / version"),
      field("source", "Official source URL or publication reference"),
      field("alignment", "Strands, outcomes and planned alignment", "long"),
    ],
  ),
  template(
    "SCHEMES",
    "Scheme of work supporting record",
    "Use the schemes tab for a full 13-week scheme; record additional planning evidence here.",
    [
      ...subject,
      field("coverage", "Weeks and strands covered"),
      field("outcomes", "Learning outcomes", "long"),
    ],
    [
      "Week",
      "Strand / sub-strand",
      "Learning activities",
      "Resources / assessment",
    ],
  ),
  template(
    "LESSON_PLANS",
    "Lesson plan supporting record",
    "Use the lesson plans tab to generate a plan from your scheme, or record an actual plan here.",
    [
      ...subject,
      ...dated,
      field("topic", "Lesson topic"),
      field("outcomes", "Learning outcomes", "long"),
      field("activities", "Lesson sequence and timing", "long"),
      field("assessment", "Assessment and differentiation", "long"),
    ],
  ),
  template(
    "LESSON_NOTES",
    "Lesson notes supporting record",
    "Document teacher-prepared content. The lesson notes tab includes a rich-text editor.",
    [
      ...subject,
      field("topic", "Topic"),
      field("content", "Teaching notes and worked examples", "long"),
      field("references", "Sources and teaching resources", "long"),
    ],
  ),
  template(
    "WORK_RECORDS",
    "Records of work supporting record",
    "Record work actually covered; distinguish it from planned work.",
    [
      ...subject,
      field("week", "Week / dates"),
      field("reflection", "Coverage, gaps and next steps", "long"),
    ],
    ["Date", "Topic covered", "Learner activity", "Assessment / next step"],
  ),
  template(
    "ASSESSMENTS",
    "Assessment record",
    "Enter real assessment results. Use anonymised learner codes when preparing personal evidence.",
    [
      ...subject,
      ...dated,
      field("assessment", "Assessment title / type"),
      field("maximum", "Maximum possible mark"),
      field("analysis", "Performance analysis and interventions", "long"),
    ],
    ["Learner code", "Mark achieved", "Feedback / next step"],
  ),
  template(
    "MARKED_WORK",
    "Marked learner work review",
    "Attach a secure evidence reference if needed. A review is not a substitute for the original marked work.",
    [
      ...subject,
      ...dated,
      field("task", "Task / sample description"),
      field("feedback", "Actual feedback and marking criteria", "long"),
      field("follow_up", "Learner response and follow-up", "long"),
    ],
    [
      "Anonymised sample code",
      "Learning outcome",
      "Feedback given",
      "Improvement observed",
    ],
  ),
  template(
    "CO_CURRICULAR",
    "Co-curricular activity record",
    "Document an activity that actually took place.",
    [
      ...dated,
      field("activity", "Activity / club"),
      field("role", "Your role"),
      field("participation", "Participation and supervision", "long"),
      field("outcome", "Outcomes and follow-up", "long"),
    ],
  ),
  template(
    "CONDUCT",
    "Anonymised learner conduct reflection",
    "Personal supporting record only. Live school conduct records remain restricted to assigned learners.",
    [
      ...dated,
      field("learner_code", "Anonymised learner code"),
      field("incident", "Factual observation", "long"),
      field("action", "Action and safeguarding follow-up", "long"),
      field("review", "Review / outcome", "long"),
    ],
  ),
  template(
    "MEETINGS",
    "Meeting minutes",
    "Record actual proceedings. Leave signature spaces for the people who attended.",
    [
      ...dated,
      field("meeting", "Meeting title / venue"),
      field("chair", "Chair / facilitator"),
      field("attendees", "Attendees / apologies", "long"),
      field("agenda", "Agenda and discussion", "long"),
    ],
    ["Decision / action", "Responsible person", "Due date", "Progress"],
  ),
  template(
    "APPRAISAL",
    "Appraisal preparation & reflection",
    "A preparation record, not an official appraisal rating or signed TSC assessment.",
    [
      ...dated,
      field("objectives", "Agreed objectives / standards", "long"),
      field("evidence", "Actual achievements and evidence", "long"),
      field("gaps", "Development needs", "long"),
      field("next_steps", "Actions and review arrangements", "long"),
    ],
  ),
  template(
    "IEP",
    "Individual education support plan",
    "Use only where applicable, based on observed needs and authorised support. Do not invent diagnoses.",
    [
      ...subject,
      ...dated,
      field("learner_code", "Anonymised learner code"),
      field("needs", "Observed strengths and support needs", "long"),
      field("goals", "Measurable learning goals", "long"),
      field("support", "Adaptations and agreed support", "long"),
      field("review", "Review date and progress measures", "long"),
    ],
  ),
  template(
    "PROFESSIONAL_DEVELOPMENT",
    "Professional development record",
    "Record learning actually completed. Reference the original attendance or completion evidence.",
    [
      ...dated,
      field("activity", "Course / workshop / professional learning"),
      field("provider", "Provider / facilitator"),
      field("learning", "Learning gained", "long"),
      field("application", "Application in teaching and impact", "long"),
    ],
  ),
  template(
    "OBSERVATION",
    "Lesson observation record",
    "Record a real observation and the observer’s actual feedback. This is not an authenticated observer signature.",
    [
      ...subject,
      ...dated,
      field("observer", "Observer name / role"),
      field("focus", "Observation focus"),
      field("observations", "Observed practice and evidence", "long"),
      field("feedback", "Feedback and agreed improvement", "long"),
      field("review", "Review arrangements", "long"),
    ],
  ),
  template(
    "COMMUNITY",
    "Community involvement record",
    "Record actual participation, partnerships and outcomes.",
    [
      ...dated,
      field("initiative", "Initiative / location"),
      field("partners", "Partners and your role"),
      field("activities", "Activities completed", "long"),
      field("outcomes", "Outcomes and reflection", "long"),
    ],
  ),
  template(
    "ICT",
    "ICT integration record",
    "Show how technology supported a specific lesson and how its impact was checked.",
    [
      ...subject,
      ...dated,
      field("tools", "Tools / digital resources used"),
      field("activity", "Learning activity and accessibility", "long"),
      field("safety", "Privacy, safety and offline alternatives", "long"),
      field("impact", "Evidence of learning / reflection", "long"),
    ],
  ),
  template(
    "TEACHING_AIDS",
    "Teaching aid design & use record",
    "Design a practical resource and record its use. The record does not prove classroom use until you supply actual evidence.",
    [
      ...subject,
      field("aid", "Teaching aid title / type"),
      field("outcome", "Learning outcome"),
      field("materials", "Materials, cost and preparation", "long"),
      field("instructions", "Build / use instructions", "long"),
      field("evaluation", "Use, accessibility, safety and evaluation", "long"),
    ],
  ),
];
export function validateEvidenceDocument(kind: string, input: any) {
  const t = EVIDENCE_TEMPLATES.find((x) => x.kind === kind);
  if (
    !t ||
    !input ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    !["DRAFT", "PREPARED"].includes(input.status)
  )
    throw new BadRequestException("Invalid evidence document.");
  const values: Record<string, string> = {};
  for (const f of t.fields) {
    const raw = input.values?.[f.key];
    if (raw != null && typeof raw !== "string")
      throw new BadRequestException(`Invalid ${f.label}.`);
    const v = (raw || "").trim();
    if (v.length > 3000)
      throw new BadRequestException(`${f.label} is too long.`);
    if (input.status === "PREPARED" && f.required && !v)
      throw new BadRequestException(`Complete ${f.label}.`);
    if (v && f.type === "date") isoDate(v);
    values[f.key] = v;
  }
  if (!Array.isArray(input.rows) || input.rows.length > 60)
    throw new BadRequestException("Use at most 60 evidence rows.");
  const rows = input.rows.map((row: any) => {
    if (!Array.isArray(row) || row.length !== t.columns.length)
      throw new BadRequestException("Invalid evidence table.");
    return row.map((v: any) =>
      typeof v === "string" && v.length <= 1000
        ? v.trim()
        : (() => {
            throw new BadRequestException("Invalid table cell.");
          })(),
    );
  });
  if (
    input.status === "PREPARED" &&
    t.columns.length &&
    (!rows.length || rows.some((r: string[]) => r.some((v) => !v)))
  )
    throw new BadRequestException(
      "Complete every table cell before marking the record prepared.",
    );
  if (kind === "ASSESSMENTS" && values.maximum) {
    const max = Number(values.maximum);
    if (!Number.isFinite(max) || max <= 0 || max > 10000)
      throw new BadRequestException("Enter a valid maximum mark.");
    for (const row of rows) {
      if (
        row[1] !== "" &&
        (!Number.isFinite(Number(row[1])) ||
          Number(row[1]) < 0 ||
          Number(row[1]) > max)
      )
        throw new BadRequestException(
          "Assessment marks must be between zero and the maximum.",
        );
    }
  }
  if (input.status === "PREPARED" && input.confirmed !== true)
    throw new BadRequestException(
      "Confirm you have checked the record against actual evidence.",
    );
  return {
    version: 1,
    status: input.status,
    values,
    rows,
    confirmed: input.status === "PREPARED",
  };
}
export function evidenceLines(row: any) {
  const t = EVIDENCE_TEMPLATES.find((x) => x.kind === row.kind),
    d = row.document_json;
  if (!t || !d) return [row.notes, row.url || "No external reference"];
  return [
    t.purpose,
    ...t.fields.map(
      (f) => `${f.label}: ${d.values?.[f.key] || "Not completed"}`,
    ),
    ...(d.rows?.length
      ? [t.columns.join(" | "), ...d.rows.map((r: string[]) => r.join(" | "))]
      : []),
    `Record state: ${d.status}. Teacher-prepared; not independently verified.`,
    ...(row.url ? [`Evidence reference: ${row.url}`] : []),
  ];
}
