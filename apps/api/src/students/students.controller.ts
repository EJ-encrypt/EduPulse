import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Role } from '@prisma/client';

import { StudentsService } from './students.service';

import { CreateStudentDto } from './dto/create-student.dto';
import { CreateStudentsDto } from './dto/create-students.dto';
import { UpdateStatusDto } from './dto/update-status.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import type { AuthenticatedRequest } from '../auth/authenticated-request';
@Controller('students')
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SCHOOL_ADMIN)
  createStudent(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateStudentDto,
  ) {
    return this.studentsService.createStudent(req.user.schoolId, dto);
  }

  @Post('bulk')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SCHOOL_ADMIN)
  createStudents(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateStudentsDto,
  ) {
    return this.studentsService.createStudentsInClass(req.user.schoolId, dto);
  }

  @Patch(':studentId/reset-password')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SCHOOL_ADMIN)
  resetStudentPassword(
    @Req() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.studentsService.resetStudentPassword(
      req.user.schoolId,
      studentId,
    );
  }

  @Patch(':studentId/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SCHOOL_ADMIN)
  updateStudentStatus(
    @Req() req: AuthenticatedRequest,
    @Param('studentId') studentId: string,
    @Body() dto: UpdateStatusDto,
  ) {
    return this.studentsService.updateStudentStatus(
      req.user.schoolId,
      studentId,
      dto.isActive,
    );
  }

  @Get('subjects')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STUDENT)
  getStudentSubjects(@Req() req: AuthenticatedRequest) {
    return this.studentsService.getStudentSubjects(req.user.id);
  }

  @Get('subjects/:subjectId/quizzes')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STUDENT)
  getSubjectQuizzes(
    @Req() req: AuthenticatedRequest,
    @Param('subjectId') subjectId: string,
  ) {
    return this.studentsService.getSubjectQuizzes(req.user.id, subjectId);
  }

  @Get('subjects/:subjectId/topic-performance')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STUDENT)
  getSubjectTopicPerformance(
    @Req() req: AuthenticatedRequest,
    @Param('subjectId') subjectId: string,
  ) {
    return this.studentsService.getSubjectTopicPerformance(
      req.user.id,
      subjectId,
    );
  }

  @Get('performance-intelligence')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STUDENT)
  getPerformanceIntelligence(@Req() req: AuthenticatedRequest) {
    return this.studentsService.getPerformanceIntelligence(req.user.id);
  }

  @Get('profile')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STUDENT)
  getStudentProfile(@Req() req: AuthenticatedRequest) {
    return this.studentsService.getStudentProfile(req.user.id);
  }

  @Get('dashboard')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STUDENT)
  getStudentDashboard(@Req() req: AuthenticatedRequest) {
    return this.studentsService.getStudentDashboard(req.user.id);
  }
}
