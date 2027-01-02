import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";
export class JuniorScoreDto {
  @IsString() @MinLength(2) @MaxLength(100) subject!: string;
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100)
  percentage!: number;
}
export class MatchCombinationsDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => JuniorScoreDto)
  scores?: JuniorScoreDto[];
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  interests?: string[];
  @IsOptional() @IsString() @MaxLength(120) desired_career?: string;
  @IsOptional() @IsNumber() @Min(0) @Max(100) target_score?: number;
}
export class CombinationRowDto {
  @Matches(/^[A-Z]{2,4}\d{3,6}$/) code!: string;
  @IsString() @MinLength(2) @MaxLength(100) pathway!: string;
  @IsString() @MinLength(2) @MaxLength(120) track!: string;
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(3)
  @ArrayUnique()
  @IsString({ each: true })
  @MinLength(2, { each: true })
  @MaxLength(100, { each: true })
  subjects!: string[];
}
export class ImportCombinationsDto {
  @IsUrl({ protocols: ["https"], require_protocol: true })
  @MaxLength(500)
  source_url!: string;
  @IsBoolean() reviewed!: boolean;
  @IsOptional() @IsBoolean() dry_run?: boolean;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(1000)
  @ValidateNested({ each: true })
  @Type(() => CombinationRowDto)
  combinations!: CombinationRowDto[];
}
export class SaveCombinationDto {
  @IsOptional() @IsUUID("4") combination_id?: string;
  @IsOptional() @IsInt() @Min(1) track_id?: number;
}

export class SaveDecisionProfileDto {
  @IsOptional() @IsArray() @ArrayMaxSize(8) @IsString({ each: true }) @MaxLength(80, { each: true }) learner_interests?: string[];
  @IsOptional() @IsString() @MaxLength(500) learner_aspiration?: string;
  @IsOptional() @IsString() @MaxLength(500) learner_confidence?: string;
  @IsOptional() @IsString() @MaxLength(500) family_hopes?: string;
  @IsOptional() @IsString() @MaxLength(700) family_questions?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(8) @IsString({ each: true }) @MaxLength(160, { each: true }) support_needs?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(8) @IsString({ each: true }) @MaxLength(160, { each: true }) exploration_actions?: string[];
  @IsOptional() @IsIn(["EXPLORING", "SHORTLISTED", "READY_TO_DISCUSS"]) decision_status?: string;
  @IsOptional() @IsString() @Matches(/^\d{4}-\d{2}-\d{2}$/) review_date?: string;
}

export const kjseaLevels = [
  "EE",
  "ME",
  "AE",
  "BE",
  "EE1",
  "EE2",
  "ME1",
  "ME2",
  "AE1",
  "AE2",
  "BE1",
  "BE2",
] as const;
export class KjseaResultEntryDto {
  @IsString() @MinLength(2) @MaxLength(100) subject!: string;
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100)
  percentage?: number;
  @IsOptional()
  @IsIn(kjseaLevels)
  performance_level?: (typeof kjseaLevels)[number];
}
export class SaveKjseaResultsDto {
  @IsArray()
  @ArrayMinSize(0)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => KjseaResultEntryDto)
  results!: KjseaResultEntryDto[];
}

export class GuideSchoolDto {
  @IsInt() @Min(0) @Max(7) slot!: number;
  @IsString() @MaxLength(100) name!: string;
  @IsString() @Matches(/^([A-Z]{2}\d{4})?$/) code!: string;
  @IsBoolean() confirmed!: boolean;
  /** Set when the school was picked from the list, left out when its name was typed. */
  @IsOptional() @IsString() @Matches(/^(\d{8,9}|sz-[a-z0-9-]{1,40})$/) school_id?: string;
}
export class SchoolSearchDto {
  @IsOptional() @IsIn(["C1", "C2", "C3", "C4"]) cluster?: string;
  @IsOptional() @IsString() @MaxLength(40) county?: string;
  @IsOptional() @IsString() @MaxLength(60) sub_county?: string;
  @IsOptional() @IsString() @MaxLength(80) q?: string;
  @IsOptional() @IsString() @Matches(/^[A-Z]{2}\d{4}$/) teaches?: string;
}
/** Every part is optional: a part that is left out keeps its saved value. */
export class SaveGuideDto {
  @IsOptional() @IsArray() @ArrayMinSize(60) @ArrayMaxSize(60) @IsInt({ each: true }) @Min(-1, { each: true }) @Max(4, { each: true }) answers?: number[];
  @IsOptional() @IsArray() @ArrayMaxSize(3) @ArrayUnique() @IsString({ each: true }) @Matches(/^\d{2}-\d{4}\.\d{2}$/, { each: true }) careers?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(3) @ArrayUnique() @IsString({ each: true }) @Matches(/^[A-Z]{2}\d{4}$/, { each: true }) shortlist?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(8) @ArrayUnique((school: GuideSchoolDto) => school.slot) @ValidateNested({ each: true }) @Type(() => GuideSchoolDto) schools?: GuideSchoolDto[];
  @IsOptional() @IsArray() @ArrayMaxSize(6) @IsInt({ each: true }) @Min(0, { each: true }) @Max(5, { each: true }) steps_done?: number[];
  @IsOptional() @IsString() @MaxLength(500) learner_aspiration?: string;
  @IsOptional() @IsString() @MaxLength(500) family_hopes?: string;
  @IsOptional() @IsString() @MaxLength(700) family_questions?: string;
  @IsOptional() @IsString() @Matches(/^(\d{4}-\d{2}-\d{2})?$/) review_date?: string;
}
