import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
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
import { DrawPastQuestionsDto } from './dto/draw-past-questions.dto';
import { QuizPastQuestionsService } from './quiz-past-questions.service';

import type { AuthenticatedRequest } from '../auth/authenticated-request';
@Controller('quiz-past-questions')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.TEACHER)
export class QuizPastQuestionsController {
  constructor(private readonly service: QuizPastQuestionsService) {}

  @Get('options')
  options(
    @Req() req: AuthenticatedRequest,
    @Query('subjectId', ParseUUIDPipe) subjectId: string,
  ) {
    return this.service.options(req.user.id, subjectId);
  }

  @Post('draw')
  @HttpCode(HttpStatus.OK)
  draw(@Req() req: AuthenticatedRequest, @Body() dto: DrawPastQuestionsDto) {
    return this.service.draw(req.user.id, dto);
  }
}
