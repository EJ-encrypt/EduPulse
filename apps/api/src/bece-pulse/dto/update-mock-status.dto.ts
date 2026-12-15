import { IsBoolean } from 'class-validator';

export class UpdateMockStatusDto {

  @IsBoolean()
  isActive: boolean;

}
