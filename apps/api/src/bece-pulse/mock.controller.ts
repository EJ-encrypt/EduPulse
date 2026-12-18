import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Role } from '@prisma/client';

import { MockService } from './mock.service';
import { TeacherMockResultsService } from './teacher-mock-results.service';
import { CreateMockDto } from './dto/create-mock.dto';
import { SetMockClassesDto } from './dto/set-mock-classes.dto';
import { UpdateMockStatusDto } from './dto/update-mock-status.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import type { AuthenticatedRequest } from '../auth/authenticated-request';
@Controller('bece-pulse')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MockController {
  constructor(
    private readonly mockService: MockService,
    private readonly classResults: TeacherMockResultsService,
  ) {}

  /** One class's finalised results for a Mock: aggregates and grades for every student. */
  @Get('mocks/:mockId/classes/:classId/results')
  @Roles(Role.SCHOOL_ADMIN)
  getClassResults(
    @Req() req: AuthenticatedRequest,
    @Param('mockId', ParseUUIDPipe) mockId: string,
    @Param('classId', ParseUUIDPipe) classId: string,
  ) {
    return this.classResults.getClassResults(
      null,
      req.user.schoolId,
      classId,
      mockId,
    );
  }

  @Post('mocks')
  @HttpCode(HttpStatus.CREATED)
  @Roles(Role.SCHOOL_ADMIN)
  createMock(@Req() req: AuthenticatedRequest, @Body() dto: CreateMockDto) {
    return this.mockService.createMock(req.user.schoolId, dto);
  }

  @Get('mocks')
  @Roles(Role.SCHOOL_ADMIN)
  getMocks(@Req() req: AuthenticatedRequest) {
    return this.mockService.getMocks(req.user.schoolId);
  }

  @Get('mocks/:mockId')
  @Roles(Role.SCHOOL_ADMIN)
  getMockDetail(
    @Req() req: AuthenticatedRequest,
    @Param('mockId') mockId: string,
  ) {
    return this.mockService.getMockDetail(req.user.schoolId, mockId);
  }

  @Put('mocks/:mockId/classes')
  @Roles(Role.SCHOOL_ADMIN)
  setMockClasses(
    @Req() req: AuthenticatedRequest,
    @Param('mockId') mockId: string,
    @Body() dto: SetMockClassesDto,
  ) {
    return this.mockService.setMockClasses(req.user.schoolId, mockId, dto);
  }

  @Patch('mocks/:mockId/status')
  @Roles(Role.SCHOOL_ADMIN)
  setMockActive(
    @Req() req: AuthenticatedRequest,
    @Param('mockId') mockId: string,
    @Body() dto: UpdateMockStatusDto,
  ) {
    return this.mockService.setMockActive(req.user.schoolId, mockId, dto);
  }
}
