import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { AnswerPracticeDto } from './dto/answer-practice.dto';
import { StartPracticeDto } from './dto/start-practice.dto';
import { PracticeService } from './practice.service';

import type { AuthenticatedRequest } from '../auth/authenticated-request';
@Controller('practice')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.STUDENT)
export class PracticeController {
  constructor(private readonly practiceService: PracticeService) {}

  @Get('catalog')
  catalog(@Req() req: AuthenticatedRequest) {
    return this.practiceService.getCatalog(req.user.id);
  }

  @Get('history')
  history(
    @Req() req: AuthenticatedRequest,
    @Query('subjectId') subjectId?: string,
    @Query('topic') topic?: string,
  ) {
    return this.practiceService.history(
      req.user.id,
      subjectId || undefined,
      topic || undefined,
    );
  }

  @Post('sessions')
  @HttpCode(HttpStatus.CREATED)
  start(@Req() req: AuthenticatedRequest, @Body() dto: StartPracticeDto) {
    return this.practiceService.start(req.user.id, dto);
  }

  @Get('sessions/:attemptId')
  review(
    @Req() req: AuthenticatedRequest,
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
  ) {
    return this.practiceService.review(req.user.id, attemptId);
  }

  @Post('sessions/:attemptId/answers')
  @HttpCode(HttpStatus.OK)
  answer(
    @Req() req: AuthenticatedRequest,
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
    @Body() dto: AnswerPracticeDto,
  ) {
    return this.practiceService.answer(req.user.id, attemptId, dto);
  }

  @Post('sessions/:attemptId/finish')
  @HttpCode(HttpStatus.OK)
  finish(
    @Req() req: AuthenticatedRequest,
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
  ) {
    return this.practiceService.finish(req.user.id, attemptId);
  }
}
