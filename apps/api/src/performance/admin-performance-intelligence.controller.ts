import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';

import { PerformanceService } from './performance.service';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('admin/performance-intelligence')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SCHOOL_ADMIN)
export class AdminPerformanceIntelligenceController {

  constructor(private readonly performanceService: PerformanceService) {}

  @Get()
  getSchoolPerformanceIntelligence(@Req() req: any) {
    return this.performanceService.getAdminSchoolPerformanceIntelligence(
      req.user.schoolId,
    );
  }

  @Get('classes/:classId')
  getClassPerformanceIntelligence(
    @Req() req: any,
    @Param('classId') classId: string,
  ) {
    return this.performanceService.getAdminClassPerformanceIntelligence(
      req.user.schoolId,
      classId,
    );
  }

  @Get('students/:studentId')
  getStudentPerformanceIntelligence(
    @Req() req: any,
    @Param('studentId') studentId: string,
  ) {
    return this.performanceService.getAdminStudentPerformanceIntelligence(
      req.user.schoolId,
      studentId,
    );
  }

}
