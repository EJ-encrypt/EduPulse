import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';

import { Role } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';
import {
  calculateMockAggregate,
  type MockAggregateResult,
  type MockAggregateSubjectInput,
} from './mock-aggregate.util';

const REQUIRED_CORE_COUNT = 4;
const MIN_ELIGIBLE_COUNT = 2;

@Injectable()
export class MockAggregateService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Resolves and calculates a single student's EduPulse Mock Aggregate.
   *
   * Category/subject-set data comes exclusively from the frozen
   * MockClassRequiredSubject snapshot for this Mock/Class — live
   * BeceSubjectConfig is never read here, so a later change to a class's
   * live BECE subject configuration can never retroactively change an
   * existing Mock's aggregate. Historical Mock/Class membership comes from
   * MockResult rows scoped to (mockId, classId, studentId), never from the
   * student's current User.classId.
   */
  async getStudentAggregate(
    requestingUserId: string,
    requestingUserRole: Role,
    schoolId: string,
    mockId: string,
    classId: string,
    studentId: string,
  ): Promise<MockAggregateResult> {
    if (requestingUserRole === Role.STUDENT && requestingUserId !== studentId) {
      throw new ForbiddenException('You may only view your own Mock Aggregate');
    }

    const mockClass = await this.assertParticipation(schoolId, mockId, classId);

    if (requestingUserRole === Role.TEACHER) {
      const teachingAssignment = await this.prisma.teachingAssignment.findFirst(
        {
          where: {
            teacherId: requestingUserId,
            classId,
          },
        },
      );

      if (!teachingAssignment) {
        throw new ForbiddenException(
          'You are not assigned to teach this class',
        );
      }
    }

    const completion = await this.prisma.mockClassCompletion.findUnique({
      where: {
        mockClassId: mockClass.id,
      },
    });

    if (!completion) {
      throw new ConflictException(
        'This Mock has not yet been finalized for this class; the Mock Aggregate is not available until every required subject has been submitted for the whole class',
      );
    }

    const requiredSubjects =
      await this.prisma.mockClassRequiredSubject.findMany({
        where: {
          mockClassId: mockClass.id,
        },
        include: {
          subject: true,
        },
      });

    const coreCount = requiredSubjects.filter(
      (entry) => entry.category === 'CORE',
    ).length;
    const eligibleCount = requiredSubjects.filter(
      (entry) => entry.category === 'ELIGIBLE',
    ).length;

    if (coreCount !== REQUIRED_CORE_COUNT) {
      throw new BadRequestException(
        `This class's Mock subject configuration has ${coreCount} CORE subject(s); exactly ${REQUIRED_CORE_COUNT} are required for a Mock Aggregate`,
      );
    }

    if (eligibleCount < MIN_ELIGIBLE_COUNT) {
      throw new BadRequestException(
        `This class's Mock subject configuration has ${eligibleCount} ELIGIBLE subject(s); at least ${MIN_ELIGIBLE_COUNT} are required for a Mock Aggregate`,
      );
    }

    const results = await this.prisma.mockResult.findMany({
      where: {
        mockId,
        classId,
        studentId,
      },
    });

    if (results.length === 0) {
      throw new NotFoundException(
        'No Mock results were found for this student in this class for this Mock',
      );
    }

    const requiredSubjectIds = new Set(
      requiredSubjects.map((entry) => entry.subjectId),
    );

    for (const result of results) {
      if (!requiredSubjectIds.has(result.subjectId)) {
        throw new InternalServerErrorException(
          `This student has a Mock result for subject ${result.subjectId}, which is not part of this class's frozen Mock subject set`,
        );
      }
    }

    const resultBySubjectId = new Map(
      results.map((result) => [result.subjectId, result]),
    );

    const subjects: MockAggregateSubjectInput[] = requiredSubjects.map(
      (required) => {
        const result = resultBySubjectId.get(required.subjectId);

        if (!result) {
          throw new InternalServerErrorException(
            `Missing Mock result for required subject "${required.subject.name}" despite this class's Mock being finalized`,
          );
        }

        if (
          result.grade === null ||
          !Number.isInteger(result.grade) ||
          result.grade < 1 ||
          result.grade > 9
        ) {
          throw new InternalServerErrorException(
            `Mock result for subject "${required.subject.name}" has an invalid grade (${result.grade})`,
          );
        }

        return {
          subjectId: required.subjectId,
          subjectName: required.subject.name,
          category: required.category,
          grade: result.grade,
        };
      },
    );

    return calculateMockAggregate({
      mockId,
      classId,
      studentId,
      subjects,
    });
  }

  private async assertParticipation(
    schoolId: string,
    mockId: string,
    classId: string,
  ) {
    const mock = await this.prisma.mock.findFirst({
      where: {
        id: mockId,
        schoolId,
      },
    });

    if (!mock) {
      throw new NotFoundException('Mock not found');
    }

    const schoolClass = await this.prisma.class.findFirst({
      where: {
        id: classId,
        schoolId,
      },
    });

    if (!schoolClass) {
      throw new NotFoundException('Class not found');
    }

    const mockClass = await this.prisma.mockClass.findUnique({
      where: {
        mockId_classId: {
          mockId,
          classId,
        },
      },
    });

    if (!mockClass) {
      throw new NotFoundException(
        'This class is not participating in this Mock',
      );
    }

    return mockClass;
  }
}
