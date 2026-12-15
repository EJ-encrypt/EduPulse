import { IsString, IsUUID } from 'class-validator';

export class AssignSubjectDto {

  @IsUUID()
  classId: string;

  @IsUUID()
  subjectId: string;

}