import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Role } from '@prisma/client';

import { TeachingAssignmentsService } from './teaching-assignments.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';


@Controller('teaching-assignments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TeachingAssignmentsController {

  constructor(
    private readonly teachingAssignmentsService:
      TeachingAssignmentsService,
  ) {}


  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(Role.SCHOOL_ADMIN)
  createAssignment(
    @Req() req: any,
    @Body() dto: CreateAssignmentDto,
  ) {

    return this.teachingAssignmentsService.createAssignment(
      req.user.schoolId,
      dto,
    );

  }

}