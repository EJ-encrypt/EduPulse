import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class StartPracticeDto {
  @IsUUID()
  subjectId: string;

  /** Omit for questions from every topic of the subject. */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  topic?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(40)
  count?: number;
}
