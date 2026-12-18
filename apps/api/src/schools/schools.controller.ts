import {
  Body,
  Controller,
  Get,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';

import { Role } from '@prisma/client';
import { SkipThrottle, Throttle, ThrottlerGuard } from '@nestjs/throttler';

import { SchoolsService } from './schools.service';
import { RegisterSchoolDto } from './dto/register-school.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  MINUTE_MS,
  THROTTLE_PER_ACCOUNT,
  THROTTLE_PER_IP,
} from '../security/rate-limit';

import type { AuthenticatedRequest } from '../auth/authenticated-request';
@Controller('schools')
export class SchoolsController {
  constructor(private readonly schoolsService: SchoolsService) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(ThrottlerGuard)
  @SkipThrottle({ [THROTTLE_PER_ACCOUNT]: true })
  @Throttle({ [THROTTLE_PER_IP]: { limit: 5, ttl: 60 * MINUTE_MS } })
  registerSchool(@Body() dto: RegisterSchoolDto) {
    return this.schoolsService.registerSchool(dto);
  }

  @Get()
  getActiveSchools() {
    return this.schoolsService.getActiveSchools();
  }

  @Get('dashboard')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SCHOOL_ADMIN)
  getSchoolDashboard(@Req() req: AuthenticatedRequest) {
    return this.schoolsService.getSchoolDashboard(req.user.schoolId);
  }

  @Get('students')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SCHOOL_ADMIN)
  getSchoolStudents(@Req() req: AuthenticatedRequest) {
    return this.schoolsService.getSchoolStudents(req.user.schoolId);
  }

  @Get(':id/teachers')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SCHOOL_ADMIN)
  getSchoolTeachers(@Req() req: AuthenticatedRequest) {
    return this.schoolsService.getSchoolTeachers(req.user.schoolId);
  }
}
