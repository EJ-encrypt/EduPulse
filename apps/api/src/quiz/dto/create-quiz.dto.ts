import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';


enum QuizType {
  PRACTICE = 'PRACTICE',
  TEST = 'TEST',
}


export class CreateQuizDto {

  @IsString()
  title: string;


  @IsOptional()
  @IsString()
  description?: string;


  @IsEnum(QuizType)
  type: QuizType;


  @IsOptional()
  @IsInt()
  @Min(1)
  durationMinutes?: number;


  @IsBoolean()
  countsForLeaderboard: boolean;


  @IsUUID()
  classId: string;


  @IsUUID()
  subjectId: string;

}