import {
  IsArray,
  IsBoolean,
  IsOptional,
  IsInt,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

import { Type } from 'class-transformer';


export class AnswerDto {

  @IsString()
  questionId: string;


  @IsInt()
  @Min(1)
  @Max(4)
  selectedAnswer: number;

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