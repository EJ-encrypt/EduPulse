import { Module } from '@nestjs/common';

import { StudentsController } from './students.controller';
import { StudentsService } from './students.service';

import { PrismaModule } from '../prisma/prisma.module';
import { PerformanceModule } from '../performance/performance.module';


@Module({

  imports: [
    PrismaModule,
    PerformanceModule,
  ],

  controllers: [
    StudentsController,
  ],

  providers: [
    StudentsService,
  ],

})
export class StudentsModule {}