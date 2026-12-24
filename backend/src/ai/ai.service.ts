import { Injectable, Optional } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { AiProviderRouterService } from './ai-provider-router.service';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { CurriculumGroundingService, Grounding, outcomeAt, outcomeRequest } from "../curriculum-registry/grounding.service";
import { AiGenerationResult } from './interfaces/ai-provider.interface';
import { GenerateAssignmentDto } from './dto/generate-assignment.dto';

@Injectable()
export class AiService {
  constructor(
    private readonly aiProviderRouter: AiProviderRouterService,
    @Optional() private readonly curriculum?: CurriculumGroundingService,
  ) {}

  async generateAssignment(dto: GenerateAssignmentDto, user: AuthenticatedUser) {
    const questionTypes = dto.questionTypes.join(', ');

    const grounding = await this.curriculum?.find({
      grade: dto.grade, subject: dto.subject, topic: dto.topic, strand: dto.strand, subStrand: dto.subStrand, outcomes: dto.outcomes, version: dto.version, resourceType: 'ASSIGNMENTS', profile: 'TS',
    });
    const prompt = `
Create a school assessment assignment.

Return ONLY valid JSON.

Requirements:

Grade:
${dto.grade}

Subject:
${dto.subject}

Topic:
${dto.topic}

Strand:
${dto.strand || 'Not specified'}

Sub Strand:
${dto.subStrand || 'Not specified'}

Number of Questions:
${dto.numberOfQuestions}

Question Types:
${questionTypes}


The JSON must follow this exact structure:

{
  "title": "",
  "description": "",
  "subject": "",
  "grade": "",
  "sections": [
    {
      "title": "Section A",
      "instructions": "",
      "questions": [
        {
          "questionText": "",
          "questionType": "MULTIPLE_CHOICE",
          "points": 5,
          "options": [],
          "correctAnswer": ""
        }
      ]
    }
  ]
}


Rules:

- Create age-appropriate questions.
- Ensure questions match the grade level.
- Multiple choice questions must have options.
- Include correct answers where applicable.
- Essay questions must not have options.
- Assign reasonable marks.
- Do not include explanations.
- Do not include markdown.
${grounding ? grounding.text + outcomeRequest(grounding) : ''}`;

    const result = await this.aiProviderRouter.generateAssignment(prompt, {
      schoolId: user.schoolId,
      userId: user.id,
      cost: { purpose: "ASSIGNMENT_FORM", resources: dto.numberOfQuestions },
    });

    // Unwrap so the HTTP response shape is byte-for-byte identical to
    // before this refactor — callers still get the raw assignment JSON.
    if (grounding) await this.trace(result, grounding, user.id);
    return result.content;
  }

  /** Gives each curriculum-guided question a reference. Sending it back with the saved assignment keeps the outcome it assesses. */
  private async trace(result: AiGenerationResult, grounding: Grounding, actorId: number) {
    const sections = (result.content as { sections?: unknown } | null)?.sections;
    const questions = (Array.isArray(sections) ? sections : []).flatMap((s) => (Array.isArray(s?.questions) ? s.questions : [])).filter((q) => q && typeof q === 'object') as { outcome?: unknown; curriculumReference?: string }[];
    const numbers = questions.map((q) => q.outcome);
    for (const q of questions) { delete q.outcome; q.curriculumReference = randomUUID(); }
    await this.curriculum!.record('form_question', questions.map((q) => q.curriculumReference!), grounding, actorId, undefined, { result, outcome: (i) => outcomeAt(grounding, numbers[i]) });
  }
}