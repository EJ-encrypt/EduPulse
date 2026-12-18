import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Role } from '@prisma/client';

import { ClassSubjectsService } from './class-subjects.service';
import { AssignSubjectDto } from './dto/assign-subject.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';


@Controller('class-subjects')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ClassSubjectsController {

  constructor(
    private readonly classSubjectsService: ClassSubjectsService,
  ) {}


  @Post()
  @Roles(Role.SCHOOL_ADMIN)
  assignSubject(
    @Req() req: any,
    @Body() dto: AssignSubjectDto,
  ) {
    return this.classSubjectsService.assignSubject(
      req.user.schoolId,
      dto,
    );
  }


  @Get(':classId')
  @Roles(Role.SCHOOL_ADMIN)
  getClassSubjects(
    @Req() req: any,
    @Param('classId') classId: string,
  ) {
    return this.classSubjectsService.getClassSubjects(
      req.user.schoolId,
      classId,
    );
  }

  @Delete(':classId/:subjectId')
  @Roles(Role.SCHOOL_ADMIN)
  removeSubject(
    @Req() req: any,
    @Param('classId', ParseUUIDPipe) classId: string,
    @Param('subjectId', ParseUUIDPipe) subjectId: string,
  ) {
    return this.classSubjectsService.removeSubject(
      req.user.schoolId,
      classId,
      subjectId,
    );
  }

}
