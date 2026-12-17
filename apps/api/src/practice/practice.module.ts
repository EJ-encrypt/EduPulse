import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { PracticeController } from './practice.controller';
import { PracticeService } from './practice.service';
import { PastQuestionsAdminController } from './past-questions-admin.controller';
import { PastQuestionsAdminService } from './past-questions-admin.service';

@Module({
  imports: [PrismaModule],
  controllers: [PracticeController, PastQuestionsAdminController],
  providers: [PracticeService, PastQuestionsAdminService],
})
export class PracticeModule {}
