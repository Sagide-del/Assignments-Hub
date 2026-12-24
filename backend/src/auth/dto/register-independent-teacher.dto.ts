import { Type, Transform } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";
export class TeachingSubjectDto {
  /** -1 is PP1 and 0 is PP2. */
  @IsInt() @Min(-1) @Max(12) grade!: number;
  @IsString() @MinLength(1) @MaxLength(120) subject!: string;
}
export class RegisterIndependentTeacherDto {
  @IsString() @MinLength(2) @MaxLength(120) name!: string;
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(200)
  email!: string;
  @IsString() @MinLength(12) @MaxLength(72) password!: string;
  @IsString() @Matches(/^(?:\+?254|0)[17]\d{8}$/) phone!: string;
  @IsOptional() @IsString() @MaxLength(150) school_name?: string;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(24)
  @ValidateNested({ each: true })
  @Type(() => TeachingSubjectDto)
  teaching_subjects!: TeachingSubjectDto[];
}
