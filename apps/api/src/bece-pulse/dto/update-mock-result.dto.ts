import { IsNumber, IsOptional, Min } from 'class-validator';

export class UpdateMockResultDto {

  @IsOptional()
  @IsNumber()
  @Min(0)
  rawScore?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  maxScore?: number;

}
