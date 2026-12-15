import {
  Controller,
  Get,
  Param,
  UseGuards,
} from '@nestjs/common';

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
    @Param('classId') classId: string,
  ) {

    return this.leaderboardService.getClassLeaderboard(
      classId,
    );

  }

}