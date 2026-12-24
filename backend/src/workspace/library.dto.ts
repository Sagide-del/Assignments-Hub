import { WorkspaceProfile } from "@prisma/client";
import { Transform, Type } from "class-transformer";
import { IsBoolean, IsDateString, IsEnum, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min } from "class-validator";
import { DIFFICULTIES, Difficulty } from "../curriculum-registry/document-writer.service";

const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);
export class ListLibraryDto {
  @IsOptional() @IsIn(["DRAFT", "APPROVED", "REJECTED"]) status?: "DRAFT" | "APPROVED" | "REJECTED";
  @IsOptional() @IsString() @MaxLength(10) level?: string;
  @IsOptional() @IsString() @MaxLength(120) subject?: string;
  @IsOptional() @IsString() @MaxLength(60) type?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(10000) page?: number;
}
export class UpdateLibraryDto {
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(200) title!: string;
  @IsString() @MaxLength(50000) body!: string;
  /** The version being changed, as last read. */
  @IsDateString() updated_at!: string;
}
export class ReviewLibraryDto {
  @IsIn(["APPROVED", "REJECTED"]) decision!: "APPROVED" | "REJECTED";
  @IsDateString() updated_at!: string;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(2000) note?: string;
}
export class PublishLibraryDto {
  @IsEnum(WorkspaceProfile) profile!: WorkspaceProfile;
  @IsOptional() @IsInt() @Min(1) school_id?: number;
  @IsOptional() @IsBoolean() requires_subscription?: boolean;
  @IsOptional() @IsDateString() publish_at?: string;
  @IsOptional() @IsDateString() expires_at?: string;
  @IsOptional() @IsInt() @Min(2) @Max(52) cycle_weeks?: number;
  @IsOptional() @IsInt() @Min(1) @Max(52) cycle_week?: number;
}
export class GenerateOwnDto {
  @IsString() @IsNotEmpty() @MaxLength(60) type_code!: string;
  @IsString() @Matches(/^(PP[12]|(Grade )?([1-9]|1[0-2])|DTE)$/) grade!: string;
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(120) subject!: string;
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(200) topic!: string;
  @IsOptional() @IsIn(DIFFICULTIES) difficulty?: Difficulty;
}
