import { IsInt, IsString, IsUUID, Max, Min } from 'class-validator';

export class CreateQuestionDto {

  @IsString()
  question: string;

  @IsUUID()
  topicId: string;

  @IsString()
  optionA: string;

  @IsString()
  optionB: string;

  @IsString()
  optionC: string;

  @IsString()
  optionD: string;

  @IsInt()
  @Min(1)
  @Max(4)
  correctAnswer: number;

  @IsInt()
  @Min(1)
  marks: number;

}