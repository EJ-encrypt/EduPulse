import { IsEmail, IsString, MinLength } from 'class-validator';

export class RegisterSchoolDto {
  @IsString()
  schoolName!: string;

  @IsEmail()
  adminEmail!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsString()
  firstName!: string;

  @IsString()
  lastName!: string;
}
