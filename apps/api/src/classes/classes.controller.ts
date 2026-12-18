import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Param,
  UseGuards,
} from '@nestjs/common';

import { Role } from '@prisma/client';

import { ClassesService } from './classes.service';
import { CreateClassDto } from './dto/create-class.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import type { AuthenticatedRequest } from '../auth/authenticated-request';
@Controller('classes')
export class ClassesController {
  constructor(private readonly classesService: ClassesService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SCHOOL_ADMIN)
  createClass(@Req() req: AuthenticatedRequest, @Body() dto: CreateClassDto) {
    return this.classesService.createClass(req.user.schoolId, dto);
  }

  @Get(':classId/details')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SCHOOL_ADMIN)
  getClassDetails(
    @Req() req: AuthenticatedRequest,
    @Param('classId') classId: string,
  ) {
    return this.classesService.getClassDetails(req.user.schoolId, classId);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SCHOOL_ADMIN)
  getClasses(@Req() req: AuthenticatedRequest) {
    return this.classesService.getClasses(req.user.schoolId);
  }

  @Get(':classId/subjects/:subjectId/performance')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SCHOOL_ADMIN)
  getSubjectPerformance(
    @Req() req: AuthenticatedRequest,
    @Param('classId') classId: string,
    @Param('subjectId') subjectId: string,
  ) {
    return this.classesService.getSubjectPerformance(
      req.user.schoolId,
      classId,
      subjectId,
    );
  }
}
