import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsUUID, ValidateNested } from 'class-validator';

export class AssignmentPairDto {
  @IsUUID()
  classId!: string;

  @IsUUID()
  subjectId!: string;
}

export class SetAssignmentsDto {
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => AssignmentPairDto)
  assignments!: AssignmentPairDto[];
}
