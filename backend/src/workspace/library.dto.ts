import { WorkspaceProfile } from "@prisma/client";
import { Transform, Type } from "class-transformer";
import { ArrayMaxSize, ArrayMinSize, ArrayNotEmpty, ArrayUnique, IsArray, IsBoolean, IsDateString, IsEnum, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, ValidateNested } from "class-validator";
import { DIFFICULTIES, Difficulty } from "../curriculum-registry/document-writer.service";
import { EVERY, Every, ROTATE, Rotate } from "./publication-schedule";

const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);
/** Where a document stands: its review, then its publication. */
export const STAGES = ["AWAITING_REVIEW", "APPROVED", "SCHEDULED", "PUBLISHED", "WITHDRAWN", "REJECTED"] as const;
export type Stage = (typeof STAGES)[number];
export class ListLibraryDto {
  @IsOptional() @IsIn(["DRAFT", "APPROVED", "REJECTED"]) status?: "DRAFT" | "APPROVED" | "REJECTED";
  @IsOptional() @IsString() @MaxLength(10) level?: string;
  @IsOptional() @IsString() @MaxLength(120) subject?: string;
  @IsOptional() @IsString() @MaxLength(60) type?: string;
  @IsOptional() @IsIn(STAGES) stage?: Stage;
  @IsOptional() @IsString() @MaxLength(300) strand?: string;
  @IsOptional() @IsIn(DIFFICULTIES) difficulty?: Difficulty;
  @IsOptional() @IsEnum(WorkspaceProfile) profile?: WorkspaceProfile;
  @IsOptional() @IsString() @MaxLength(60) component?: string;
  /** Words in the title. */
  @IsOptional() @Transform(trim) @IsString() @MaxLength(100) search?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(10000) page?: number;
}
export class UpdateLibraryDto {
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(200) title!: string;
  @IsString() @MaxLength(50000) body!: string;
  /** The version being changed, as last read. */
  @IsDateString() updated_at!: string;
}
export class ReviewLibraryDto {
  @IsIn(["APPROVED", "REJECTED"]) decision!: "APPROVED" | "REJECTED";
  @IsDateString() updated_at!: string;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(2000) note?: string;
}
class ReviewedItemDto {
  @IsUUID() id!: string;
  @IsDateString() updated_at!: string;
}
export class ReviewManyDto {
  @IsArray() @ArrayNotEmpty() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => ReviewedItemDto) items!: ReviewedItemDto[];
}
/** Where it appears. Without a component, its usual place for the audience. */
class PlaceDto {
  @IsOptional() @IsString() @MaxLength(60) component?: string;
  @IsOptional() @IsString() @MaxLength(60) lab?: string;
  @IsOptional() @IsString() @MaxLength(60) tool?: string;
}
export class PublishLibraryDto extends PlaceDto {
  @IsEnum(WorkspaceProfile) profile!: WorkspaceProfile;
  /** A term or holiday from the academic calendar. It sets both dates. */
  @IsOptional() @IsInt() @Min(1) period_id?: number;
  @IsOptional() @IsInt() @Min(1) school_id?: number;
  @IsOptional() @IsBoolean() requires_subscription?: boolean;
  @IsOptional() @IsDateString() publish_at?: string;
  @IsOptional() @IsDateString() expires_at?: string;
  @IsOptional() @IsInt() @Min(2) @Max(52) cycle_weeks?: number;
  @IsOptional() @IsInt() @Min(1) @Max(52) cycle_week?: number;
}
/** Approved documents spread over time. Previewing stores nothing. */
export class ScheduleLibraryDto extends PlaceDto {
  @IsOptional() @IsArray() @ArrayMinSize(1) @ArrayMaxSize(200) @ArrayUnique() @IsUUID(undefined, { each: true }) ids?: string[];
  @IsOptional() @IsString() @MaxLength(10) level?: string;
  @IsOptional() @IsString() @MaxLength(120) subject?: string;
  @IsOptional() @IsString() @MaxLength(60) type?: string;
  @IsArray() @ArrayMinSize(1) @ArrayUnique() @IsEnum(WorkspaceProfile, { each: true }) profiles!: WorkspaceProfile[];
  @IsOptional() @IsInt() @Min(1) school_id?: number;
  @IsOptional() @IsBoolean() requires_subscription?: boolean;
  @IsIn(EVERY) every!: Every;
  @IsIn(ROTATE) rotate_by!: Rotate;
  @IsInt() @Min(1) @Max(50) per_release!: number;
  /** Keep earlier releases visible instead of replacing them. */
  @IsOptional() @IsBoolean() keep?: boolean;
  @IsOptional() @IsInt() @Min(1) period_id?: number;
  @IsOptional() @IsDateString() publish_at?: string;
  @IsOptional() @IsDateString() expires_at?: string;
}
export class BrowseLibraryDto {
  @IsOptional() @IsString() @MaxLength(60) component?: string;
  /** For a teacher: what learners receive, so it can be assigned. */
  @IsOptional() @IsIn(["LEARNERS"]) audience?: "LEARNERS";
}
export class ProgressDto {
  @IsIn(["STARTED", "COMPLETED"]) status!: "STARTED" | "COMPLETED";
  @IsOptional() @Transform(trim) @IsString() @MaxLength(5000) evidence?: string;
}
/** Printed at the top of the document. Only the length of the lesson is given to the writer. */
export class LessonDto {
  @IsOptional() @Transform(trim) @IsString() @MaxLength(80) class_name?: string;
  @IsOptional() @IsIn(["Term 1", "Term 2", "Term 3"]) term?: string;
  @IsOptional() @IsInt() @Min(1) @Max(53) week?: number;
  @IsOptional() @IsInt() @Min(10) @Max(240) minutes?: number;
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) date?: string;
}
export const SUPPORT = {
  REMEDIAL: "It is for learners who have not yet met these outcomes: start from what they need first, use small steps and more worked examples.",
  EXTENSION: "It is for learners who have already met these outcomes: deepen and apply them with harder unfamiliar tasks, without teaching later outcomes.",
  HOMEWORK: "Learners do it at home without the teacher, using only what a home is likely to have.",
  HOLIDAY: "Learners do it over a school holiday without the teacher, a little at a time, using only what a home is likely to have.",
} as const;
export class GenerateOwnDto {
  @IsString() @IsNotEmpty() @MaxLength(60) type_code!: string;
  @IsString() @Matches(/^(PP[12]|(Grade )?([1-9]|1[0-2])|DTE)$/) grade!: string;
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(120) subject!: string;
  /** Words to find a sub-strand by. Not needed when a strand, sub-strand or outcomes are chosen. */
  @IsOptional() @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(200) topic?: string;
  @IsOptional() @IsString() @MaxLength(120) pathway?: string;
  @IsOptional() @IsString() @MaxLength(120) track?: string;
  @IsOptional() @IsString() @MaxLength(60) version?: string;
  @IsOptional() @IsString() @MaxLength(300) strand?: string;
  @IsOptional() @IsString() @MaxLength(300) sub_strand?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(60) @ArrayUnique() @IsString({ each: true }) @MaxLength(200, { each: true }) outcomes?: string[];
  @IsOptional() @ValidateNested() @Type(() => LessonDto) lesson?: LessonDto;
  @IsOptional() @IsIn(Object.keys(SUPPORT)) support?: keyof typeof SUPPORT;
  @IsOptional() @IsIn(DIFFICULTIES) difficulty?: Difficulty;
  /** A trainee writing for a class: the diploma learning area whose methods they are practising. */
  @IsOptional() @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(300) method_area?: string;
  @IsOptional() @IsString() @MaxLength(300) method_strand?: string;
  @IsOptional() @IsString() @MaxLength(300) method_sub_strand?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(60) @ArrayUnique() @IsString({ each: true }) @MaxLength(200, { each: true }) method_outcomes?: string[];
}
