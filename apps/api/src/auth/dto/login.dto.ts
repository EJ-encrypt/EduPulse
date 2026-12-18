import { IsOptional, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @IsString()
  identifier: string;

  @IsString()
  @MinLength(5)
  password: string;

  @IsOptional()
  @IsString()
  schoolId?: string;
}
