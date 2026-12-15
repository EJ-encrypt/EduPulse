import { Module } from '@nestjs/common';

import { PerformanceService } from './performance.service';
import { ProjectedAggregateController } from './projected-aggregate/projected-aggregate.controller';
import { ProjectedAggregateService } from './projected-aggregate/projected-aggregate.service';
import { AdminPerformanceIntelligenceController } from './admin-performance-intelligence.controller';

import { PrismaModule } from '../prisma/prisma.module';
import { BecePulseModule } from '../bece-pulse/bece-pulse.module';


@Module({
  imports: [
    PrismaModule,
    BecePulseModule,
  ],
  controllers: [
    ProjectedAggregateController,
    AdminPerformanceIntelligenceController,
  ],
  providers: [
    PerformanceService,
    ProjectedAggregateService,
  ],
  exports: [
    PerformanceService,
  ],
})
export class PerformanceModule {}
