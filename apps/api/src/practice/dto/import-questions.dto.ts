import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { QuestionKind } from '@prisma/client';

const objective = (o: { kind?: QuestionKind }) =>
  o.kind !== QuestionKind.THEORY;

export class ImportQuestionDto {
  @IsOptional() @IsString() @MaxLength(120) id?: string;
  @IsString() @MinLength(1) @MaxLength(80) subject: string;
  @IsString() @MinLength(1) @MaxLength(100) topic: string;
  @IsOptional() @IsInt() @Min(1990) @Max(2100) year?: number | null;
  @IsOptional() @IsInt() @Min(1) @Max(200) number?: number | null;
  // OBJECTIVE (default) has four options and an answer; THEORY has neither
  // and uses explanation for its marking scheme.
  @IsOptional() @IsEnum(QuestionKind) kind?: QuestionKind;
  @IsString() @MinLength(1) @MaxLength(4000) question: string;
  @ValidateIf(objective)
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  optionA: string;
  @ValidateIf(objective)
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  optionB: string;
  @ValidateIf(objective)
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  optionC: string;
  @ValidateIf(objective)
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  optionD: string;
  @ValidateIf(objective) @IsInt() @Min(1) @Max(4) correctAnswer: number;
  @IsOptional() @IsString() @MaxLength(5000) explanation?: string | null;
  @IsOptional() @IsBoolean() isSample?: boolean;
}

export class ImportQuestionsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(1000)
  @ValidateNested({ each: true })
  @Type(() => ImportQuestionDto)
  questions: ImportQuestionDto[];
}
