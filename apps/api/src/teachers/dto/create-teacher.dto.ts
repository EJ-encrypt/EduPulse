import { IsEmail, IsString, MinLength } from 'class-validator';

export class CreateTeacherDto {

  @IsString()
  firstName: string;

  @IsString()
  lastName: string;

  @IsEmail()
  email: string;

}