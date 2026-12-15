import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { validateEnv } from './config/env.validation';
import { rateLimitOptions } from './security/rate-limit';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { SchoolsModule } from './schools/schools.module';
import { UsersModule } from './users/users.module';
import { ClassesModule } from './classes/classes.module';
import { SubjectsModule } from './subjects/subjects.module';
import { ClassSubjectsModule } from './class-subjects/class-subjects.module';
import { QuizModule } from './quiz/quiz.module';
import { TeachersModule } from './teachers/teachers.module';
import { TeachingAssignmentsModule } from './teaching-assignments/teaching-assignments.module';
import { LeaderboardModule } from './leaderboard/leaderboard.module';
import { StudentsModule } from './students/students.module';
import { TopicsModule } from './topics/topics.module';
import { BecePulseModule } from './bece-pulse/bece-pulse.module';

@Module({
  imports: [
  ConfigModule.forRoot({
    isGlobal: true,
    // Paths are relative to the working directory (apps/api when started
    // with `npm run start:dev -w api`). apps/api/.env holds the API's own
    // secrets and wins over the shared root .env. Real environment variables
    // (as set on a hosting platform) win over both.
    envFilePath: ['.env', '../../.env'],
    validate: validateEnv,
  }),
  ThrottlerModule.forRoot(rateLimitOptions),
  PrismaModule,
  QuizModule,
  AuthModule,
  SchoolsModule,
  UsersModule,
  ClassesModule,
  SubjectsModule,
  ClassSubjectsModule,
  TeachersModule,
  TeachingAssignmentsModule,
  LeaderboardModule,
  StudentsModule,
  TopicsModule,
  BecePulseModule,
],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
