import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';

import { Role } from '@prisma/client';

import { TeacherMockService } from './teacher-mock.service';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import type { AuthenticatedRequest } from '../auth/authenticated-request';
@Controller('bece-pulse/teacher')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TeacherMockController {
  constructor(private readonly teacherMockService: TeacherMockService) {}

  @Get('classes/:classId/mocks')
  @Roles(Role.TEACHER)
  getTeacherClassMocks(
    @Req() req: AuthenticatedRequest,
    @Param('classId') classId: string,
  ) {
    return this.teacherMockService.getTeacherClassMocks(
      req.user.id,
      req.user.schoolId,
      classId,
    );
  }
}
