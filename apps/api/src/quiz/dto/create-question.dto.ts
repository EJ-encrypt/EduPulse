import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { QuestionKind } from '@prisma/client';

export class CreateQuestionDto {
  // Defaults to OBJECTIVE. THEORY questions are answered in writing and
  // marked by the teacher, so they have no options or correct answer.
  @IsOptional()
  @IsEnum(QuestionKind)
  kind?: QuestionKind;

  @IsString()
  question: string;

  @IsUUID()
  topicId: string;

  @ValidateIf((o: CreateQuestionDto) => o.kind !== QuestionKind.THEORY)
  @IsString()
  optionA: string;

  @ValidateIf((o: CreateQuestionDto) => o.kind !== QuestionKind.THEORY)
  @IsString()
  optionB: string;

  @ValidateIf((o: CreateQuestionDto) => o.kind !== QuestionKind.THEORY)
  @IsString()
  optionC: string;

  @ValidateIf((o: CreateQuestionDto) => o.kind !== QuestionKind.THEORY)
  @IsString()
  optionD: string;

  @ValidateIf((o: CreateQuestionDto) => o.kind !== QuestionKind.THEORY)
  @IsInt()
  @Min(1)
  @Max(4)
  correctAnswer: number;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  markingGuide?: string;

  @IsInt()
  @Min(1)
  marks: number;
}
