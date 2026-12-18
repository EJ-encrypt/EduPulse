import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class DrawPastQuestionsDto {
  @IsUUID()
  subjectId: string;

  // Omit for all topics.
  @IsOptional()
  @IsString()
  @MaxLength(100)
  topic?: string;

  // Omit for all years.
  @IsOptional()
  @IsInt()
  @Min(1990)
  @Max(2100)
  year?: number;

  @IsInt()
  @Min(0)
  @Max(100)
  objectiveCount: number;

  @IsInt()
  @Min(0)
  @Max(30)
  theoryCount: number;

  // Bank questions already in the quiz, so a second draw adds new ones.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @IsString({ each: true })
  excludeIds?: string[];
}
