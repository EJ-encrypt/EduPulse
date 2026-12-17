import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';

import { QuizController } from './quiz.controller';
import { QuizService } from './quiz.service';
import { QuizPastQuestionsController } from './quiz-past-questions.controller';
import { QuizPastQuestionsService } from './quiz-past-questions.service';

@Module({
  imports: [
    PrismaModule,
  ],
  controllers: [
    QuizController,
    QuizPastQuestionsController,
  ],
  providers: [
    QuizService,
    QuizPastQuestionsService,
  ],
})
export class QuizModule {}
