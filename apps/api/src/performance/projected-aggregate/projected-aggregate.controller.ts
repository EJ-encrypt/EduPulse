import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';

import { ProjectedAggregateService } from './projected-aggregate.service';

import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';

@Controller('bece-pulse/student')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProjectedAggregateController {

  constructor(private readonly projectedAggregateService: ProjectedAggregateService) {}

  @Get('projected-aggregate')
  @Roles(Role.STUDENT)
  getProjection(@Req() req: any) {
    return this.projectedAggregateService.getStudentProjection(
      req.user.id,
      req.user.schoolId,
    );
  }

}
