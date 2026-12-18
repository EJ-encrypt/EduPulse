import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';

import { Role } from '@prisma/client';

import { MockAggregateService } from './mock-aggregate.service';

import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';

import type { AuthenticatedRequest } from '../../auth/authenticated-request';
@Controller('bece-pulse')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MockAggregateController {
  constructor(private readonly mockAggregateService: MockAggregateService) {}

  @Get('mocks/:mockId/classes/:classId/students/:studentId/aggregate')
  @Roles(Role.SCHOOL_ADMIN, Role.TEACHER, Role.STUDENT)
  getStudentAggregate(
    @Req() req: AuthenticatedRequest,
    @Param('mockId') mockId: string,
    @Param('classId') classId: string,
    @Param('studentId') studentId: string,
  ) {
    return this.mockAggregateService.getStudentAggregate(
      req.user.id,
      req.user.role,
      req.user.schoolId,
      mockId,
      classId,
      studentId,
    );
  }
}
