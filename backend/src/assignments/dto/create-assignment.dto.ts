import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { AssignmentKind, AssignmentType } from '@prisma/client';
import { CreateQuestionDto } from './create-question.dto';
import { RubricCriterionDto } from './rubric-criterion.dto';
import { AttachmentRefDto } from './attachment-ref.dto';

export const ASSIGNMENT_PURPOSES = ['HOMEWORK', 'TOPICAL', 'PRACTICAL', 'HOLIDAY', 'REVISION', 'REMEDIAL', 'EXTENSION'] as const;

export class CreateAssignmentDto {
  @IsString()
  @MinLength(2)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsString()
  @MinLength(2)
  subject: string;

  @IsString()
  @MinLength(1)
  grade: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  targetClass?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  targetStream?: string;

  @IsOptional()
  @IsEnum(AssignmentType)
  type?: AssignmentType;

  @IsOptional()
  @IsEnum(AssignmentKind)
  kind?: AssignmentKind;

  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10000)
  maxPoints?: number;

  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(480)
  timeAllowedMinutes?: number;

  // Defaults to true in the service layer if omitted (publish immediately).
  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;

  // Future-dated release — the assignment stays hidden from students until
  // this date even if isPublished is true. See AssignmentsService.findAll.
  @IsOptional()
  @IsDateString()
  publishDate?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  resources?: string[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AttachmentRefDto)
  attachments?: AttachmentRefDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateQuestionDto)
  questions?: CreateQuestionDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RubricCriterionDto)
  rubric?: RubricCriterionDto[];

  /** What the work is for. Leave out for an ordinary assignment. */
  @IsOptional()
  @IsIn(ASSIGNMENT_PURPOSES)
  purpose?: (typeof ASSIGNMENT_PURPOSES)[number];

  /** Only these learners get the work. Leave out for the whole class or stream. */
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(200)
  @IsInt({ each: true })
  learnerIds?: number[];

  /** With holiday work: the holiday in the academic calendar. Its last day becomes the due date unless one is given. */
  @IsOptional()
  @IsInt()
  @Min(1)
  periodId?: number;

  /** The published activity these questions were taken from. They keep its learning outcomes. */
  @IsOptional()
  @IsUUID()
  libraryResourceId?: string;

  // Not persisted on Assignment — a one-shot instruction to AssignmentsService
  // to SMS every parent (with a phone on file) in this grade once the
  // assignment is created, useful during holidays when parents aren't
  // checking the platform themselves. See AssignmentsService.create /
  // SmsService.notifyNewAssignment.
  @IsOptional()
  @IsBoolean()
  notifyParents?: boolean;
}
