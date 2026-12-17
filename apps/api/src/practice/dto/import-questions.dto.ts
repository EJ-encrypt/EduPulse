import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class ImportQuestionDto {
  @IsOptional() @IsString() @MaxLength(120) id?: string;
  @IsString() @MinLength(1) @MaxLength(80) subject: string;
  @IsString() @MinLength(1) @MaxLength(100) topic: string;
  @IsOptional() @IsInt() @Min(1990) @Max(2100) year?: number | null;
  @IsOptional() @IsInt() @Min(1) @Max(200) number?: number | null;
  @IsString() @MinLength(1) @MaxLength(4000) question: string;
  @IsString() @MinLength(1) @MaxLength(1000) optionA: string;
  @IsString() @MinLength(1) @MaxLength(1000) optionB: string;
  @IsString() @MinLength(1) @MaxLength(1000) optionC: string;
  @IsString() @MinLength(1) @MaxLength(1000) optionD: string;
  @IsInt() @Min(1) @Max(4) correctAnswer: number;
  @IsOptional() @IsString() @MaxLength(2000) explanation?: string | null;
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
