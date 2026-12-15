import { Module } from '@nestjs/common';

import { ClassSubjectsController } from './class-subjects.controller';
import { ClassSubjectsService } from './class-subjects.service';

import { PrismaModule } from '../prisma/prisma.module';


@Module({
  imports: [
    PrismaModule,
  ],
  controllers: [
    ClassSubjectsController,
  ],
  providers: [
    ClassSubjectsService,
  ],
})
export class ClassSubjectsModule {}