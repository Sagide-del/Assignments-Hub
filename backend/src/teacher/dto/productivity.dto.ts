import {
  IsOptional,
  IsInt,
  IsString,
  IsIn,
  Min,
  Max,
  MaxLength,
  Matches,
} from "class-validator";
export class TeacherPeriodDto {
  @IsIn(["Term 1", "Term 2", "Term 3"]) term!: string;
  @IsInt() @Min(2020) @Max(2100) year!: number;
}
export class GenerateSowDto extends TeacherPeriodDto {
  @IsString() @MaxLength(120) @Matches(/\S/) subject!: string;
  @IsInt() @Min(1) @Max(12) grade_level!: number;
  /** One strand instead of the whole subject. */
  @IsOptional() @IsString() @MaxLength(300) strand?: string;
}
export class GenerateTpadDto extends TeacherPeriodDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/) reporting_start!: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) reporting_end!: string;
}
