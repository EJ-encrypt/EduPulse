import {
  IsArray,
  IsBoolean,
  IsOptional,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import { Type } from 'class-transformer';


export class AnswerDto {

  @IsString()
  questionId: string;

  // Required for OBJECTIVE questions (1-4); ignored for THEORY questions.
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(4)
  selectedAnswer?: number;

  // The written answer to a THEORY question.
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  textAnswer?: string;

}


export class SubmitQuizDto {

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AnswerDto)
  answers: AnswerDto[];

  @IsOptional()
  @IsBoolean()
  autoSubmit?: boolean;

}
