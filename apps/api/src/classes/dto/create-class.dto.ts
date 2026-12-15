import { IsString } from 'class-validator';

export class CreateClassDto {

  @IsString()
  level!: string;

}