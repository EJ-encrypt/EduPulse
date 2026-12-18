import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Role } from '@prisma/client';

import { BeceSubjectConfigService } from './bece-subject-config.service';
import { SetBeceSubjectConfigDto } from './dto/set-bece-subject-config.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import type { AuthenticatedRequest } from '../auth/authenticated-request';
@Controller('bece-pulse')
@UseGuards(JwtAuthGuard, RolesGuard)
export class BeceSubjectConfigController {
  constructor(
    private readonly beceSubjectConfigService: BeceSubjectConfigService,
  ) {}

  @Get('classes/:classId/config')
  @Roles(Role.SCHOOL_ADMIN)
  getClassConfig(
    @Req() req: AuthenticatedRequest,
    @Param('classId') classId: string,
  ) {
    return this.beceSubjectConfigService.getClassConfig(
      req.user.schoolId,
      classId,
    );
  }

  @Put('classes/:classId/config')
  @Roles(Role.SCHOOL_ADMIN)
  setClassConfig(
    @Req() req: AuthenticatedRequest,
    @Param('classId') classId: string,
    @Body() dto: SetBeceSubjectConfigDto,
  ) {
    return this.beceSubjectConfigService.setClassConfig(
      req.user.schoolId,
      classId,
      dto,
    );
  }
}
