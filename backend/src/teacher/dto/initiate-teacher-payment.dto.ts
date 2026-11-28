import { IsString, Matches, MaxLength } from "class-validator";
export class InitiateTeacherPaymentDto {
  @IsString() @MaxLength(30) @Matches(/^[+\d\s()-]+$/) phone: string;
}
