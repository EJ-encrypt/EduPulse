import { IsArray, IsUUID } from 'class-validator';

export class SetMockClassesDto {

  @IsArray()
  @IsUUID('4', { each: true })
  classIds: string[];

}
