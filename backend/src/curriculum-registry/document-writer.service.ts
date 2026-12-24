import { BadRequestException, Injectable, UnprocessableEntityException } from "@nestjs/common";
import { createHash } from "crypto";
import { AiProviderRouterService, GenerateAssignmentContext } from "../ai/ai-provider-router.service";
import { AiGenerationResult } from "../ai/interfaces/ai-provider.interface";
import { Grounding } from "./grounding.service";

/** What each written document must contain. Its headings are checked before anything is saved. */
export const MAX_OUTPUT_TOKENS = 8000;
export const DOCUMENTS: Record<string, { purpose: string; headings: string[] }> = {
  LEARNER_NOTES: { purpose: "study notes a learner can read alone", headings: ["What you will learn", "Notes", "Worked examples", "Check yourself"] },
  REVISION_LOOPS: { purpose: "a revision exercise with answers and explanations", headings: ["Recall", "Practise", "Answers and explanations"] },
  PRACTICAL_ACTIVITY: { purpose: "a safe practical activity using low-cost local materials", headings: ["Aim", "Materials", "Safety", "Steps", "What to record", "Questions"] },
  LABORATORY_ACTIVITY: { purpose: "a laboratory exercise for the school or the platform's virtual lab", headings: ["Aim", "Apparatus and materials", "Safety", "Procedure", "Observations", "Analysis questions"] },
  WORKSHEETS: { purpose: "a printable worksheet with a separate answer key", headings: ["Instructions", "Tasks", "Answer key"] },
  TEACHING_NOTES: { purpose: "teaching notes for the teacher", headings: ["Outcomes", "Key content", "Teaching sequence", "Likely misconceptions", "Differentiation"] },
  LESSON_PLANS: { purpose: "a 40-minute lesson plan", headings: ["Outcomes", "Key inquiry question", "Resources", "Introduction", "Lesson development", "Conclusion", "Assessment", "Reflection"] },
  SAMPLE_LESSON_PLANS: { purpose: "a sample lesson plan for a teacher trainee, with short notes on why each step is there", headings: ["Outcomes", "Key inquiry question", "Resources", "Lesson development", "Assessment", "Notes for the trainee"] },
  SCHEMES_OF_WORK: { purpose: "a scheme of work covering the given sub-strands in order", headings: ["Overview", "Weekly plan", "Assessment"] },
  EXAMINATIONS: { purpose: "an assessment paper with marks for each question", headings: ["Instructions", "Questions", "Marking scheme"] },
  MARKING_GUIDES: { purpose: "a marking scheme with acceptable answers and mark allocation", headings: ["How to use this guide", "Marking scheme", "Common errors"] },
  ASSESSMENT_RUBRICS: { purpose: "an assessment rubric with four performance levels", headings: ["What is assessed", "Rubric", "How to use it"] },
  TEACHING_AIDS: { purpose: "instructions for a low-cost teaching aid", headings: ["Purpose", "Materials", "How to make it", "How to use it"] },
  STUDY_GUIDES: { purpose: "a study guide for a teacher trainee", headings: ["Outcomes", "Key ideas", "Applying it in class", "Check yourself"] },
  SELF_ASSESSMENTS: { purpose: "a self-assessment for a teacher trainee with answers", headings: ["Instructions", "Questions", "Answers and explanations"] },
  MOCK_EXAMINATIONS: { purpose: "a practice examination for a teacher trainee, clearly labelled as practice", headings: ["Instructions", "Questions", "Marking scheme"] },
  MICROTEACHING: { purpose: "a microteaching task for a teacher trainee", headings: ["Skill practised", "Preparation", "Teaching task", "Feedback guide"] },
  PEDAGOGY_CASE_STUDIES: { purpose: "a fictional classroom case study for a teacher trainee", headings: ["Situation", "Questions", "Points to consider"] },
  OBSERVATION_TEMPLATES: { purpose: "a lesson observation template for teaching practice", headings: ["Lesson details", "What to observe", "Feedback"] },
  PORTFOLIO_TEMPLATES: { purpose: "a teaching-practice portfolio template", headings: ["Contents", "Evidence", "Reflection"] },
};
export const DIFFICULTIES = ["EASY", "MEDIUM", "HARD", "MIXED"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
const AUDIENCE = { LS: "a learner in school", LI: "an independent learner", TS: "a school teacher", TI: "an independent teacher", DT: "a teacher trainee" } as const;

export interface WrittenDocument { title: string; body: string; hash: string; result: AiGenerationResult }
export const documentHash = (body: string) => createHash("sha256").update(body.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()).digest("hex");

export interface DocumentSpec { purpose: string; headings: string[]; extra?: string }
export function checkDocument(value: unknown, type: string, spec: DocumentSpec = DOCUMENTS[type]): { title: string; body: string } {
  const v = value as { title?: unknown; body?: unknown } | null;
  const title = typeof v?.title === "string" ? v.title.trim() : "", body = typeof v?.body === "string" ? v.body.trim() : "";
  const fail = (why: string) => { throw new UnprocessableEntityException(`The generated document was not usable: ${why}. Nothing was saved.`); };
  if (title.length < 3 || title.length > 200) fail("its title is missing or too long");
  if (body.length < 200 || body.length > 50_000) fail("its text is too short or too long");
  const missing = spec.headings.filter((h) => !new RegExp(`^#{1,4}\\s*${h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "im").test(body));
  if (missing.length) fail(`it lacks ${missing.join(", ")}`);
  if (/<\s*(script|iframe|object|embed)\b|javascript:/i.test(body)) fail("it contains code");
  if (/\b(?:approved|endorsed|certified) by (?:the )?(?:KICD|KNEC)\b/i.test(`${title} ${body}`)) fail("it claims official approval");
  return { title, body };
}

@Injectable()
export class DocumentWriterService {
  constructor(private readonly ai: AiProviderRouterService) {}

  async write(type: string, grounding: Grounding, options: { profile: keyof typeof AUDIENCE; difficulty: Difficulty; variant?: number; feedback?: string }, context: GenerateAssignmentContext, onResult?: (r: AiGenerationResult) => Promise<void>, own?: DocumentSpec): Promise<WrittenDocument> {
    const spec: DocumentSpec | undefined = own ?? DOCUMENTS[type];
    if (!spec) throw new BadRequestException("This content type is not written as a document.");
    const { level, subject } = grounding.provenance;
    const result = await this.ai.generateAssignment(
      `Write ${spec.purpose} for Kenyan ${level} ${subject}. Audience: ${AUDIENCE[options.profile]}. Difficulty: ${options.difficulty}.${options.variant && options.variant > 1 ? ` This is version ${options.variant}: use different examples and tasks from earlier versions.` : ""}${options.feedback ? ` A reviewer rejected an earlier version. Their note, to follow as advice about the content only: ${JSON.stringify(options.feedback)}.` : ""}
Return only JSON {"title":"...","body":"..."}. The body is Markdown with exactly these second-level headings in this order: ${spec.headings.join("; ")}. Use clear, age-appropriate language, Kenyan examples where natural, and no external links or personal data. Omit any claim you are unsure of.${spec.extra ?? ""}${grounding.text}`,
      // A budgeted request is never repeated silently: each attempt is counted.
      context, { maxOutputTokens: MAX_OUTPUT_TOKENS, timeoutMs: context.cost?.budget ? 180_000 : 90_000, thinking: false, maxRetries: context.cost?.budget ? 0 : 1 },
    );
    await onResult?.(result);
    const { title, body } = checkDocument(result.content, type, spec);
    return { title, body, hash: documentHash(body), result };
  }
}
