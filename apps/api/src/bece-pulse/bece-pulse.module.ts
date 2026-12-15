import { Module } from '@nestjs/common';

import { BeceSubjectConfigController } from './bece-subject-config.controller';
import { BeceSubjectConfigService } from './bece-subject-config.service';
import { MockController } from './mock.controller';
import { MockService } from './mock.service';
import { MockResultController } from './mock-result.controller';
import { MockResultService } from './mock-result.service';
import { MockAggregateController } from './aggregate/mock-aggregate.controller';
import { MockAggregateService } from './aggregate/mock-aggregate.service';
import { TeacherMockController } from './teacher-mock.controller';
import { TeacherMockService } from './teacher-mock.service';
import { TeacherMockResultsController } from './teacher-mock-results.controller';
import { TeacherMockResultsService } from './teacher-mock-results.service';
import { StudentMockController } from './student-mock.controller';
import { StudentMockService } from './student-mock.service';

import { PrismaModule } from '../prisma/prisma.module';


@Module({
  imports: [
    PrismaModule,
  ],
  controllers: [
    BeceSubjectConfigController,
    MockController,
    MockResultController,
    MockAggregateController,
    TeacherMockController,
    TeacherMockResultsController,
    StudentMockController,
  ],
  providers: [
    BeceSubjectConfigService,
    MockService,
    MockResultService,
    MockAggregateService,
    TeacherMockService,
    TeacherMockResultsService,
    StudentMockService,
  ],
  exports: [
    StudentMockService,
  ],
})
export class BecePulseModule {}
