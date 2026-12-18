import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Put,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Role } from '@prisma/client';

import { TeachingAssignmentsService } from './teaching-assignments.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { SetAssignmentsDto } from './dto/set-assignments.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import type { AuthenticatedRequest } from '../auth/authenticated-request';
@Controller('teaching-assignments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TeachingAssignmentsController {
  constructor(
    private readonly teachingAssignmentsService: TeachingAssignmentsService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(Role.SCHOOL_ADMIN)
  createAssignment(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateAssignmentDto,
  ) {
    return this.teachingAssignmentsService.createAssignment(
      req.user.schoolId,
      dto,
    );
  }

  /** Replaces a teacher's class-subject assignments. */
  @Put('teachers/:teacherId')
  @Roles(Role.SCHOOL_ADMIN)
  setTeacherAssignments(
    @Req() req: AuthenticatedRequest,
    @Param('teacherId', ParseUUIDPipe) teacherId: string,
    @Body() dto: SetAssignmentsDto,
  ) {
    return this.teachingAssignmentsService.setTeacherAssignments(
      req.user.schoolId,
      teacherId,
      dto,
    );
  }
}
