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

import { SchoolsService } from './schools.service';
import { RegisterSchoolDto } from './dto/register-school.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('schools')
export class SchoolsController {
  constructor(
    private readonly schoolsService: SchoolsService,
  ) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  registerSchool(
    @Body() dto: RegisterSchoolDto,
  ) {
    return this.schoolsService.registerSchool(dto);
  }

  @Get()
  getActiveSchools() {
    return this.schoolsService.getActiveSchools();
  }

  @Get('dashboard')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SCHOOL_ADMIN)
  getSchoolDashboard(
    @Req() req: any,
  ) {
    return this.schoolsService.getSchoolDashboard(req.user.schoolId);
  }

  @Get('students')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SCHOOL_ADMIN)
getSchoolStudents(
  @Req() req: any,
) {
  return this.schoolsService.getSchoolStudents(
    req.user.schoolId,
  );
}


  @Get(':id/teachers')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SCHOOL_ADMIN)
  getSchoolTeachers(
    @Req() req: any,
  ) {
    return this.schoolsService.getSchoolTeachers(req.user.schoolId);
  }

}