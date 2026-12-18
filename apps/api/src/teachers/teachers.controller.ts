import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Role } from '@prisma/client';

import { TeachersService } from './teachers.service';
import { CreateTeacherDto } from './dto/create-teacher.dto';
import { UpdateQuizDto } from './dto/update-quiz.dto';
import { UpdateStatusDto } from './dto/update-status.dto';

import { PerformanceService } from '../performance/performance.service';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import type { AuthenticatedRequest } from '../auth/authenticated-request';
@Controller('teachers')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TeachersController {
  constructor(
    private readonly teachersService: TeachersService,
    private readonly performanceService: PerformanceService,
  ) {}

  @Get('performance-intelligence/classes/:classId')
  @Roles(Role.TEACHER)
  getClassPerformanceIntelligence(
    @Req() req: AuthenticatedRequest,
    @Param('classId') classId: string,
  ) {
    return this.performanceService.getClassPerformanceIntelligence(
      req.user.id,
      classId,
    );
  }

  @Get('performance-intelligence/classes/:classId/students/:studentId')
  @Roles(Role.TEACHER)
  getStudentPerformanceIntelligence(
    @Req() req: AuthenticatedRequest,
    @Param('classId') classId: string,
    @Param('studentId') studentId: string,
  ) {
    return this.performanceService.getTeacherStudentPerformanceIntelligence(
      req.user.id,
      classId,
      studentId,
    );
  }

  @Get('my-classes')
  @Roles(Role.TEACHER)
  getMyClasses(@Req() req: AuthenticatedRequest) {
    return this.teachersService.getMyClasses(req.user.id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(Role.SCHOOL_ADMIN)
  createTeacher(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateTeacherDto,
  ) {
    return this.teachersService.createTeacher(req.user.schoolId, dto);
  }

  @Patch(':teacherId/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SCHOOL_ADMIN)
  updateTeacherStatus(
    @Req() req: AuthenticatedRequest,
    @Param('teacherId') teacherId: string,
    @Body() dto: UpdateStatusDto,
  ) {
    return this.teachersService.updateTeacherStatus(
      req.user.schoolId,
      teacherId,
      dto.isActive,
    );
  }

  @Get('dashboard')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TEACHER)
  getDashboard(@Req() req: AuthenticatedRequest) {
    return this.teachersService.getDashboardSummary(req.user.id);
  }

  @Get('classes/:classId/subjects/:subjectId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TEACHER)
  getClassPerformance(
    @Req() req: AuthenticatedRequest,
    @Param('classId') classId: string,
    @Param('subjectId') subjectId: string,
  ) {
    return this.teachersService.getClassPerformance(
      req.user.id,
      classId,
      subjectId,
    );
  }

  @Get('quizzes/:quizId/analytics')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TEACHER)
  getQuizAnalytics(
    @Req() req: AuthenticatedRequest,
    @Param('quizId') quizId: string,
  ) {
    return this.teachersService.getQuizAnalytics(req.user.id, quizId);
  }

  @Get('quizzes')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TEACHER)
  getTeacherQuizzes(@Req() req: AuthenticatedRequest) {
    return this.teachersService.getTeacherQuizzes(req.user.id);
  }

  @Get('quizzes/:quizId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TEACHER)
  getQuizDetails(
    @Req() req: AuthenticatedRequest,
    @Param('quizId') quizId: string,
  ) {
    return this.teachersService.getQuizDetails(req.user.id, quizId);
  }

  @Patch('quizzes/:quizId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TEACHER)
  updateQuiz(
    @Req() req: AuthenticatedRequest,
    @Param('quizId') quizId: string,
    @Body() dto: UpdateQuizDto,
  ) {
    return this.teachersService.updateQuiz(req.user.id, quizId, dto);
  }

  @Delete('quizzes/:quizId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TEACHER)
  deleteQuiz(
    @Req() req: AuthenticatedRequest,
    @Param('quizId') quizId: string,
  ) {
    return this.teachersService.deleteQuiz(req.user.id, quizId);
  }
}
