import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { InsightsService } from './insights.service';

import type { AuthenticatedRequest } from '../auth/authenticated-request';
@Controller('insights')
@UseGuards(JwtAuthGuard, RolesGuard)
export class InsightsController {
  constructor(private readonly insights: InsightsService) {}

  @Get('student/standing')
  @Roles(Role.STUDENT)
  studentStanding(@Req() req: AuthenticatedRequest) {
    return this.insights.getStudentStanding(req.user.id);
  }

  @Get('student/weak-areas')
  @Roles(Role.STUDENT)
  studentWeakAreas(@Req() req: AuthenticatedRequest) {
    return this.insights.getStudentWeakAreas(req.user.id);
  }

  @Get('teacher/class-subject')
  @Roles(Role.TEACHER)
  teacherClassSubject(
    @Req() req: AuthenticatedRequest,
    @Query('classId', ParseUUIDPipe) classId: string,
    @Query('subjectId', ParseUUIDPipe) subjectId: string,
  ) {
    return this.insights.getTeacherClassSubject(
      req.user.id,
      classId,
      subjectId,
    );
  }

  @Get('teacher/practice')
  @Roles(Role.TEACHER)
  teacherPractice(
    @Req() req: AuthenticatedRequest,
    @Query('classId', ParseUUIDPipe) classId: string,
    @Query('subjectId', ParseUUIDPipe) subjectId: string,
  ) {
    return this.insights.getTeacherPractice(req.user.id, classId, subjectId);
  }

  @Get('admin/highlights')
  @Roles(Role.SCHOOL_ADMIN)
  adminHighlights(@Req() req: AuthenticatedRequest) {
    return this.insights.getAdminHighlights(req.user.schoolId);
  }

  @Get('admin/reports')
  @Roles(Role.SCHOOL_ADMIN)
  adminReports(@Req() req: AuthenticatedRequest) {
    return this.insights.getAdminReports(req.user.schoolId);
  }

  @Get('admin/quizzes')
  @Roles(Role.SCHOOL_ADMIN)
  adminQuizSubjects(@Req() req: AuthenticatedRequest) {
    return this.insights.getAdminQuizSubjects(req.user.schoolId);
  }

  @Get('admin/quizzes/:subjectId')
  @Roles(Role.SCHOOL_ADMIN)
  adminQuizSubjectDetail(
    @Req() req: AuthenticatedRequest,
    @Param('subjectId', ParseUUIDPipe) subjectId: string,
  ) {
    return this.insights.getAdminQuizSubjectDetail(
      req.user.schoolId,
      subjectId,
    );
  }
}
