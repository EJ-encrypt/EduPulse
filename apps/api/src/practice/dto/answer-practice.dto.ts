import { IsInt, IsString, Max, Min } from 'class-validator';

export class AnswerPracticeDto {
  @IsString()
  questionId: string;

  @IsInt()
  @Min(1)
  @Max(4)
  selectedAnswer: number;
}
