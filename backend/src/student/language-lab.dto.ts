import { Type } from "class-transformer";
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsIn, IsInt, IsObject, IsOptional, IsString, Max, MaxLength, Min, MinLength, ValidateNested } from "class-validator";
import { LEVELS, SKILLS } from "./language-lab.engine";

export class WorkDto {
  @IsInt() @Min(0) revision: number;
  @IsObject() answers: Record<string, unknown>;
}
export class TeacherReviewDto {
  @IsIn(LEVELS) level: (typeof LEVELS)[number];
  @IsString() @MinLength(3) @MaxLength(1500) comment: string;
}
export class ActivityDto {
  @IsInt() @Min(1) @Max(12) grade: number;
  @IsString() @MinLength(2) @MaxLength(120) subject: string;
  @IsIn(SKILLS) skill: (typeof SKILLS)[number];
  @IsString() @MinLength(3) @MaxLength(160) title: string;
  /** The outcome's id, or its exact approved wording. */
  @IsOptional() @IsString() @MaxLength(200) outcomeId?: string;
  @IsOptional() @IsString() @MaxLength(1500) outcome?: string;
  @IsOptional() @IsString() @MaxLength(300) subStrand?: string;
  @IsObject() body: Record<string, unknown>;
}
export class EditDto extends ActivityDto {
  @IsInt() @Min(1) version: number;
}
export class ImportDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => ActivityDto) activities: ActivityDto[];
}
export class DecisionDto {
  @IsIn(["APPROVE", "WITHDRAW"]) action: "APPROVE" | "WITHDRAW";
  @IsInt() @Min(1) version: number;
  @IsOptional() @IsBoolean() checked?: boolean;
  @IsOptional() @IsString() @MaxLength(120) reviewer?: string;
  @IsOptional() @IsString() @MaxLength(500) note?: string;
}
export class ListDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(12) grade: number;
  @IsOptional() @IsString() @MaxLength(120) subject?: string;
}
