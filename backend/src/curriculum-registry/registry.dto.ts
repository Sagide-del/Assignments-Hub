import { Type } from "class-transformer";
import { ALIGNMENTS, LinkAlignment } from "./alignment.policy";
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsObject, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength,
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
