import { IsArray, IsEnum, IsUUID, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

import { BeceSubjectCategory } from '@prisma/client';

export class BeceSubjectConfigEntryDto {

  @IsUUID()
  subjectId: string;

  @IsEnum(BeceSubjectCategory)
  category: BeceSubjectCategory;

}

export class SetBeceSubjectConfigDto {

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BeceSubjectConfigEntryDto)
  subjects: BeceSubjectConfigEntryDto[];

}
