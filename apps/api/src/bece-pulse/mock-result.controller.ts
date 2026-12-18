import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Role } from '@prisma/client';

import { MockResultService } from './mock-result.service';
import { SubmitMockResultsDto } from './dto/submit-mock-results.dto';
import { UpdateMockResultDto } from './dto/update-mock-result.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import type { AuthenticatedRequest } from '../auth/authenticated-request';
@Controller('bece-pulse')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MockResultController {
  constructor(private readonly mockResultService: MockResultService) {}

  @Get('mocks/:mockId/classes/:classId/subjects/:subjectId/roster')
  @Roles(Role.TEACHER)
  getRoster(
    @Req() req: AuthenticatedRequest,
    @Param('mockId') mockId: string,
    @Param('classId') classId: string,
    @Param('subjectId') subjectId: string,
  ) {
    return this.mockResultService.getRoster(
      req.user.id,
      req.user.schoolId,
      mockId,
      classId,
      subjectId,
    );
  }

  @Put('mocks/:mockId/classes/:classId/subjects/:subjectId/results')
  @Roles(Role.TEACHER)
  submitResults(
    @Req() req: AuthenticatedRequest,
    @Param('mockId') mockId: string,
    @Param('classId') classId: string,
    @Param('subjectId') subjectId: string,
    @Body() dto: SubmitMockResultsDto,
  ) {
    return this.mockResultService.submitResults(
      req.user.id,
      req.user.schoolId,
      mockId,
      classId,
      subjectId,
      dto,
    );
  }

  @Patch('mock-results/:resultId')
  @Roles(Role.SCHOOL_ADMIN)
  correctResult(
    @Req() req: AuthenticatedRequest,
    @Param('resultId', ParseUUIDPipe) resultId: string,
    @Body() dto: UpdateMockResultDto,
  ) {
    return this.mockResultService.correctResult(
      req.user.schoolId,
      resultId,
      dto,
    );
  }
}
