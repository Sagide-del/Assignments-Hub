import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsEmail, IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min,
  MinLength, ValidateNested,
} from "class-validator";
import { TeachingSubjectDto } from "../auth/dto/register-independent-teacher.dto";

const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);
export class RegisterTraineeDto {
  @Transform(trim) @IsString() @MinLength(2) @MaxLength(120) name!: string;
  @Transform(({ value }) => (typeof value === "string" ? value.trim().toLowerCase() : value))
  @IsEmail() @MaxLength(200) email!: string;
  @IsString() @MinLength(12) @MaxLength(72) password!: string;
  @IsString() @Matches(/^(?:\+?254|0)[17]\d{8}$/) phone!: string;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(150) institution?: string;
  @IsOptional() @IsInt() @Min(1) @Max(6) year_of_study?: number;
}
/** Google supplies the verified name and email, so only the rest is asked for. */
class GoogleTraineeDetailsDto {
  @IsString() @Matches(/^(?:\+?254|0)[17]\d{8}$/) phone!: string;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(150) institution?: string;
  @IsOptional() @IsInt() @Min(1) @Max(6) year_of_study?: number;
}
export class GoogleTraineeDto {
  @IsString() @MinLength(20) @MaxLength(5000) credential!: string;
  @IsOptional() @IsString() @MaxLength(72) passwordConfirmation?: string;
  @IsOptional() @ValidateNested() @Type(() => GoogleTraineeDetailsDto) registration?: GoogleTraineeDetailsDto;
}
export class TraineeProfileDto {
  @Transform(trim) @IsString() @MinLength(2) @MaxLength(120) name!: string;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(150) institution?: string;
  @IsOptional() @IsInt() @Min(1) @Max(6) year_of_study?: number;
}
export class TransitionDto {
  @IsOptional() @Transform(trim) @IsString() @MaxLength(150) school_name?: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(24) @ValidateNested({ each: true }) @Type(() => TeachingSubjectDto)
  teaching_subjects!: TeachingSubjectDto[];
}
export class PersonalResourceDto {
  @IsString() @IsNotEmpty() @MaxLength(60) type_code!: string;
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(200) title!: string;
  @IsString() @MaxLength(50000) body!: string;
}
export class UpdatePersonalResourceDto {
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(200) title!: string;
  @IsString() @MaxLength(50000) body!: string;
}
