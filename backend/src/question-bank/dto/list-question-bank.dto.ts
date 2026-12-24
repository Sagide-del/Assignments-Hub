import { Type } from "class-transformer";
import { IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";
import { QuestionBankStatus } from "@prisma/client";

export class ListQuestionBankDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) batchId?: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  subject?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  grade?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  topic?: string;

  /** Parts of the curriculum, for questions written from it. */
  @IsOptional() @IsString() @MaxLength(300) strand?: string;
  @IsOptional() @IsString() @MaxLength(300) subStrand?: string;

  // Admin-only filter (ignored on the teacher read-only routes, which are
  // always scoped to APPROVED — see QuestionBankService.browse).
  @IsOptional()
  @IsEnum(QuestionBankStatus)
  status?: QuestionBankStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  skip?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  take?: number;
}
