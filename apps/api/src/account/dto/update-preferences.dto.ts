import { IsBoolean, IsIn, IsOptional } from 'class-validator';

export const THEMES = ['light', 'dark', 'system'] as const;

export class UpdatePreferencesDto {
  @IsOptional()
  @IsIn(THEMES)
  theme?: (typeof THEMES)[number];

  /** Turn off page and card animations. */
  @IsOptional()
  @IsBoolean()
  reduceMotion?: boolean;

  /** Show pop-up confirmations after saving, publishing, etc. */
  @IsOptional()
  @IsBoolean()
  notifications?: boolean;

  /** Show keyboard hints and tips (e.g. in Practice). */
  @IsOptional()
  @IsBoolean()
  showTips?: boolean;
}
