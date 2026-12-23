import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { TeachingSubjectDto } from './register-independent-teacher.dto';

export class GoogleTeacherRegistrationDto {
  @IsString()
  @Matches(/^(?:\+?254|0)[17]\d{8}$/)
  phone!: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  school_name?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(24)
  @ValidateNested({ each: true })
  @Type(() => TeachingSubjectDto)
  teaching_subjects!: TeachingSubjectDto[];
}

export class GoogleTeacherAuthDto {
  // Google Identity Services calls this field `credential`.
  @IsString()
  @MinLength(20)
  credential!: string;

  // Required only when a password-based independent teacher is linking Google.
  @IsOptional()
  @IsString()
  @MaxLength(72)
  passwordConfirmation?: string;

  // Required only for the first Google registration.
  @IsOptional()
  @ValidateNested()
  @Type(() => GoogleTeacherRegistrationDto)
  registration?: GoogleTeacherRegistrationDto;
}
