import { Matches, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class GenerateSkillDraftDto {
  @IsString()
  @MaxLength(120)
  topic: string;

  @IsIn(['Grade 4-6', 'Grade 7-9', 'Grade 10-12'])
  gradeBand: 'Grade 4-6' | 'Grade 7-9' | 'Grade 10-12';

  @IsOptional()
  @IsIn(['STEM', 'SOCIAL_SCIENCES', 'ARTS_AND_SPORTS'])
  pathway?: 'STEM' | 'SOCIAL_SCIENCES' | 'ARTS_AND_SPORTS';

  /** Both together link the course to that subject's outcomes. Without them it stays enrichment. */
  @IsOptional()
  @Matches(/^Grade (?:[1-9]|1[0-2])$/)
  grade?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  subject?: string;
}
