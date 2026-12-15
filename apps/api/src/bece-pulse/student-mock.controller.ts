import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';

import { StudentMockService } from './student-mock.service';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('bece-pulse/student')
@UseGuards(JwtAuthGuard, RolesGuard)
export class StudentMockController {

  constructor(private readonly studentMockService: StudentMockService) {}

  @Get('mocks')
  @Roles(Role.STUDENT)
  getMocks(@Req() req: any) {
    return this.studentMockService.getStudentMockList(
      req.user.id,
      req.user.schoolId,
    );
  }

  @Get('mocks/:mockId')
  @Roles(Role.STUDENT)
  getMockDetail(
    @Req() req: any,
    @Param('mockId') mockId: string,
  ) {
    return this.studentMockService.getStudentMockDetail(
      req.user.id,
      req.user.schoolId,
      mockId,
    );
  }

}
