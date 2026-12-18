import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Role } from '@prisma/client';

import { TopicsService } from './topics.service';
import { CreateTopicDto } from './dto/create-topic.dto';
import { UpdateTopicDto } from './dto/update-topic.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import type { AuthenticatedRequest } from '../auth/authenticated-request';
@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class TopicsController {
  constructor(private readonly topicsService: TopicsService) {}

  @Get('subjects/:subjectId/topics')
  @Roles(Role.SCHOOL_ADMIN, Role.TEACHER)
  getSubjectTopics(
    @Req() req: AuthenticatedRequest,
    @Param('subjectId') subjectId: string,
  ) {
    if (req.user.role === Role.SCHOOL_ADMIN) {
      return this.topicsService.getSubjectTopicsForAdmin(
        req.user.schoolId,
        subjectId,
      );
    }

    return this.topicsService.getSubjectTopicsForTeacher(
      req.user.id,
      subjectId,
    );
  }

  @Post('subjects/:subjectId/topics')
  @HttpCode(HttpStatus.CREATED)
  @Roles(Role.SCHOOL_ADMIN)
  createTopic(
    @Req() req: AuthenticatedRequest,
    @Param('subjectId') subjectId: string,
    @Body() dto: CreateTopicDto,
  ) {
    return this.topicsService.createTopic(req.user.schoolId, subjectId, dto);
  }

  @Patch('topics/:topicId')
  @Roles(Role.SCHOOL_ADMIN)
  updateTopic(
    @Req() req: AuthenticatedRequest,
    @Param('topicId') topicId: string,
    @Body() dto: UpdateTopicDto,
  ) {
    return this.topicsService.updateTopic(req.user.schoolId, topicId, dto);
  }
}
