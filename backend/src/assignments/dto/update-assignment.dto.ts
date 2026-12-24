import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateAssignmentDto } from './create-assignment.dto';

export class UpdateAssignmentDto extends PartialType(
  OmitType(CreateAssignmentDto, ['learnerIds', 'purpose', 'periodId', 'libraryResourceId'] as const),
) {}
