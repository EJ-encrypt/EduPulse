import {
  Controller,
  Get,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';

import { LeaderboardService } from './leaderboard.service';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import { Role } from '@prisma/client';


@Controller('leaderboard')
export class LeaderboardController {

  constructor(
    private readonly leaderboardService: LeaderboardService,
  ) {}


  @Get('class/:classId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(
    Role.TEACHER,
    Role.STUDENT,
  )
  getClassLeaderboard(
    @Req() req: { user: AuthenticatedUser },
    @Param('classId') classId: string,
  ) {

    return this.leaderboardService.getClassLeaderboard(
      req.user,
      classId,
    );

  }

}