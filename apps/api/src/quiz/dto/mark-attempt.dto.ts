import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class TheoryMarkDto {
  @IsString()
  questionId: string;

  @IsInt()
  @Min(0)
  awardedMarks: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  feedback?: string;
}

export class MarkAttemptDto {
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => TheoryMarkDto)
  marks: TheoryMarkDto[];
}
