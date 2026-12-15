import { IsUUID } from 'class-validator';

export class CreateAssignmentDto {

  @IsUUID()
  teacherId: string;

  @IsUUID()
  classId: string;

  @IsUUID()
  subjectId: string;

}