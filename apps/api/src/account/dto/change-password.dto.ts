import { IsString, MaxLength, MinLength } from 'class-validator';

export class ChangePasswordDto {
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  currentPassword: string;

  // Role-specific rules (5 digits for students, 8+ characters for staff)
  // are applied in AccountService.
  @IsString()
  @MinLength(5)
  @MaxLength(128)
  newPassword: string;
}
