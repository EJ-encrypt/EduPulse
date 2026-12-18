import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';

import { StudentMockService } from './student-mock.service';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import type { AuthenticatedRequest } from '../auth/authenticated-request';
@Controller('bece-pulse/student')
@UseGuards(JwtAuthGuard, RolesGuard)
export class StudentMockController {
  constructor(private readonly studentMockService: StudentMockService) {}

  @Get('mocks')
  @Roles(Role.STUDENT)
  getMocks(@Req() req: AuthenticatedRequest) {
    return this.studentMockService.getStudentMockList(
      req.user.id,
      req.user.schoolId,
    );
  }

  @Get('mocks/:mockId')
  @Roles(Role.STUDENT)
  getMockDetail(
    @Req() req: AuthenticatedRequest,
    @Param('mockId') mockId: string,
  ) {
    return this.studentMockService.getStudentMockDetail(
      req.user.id,
      req.user.schoolId,
      mockId,
    );
  }
}
