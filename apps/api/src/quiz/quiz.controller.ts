import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  Patch,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';

import { QuizService } from './quiz.service';
import { CreateQuizDto } from './dto/create-quiz.dto';
import { CreateQuestionDto } from './dto/create-question.dto';
import { SubmitQuizDto } from './dto/submit-quiz.dto';
import { MarkAttemptDto } from './dto/mark-attempt.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import type { AuthenticatedRequest } from '../auth/authenticated-request';
@Controller('quizzes')
export class QuizController {
  constructor(private readonly quizService: QuizService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TEACHER)
  createQuiz(@Req() req: AuthenticatedRequest, @Body() dto: CreateQuizDto) {
    return this.quizService.createQuiz(req.user.id, dto);
  }

  @Post(':quizId/questions')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TEACHER)
  createQuestion(
    @Req() req: AuthenticatedRequest,
    @Param('quizId') quizId: string,
    @Body() dto: CreateQuestionDto,
  ) {
    return this.quizService.createQuestion(quizId, req.user.id, dto);
  }

  @Patch(':quizId/publish')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TEACHER)
  publishQuiz(
    @Req() req: AuthenticatedRequest,
    @Param('quizId') quizId: string,
  ) {
    return this.quizService.publishQuiz(quizId, req.user.id);
  }

  @Get('my-quizzes')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TEACHER)
  getMyQuizzes(@Req() req: AuthenticatedRequest) {
    return this.quizService.getTeacherQuizzes(req.user.id);
  }

  @Get('student')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STUDENT)
  getStudentQuizzes(@Req() req: AuthenticatedRequest) {
    return this.quizService.getStudentQuizzes(req.user.id);
  }

  @Post(':quizId/start')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STUDENT)
  startQuiz(@Req() req: AuthenticatedRequest, @Param('quizId') quizId: string) {
    return this.quizService.startQuiz(quizId, req.user.id);
  }

  @Post('attempts/:attemptId/submit')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STUDENT)
  submitQuiz(
    @Req() req: AuthenticatedRequest,
    @Param('attemptId') attemptId: string,
    @Body() dto: SubmitQuizDto,
  ) {
    return this.quizService.submitQuiz(attemptId, req.user.id, dto);
  }

  @Get('results')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STUDENT)
  getStudentResults(@Req() req: AuthenticatedRequest) {
    return this.quizService.getStudentResults(req.user.id);
  }

  @Get('attempts/:attemptId/review')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STUDENT)
  getQuizReview(
    @Req() req: AuthenticatedRequest,
    @Param('attemptId') attemptId: string,
  ) {
    return this.quizService.getQuizReview(attemptId, req.user.id);
  }

  @Get(':quizId/results')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TEACHER)
  getQuizResults(
    @Req() req: AuthenticatedRequest,
    @Param('quizId') quizId: string,
  ) {
    return this.quizService.getQuizResultsForTeacher(quizId, req.user.id);
  }

  @Get('attempts/:attemptId/marking')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TEACHER)
  getAttemptForMarking(
    @Req() req: AuthenticatedRequest,
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
  ) {
    return this.quizService.getAttemptForMarking(attemptId, req.user.id);
  }

  @Patch('attempts/:attemptId/marking')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TEACHER)
  markAttempt(
    @Req() req: AuthenticatedRequest,
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
    @Body() dto: MarkAttemptDto,
  ) {
    return this.quizService.markAttempt(attemptId, req.user.id, dto);
  }
}
