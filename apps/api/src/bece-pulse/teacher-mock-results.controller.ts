import {
  Controller,
  Get,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Role } from '@prisma/client';

import { TeacherMockResultsService } from './teacher-mock-results.service';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';


@Controller('bece-pulse/teacher')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TeacherMockResultsController {

  constructor(
    private readonly teacherMockResultsService: TeacherMockResultsService,
  ) {}


  @Get('classes/:classId/mocks/:mockId/results')
  @Roles(Role.TEACHER)
  getClassResults(
    @Req() req: any,
    @Param('classId') classId: string,
    @Param('mockId') mockId: string,
  ) {

    return this.teacherMockResultsService.getClassResults(
      req.user.id,
      req.user.schoolId,
      classId,
      mockId,
    );

  }

}
