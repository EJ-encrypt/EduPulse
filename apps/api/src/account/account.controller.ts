import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { MINUTE_MS } from '../security/rate-limit';
import { AccountService } from './account.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';

import type { AuthenticatedRequest } from '../auth/authenticated-request';
/** The signed-in user's own account, for every role. */
@Controller('account')
@UseGuards(JwtAuthGuard)
export class AccountController {
  constructor(private readonly account: AccountService) {}

  @Get('me')
  me(@Req() req: AuthenticatedRequest) {
    return this.account.getMe(req.user.id);
  }

  @Get('preferences')
  preferences(@Req() req: AuthenticatedRequest) {
    return this.account.getPreferences(req.user.id);
  }

  @Patch('preferences')
  updatePreferences(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdatePreferencesDto,
  ) {
    return this.account.updatePreferences(req.user.id, dto);
  }

  @Patch('password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle({ perIp: { limit: 10, ttl: 15 * MINUTE_MS } })
  changePassword(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.account.changePassword(req.user.id, req.user.role, dto);
  }
}
