import { Type } from "class-transformer";
import { ALIGNMENTS, LinkAlignment } from "./alignment.policy";
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsObject, IsOptional, IsString, IsUrl, Matches, Max, MaxLength, Min, MinLength,
} from "class-validator";

export const REVIEW_ENTITIES = ["COURSE", "EDITION", "CANDIDATE"] as const;
export const REVIEW_STATUSES = ["PENDING", "APPROVED", "REJECTED", "WITHDRAWN"] as const;
export const REVIEW_ACTIONS = ["APPROVE", "REJECT", "CORRECT", "WITHDRAW", "REOPEN"] as const;
export const GAP_KINDS = [
  "COURSE_WITHOUT_SOURCE", "COURSE_WITHOUT_CANDIDATES", "EDITION_INCOMPLETE", "PAGE_COUNT_MISMATCH", "SHARED_DOCUMENT",
  "DOCUMENT_NOT_LISTED",
] as const;
export type ReviewEntity = (typeof REVIEW_ENTITIES)[number];
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];
export type ReviewAction = (typeof REVIEW_ACTIONS)[number];

export class ReviewTargetDto {
  @IsIn(REVIEW_ENTITIES) type!: ReviewEntity;
  @Matches(/^[a-f0-9]{64}$/) fingerprint!: string;
  @IsString() @IsNotEmpty() @MaxLength(300) id!: string;
}

export class ReviewDecisionDto extends ReviewTargetDto {
  @IsIn(REVIEW_ACTIONS) action!: ReviewAction;
  /** Version the administrator was looking at; 0 when never reviewed. */
  @IsInt() @Min(0) expectedVersion!: number;
  @IsOptional() @IsString() @MaxLength(2000) reason?: string;
  @IsOptional() @IsObject() corrections?: Record<string, unknown>;
  @IsOptional() @IsBoolean() rightsConfirmed?: boolean;
}

export class RegistryQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(10000) page = 1;
  @IsOptional() @IsString() @MaxLength(64) fingerprint?: string;
  @IsOptional() @IsString() @MaxLength(50) level?: string;
  @IsOptional() @IsString() @MaxLength(300) subject?: string;
  @IsOptional() @IsString() @MaxLength(300) course?: string;
  @IsOptional() @IsString() @MaxLength(300) edition?: string;
  @IsOptional() @IsIn(REVIEW_STATUSES) status?: ReviewStatus;
  @IsOptional() @IsString() @MaxLength(100) search?: string;
  @IsOptional() @IsIn(["school", "teacher-education"]) area?: "school" | "teacher-education";
  @IsOptional() @IsIn(GAP_KINDS) kind?: (typeof GAP_KINDS)[number];
}

/** Existing content an approved outcome may point to. Learner-owned work is deliberately absent. */
export const LINK_TARGETS = [
  "lab", "module", "assignment", "question", "skill_course", "csl_activity", "music_song", "mnemonic_card", "lesson",
  // A built-in tool listed in capabilities.ts.
  "capability",
] as const;
export type LinkTarget = (typeof LINK_TARGETS)[number];
export class FeatureLinkDto {
  @Matches(/^[a-f0-9]{64}$/) fingerprint!: string;
  @IsString() @IsNotEmpty() @MaxLength(300) candidate!: string;
  @IsIn(LINK_TARGETS) target!: LinkTarget;
  @IsString() @IsNotEmpty() @MaxLength(100) target_id!: string;
}

export class AssessLinkDto {
  @IsIn(ALIGNMENTS) alignment!: LinkAlignment;
  @IsString() @MinLength(5) @MaxLength(2000) note!: string;
}

export class EligibleQueryDto {
  @IsIn(["SCHOOL", "TEACHER_EDUCATION"]) audience!: "SCHOOL" | "TEACHER_EDUCATION";
  @IsString() @IsNotEmpty() @MaxLength(50) level!: string;
  @IsString() @IsNotEmpty() @MaxLength(300) subject!: string;
}
export class ContextQueryDto extends EligibleQueryDto {
  /** Version or year a reviewer recorded on the source edition. */
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(100) version?: string;
}
export class SuggestionQueryDto extends ContextQueryDto {
  @IsString() @IsNotEmpty() @MaxLength(300) outcome!: string;
}
export class AlignmentQueryDto {
  @IsIn(LINK_TARGETS) target!: LinkTarget;
  @IsString() @IsNotEmpty() @MaxLength(100) id!: string;
}
export const WORKSPACE_PROFILES = ["LS", "LI", "TS", "TI", "DT"] as const;
export class ReadinessDto extends ContextQueryDto {
  @IsString() @IsNotEmpty() @MaxLength(60) resourceType!: string;
  @IsIn(WORKSPACE_PROFILES) profile!: (typeof WORKSPACE_PROFILES)[number];
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @IsString({ each: true }) @MaxLength(300, { each: true }) outcomes!: string[];
}

/** One decision for the complete outcomes of a subject, or of one strand in it. */
export class SubjectScopeDto {
  @Matches(/^[a-f0-9]{64}$/) fingerprint!: string;
  @IsString() @IsNotEmpty() @MaxLength(300) course!: string;
  @IsIn(["APPROVE", "WITHDRAW"]) action!: "APPROVE" | "WITHDRAW";
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(500) strand?: string;
}
export class SubjectDecisionDto extends SubjectScopeDto {
  /** How many outcomes the reviewer was shown. A different number means the list changed. */
  @IsInt() @Min(1) @Max(2000) expected!: number;
  @IsString() @MinLength(5) @MaxLength(2000) reason!: string;
}
export class DesignImportDto {
  @IsOptional() @IsString() @Matches(/^(PP[12]|G([1-9]|1[0-2])|DTE)$/) level?: string;
  @IsOptional() @IsInt() @Min(1) @Max(20) limit?: number;
}
export class DesignUploadDto {
  @Matches(/^(PP[12]|G([1-9]|1[0-2])|DTE)$/) level!: string;
  @IsString() @MinLength(2) @MaxLength(120) subject!: string;
  @IsString() @MinLength(2) @MaxLength(60) version!: string;
  @IsIn(["PUBLISHED", "DRAFT", "SUPERSEDED", "UNCONFIRMED"]) publication!: "PUBLISHED" | "DRAFT" | "SUPERSEDED" | "UNCONFIRMED";
  @IsOptional() @IsString() @MaxLength(120) pathway?: string;
  @IsOptional() @IsString() @MaxLength(120) track?: string;
  @IsOptional() @IsUrl({ protocols: ["https"], require_protocol: true }) @MaxLength(1000) sourceUrl?: string;
  /** Where the file came from and why it may be used. */
  @IsString() @MinLength(10) @MaxLength(1000) usageNote!: string;
  /** Only for a volume that holds several subjects. */
  @IsOptional() @Matches(/^\d{1,4}-\d{1,4}$/) pdfPages?: string;
}
