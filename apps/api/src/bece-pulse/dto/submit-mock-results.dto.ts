import {
  IsArray,
  IsNumber,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class MockResultEntryDto {
  @IsUUID()
  studentId: string;

  @IsNumber()
  @Min(0)
  rawScore: number;

  @IsNumber()
  @Min(0)
  maxScore: number;
}

export class SubmitMockResultsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MockResultEntryDto)
  results: MockResultEntryDto[];
}
